"""Seed realistic NexaCore IT PRO demo tickets into Supabase (easy to clear anytime).

Usage:
    cd backend
    .venv\\Scripts\\python.exe scripts\\seed_demo_tickets.py          # Insert demo tickets
    .venv\\Scripts\\python.exe scripts\\seed_demo_tickets.py --clear  # Remove demo tickets
"""
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.database import get_supabase  # noqa: E402

DEMO_TICKETS = [
    {
        "ticket_number": "DEMO-101",
        "customer_name": "Dr. Amina Al-Mansoori",
        "customer_email": "amina.mansoori@gulfcare-demo.example",
        "subject": "Hospital Patient Access Voice AI Pilot",
        "category": "Technical",
        "priority": "High",
        "status": "In Progress",
        "assigned_to": "Naveen Kumar",
        "ai_summary": (
            "• Multi-specialty clinic (Dubai) wants 24/7 Arabic + English Voice & WhatsApp booking.\n"
            "• Needs insurance eligibility checks integrated before scheduling.\n"
            "• Requested a 30-day pilot scoping call."
        ),
        "internal_notes": "Shared Hospitals & Clinics AI Automation brief; awaiting sample call transcripts.",
        "days_ago": 3,
        "messages": [
            ("customer", "What AI solutions do you offer for Hospitals & Multi-specialty Clinics?"),
            ("ai", "We offer 4 signature AI solutions including our Patient Access Agent (Voice AI) for 24/7 calls & WhatsApp booking, plus insurance eligibility checks."),
            ("customer", "Great — we want to run a 30-day pilot in Arabic and English. Please connect me with your team."),
        ],
    },
    {
        "ticket_number": "DEMO-102",
        "customer_name": "Karthik Subramanian",
        "customer_email": "karthik@finsecure-demo.example",
        "subject": "Banking Compliance & Document Intelligence Inquiry",
        "category": "Account",
        "priority": "Critical",
        "status": "Open",
        "assigned_to": None,
        "ai_summary": (
            "• Regional financial institution requires on-prem / private cloud deployment.\n"
            "• Needs automated KYC document checks with full audit trail & human-in-the-loop.\n"
            "• Flagged as urgent security & compliance review."
        ),
        "internal_notes": "Prioritize security architecture call.",
        "days_ago": 1,
        "messages": [
            ("customer", "Can NexaCore deploy AI workflows on-premise with full audit trail for banking compliance?"),
            ("ai", "Yes — our Automation Stack includes human-in-the-loop guardrails, full audit trails, and your choice of cloud, private cloud, or on-premise hosting."),
            ("customer", "This is urgent for our compliance review this week. Please escalate to a senior architect."),
        ],
    },
    {
        "ticket_number": "DEMO-103",
        "customer_name": "Priya Nair",
        "customer_email": "priya@skyline-realty-demo.example",
        "subject": "Real Estate Lead Qualification Agent Setup",
        "category": "Feature Request",
        "priority": "Medium",
        "status": "Resolved",
        "assigned_to": "Naveen Kumar",
        "ai_summary": (
            "• Real estate developer wants automated WhatsApp lead qualification across 2 Dubai projects.\n"
            "• Asked about connecting Calendly for site-visit booking.\n"
            "• Confirmed 4-week pilot timeline."
        ),
        "internal_notes": "Proposal & pilot checklist emailed to client.",
        "days_ago": 4,
        "messages": [
            ("customer", "How does the 30-day pilot work for Real Estate Developers?"),
            ("ai", "Week 1 maps lead sources and qualification rules; Week 2 configures the agent in Arabic/English; Week 3 runs in parallel; Week 4 goes live and reviews KPIs."),
            ("customer", "Can we connect this with Calendly and open a ticket for pricing?"),
        ],
    },
    {
        "ticket_number": "DEMO-104",
        "customer_name": "Omar Hassan",
        "customer_email": "omar@apexfreight-demo.example",
        "subject": "Invoice & Shipment Automation Billing Question",
        "category": "Billing",
        "priority": "High",
        "status": "Open",
        "assigned_to": None,
        "ai_summary": (
            "• Logistics & freight company asked about pricing for Document Intelligence on customs invoices.\n"
            "• Requested a formal quote covering 3 branch offices.\n"
            "• Escalated to sales/billing team."
        ),
        "internal_notes": "",
        "days_ago": 2,
        "messages": [
            ("customer", "How do you automate Logistics & Freight Forwarding invoices and customs documents?"),
            ("ai", "Our Document Intelligence and Agentic Workflow capabilities automate shipment paperwork, invoice capture, and exception routing."),
            ("customer", "We need a formal billing quote for 3 branch offices."),
        ],
    },
    {
        "ticket_number": "DEMO-105",
        "customer_name": "Sneha Menon",
        "customer_email": "sneha@educore-demo.example",
        "subject": "General Inquiry: AI Automation Atlas Overview",
        "category": "General",
        "priority": "Low",
        "status": "Closed",
        "assigned_to": "Support Team",
        "ai_summary": (
            "• Asked for an overview of NexaCore's 6 core AI capabilities and supported languages.\n"
            "• Requested a follow-up call next month for university admissions automation."
        ),
        "internal_notes": "Sent overview brochure; follow-up scheduled.",
        "days_ago": 5,
        "messages": [
            ("customer", "What languages do your AI assistants support?"),
            ("ai", "Automations are configured around the client, including Arabic, English, Hindi, and more in your brand voice."),
            ("customer", "Thanks! Please send a follow-up ticket so we can chat next month."),
        ],
    },
]


def clear_demo(sb):
    demo_rows = sb.table("tickets").select("id, conversation_id, ticket_number").like("ticket_number", "DEMO-%").execute().data or []
    for row in demo_rows:
        sb.table("conversations").delete().eq("id", row["conversation_id"]).execute()
    print(f"Cleared {len(demo_rows)} DEMO tickets.")


def seed_demo(sb):
    clear_demo(sb)
    now = datetime.now(timezone.utc)
    for item in DEMO_TICKETS:
        ts = (now - timedelta(days=item["days_ago"])).isoformat()
        conv = (
            sb.table("conversations")
            .insert(
                {
                    "customer_name": item["customer_name"],
                    "customer_email": item["customer_email"],
                    "status": "escalated",
                    "created_at": ts,
                    "updated_at": ts,
                }
            )
            .execute()
            .data[0]
        )
        msg_rows = [
            {
                "conversation_id": conv["id"],
                "sender": sender,
                "content": content,
                "needs_human": idx == len(item["messages"]) - 1,
                "created_at": ts,
            }
            for idx, (sender, content) in enumerate(item["messages"])
        ]
        sb.table("messages").insert(msg_rows).execute()
        sb.table("tickets").insert(
            {
                "ticket_number": item["ticket_number"],
                "conversation_id": conv["id"],
                "customer_name": item["customer_name"],
                "customer_email": item["customer_email"],
                "subject": item["subject"],
                "category": item["category"],
                "priority": item["priority"],
                "status": item["status"],
                "ai_summary": item["ai_summary"],
                "assigned_to": item["assigned_to"],
                "internal_notes": item["internal_notes"] or None,
                "notification_sent": True,
                "created_at": ts,
                "updated_at": ts,
            }
        ).execute()
        print(f"Seeded {item['ticket_number']} ({item['priority']} · {item['status']}) — {item['subject']}")


if __name__ == "__main__":
    supabase = get_supabase()
    if "--clear" in sys.argv:
        clear_demo(supabase)
    else:
        seed_demo(supabase)
