import React, { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { pingHealth, sendChatMessage } from "../../api/client";
import MessageBubble from "./MessageBubble";
import EscalationCard from "./EscalationCard";

const NEXACORE_QUICK_PROMPTS = [
  "What AI automation capabilities do you offer?",
  "How does the 30-day pilot work?",
  "What solutions do you have for Healthcare or Banking?",
];

/**
 * Drop-in floating AI chat widget styled for NexaCore IT PRO (Deep Navy + Gold).
 * Positioned directly above the WhatsApp floating pill (fixed bottom-24 right-5).
 * Includes data-lenis-prevent on the scrollable area to avoid Lenis scroll conflicts.
 */
export default function FloatingChatWidget({
  defaultOpen = false,
  bottomOffsetClass = "bottom-24",
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "ai",
      content:
        "Welcome to NexaCore IT PRO! Ask me about our AI automation stack, 48 industry solutions, or our 30-day pilot — and I can connect you with our team anytime.",
      sources: [],
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [needsHuman, setNeedsHuman] = useState(false);
  const [escalationReason, setEscalationReason] = useState(null);
  const [createdTicket, setCreatedTicket] = useState(null);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    pingHealth();
  }, []);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages, loading, needsHuman, createdTicket]);

  const handleSend = async (textOverride) => {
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
      const data = await sendChatMessage(conversationId, text);
      setConversationId(data.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: data.message_id,
          sender: "ai",
          content: data.reply,
          sources: data.sources || [],
          needs_human: data.needs_human,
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
        setEscalationReason(data.escalation_reason);
      }
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          "Could not reach our support assistant right now. Please try again."
      );
    } finally {
      setLoading(false);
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
    setError("");
  };

  return (
    <div className={`fixed ${bottomOffsetClass} right-5 z-50 flex flex-col items-end`}>
      {open && (
        <div className="mb-3 flex h-[540px] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-[#C5A059]/40 bg-slate-50 shadow-2xl">
          {/* Header (NexaCore Deep Navy + Gold) */}
          <div className="flex items-center justify-between border-b border-[#C5A059]/30 bg-[#0B1221] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <img
                src="/nexacore-bot.jpg"
                alt="NexaCore AI"
                className="h-9 w-9 rounded-full border border-[#C5A059]/60 object-cover shadow-sm"
              />
              <div>
                <h2 className="text-sm font-semibold tracking-tight">NexaCore AI Assistant</h2>
                <p className="text-[11px] text-slate-300">Online · Replies in seconds</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handleReset}
                title="New chat"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onClick={() => setOpen(false)}
                title="Minimize"
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages (data-lenis-prevent stops smooth-scroll page hijacking) */}
          <div data-lenis-prevent className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C5A059]" />
                <span>Checking our automation playbook...</span>
              </div>
            )}

            {(needsHuman || createdTicket) && conversationId && (
              <EscalationCard
                conversationId={conversationId}
                reason={escalationReason}
                createdTicket={createdTicket}
                onTicketCreated={setCreatedTicket}
              />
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
              {NEXACORE_QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition hover:border-[#C5A059] hover:bg-[#C5A059]/10 hover:text-[#0B1221]"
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
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button with 3D Robot Mascot (sits above "Message us on WhatsApp") */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex items-center gap-2.5 rounded-full border border-[#C5A059]/70 bg-[#0B1221] py-1.5 pl-1.5 pr-4 text-xs font-semibold text-white shadow-xl transition hover:scale-[1.03] hover:border-[#E5C98B] hover:bg-[#16233d]"
      >
        {open ? (
          <>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C5A059]/15 text-[#C5A059]">
              <X className="h-4 w-4" />
            </span>
            Close Assistant
          </>
        ) : (
          <>
            <img
              src="/nexacore-bot.jpg"
              alt="NexaCore AI Assistant"
              className="animate-nexacore-float h-10 w-10 rounded-full border border-[#C5A059]/60 object-cover shadow-md transition group-hover:scale-105"
            />
            Ask NexaCore AI
          </>
        )}
      </button>
    </div>
  );
}
