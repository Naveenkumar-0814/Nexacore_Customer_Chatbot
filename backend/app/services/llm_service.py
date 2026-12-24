from functools import lru_cache
import json
import logging
import time
from typing import Type, TypeVar
import httpx
from google import genai
from google.genai import types
from pydantic import BaseModel
from app.config import get_settings
from app.schemas import ChatModelOutput, SourceChunk, TicketMetadataOutput

logger = logging.getLogger(__name__)
T = TypeVar("T", bound=BaseModel)


@lru_cache
def _get_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is missing in backend/.env.")
    return genai.Client(api_key=settings.gemini_api_key)


def _format_history(history: list[dict], limit: int = 10) -> str:
    recent = history[-limit:]
    lines = []
    for msg in recent:
        role = msg.get("sender", "customer").upper()
        lines.append(f"{role}: {msg.get('content', '')}")
    return "\n".join(lines) if lines else "(No prior messages)"


def _format_context(chunks: list[SourceChunk], max_chars_per_chunk: int = 3200) -> str:
    if not chunks:
        return "(No relevant company documentation found.)"
    return "\n\n".join(
        f"[Excerpt {idx + 1} | similarity={chunk.similarity:.2f}]\n{chunk.content[:max_chars_per_chunk]}"
        for idx, chunk in enumerate(chunks)
    )


def _call_ollama_json(
    system_instruction: str,
    prompt: str,
    schema_cls: Type[T],
    temperature: float = 0.2,
) -> T:
    """Call self-hosted Ollama /api/chat with JSON output and validate against Pydantic schema."""
    settings = get_settings()
    if not settings.ollama_base_url:
        raise RuntimeError("OLLAMA_BASE_URL is not configured.")

    schema_dict = schema_cls.model_json_schema()
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_model,
        "stream": False,
        "format": schema_dict,
        "options": {"temperature": temperature},
        "messages": [
            {"role": "system", "content": system_instruction},
            {"role": "user", "content": prompt},
        ],
    }

    with httpx.Client(timeout=45.0) as client:
        response = client.post(url, json=payload)
        response.raise_for_status()
        content = response.json()["message"]["content"]

    data = json.loads(content)
    return schema_cls(**data)


def _call_gemini_json(
    model_name: str,
    system_instruction: str,
    prompt: str,
    schema_cls: Type[T],
    temperature: float = 0.2,
) -> T:
    client = _get_client()
    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=schema_cls,
            temperature=temperature,
        ),
    )
    data = json.loads(response.text)
    return schema_cls(**data)


def _run_with_fallback(
    system_instruction: str,
    prompt: str,
    schema_cls: Type[T],
    temperature: float = 0.2,
) -> T | None:
    """Try providers in priority order: Gemini -> Ollama (or Ollama -> Gemini when configured)."""
    settings = get_settings()
    gemini_models = [settings.gemini_model]
    if "gemini-3.5-flash" not in gemini_models:
        gemini_models.append("gemini-3.5-flash")

    steps: list[tuple[str, callable]] = []
    if settings.llm_primary.lower() == "ollama":
        if settings.ollama_base_url:
            steps.append(
                (
                    f"ollama:{settings.ollama_model}",
                    lambda: _call_ollama_json(system_instruction, prompt, schema_cls, temperature),
                )
            )
        if settings.gemini_api_key:
            for model_name in gemini_models:
                steps.append(
                    (
                        f"gemini:{model_name}",
                        lambda m=model_name: _call_gemini_json(m, system_instruction, prompt, schema_cls, temperature),
                    )
                )
    else:
        if settings.gemini_api_key:
            for model_name in gemini_models:
                steps.append(
                    (
                        f"gemini:{model_name}",
                        lambda m=model_name: _call_gemini_json(m, system_instruction, prompt, schema_cls, temperature),
                    )
                )
        if settings.ollama_base_url:
            steps.append(
                (
                    f"ollama:{settings.ollama_model}",
                    lambda: _call_ollama_json(system_instruction, prompt, schema_cls, temperature),
                )
            )

    for label, fn in steps:
        for attempt in range(2):
            try:
                result = fn()
                logger.info("LLM response served by %s", label)
                return result
            except Exception as exc:
                logger.warning("LLM provider %s (attempt %d) failed: %s", label, attempt + 1, exc)
                if attempt == 0 and ("503" in str(exc) or "UNAVAILABLE" in str(exc)):
                    time.sleep(0.8)
                    continue
                break

    return None


def generate_support_reply(
    question: str,
    context_chunks: list[SourceChunk],
    history: list[dict],
) -> ChatModelOutput:
    """Answer strictly from retrieved context and decide whether human escalation is needed."""
    settings = get_settings()

    system_instruction = (
        f"You are the AI customer support assistant for {settings.company_name}. "
        "Answer helpfully and concisely using the provided Knowledge Base Context. Never invent policies, prices, or guarantees. "
        "Default to answering the question directly (needs_human=false) whenever relevant information is in the context.\n"
        "Set needs_human=true ONLY when:\n"
        "- The user asks a deeper/custom question that genuinely cannot be answered from the Knowledge Base Context.\n"
        "- The customer reports a billing dispute, duplicate charge, refund request, outage, security issue, or requests a custom quote/pilot call.\n"
        "- The customer explicitly asks to speak to a human/support agent or raise a support ticket.\n"
        "When needs_human=true, acknowledge the issue and invite them to open a support ticket.\n"
        "Always include 2 to 3 short, clickable follow_up_questions (max 9 words each) relevant to what the user just asked and the retrieved context. "
        "Keep them crisp (e.g., 'How does the 30-day pilot work?', 'Which languages are supported?'). Leave empty if needs_human=true."
    )

    prompt = (
        f"### Knowledge Base Context\n{_format_context(context_chunks)}\n\n"
        f"### Recent Conversation\n{_format_history(history)}\n\n"
        f"### Latest Customer Message\n{question}"
    )

    result = _run_with_fallback(system_instruction, prompt, ChatModelOutput, temperature=0.2)
    if result is not None:
        return result

    return ChatModelOutput(
        reply=(
            "I'm experiencing a brief moment of high traffic right now. "
            "Please send your question again in a few seconds — or type 'raise a ticket' if you'd like to connect with our team."
        ),
        needs_human=False,
        escalation_reason=None,
    )


def generate_ticket_metadata(history: list[dict]) -> TicketMetadataOutput:
    """Classify issue category, assign priority, and summarize the chat into 2-3 bullet points."""
    system_instruction = (
        "You triage customer support conversations into structured tickets.\n"
        "Priority rubric:\n"
        "- Critical: outage, security/fraud, total loss of service access.\n"
        "- High: payment/billing error, broken core feature blocking the user.\n"
        "- Medium: standard bug or account issue with a workaround.\n"
        "- Low: general inquiry, minor request, or feedback.\n"
        "Write 2 to 3 crisp, factual summary_bullets from the customer's perspective."
    )

    prompt = f"### Full Conversation Transcript\n{_format_history(history, limit=25)}"

    result = _run_with_fallback(system_instruction, prompt, TicketMetadataOutput, temperature=0.1)
    if result is not None:
        return result

    last_msg = history[-1]["content"][:80] if history else "Customer requested human support"
    return TicketMetadataOutput(
        subject=f"Support Request: {last_msg[:50]}",
        category="General",
        priority="Medium",
        summary_bullets=[
            "Customer requested assistance from the support team.",
            f"Latest message: {last_msg}",
        ],
    )
