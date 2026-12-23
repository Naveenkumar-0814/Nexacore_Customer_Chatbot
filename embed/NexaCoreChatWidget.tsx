/**
 * Self-contained Drop-in AI Chat Widget for nexacoreit.in
 * Compatible with: React 19, TypeScript, Vite 7, Tailwind CSS 4, Lenis & GSAP.
 * Zero extra dependencies required (uses native fetch + inline SVG icons).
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
  /** Path or URL to the 3D robot mascot image (copy nexacore-bot.jpg into public/). */
  avatarUrl?: string;
}

const QUICK_PROMPTS = [
  "What AI capabilities do you offer?",
  "How does the 30-day pilot work?",
  "What solutions do you have for Hospitals?",
];

export default function NexaCoreChatWidget({
  apiBaseUrl,
  bottomOffsetClass = "bottom-20",
  avatarUrl = "/nexacore-bot.jpg",
}: NexaCoreChatWidgetProps) {
  const [open, setOpen] = useState(false);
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
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const base = apiBaseUrl.replace(/\/+$/, "");

  useEffect(() => {
    fetch(`${base}/health`).catch(() => null);
  }, [base]);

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
        {
          id: data.message_id,
          sender: "ai",
          content: data.reply,
          sources: data.sources || [],
        },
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
  };

  return (
    <div className={`fixed ${bottomOffsetClass} right-5 z-50 flex flex-col items-end font-sans`}>
      {open && (
        <div className="mb-3 flex h-[540px] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[#C5A059]/40 bg-slate-50 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#C5A059]/30 bg-[#0B1221] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <img
                src={avatarUrl}
                alt="NexaCore AI"
                className="h-9 w-9 rounded-full border border-[#C5A059]/60 object-cover shadow-sm"
              />
              <div>
                <h2 className="text-sm font-semibold leading-tight">NexaCore AI Assistant</h2>
                <p className="text-[11px] text-slate-300">Online · Replies in seconds</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="New chat"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Minimize"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages (data-lenis-prevent stops Lenis smooth scroll hijacking) */}
          <div data-lenis-prevent className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.map((msg) => {
              const isUser = msg.sender === "customer";
              return (
                <div key={msg.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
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
                <span>Thinking...</span>
              </div>
            )}

            {createdTicket && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="font-semibold">Ticket {createdTicket.ticket_number} created</p>
                <p className="mt-1 text-emerald-800">
                  Confirmation sent to {createdTicket.customer_email}. Category: {createdTicket.category} · Priority:{" "}
                  {createdTicket.priority}.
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
                    className="rounded-lg bg-[#0B1221] px-3 py-2 text-xs font-semibold text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-60"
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

          {/* Quick prompts */}
          {messages.length === 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 py-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition hover:border-[#C5A059] hover:bg-[#C5A059]/10"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about AI solutions, industries, or pilots..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-[#0B1221] focus:bg-white focus:ring-1 focus:ring-[#C5A059]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B1221] text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Toggle Button with 3D Robot Mascot (positioned above "Message us on WhatsApp") */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex cursor-pointer items-center gap-2.5 rounded-full border border-[#C5A059]/70 bg-[#0B1221] py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white shadow-xl transition hover:scale-[1.03] hover:border-[#E5C98B] hover:bg-[#16233d]"
      >
        {open ? (
          <>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C5A059]/15 text-[#C5A059]">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </span>
            Close Assistant
          </>
        ) : (
          <>
            <img
              src={avatarUrl}
              alt="NexaCore AI Assistant"
              className="h-10 w-10 rounded-full border border-[#C5A059]/60 object-cover shadow-md transition group-hover:scale-105"
            />
            Ask NexaCore AI
          </>
        )}
      </button>
    </div>
  );
}
