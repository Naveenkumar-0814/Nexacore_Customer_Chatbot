import logging
import httpx
from app.config import get_settings
from app.database import get_supabase

logger = logging.getLogger(__name__)


def send_ticket_webhook(ticket: dict) -> None:
    """POST newly created ticket payload to hosted n8n webhook (called in BackgroundTasks)."""
    settings = get_settings()
    if not settings.n8n_webhook_url:
        logger.info("N8N_WEBHOOK_URL not configured; skipping webhook for %s", ticket["ticket_number"])
        return

    payload = {
        "event": "ticket_created",
        "ticket_id": ticket["id"],
        "ticket_number": ticket["ticket_number"],
        "customer_name": ticket["customer_name"],
        "customer_email": ticket["customer_email"],
        "subject": ticket["subject"],
        "category": ticket["category"],
        "priority": ticket["priority"],
        "status": ticket["status"],
        "ai_summary": ticket["ai_summary"],
        "created_at": ticket["created_at"],
        "dashboard_url": settings.dashboard_url,
    }

    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.post(settings.n8n_webhook_url, json=payload)
            response.raise_for_status()
        get_supabase().table("tickets").update({"notification_sent": True}).eq("id", ticket["id"]).execute()
        logger.info("n8n webhook delivered for ticket %s", ticket["ticket_number"])
    except Exception as exc:
        logger.error("Failed to send n8n webhook for ticket %s: %s", ticket["ticket_number"], exc)
