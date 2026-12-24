from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field

TicketCategory = Literal[
    "Billing",
    "Technical",
    "Account",
    "Orders",
    "Feature Request",
    "General",
]
TicketPriority = Literal["Low", "Medium", "High", "Critical"]
TicketStatus = Literal["Open", "In Progress", "Resolved", "Closed"]


# --- Structured LLM outputs ---

class ChatModelOutput(BaseModel):
    reply: str = Field(..., description="Helpful, concise answer grounded strictly in provided context.")
    needs_human: bool = Field(
        ...,
        description="True when the issue cannot be solved from context or requires human intervention.",
    )
    escalation_reason: Optional[str] = Field(
        default=None,
        description="Short reason why a human agent is recommended, or null.",
    )
    follow_up_questions: list[str] = Field(
        default_factory=list,
        description="2 to 3 short, helpful follow-up questions (max 9 words each) related to this topic.",
    )


class TicketMetadataOutput(BaseModel):
    subject: str = Field(..., description="Short ticket subject line (max 10 words).")
    category: TicketCategory
    priority: TicketPriority
    summary_bullets: list[str] = Field(
        ...,
        description="2 to 3 concise bullet points summarizing the customer's issue.",
    )


# --- Chat API ---

class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=2000)


class SourceChunk(BaseModel):
    document_id: str
    content: str
    similarity: float


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    reply: str
    needs_human: bool
    escalation_reason: Optional[str] = None
    sources: list[SourceChunk] = []
    has_existing_ticket: bool = False
    existing_ticket_number: Optional[str] = None
    follow_up_questions: list[str] = []


class MessageItem(BaseModel):
    id: str
    sender: Literal["customer", "ai", "agent"]
    content: str
    needs_human: bool = False
    sources: list[SourceChunk] = []
    created_at: datetime


class ConversationDetail(BaseModel):
    id: str
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    status: str
    created_at: datetime
    messages: list[MessageItem] = []


# --- Ticket API ---

class TicketCreateRequest(BaseModel):
    conversation_id: str
    customer_name: str = Field(..., min_length=1, max_length=120)
    customer_email: EmailStr


class TicketUpdateRequest(BaseModel):
    status: Optional[TicketStatus] = None
    priority: Optional[TicketPriority] = None
    category: Optional[TicketCategory] = None
    assigned_to: Optional[str] = None
    internal_notes: Optional[str] = None


class TicketResponse(BaseModel):
    id: str
    ticket_number: str
    conversation_id: str
    customer_name: str
    customer_email: str
    subject: str
    category: TicketCategory
    priority: TicketPriority
    status: TicketStatus
    ai_summary: str
    assigned_to: Optional[str] = None
    internal_notes: Optional[str] = None
    notification_sent: bool = False
    created_at: datetime
    updated_at: datetime


class TicketDetailResponse(TicketResponse):
    messages: list[MessageItem] = []


# --- Knowledge Base API ---

class DocumentItem(BaseModel):
    id: str
    title: str
    file_name: str
    file_type: str
    chunk_count: int
    created_at: datetime


# --- Analytics API ---

class CountItem(BaseModel):
    name: str
    count: int


class DailyVolumeItem(BaseModel):
    date: str
    count: int


class AnalyticsSummary(BaseModel):
    total_tickets: int
    open_tickets: int
    in_progress_tickets: int
    resolved_tickets: int
    critical_or_high: int
    total_conversations: int
    escalation_rate: float
    by_status: list[CountItem]
    by_priority: list[CountItem]
    by_category: list[CountItem]
    daily_volume: list[DailyVolumeItem]
