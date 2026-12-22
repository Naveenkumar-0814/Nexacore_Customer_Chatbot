import json
import logging
from google import genai
from google.genai import types
from app.config import get_settings
from app.schemas import ChatModelOutput, SourceChunk, TicketMetadataOutput

logger = logging.getLogger(__name__)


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


def _format_context(chunks: list[SourceChunk]) -> str:
    if not chunks:
        return "(No relevant company documentation found.)"
    return "\n\n".join(
        f"[Excerpt {idx + 1} | similarity={chunk.similarity:.2f}]\n{chunk.content}"
        for idx, chunk in enumerate(chunks)
    )


def generate_support_reply(
    question: str,
    context_chunks: list[SourceChunk],
    history: list[dict],
) -> ChatModelOutput:
    """Answer strictly from retrieved context and decide whether human escalation is needed."""
    settings = get_settings()
    client = _get_client()

    system_instruction = (
        f"You are the AI customer support assistant for {settings.company_name}. "
        "Answer ONLY using the provided Knowledge Base Context. Never invent policies, prices, or guarantees. "
        "Keep answers friendly, clear, and concise.\n"
        "Set needs_human=true when ANY of the following apply:\n"
        "- The answer is not clearly present in the Knowledge Base Context.\n"
        "- The customer reports a billing dispute, duplicate charge, refund request, outage, security issue, or account lockout.\n"
        "- The customer explicitly asks to speak to a human/support agent or open a ticket.\n"
        "When needs_human=true, acknowledge the issue and invite them to open a support ticket."
    )

    prompt = (
        f"### Knowledge Base Context\n{_format_context(context_chunks)}\n\n"
        f"### Recent Conversation\n{_format_history(history)}\n\n"
        f"### Latest Customer Message\n{question}"
    )

    models_to_try = [settings.gemini_model]
    if "gemini-3.5-flash" not in models_to_try:
        models_to_try.append("gemini-3.5-flash")

    last_exc: Exception | None = None
    for model_name in models_to_try:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    response_mime_type="application/json",
                    response_schema=ChatModelOutput,
                    temperature=0.2,
                ),
            )
            data = json.loads(response.text)
            return ChatModelOutput(**data)
        except Exception as exc:
            last_exc = exc
            logger.warning("Gemini model %s failed: %s", model_name, exc)

    logger.warning("Gemini chat reply fallback triggered: %s", last_exc)
    return ChatModelOutput(
        reply=(
            "I want to make sure you get the right answer from our team. "
            "Please open a support ticket below and a specialist will follow up shortly."
        ),
        needs_human=True,
        escalation_reason="AI assistant encountered an error generating a verified reply.",
    )


def generate_ticket_metadata(history: list[dict]) -> TicketMetadataOutput:
    """Classify issue category, assign priority, and summarize the chat into 2-3 bullet points."""
    settings = get_settings()
    client = _get_client()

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

    try:
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                response_mime_type="application/json",
                response_schema=TicketMetadataOutput,
                temperature=0.1,
            ),
        )
        data = json.loads(response.text)
        return TicketMetadataOutput(**data)
    except Exception as exc:
        logger.warning("Gemini ticket metadata fallback triggered: %s", exc)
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
