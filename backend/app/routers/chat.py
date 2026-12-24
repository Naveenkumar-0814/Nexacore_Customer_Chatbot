from fastapi import APIRouter, HTTPException
from app.database import get_supabase
from app.schemas import ChatRequest, ChatResponse, ConversationDetail, MessageItem
from app.services.llm_service import generate_support_reply
from app.services.rag_service import retrieve_relevant_chunks

router = APIRouter(prefix="/api", tags=["Chat"])

# Lightweight in-memory cache for repeated first-turn FAQ questions (e.g., quick-prompt chips)
_FIRST_TURN_CACHE: dict[str, tuple[object, list]] = {}


@router.post("/chat", response_model=ChatResponse)
def chat_with_bot(payload: ChatRequest):
    supabase = get_supabase()
    question = payload.message.strip()

    # 1. Reuse existing conversation or create a new one
    conversation_id = payload.conversation_id
    history: list[dict] = []
    if conversation_id:
        history_res = (
            supabase.table("messages")
            .select("sender, content")
            .eq("conversation_id", conversation_id)
            .order("created_at", desc=False)
            .execute()
        )
        history = history_res.data or []
    else:
        conv_res = supabase.table("conversations").insert({"status": "active"}).execute()
        conversation_id = conv_res.data[0]["id"]

    # 2. Persist customer message
    supabase.table("messages").insert(
        {
            "conversation_id": conversation_id,
            "sender": "customer",
            "content": question,
            "needs_human": False,
        }
    ).execute()

    # 3. Fast cache lookup for repeated first-turn FAQ questions
    cache_key = " ".join(question.lower().split())
    cached = _FIRST_TURN_CACHE.get(cache_key) if not history else None
    if cached is not None:
        ai_output, sources = cached
    else:
        # Retrieve top 2 most relevant knowledge base chunks (cuts prompt size ~65% for faster replies)
        try:
            sources = retrieve_relevant_chunks(question, match_threshold=0.35, match_count=2)
        except Exception:
            sources = []

        ai_output = generate_support_reply(question, sources, history)
        if not history and not ai_output.needs_human and sources:
            if len(_FIRST_TURN_CACHE) > 64:
                _FIRST_TURN_CACHE.clear()
            _FIRST_TURN_CACHE[cache_key] = (ai_output, sources)

    # 4. Persist AI message
    serialized_sources = [s.model_dump() for s in sources]
    ai_msg_res = (
        supabase.table("messages")
        .insert(
            {
                "conversation_id": conversation_id,
                "sender": "ai",
                "content": ai_output.reply,
                "needs_human": ai_output.needs_human,
                "sources": serialized_sources,
            }
        )
        .execute()
    )
    ai_msg = ai_msg_res.data[0]

    # 5. Check existing ticket only for ongoing conversations (a brand-new chat never has a ticket yet)
    has_existing = False
    existing_number = None
    if history:
        existing_ticket = (
            supabase.table("tickets")
            .select("ticket_number")
            .eq("conversation_id", conversation_id)
            .execute()
        )
        has_existing = bool(existing_ticket.data)
        existing_number = existing_ticket.data[0]["ticket_number"] if has_existing else None

    return ChatResponse(
        conversation_id=conversation_id,
        message_id=ai_msg["id"],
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
