/**
 * Self-contained Drop-in 3D Mascot AI Chat Widget for nexacoreit.in
 * Compatible with: React 19, TypeScript, Vite 7, Tailwind CSS 4, Lenis & GSAP.
 * Zero extra dependencies required (uses native fetch + inline SVGs).
 *
 * Assets to copy into NexaCore's `public/` folder:
 *   - frontend/public/nexacore-bot.png   (transparent 3D mascot for closed button)
 *   - frontend/public/nexacore-bot.jpg   (navy avatar for open chat header)
 *
 * Usage inside NexaCore's App.tsx / Layout.tsx (right next to the WhatsApp button):
 *
 *   import NexaCoreChatWidget from "./components/NexaCoreChatWidget";
 *
 *   <NexaCoreChatWidget apiBaseUrl="https://api.nexacoreit.in" />
 */
import React, { useEffect, useRef, useState } from "react";

interface SourceChunk {
  document_id: string;
  content: string;
  similarity: number;
}

interface ChatMessage {
  id: string;
  sender: "customer" | "ai";
  content: string;
  sources?: SourceChunk[];
}

interface CreatedTicket {
  ticket_number: string;
  customer_email: string;
  category: string;
  priority: string;
}

export interface NexaCoreChatWidgetProps {
  /** Base URL of your FastAPI backend on Hostinger KVM 2 (no trailing slash). */
  apiBaseUrl: string;
  /** Tailwind bottom offset class to sit right above "Message us on WhatsApp". */
  bottomOffsetClass?: string;
  /** Transparent 3D mascot PNG shown when closed. */
  mascotUrl?: string;
  /** Circular avatar image shown in the open chat header. */
  avatarUrl?: string;
}

const QUICK_PROMPTS = [
  "What AI capabilities do you offer?",
  "How does the 30-day pilot work?",
  "What solutions do you have for Hospitals?",
];

const ROTATING_TIPS = [
  "Ask NexaCore AI!",
  "48 industries mapped",
  "Start a 30-day pilot?",
  "Need a specialist?",
];

const WIDGET_STYLES = `
@keyframes nexacore-mascot-bob {
  0%, 100% { transform: translateY(0px) rotate(0deg); }
  25% { transform: translateY(-6px) rotate(-3deg); }
  50% { transform: translateY(-2px) rotate(0deg); }
  75% { transform: translateY(-6px) rotate(3deg); }
}
.nc-mascot-bob {
  animation: nexacore-mascot-bob 2.2s ease-in-out infinite;
  filter: drop-shadow(0px 8px 14px rgba(0, 0, 0, 0.35));
}
.nc-mascot-bob:hover {
  animation-play-state: paused;
}
@keyframes nexacore-tip-pop {
  0% { opacity: 0; transform: scale(0.6) translateY(4px); }
  12% { opacity: 1; transform: scale(1.06) translateY(0); }
  22%, 85% { opacity: 1; transform: scale(1) translateY(0); }
  100% { opacity: 0; transform: scale(0.75) translateY(2px); }
}
.nc-tip-pop {
  animation: nexacore-tip-pop 3.6s ease-in-out both;
}
@media (prefers-reduced-motion: reduce) {
  .nc-mascot-bob, .nc-tip-pop { animation: none; }
}
`;

export default function NexaCoreChatWidget({
  apiBaseUrl,
  bottomOffsetClass = "bottom-20",
  mascotUrl = "/nexacore-bot.png",
  avatarUrl = "/nexacore-bot.jpg",
}: NexaCoreChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "ai",
      content:
        "Welcome to NexaCore IT PRO! Ask me about our AI Automation Stack, 48 industry solutions, or our 30-day pilot — and I can connect you with our team anytime.",
      sources: [],
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsHuman, setNeedsHuman] = useState(false);
  const [escalationReason, setEscalationReason] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<CreatedTicket | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [error, setError] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>(QUICK_PROMPTS);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const base = apiBaseUrl.replace(/\/+$/, "");

  useEffect(() => {
    fetch(`${base}/health`).catch(() => null);
  }, [base]);

  useEffect(() => {
    if (open) return undefined;
    const timer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % ROTATING_TIPS.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [open]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages, loading, needsHuman, createdTicket]);

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setError("");
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, sender: "customer", content: text, sources: [] },
    ]);
    setLoading(true);

    try {
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversation_id: conversationId, message: text }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.detail || `Request failed (${res.status})`);
      }
      const data = await res.json();
      setConversationId(data.conversation_id);
      setMessages((prev) => [
        ...prev,
        { id: data.message_id, sender: "ai", content: data.reply, sources: data.sources || [] },
      ]);
      if (data.has_existing_ticket && data.existing_ticket_number && !createdTicket) {
        setCreatedTicket({
          ticket_number: data.existing_ticket_number,
          customer_email: "your email",
          category: "Submitted",
          priority: "Queued",
        });
      }
      if (data.needs_human) {
        setNeedsHuman(true);
        setEscalationReason(data.escalation_reason || null);
      }
      if (Array.isArray(data.follow_up_questions) && data.follow_up_questions.length > 0) {
        setSuggestions(data.follow_up_questions);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach support assistant.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversationId || !customerName.trim() || !customerEmail.trim()) return;
    setCreatingTicket(true);
    setError("");
    try {
      const res = await fetch(`${base}/api/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversation_id: conversationId,
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.detail || "Could not create ticket.");
      }
      const ticket: CreatedTicket = await res.json();
      setCreatedTicket(ticket);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create ticket.");
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleReset = () => {
    setConversationId(null);
    setMessages([
      {
        id: "welcome",
        sender: "ai",
        content: "Started a fresh chat! How can NexaCore IT PRO help you today?",
        sources: [],
      },
    ]);
    setNeedsHuman(false);
    setEscalationReason(null);
    setCreatedTicket(null);
    setCustomerName("");
    setCustomerEmail("");
    setError("");
    setSuggestions(QUICK_PROMPTS);
  };

  if (open) {
    return (
      <>
        <style>{WIDGET_STYLES}</style>
        <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white font-sans text-slate-900 shadow-2xl sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-48px)] sm:w-[380px] sm:rounded-2xl">
          {/* Header */}
          <div className="flex h-16 shrink-0 items-center justify-between bg-[#0B1221] px-4 text-white">
            <div className="flex items-center gap-3">
              <img
                src={avatarUrl}
                alt="NexaCore AI"
                className="h-10 w-10 rounded-full border-2 border-white/90 object-cover shadow-sm"
              />
              <div>
                <h2 className="text-sm font-bold leading-tight">NexaCore AI</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Online · 24/7 Support
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="New chat"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div data-lenis-prevent className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
            {messages.map((msg) => {
              const isUser = msg.sender === "customer";
              return (
                <div key={msg.id} className={`flex items-start gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
                  {!isUser && (
                    <img
                      src={avatarUrl}
                      alt="NexaCore AI"
                      className="h-7 w-7 shrink-0 rounded-full border border-[#C5A059]/70 object-cover shadow-sm"
                    />
                  )}
                  <div
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "rounded-tr-sm bg-[#0B1221] text-white"
                        : "rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#C5A059] border-t-transparent" />
                <span>Checking our automation playbook...</span>
              </div>
            )}

            {createdTicket && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-semibold">Ticket created</p>
                <p className="mt-1 text-emerald-800">
                  Thank you for your response! Our team will review your concern and get back to you shortly. A
                  confirmation email has been sent to {createdTicket.customer_email}.
                </p>
              </div>
            )}

            {needsHuman && !createdTicket && conversationId && (
              <form
                onSubmit={handleCreateTicket}
                className="rounded-xl border border-[#C5A059]/40 bg-amber-50 p-3 text-xs text-slate-800"
              >
                <p className="font-semibold text-[#0B1221]">Connect with our team</p>
                <p className="mt-1 text-[11px] text-slate-700">
                  {escalationReason || "Enter your details to open a support ticket with this chat summary."}
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0B1221]"
                  />
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#0B1221]"
                  />
                  <button
                    type="submit"
                    disabled={creatingTicket}
                    className="cursor-pointer rounded-lg bg-[#0B1221] px-3 py-2 text-xs font-semibold text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-60"
                  >
                    {creatingTicket ? "Creating ticket..." : "Create Support Ticket"}
                  </button>
                </div>
              </form>
            )}

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {!loading && suggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3.5 py-2.5">
              {suggestions.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#C5A059] hover:bg-[#C5A059]/10 hover:text-[#0B1221]"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about AI solutions, industries, or pilots..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0B1221] focus:bg-white focus:ring-1 focus:ring-[#C5A059]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#0B1221] text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </form>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{WIDGET_STYLES}</style>
      <div className={`fixed ${bottomOffsetClass} right-4 z-40 sm:right-6`}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open NexaCore AI Assistant"
          className="group relative flex cursor-pointer items-center justify-center bg-transparent p-0 outline-none transition-transform duration-300 hover:scale-105"
        >
          <span
            key={tipIndex}
            className="nc-tip-pop pointer-events-none absolute right-[82%] top-[6%] whitespace-nowrap rounded-[12px_12px_2px_12px] border-[1.5px] border-[#C5A059] bg-white px-2.5 py-1 font-sans text-[11px] font-bold leading-tight text-[#0B1221] shadow-md"
          >
            {ROTATING_TIPS[tipIndex]}
          </span>
          <img
            src={mascotUrl}
            alt="Ask NexaCore AI"
            className="nc-mascot-bob h-[92px] w-[92px] select-none object-contain sm:h-[112px] sm:w-[112px]"
            draggable={false}
          />
        </button>
      </div>
    </>
  );
}
