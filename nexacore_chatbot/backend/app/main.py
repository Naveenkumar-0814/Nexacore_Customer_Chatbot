from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.routers import chat, knowledge_base, tickets

settings = get_settings()

app = FastAPI(
    title="AI Customer Support & Ticket Management API",
    description="RAG-powered chatbot with Gemini structured outputs, HuggingFace embeddings, Supabase pgvector, and n8n ticket webhooks.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)
app.include_router(tickets.router)
app.include_router(knowledge_base.router)


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "ai-customer-support-api"}
