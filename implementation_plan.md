# Implementation Plan: AI-Powered Customer Support Chatbot & Ticket Management System

**Owner:** Naveen Kumar  
**Duration:** 7 Days  
**Goal:** End-to-end AI customer support web app that answers natural-language questions from a company knowledge base (RAG), detects when human support is required, automatically creates and classifies support tickets with AI summaries, triggers email notifications via n8n, and provides a staff dashboard with analytics.

---

## 1. Finalized Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React (Vite) + Tailwind CSS + shadcn/ui + Lucide React + Recharts | Customer chatbot widget & internal support dashboard |
| **HTTP Client** | `axios` | Frontend API communication with FastAPI |
| **Backend** | FastAPI (Python) + Pydantic + `pypdf` | Chat/RAG endpoints, document ingestion, ticket CRUD, webhooks |
| **Database, Vectors & Auth** | Supabase (PostgreSQL + `pgvector` + Supabase Auth) | Knowledge base chunks, chats, tickets, staff login |
| **Embeddings** | HuggingFace Inference API (`BAAI/bge-small-en-v1.5`, 384-dim) | Free, open-source embeddings with zero local PyTorch RAM |
| **LLM** | Gemini API (`google-genai` SDK) | RAG responses, escalation detection, ticket classification & summaries |
| **Email Automation** | Hosted n8n Webhook *(future upgrade: Resend)* | Customer confirmation email + internal staff alert (Gmail/SMTP) |
| **Deployment** | Vercel (Frontend) + Render (Backend Docker) + Supabase (DB) | Free-tier cloud hosting |

---

## 2. System Architecture

```mermaid
flowchart LR
    C["Customer (Web Chat Widget)"] -->|axios| API["FastAPI Backend (Render)"]
    S["Support Staff (Dashboard)"] -->|Supabase Auth + axios| API
    API -->|Embed query / chunks| HF["HF Inference API (bge-small-en-v1.5)"]
    API -->|Structured JSON & RAG| GM["Gemini API (google-genai)"]
    API -->|SQL + pgvector RPC| DB[("Supabase PostgreSQL + pgvector")]
    API -->|BackgroundTask POST| N8N["n8n Webhook (Hosted)"]
    N8N -->|Confirmation Email| CE["Customer Email"]
    N8N -->|Staff Alert Email| SE["Support Team Email"]
```

---

## 3. Requirement Mapping (All 13 Tasks)

| # | Task | Implementation |
|---|---|---|
| 1 | Website-based AI chatbot | React floating/embedded chat widget with typing & cold-start states |
| 2 | Company FAQs & docs knowledge base | Upload PDF/TXT/MD via dashboard → chunk → HF embed → store in Supabase |
| 3 | Natural language questions | Chat endpoint accepts free-text messages + conversation history |
| 4 | AI responses from company info | `pgvector` cosine similarity search → strict context-grounded Gemini reply |
| 5 | Identify questions needing human support | Gemini structured output returns `needs_human: true/false` + `reason` |
| 6 | Automatically create support tickets | Inline email/name confirmation card on escalation → `POST /api/tickets` (prevents duplicates per conversation) |
| 7 | Categorise tickets by issue type | AI classifies into `Billing`, `Technical`, `Account`, `Orders`, `Feature Request`, `General` |
| 8 | Assign priority | AI assigns `Low`, `Medium`, `High`, or `Critical` |
| 9 | AI conversation summaries | Gemini summarizes conversation into 2–3 concise bullet points for ticket description |
| 10 | Send ticket confirmation emails | n8n webhook sends customer confirmation email with Ticket ID & summary |
| 11 | Notify support staff about new tickets | n8n webhook sends internal staff alert email (with priority & dashboard link) |
| 12 | Support dashboard | Protected by Supabase Auth: ticket table, search/filters, detail drawer, chat transcript, status updates, KB upload tab |
| 13 | Ticket status tracking & reports | Status flow (`Open` → `In Progress` → `Resolved` → `Closed`) + Recharts KPIs & charts |

---

## 4. Database Schema (Supabase PostgreSQL + `pgvector`)

Run in Supabase SQL Editor on Day 1:

```sql
-- 1. Enable pgvector extension
create extension if not exists vector;

-- 2. Knowledge base documents (parent metadata for UI management)
create table documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_name text not null,
  file_type text not null, -- 'pdf' | 'txt' | 'md'
  chunk_count int not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Embedded document chunks (384-dim for BAAI/bge-small-en-v1.5)
create table document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references documents(id) on delete cascade,
  content text not null,
  chunk_index int not null,
  embedding vector(384) not null,
  created_at timestamptz not null default now()
);

-- Vector similarity index
create index on document_chunks using ivfflat (embedding vector_cosine_ops) with (lists = 100);

-- 4. Conversations
create table conversations (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  customer_email text,
  status text not null default 'active', -- 'active' | 'escalated' | 'closed'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Messages
create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender text not null check (sender in ('customer', 'ai', 'agent')),
  content text not null,
  needs_human boolean not null default false,
  sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 6. Support tickets
create table tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text unique not null, -- e.g. SUP-1001
  conversation_id uuid unique not null references conversations(id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  subject text not null,
  category text not null check (category in ('Billing', 'Technical', 'Account', 'Orders', 'Feature Request', 'General')),
  priority text not null check (priority in ('Low', 'Medium', 'High', 'Critical')),
  status text not null default 'Open' check (status in ('Open', 'In Progress', 'Resolved', 'Closed')),
  ai_summary text not null,
  assigned_to text,
  internal_notes text,
  notification_sent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Vector similarity search RPC
create or replace function match_documents (
  query_embedding vector(384),
  match_threshold float default 0.35,
  match_count int default 4
)
returns table (
  id uuid,
  document_id uuid,
  content text,
  similarity float
)
language sql stable
as $$
  select
    dc.id,
    dc.document_id,
    dc.content,
    1 - (dc.embedding <=> query_embedding) as similarity
  from document_chunks dc
  where 1 - (dc.embedding <=> query_embedding) > match_threshold
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;
```

> **Note:** Setting `conversation_id unique` on `tickets` guarantees no duplicate tickets are created for the same chat session.

---

## 5. Planned Folder Structure

```text
AI-Powered Customer Support Chatbot & Ticket Management System/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app, CORS, /health, router registration
│   │   ├── config.py                # Pydantic Settings (.env loading)
│   │   ├── schemas.py               # Request/response & Gemini structured output models
│   │   ├── database.py              # Supabase client singleton
│   │   ├── auth.py                  # Supabase JWT verification dependency for staff routes
│   │   ├── routers/
│   │   │   ├── chat.py              # POST /api/chat, GET /api/conversations/{id}
│   │   │   ├── tickets.py           # POST/GET/PATCH /api/tickets, analytics
│   │   │   └── knowledge_base.py    # POST/GET/DELETE /api/documents
│   │   └── services/
│   │       ├── embedding_service.py # HF Inference API (bge-small-en-v1.5) + retry
│   │       ├── llm_service.py       # Gemini (google-genai) chat & ticket classification
│   │       ├── rag_service.py       # pypdf parsing, chunking, vector search
│   │       └── webhook_service.py   # Async POST to hosted n8n webhook
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js            # axios instance + auth interceptor
│   │   ├── components/
│   │   │   ├── chat/                # ChatWidget, MessageBubble, EscalationCard
│   │   │   ├── dashboard/           # TicketTable, TicketDrawer, AnalyticsCharts, KBUpload
│   │   │   └── ui/                  # shadcn/ui components
│   │   ├── pages/
│   │   │   ├── HomePage.jsx         # Landing page + live chatbot widget
│   │   │   ├── LoginPage.jsx        # Staff login (Supabase Auth)
│   │   │   └── DashboardPage.jsx    # Tickets, Conversations, Reports, Knowledge Base
│   │   ├── lib/supabase.js          # Supabase JS client (Auth only)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── .env.example
├── sample_docs/                     # Sample company FAQ & policy PDF/MD for testing
├── n8n/                             # Exported n8n workflow JSON (for documentation/repo)
├── implementation_plan.md
└── README.md
```

---

## 6. Backend API Endpoints

### Public (Customer Widget)
| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check & Render wake-up ping |
| `POST` | `/api/chat` | Accepts `{ conversation_id?, message }` → RAG + Gemini reply + `needs_human` flag |
| `GET` | `/api/conversations/{id}` | Fetch conversation history (for resuming session) |
| `POST` | `/api/tickets` | Creates ticket from escalated conversation, generates AI classification/summary, triggers n8n webhook in `BackgroundTasks` |

### Protected (Staff Dashboard — Requires Supabase Auth JWT)
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tickets` | List tickets with filters (`status`, `priority`, `category`, `search`) |
| `GET` | `/api/tickets/{id}` | Get ticket details + linked conversation transcript |
| `PATCH` | `/api/tickets/{id}` | Update `status`, `priority`, `assigned_to`, `internal_notes` |
| `GET` | `/api/analytics/summary` | KPIs + breakdowns by status, priority, category, and daily volume |
| `GET` | `/api/documents` | List uploaded knowledge-base documents |
| `POST` | `/api/documents/upload` | Upload PDF/TXT/MD → parse → chunk → embed → save |
| `DELETE` | `/api/documents/{id}` | Delete document and cascade-delete chunks |

---

## 7. Structured LLM Outputs (Gemini `google-genai`)

### Call 1: Chat Reply (`ChatModelOutput`)
```python
class ChatModelOutput(BaseModel):
    reply: str
    needs_human: bool
    escalation_reason: str | None = None
```
- System rule: Answer **only** from retrieved `pgvector` context. If the answer is not in the context, or the user asks for refunds, billing disputes, account changes, outages, or explicitly requests a human agent, set `needs_human = True`.

### Call 2: Ticket Metadata (`TicketMetadataOutput`)
```python
class TicketMetadataOutput(BaseModel):
    subject: str
    category: Literal["Billing", "Technical", "Account", "Orders", "Feature Request", "General"]
    priority: Literal["Low", "Medium", "High", "Critical"]
    summary_bullets: list[str]  # 2-3 concise bullet points
```
- Priority rubric included in prompt:
  - `Critical`: Outage, security/fraud, total inability to access service.
  - `High`: Payment/billing error, major broken feature blocking user.
  - `Medium`: Standard bug or account issue with workaround.
  - `Low`: General inquiry, minor request, feedback.
- Safe fallback dictionary returned if JSON parsing ever fails so ticket creation never crashes.

---

## 8. FastAPI ↔ n8n Webhook Payload

Triggered via FastAPI `BackgroundTasks` with a 10-second timeout:

```json
{
  "event": "ticket_created",
  "ticket_id": "uuid",
  "ticket_number": "SUP-1001",
  "customer_name": "Jane Doe",
  "customer_email": "jane@example.com",
  "subject": "Unable to complete subscription payment",
  "category": "Billing",
  "priority": "High",
  "status": "Open",
  "ai_summary": "• Customer attempted to renew Pro plan twice.\n• Card charge shows pending but account remains inactive.\n• Requested human billing verification.",
  "created_at": "2026-12-22T12:00:00Z",
  "dashboard_url": "https://your-app.vercel.app/dashboard"
}
```

**n8n Workflow (3 nodes):**
1. **Webhook Trigger** (`POST`) — receives JSON payload above.
2. **Gmail / SMTP Node #1** — Confirmation email to `customer_email`.
3. **Gmail / SMTP Node #2** — New ticket alert email to support staff inbox (with priority tag & `dashboard_url`).

---

## 9. Environment Variables

### `backend/.env.example`
```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
HF_API_TOKEN=
HF_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
N8N_WEBHOOK_URL=
CORS_ORIGINS=http://localhost:5173
```

### `frontend/.env.example`
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

---

## 10. Day-by-Day Execution Plan (7 Days)

- **Day 1 — Setup & Database**
  - Create Supabase project, run SQL schema + `pgvector` RPC, create a staff user in Supabase Auth.
  - Initialize `backend/` (FastAPI, Pydantic, `requirements.txt`, `Dockerfile`) and `frontend/` (Vite + React + Tailwind + shadcn/ui + Recharts + axios).
  - Add sample company FAQ/policy docs in `sample_docs/`.

- **Day 2 — Document Ingestion & Embeddings (RAG Core)**
  - Build `embedding_service.py` (HF Inference API + 1 retry) and `rag_service.py` (`pypdf` + chunking ~500 chars with overlap + Supabase insert).
  - Implement `POST /api/documents/upload`, `GET /api/documents`, `DELETE /api/documents/{id}`.
  - Verify similarity search returns relevant chunks for test questions.

- **Day 3 — AI Chat & Escalation Engine**
  - Build `llm_service.py` using `google-genai` with strict Pydantic schemas.
  - Implement `POST /api/chat` and `GET /api/conversations/{id}`.
  - Test both in-KB questions (grounded answers) and out-of-KB / urgent questions (`needs_human: true`).

- **Day 4 — Auto-Ticket Creation & n8n Email Automation**
  - Implement `POST /api/tickets` (duplicate guard, AI classification/priority/summary, `BackgroundTasks` webhook call).
  - Implement protected staff endpoints (`GET/PATCH /api/tickets`, `GET /api/analytics/summary`).
  - Configure hosted n8n workflow and confirm both customer confirmation & staff alert emails arrive.

- **Day 5 — Frontend Customer Chatbot**
  - Build landing page + sleek chat widget (`ChatWidget`, `MessageBubble`, source citations).
  - Build inline `EscalationCard` (collects customer name & email, shows created `ticket_number`).
  - Add `/health` ping on load to wake up Render gracefully.

- **Day 6 — Support Staff Dashboard & Reports**
  - Build Supabase Auth login screen and protected routes.
  - Build Tickets table (search, status/priority/category filters), Ticket Detail drawer (AI summary, full chat transcript, status/notes update).
  - Build Analytics view with Recharts (KPI cards, Tickets by Status, Tickets by Priority, Daily Volume) + Knowledge Base Upload tab.

- **Day 7 — Deployment, Testing & Documentation**
  - Deploy backend Docker container to **Render**, frontend to **Vercel**, verify CORS and env vars.
  - Run full end-to-end demo test (upload doc → ask question → trigger escalation → create ticket → verify both emails → manage ticket & inspect chart).
  - Finalize `README.md`, export n8n workflow JSON to `n8n/`, and double-check Swagger docs at `/docs`.

---

## 11. Definition of Done (Acceptance Checklist)

- [ ] Chatbot answers FAQ/document questions accurately with source context.
- [ ] Chatbot correctly detects issues requiring human support (`needs_human: true`).
- [ ] Escalation creates a single ticket with AI category, priority, and 2–3 bullet summary.
- [ ] Customer receives confirmation email via n8n.
- [ ] Support staff receives new-ticket alert email via n8n.
- [ ] Staff can log in, upload new KB docs, view chats, update ticket statuses, and view Recharts reports.
- [ ] Live deployment works end-to-end on Vercel + Render + Supabase.
- [ ] GitHub repo includes clean `README.md`, `.env.example` files, and exported n8n workflow JSON.
