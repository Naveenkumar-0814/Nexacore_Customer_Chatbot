from collections import Counter
from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from app.auth import require_staff_auth
from app.database import get_supabase
from app.schemas import (
    AnalyticsSummary,
    CountItem,
    DailyVolumeItem,
    MessageItem,
    TicketCreateRequest,
    TicketDetailResponse,
    TicketResponse,
    TicketUpdateRequest,
)
from app.services.llm_service import generate_ticket_metadata
from app.services.webhook_service import send_ticket_webhook

router = APIRouter(prefix="/api", tags=["Tickets & Analytics"])


def _next_ticket_number(supabase) -> str:
    """Generate a friendly sequential-style ticket number (e.g. SUP-1001)."""
    count_res = supabase.table("tickets").select("id", count="exact").execute()
    current_count = count_res.count or 0
    return f"SUP-{1001 + current_count}"


@router.post("/tickets", response_model=TicketResponse)
def create_ticket(payload: TicketCreateRequest, background_tasks: BackgroundTasks):
    supabase = get_supabase()

    # 1. Verify conversation exists
    conv_res = supabase.table("conversations").select("*").eq("id", payload.conversation_id).execute()
    if not conv_res.data:
        raise HTTPException(status_code=404, detail="Conversation not found.")

    # 2. Prevent duplicate tickets for the same conversation
    existing = (
        supabase.table("tickets")
        .select("*")
        .eq("conversation_id", payload.conversation_id)
        .execute()
    )
    if existing.data:
        return TicketResponse(**existing.data[0])

    # 3. Fetch full conversation messages for AI classification & summary
    msg_res = (
        supabase.table("messages")
        .select("sender, content")
        .eq("conversation_id", payload.conversation_id)
        .order("created_at", desc=False)
        .execute()
    )
    history = msg_res.data or []
    metadata = generate_ticket_metadata(history)
    ai_summary = "\n".join(f"• {bullet.lstrip('•- ').strip()}" for bullet in metadata.summary_bullets)

    # 4. Update conversation with customer contact info & escalated status
    now_iso = datetime.now(timezone.utc).isoformat()
    supabase.table("conversations").update(
        {
            "customer_name": payload.customer_name.strip(),
            "customer_email": str(payload.customer_email).lower(),
            "status": "escalated",
            "updated_at": now_iso,
        }
    ).eq("id", payload.conversation_id).execute()

    # 5. Insert ticket
    ticket_number = _next_ticket_number(supabase)
    insert_res = (
        supabase.table("tickets")
        .insert(
            {
                "ticket_number": ticket_number,
                "conversation_id": payload.conversation_id,
                "customer_name": payload.customer_name.strip(),
                "customer_email": str(payload.customer_email).lower(),
                "subject": metadata.subject,
                "category": metadata.category,
                "priority": metadata.priority,
                "status": "Open",
                "ai_summary": ai_summary,
                "notification_sent": False,
            }
        )
        .execute()
    )
    ticket = insert_res.data[0]

    # 6. Trigger hosted n8n webhook asynchronously so response returns instantly
    background_tasks.add_task(send_ticket_webhook, ticket)

    return TicketResponse(**ticket)


@router.get("/tickets", response_model=list[TicketResponse])
def list_tickets(
    status: str | None = Query(default=None),
    priority: str | None = Query(default=None),
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    _staff: dict = Depends(require_staff_auth),
):
    supabase = get_supabase()
    query = supabase.table("tickets").select("*").order("created_at", desc=True)

    if status:
        query = query.eq("status", status)
    if priority:
        query = query.eq("priority", priority)
    if category:
        query = query.eq("category", category)

    res = query.execute()
    rows = res.data or []

    if search:
        term = search.strip().lower()
        rows = [
            row
            for row in rows
            if term in row.get("ticket_number", "").lower()
            or term in row.get("customer_name", "").lower()
            or term in row.get("customer_email", "").lower()
            or term in row.get("subject", "").lower()
        ]

    return [TicketResponse(**row) for row in rows]


@router.get("/tickets/{ticket_id}", response_model=TicketDetailResponse)
def get_ticket_detail(ticket_id: str, _staff: dict = Depends(require_staff_auth)):
    supabase = get_supabase()
    ticket_res = supabase.table("tickets").select("*").eq("id", ticket_id).execute()
    if not ticket_res.data:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    ticket = ticket_res.data[0]

    msg_res = (
        supabase.table("messages")
        .select("id, sender, content, needs_human, sources, created_at")
        .eq("conversation_id", ticket["conversation_id"])
        .order("created_at", desc=False)
        .execute()
    )
    messages = [MessageItem(**m) for m in (msg_res.data or [])]

    return TicketDetailResponse(**ticket, messages=messages)


@router.patch("/tickets/{ticket_id}", response_model=TicketResponse)
def update_ticket(
    ticket_id: str,
    payload: TicketUpdateRequest,
    _staff: dict = Depends(require_staff_auth),
):
    supabase = get_supabase()
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No update fields provided.")

    updates["updated_at"] = datetime.now(timezone.utc).isoformat()
    res = supabase.table("tickets").update(updates).eq("id", ticket_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return TicketResponse(**res.data[0])


@router.get("/analytics/summary", response_model=AnalyticsSummary)
def get_analytics_summary(_staff: dict = Depends(require_staff_auth)):
    supabase = get_supabase()
    tickets = supabase.table("tickets").select("status, priority, category, created_at").execute().data or []
    conv_res = supabase.table("conversations").select("id", count="exact").execute()
    total_conversations = conv_res.count or 0

    status_counts = Counter(t["status"] for t in tickets)
    priority_counts = Counter(t["priority"] for t in tickets)
    category_counts = Counter(t["category"] for t in tickets)
    day_counts = Counter(t["created_at"][:10] for t in tickets if t.get("created_at"))

    total_tickets = len(tickets)
    escalation_rate = round((total_tickets / total_conversations) * 100, 1) if total_conversations else 0.0

    status_order = ["Open", "In Progress", "Resolved", "Closed"]
    priority_order = ["Low", "Medium", "High", "Critical"]

    return AnalyticsSummary(
        total_tickets=total_tickets,
        open_tickets=status_counts.get("Open", 0),
        in_progress_tickets=status_counts.get("In Progress", 0),
        resolved_tickets=status_counts.get("Resolved", 0) + status_counts.get("Closed", 0),
        critical_or_high=priority_counts.get("Critical", 0) + priority_counts.get("High", 0),
        total_conversations=total_conversations,
        escalation_rate=escalation_rate,
        by_status=[CountItem(name=s, count=status_counts.get(s, 0)) for s in status_order],
        by_priority=[CountItem(name=p, count=priority_counts.get(p, 0)) for p in priority_order],
        by_category=[CountItem(name=c, count=n) for c, n in category_counts.most_common()],
        daily_volume=[DailyVolumeItem(date=d, count=c) for d, c in sorted(day_counts.items())[-14:]],
    )
