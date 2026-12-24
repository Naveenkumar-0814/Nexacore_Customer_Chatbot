import logging
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import httpx
from fastapi import APIRouter, BackgroundTasks, HTTPException

from app.database import get_supabase
from app.schemas import ChatRequest, ChatResponse, ConversationDetail, MessageItem
from app.services.llm_service import generate_support_reply
from app.services.rag_service import retrieve_relevant_chunks

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["Chat"])

# Lightweight in-memory cache for repeated first-turn FAQ questions (e.g., quick-prompt chips)
_FIRST_TURN_CACHE: dict[str, tuple[object, list]] = {}


def _persist_message(
    conversation_id: str,
    sender: str,
    content: str,
    needs_human: bool = False,
    sources: list | None = None,
    message_id: str | None = None,
) -> None:
    try:
        supabase = get_supabase()
        row: dict = {
            "conversation_id": conversation_id,
            "sender": sender,
            "content": content,
            "needs_human": needs_human,
        }
        if message_id is not None:
            row["id"] = message_id
        if sources is not None:
            row["sources"] = sources
        supabase.table("messages").insert(row).execute()
    except Exception:
        logger.exception(
            "Failed to persist %s message for conversation %s", sender, conversation_id
        )


def _persist_new_turn(
    conversation_id: str,
    question: str,
    ai_reply: str,
    needs_human: bool,
    serialized_sources: list,
    ai_message_id: str,
) -> None:
    _persist_message(conversation_id, "customer", question, needs_human=False)
    _persist_message(
        conversation_id,
        "ai",
        ai_reply,
        needs_human=needs_human,
        sources=serialized_sources,
        message_id=ai_message_id,
    )


def _safe_retrieve_chunks(question: str) -> list:
    try:
        return retrieve_relevant_chunks(question, match_threshold=0.35, match_count=2)
    except Exception:
        logger.exception("Failed to retrieve knowledge base chunks")
        return []


@router.post("/chat", response_model=ChatResponse)
def chat_with_bot(payload: ChatRequest, background_tasks: BackgroundTasks):
    question = payload.message.strip()
    cache_key = " ".join(question.lower().split())

    conversation_id = payload.conversation_id
    history: list[dict] = []
    sources: list = []
    has_existing = False
    existing_number = None
    ai_message_id = str(uuid4())

    if conversation_id:
        # Existing conversation: parallelize history, ticket check, RAG, and user message insert
        user_msg_id = str(uuid4())

        def _fetch_history():
            for attempt in range(2):
                try:
                    res = (
                        get_supabase()
                        .table("messages")
                        .select("id, sender, content")
                        .eq("conversation_id", conversation_id)
                        .order("created_at", desc=True)
                        .limit(6)
                        .execute()
                    )
                    return res.data or []
                except httpx.TransportError:
                    if attempt == 1:
                        raise
                    logger.warning(
                        "Transient transport error fetching history for %s; retrying once",
                        conversation_id,
                    )

        def _check_ticket():
            for attempt in range(2):
                try:
                    res = (
                        get_supabase()
                        .table("tickets")
                        .select("ticket_number")
                        .eq("conversation_id", conversation_id)
                        .execute()
                    )
                    return res.data or []
                except httpx.TransportError:
                    if attempt == 1:
                        raise
                    logger.warning(
                        "Transient transport error checking ticket for %s; retrying once",
                        conversation_id,
                    )

        with ThreadPoolExecutor(max_workers=4) as pool:
            history_future = pool.submit(_fetch_history)
            ticket_future = pool.submit(_check_ticket)
            rag_future = pool.submit(_safe_retrieve_chunks, question)
            pool.submit(
                _persist_message,
                conversation_id,
                "customer",
                question,
                False,
                None,
                user_msg_id,
            )

            raw_history = history_future.result()
            ticket_data = ticket_future.result()
            sources = rag_future.result()

        history = [
            {"sender": m["sender"], "content": m["content"]}
            for m in reversed(raw_history)
            if m.get("id") != user_msg_id
        ]
        has_existing = bool(ticket_data)
        existing_number = ticket_data[0]["ticket_number"] if has_existing else None

        cached = _FIRST_TURN_CACHE.get(cache_key) if not history else None
        if cached is not None:
            ai_output, sources = cached
        else:
            ai_output = generate_support_reply(question, sources, history)
            if not history and not ai_output.needs_human and sources:
                if len(_FIRST_TURN_CACHE) > 64:
                    _FIRST_TURN_CACHE.clear()
                _FIRST_TURN_CACHE[cache_key] = (ai_output, sources)

        serialized_sources = [s.model_dump() for s in sources]
        background_tasks.add_task(
            _persist_message,
            conversation_id,
            "ai",
            ai_output.reply,
            ai_output.needs_human,
            serialized_sources,
            ai_message_id,
        )
    else:
        # Brand-new conversation: check first-turn FAQ cache before RAG/LLM
        cached = _FIRST_TURN_CACHE.get(cache_key)
        if cached is not None:
            conv_res = get_supabase().table("conversations").insert({"status": "active"}).execute()
            conversation_id = conv_res.data[0]["id"]
            ai_output, sources = cached
        else:
            def _create_conversation():
                res = get_supabase().table("conversations").insert({"status": "active"}).execute()
                return res.data[0]["id"]

            with ThreadPoolExecutor(max_workers=2) as pool:
                conv_future = pool.submit(_create_conversation)
                rag_future = pool.submit(_safe_retrieve_chunks, question)
                conversation_id = conv_future.result()
                sources = rag_future.result()

            ai_output = generate_support_reply(question, sources, history)
            if not ai_output.needs_human and sources:
                if len(_FIRST_TURN_CACHE) > 64:
                    _FIRST_TURN_CACHE.clear()
                _FIRST_TURN_CACHE[cache_key] = (ai_output, sources)

        serialized_sources = [s.model_dump() for s in sources]
        background_tasks.add_task(
            _persist_new_turn,
            conversation_id,
            question,
            ai_output.reply,
            ai_output.needs_human,
            serialized_sources,
            ai_message_id,
        )

    return ChatResponse(
        conversation_id=conversation_id,
        message_id=ai_message_id,
        reply=ai_output.reply,
        needs_human=ai_output.needs_human,
        escalation_reason=ai_output.escalation_reason,
        sources=sources,
        has_existing_ticket=has_existing,
        existing_ticket_number=existing_number,
        follow_up_questions=[q.strip() for q in (ai_output.follow_up_questions or []) if q.strip()][:3],
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: str):
    supabase = get_supabase()
    conv_res = supabase.table("conversations").select("*").eq("id", conversation_id).execute()
    if not conv_res.data:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    conv = conv_res.data[0]

    msg_res = (
        supabase.table("messages")
        .select("id, sender, content, needs_human, sources, created_at")
        .eq("conversation_id", conversation_id)
        .order("created_at", desc=False)
        .execute()
    )
    messages = [MessageItem(**m) for m in (msg_res.data or [])]

    return ConversationDetail(
        id=conv["id"],
        customer_name=conv.get("customer_name"),
        customer_email=conv.get("customer_email"),
        status=conv["status"],
        created_at=conv["created_at"],
        messages=messages,
    )
