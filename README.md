# AI-Powered Customer Support Chatbot & Ticket Management System

A reusable, full-stack template for an AI customer support platform featuring **RAG knowledge-base chat**, **automatic human escalation**, **AI ticket classification & summarization**, **n8n email notifications**, and a **protected staff analytics dashboard**.

## Architecture

| Layer | Stack |
|---|---|
| **Frontend** | React (Vite) + Tailwind CSS + Lucide React + Recharts + axios |
| **Backend** | FastAPI (Python 3.11) + Pydantic + `pypdf` |
| **Database, Vectors & Auth** | Supabase (PostgreSQL + `pgvector` + Supabase Auth) |
| **Embeddings** | Gemini API (`gemini-embedding-001`, 384-dim) |
| **LLM** | Gemini API (`gemini-3.5-flash-lite` + `gemini-3.5-flash` fallback, structured JSON output) |
| **Email Automation** | Hosted n8n Webhook *(future option: Resend)* |
| **Deployment** | Vercel (Frontend) + Render (Backend Docker) + Supabase (DB) |

## Project Structure

```text
├── backend/                # FastAPI API, RAG, Gemini chat + embeddings, n8n webhook, Dockerfile
├── frontend/               # React + Vite chatbot widget, API proxy & staff dashboard
├── supabase/schema.sql     # PostgreSQL + pgvector (HNSW) tables & match_documents RPC
├── sample_docs/            # Sample company FAQ & policy markdown files for quick testing
├── n8n/                    # Importable n8n workflow JSON (customer + staff Gmail alerts)
└── implementation_plan.md  # Detailed architecture & requirement mapping
```

## Quick Start

### 1. Supabase Setup
1. Create a new Supabase project.
2. Open the **SQL Editor** and run [supabase/schema.sql](supabase/schema.sql).
3. Go to **Authentication → Users** and create at least one staff account for dashboard login.
4. Copy your **Project URL** (`https://<ref>.supabase.co`, without `/rest/v1/`), **Publishable / anon key**, and **Secret / service_role key** (Settings → API Keys).
   - Auth tokens are verified via Supabase `auth.get_user()`, supporting both legacy HS256 and modern ES256 signing keys.

### 2. Backend Setup (FastAPI)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows (or source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
copy .env.example .env      # Fill in Supabase, Gemini, HF, and n8n values
uvicorn app.main:app --reload --port 8000
```
- Interactive Swagger docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

### 3. Frontend Setup (React + Vite)
```bash
cd frontend
npm install
copy .env.example .env      # Set VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm run dev
```
- Chatbot UI: `http://localhost:5173/`
- Staff Login: `http://localhost:5173/login`
- Dashboard: `http://localhost:5173/dashboard`

### 4. n8n Email Automation
1. Import [n8n/ticket_notification_workflow.json](n8n/ticket_notification_workflow.json) into your hosted n8n instance.
2. Connect your Gmail/SMTP credentials to both email nodes and update the staff recipient email address.
3. Activate (**Publish**) the workflow and copy the **Production URL** (uses `/webhook/`, not `/webhook-test/`) into `N8N_WEBHOOK_URL` in `backend/.env`.

### 5. Load Sample Knowledge Base
Log in to `/dashboard`, open the **Knowledge Base** tab, and upload the files from `sample_docs/` (`acme_cloud_faq.md`, `refund_and_sla_policy.md`).

## Deployment
- **Backend (Render):** Deploy `backend/` as a Docker Web Service using `backend/Dockerfile` and set all variables from `backend/.env.example`.
- **Frontend (Vercel):** Set root directory to `frontend`, build command `npm run build`, output `dist`, and set variables from `frontend/.env.example`.
- Update `CORS_ORIGINS` and `DASHBOARD_URL` in Render to match your live Vercel URL.
