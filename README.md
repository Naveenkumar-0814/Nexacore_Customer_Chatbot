# AI-Powered Customer Support Chatbot & Ticket Management System

This repository contains two standalone AI-powered customer support chatbot and ticket management applications under one parent folder, sharing the same FastAPI + React + Supabase `pgvector` + Groq/Gemini/Ollama + n8n architecture.

## Structure

```text
AI-Powered Customer Support Chatbot & Ticket Management System/
├── nexacore_chatbot/          # NexaCore IT PRO (https://nexacoreit.in/)
│   ├── backend/               # FastAPI API (default port 8000)
│   ├── frontend/              # React 18 + Vite + Tailwind (default port 5173)
│   ├── embed/                 # Drop-in NexaCoreChatWidget.tsx
│   ├── n8n/                   # Ticket email notification workflow
│   ├── sample_docs/           # Knowledge base documents
│   ├── supabase/schema.sql    # PostgreSQL + pgvector HNSW schema
│   └── docker-compose.yml     # Hostinger VPS deployment (port 8000)
│
├── true_tech_chatbot/         # TrueTechs LLC (https://truetecs.in/)
│   ├── backend/               # FastAPI API (default port 8001)
│   ├── frontend/              # React 18 + Vite + Tailwind (default port 5174)
│   ├── embed/                 # Drop-in TrueTechsChatWidget.tsx
│   ├── n8n/                   # TrueTechs ticket email workflow
│   ├── sample_docs/           # TrueTechs company info & AI Automation Atlas PDF
│   ├── supabase/schema.sql    # PostgreSQL + pgvector HNSW schema
│   └── docker-compose.yml     # Deployment (port 8001)
│
└── PROJECT_REPORT.docx        # Project report document
```

## Quick Start

### 1. NexaCore Chatbot (`nexacore_chatbot/`)
- **Backend (`:8000`):** `cd nexacore_chatbot/backend && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000`
- **Frontend (`:5173`):** `cd nexacore_chatbot/frontend && node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173`

### 2. TrueTechs Chatbot (`true_tech_chatbot/`)
1. Copy `backend/.env.example` → `backend/.env` and `frontend/.env.example` → `frontend/.env`, then fill in your TrueTechs Supabase, Groq/Gemini, and n8n credentials.
2. Run `supabase/schema.sql` in your TrueTechs Supabase project.
3. Index the knowledge base:
   ```powershell
   cd true_tech_chatbot/backend
   python -m venv .venv
   .venv\Scripts\pip.exe install -r requirements.txt
   .venv\Scripts\python.exe scripts\ingest_truetechs_atlas.py
   ```
4. **Backend (`:8001`):** `.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001`
5. **Frontend (`:5174`):** `cd true_tech_chatbot/frontend && npm install && node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5174`
6. **Embed on `truetecs.in`:** Copy `embed/TrueTechsChatWidget.tsx` and `frontend/public/truetechs-bot.{png,jpg}` into the website repository. The widget defaults to `bottom-[138px] right-[22px]` so it sits cleanly above the WhatsApp button and scroll-to-top control.

## Note on Windows Paths with `&`
Because the parent folder name contains `&`, `npm run dev` / `npm run build` may fail inside `cmd.exe`. Use `node node_modules/vite/bin/vite.js` (or `node node_modules/vite/bin/vite.js build`) directly.
