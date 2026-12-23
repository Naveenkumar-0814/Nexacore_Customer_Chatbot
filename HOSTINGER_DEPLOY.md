# Deploying Backend + Ollama Fallback on Hostinger KVM 2

Your Hostinger **KVM 2** (2 vCPU · 8 GB RAM · 100 GB NVMe) comfortably runs **n8n + FastAPI backend + Ollama (`qwen2.5:3b`)** 24/7 with zero cold starts.

## Architecture on KVM 2
- **Primary AI:** Gemini (`gemini-3.5-flash-lite` → fallback `gemini-3.5-flash`) — fastest (~1s) & highest JSON accuracy.
- **Unlimited Local Fallback:** Ollama (`qwen2.5:3b`) — automatically takes over if Gemini hits a rate limit or `503`.
- **Switch to 100% Local Anytime:** Set `LLM_PRIMARY=ollama` in `backend/.env` and restart.

---

## Step-by-Step Deployment (5 Minutes)

### 1. SSH into Your Hostinger VPS
```bash
ssh root@srv2177315.hstgr.cloud
```

### 2. Clone the Repository & Add Secrets
```bash
git clone https://github.com/Naveenkumar-0814/ai-customer-support-chatbot.git
cd ai-customer-support-chatbot
cp backend/.env.example backend/.env
nano backend/.env
```
Fill in your real `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `N8N_WEBHOOK_URL`, `DASHBOARD_URL`, and `CORS_ORIGINS` (your live Vercel URL).

### 3. Start Backend + Ollama with Docker Compose
```bash
docker compose up -d --build
```

### 4. Pull `qwen2.5:3b` Once (~2 GB Download)
```bash
docker exec -it support-ollama ollama pull qwen2.5:3b
```
*(Optional smaller alternative: `llama3.2:3b`)*

### 5. Verify Both Services
```bash
curl http://localhost:8000/health
docker exec -it support-ollama ollama list
```

### 6. Expose Backend Over HTTPS (Recommended)
Point a subdomain (e.g., `api.yourdomain.com`) to port `8000` using your existing reverse proxy (Traefik/Nginx/Caddy — Hostinger's n8n template usually includes **Traefik**). Then set `VITE_API_BASE_URL=https://api.yourdomain.com` in **Vercel**.

---

## Useful Commands
```bash
# View backend logs (shows which provider served each reply)
docker logs -f support-backend

# Check RAM headroom alongside n8n
free -h

# Pull updates from GitHub later
git pull && docker compose up -d --build
```
