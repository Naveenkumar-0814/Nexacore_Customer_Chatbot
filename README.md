# AI-Powered Customer Support Chatbot & Ticket Management System

A reusable, full-stack template for an AI customer support platform featuring **RAG knowledge-base chat**, **automatic human escalation**, **AI ticket classification & summarization**, **n8n email notifications**, and a **protected staff analytics dashboard**.

## Architecture

| Layer | Stack |
|---|---|
| **Frontend** | React (Vite) + Tailwind CSS + Lucide React + Recharts + axios |
| **Backend** | FastAPI (Python 3.11) + Pydantic + `pypdf` |
| **Database, Vectors & Auth** | Supabase (PostgreSQL + `pgvector` + Supabase Auth) |
| **Embeddings** | HuggingFace Inference API (`BAAI/bge-small-en-v1.5`, 384-dim) |
| **LLM** | Gemini API (`google-genai` SDK, structured JSON output) |
| **Email Automation** | Hosted n8n Webhook *(future option: Resend)* |
| **Deployment** | Vercel (Frontend) + Render (Backend Docker) + Supabase (DB) |

## Project Structure

```text
├── backend/                # FastAPI API, RAG, Gemini, HF embeddings, n8n webhook, Dockerfile
├── frontend/               # React + Vite chatbot widget & staff dashboard
├── supabase/schema.sql     # PostgreSQL + pgvector tables & match_documents RPC
├── sample_docs/            # Sample company FAQ & policy markdown files for quick testing
├── n8n/                    # Importable n8n workflow JSON (customer + staff Gmail alerts)
└── implementation_plan.md  # Detailed architecture & requirement mapping
```

## Quick Start

### 1. Supabase Setup
1. Create a new Supabase project.
2. Open the **SQL Editor** and run [supabase/schema.sql](supabase/schema.sql).
3. Go to **Authentication → Users** and create at least one staff account for dashboard login.
4. Copy your **Project URL**, **anon key**, **service_role key**, and **JWT Secret** (Settings → API).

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
3. Activate the workflow and paste the production webhook URL into `N8N_WEBHOOK_URL` in `backend/.env`.

### 5. Load Sample Knowledge Base
Log in to `/dashboard`, open the **Knowledge Base** tab, and upload the files from `sample_docs/` (`acme_cloud_faq.md`, `refund_and_sla_policy.md`).

## Deployment
- **Backend (Render):** Deploy `backend/` as a Docker Web Service using `backend/Dockerfile` and set all variables from `backend/.env.example`.
- **Frontend (Vercel):** Set root directory to `frontend`, build command `npm run build`, output `dist`, and set variables from `frontend/.env.example`.
- Update `CORS_ORIGINS` and `DASHBOARD_URL` in Render to match your live Vercel URL.
