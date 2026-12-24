import React, { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, X } from "lucide-react";
import { pingHealth, sendChatMessage } from "../../api/client";
import MessageBubble from "./MessageBubble";
import EscalationCard from "./EscalationCard";

const NEXACORE_QUICK_PROMPTS = [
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

/**
 * Standalone transparent 3D mascot floating chatbot widget (modeled after
 * wholesale.mylovelyshoppe.com reference, branded in NexaCore Navy & Gold).
 * Includes data-lenis-prevent for Lenis smooth-scroll compatibility.
 */
export default function FloatingChatWidget({
  defaultOpen = false,
  bottomOffsetClass = "bottom-20",
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [tipIndex, setTipIndex] = useState(0);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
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
  const [escalationReason, setEscalationReason] = useState(null);
  const [createdTicket, setCreatedTicket] = useState(null);
  const [error, setError] = useState("");
  const [suggestions, setSuggestions] = useState(NEXACORE_QUICK_PROMPTS);
  const bottomRef = useRef(null);

  useEffect(() => {
    pingHealth();
  }, []);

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
        setSuggestions([]);
      } else if (Array.isArray(data.follow_up_questions) && data.follow_up_questions.length > 0) {
        setSuggestions(data.follow_up_questions);
      } else {
        setSuggestions([]);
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
    setSuggestions(NEXACORE_QUICK_PROMPTS);
  };

  // --- OPEN STATE (full-screen mobile, 380x600 floating card desktop) ---
  if (open) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white text-slate-900 shadow-2xl sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100vh-48px)] sm:w-[380px] sm:rounded-2xl">
        {/* Header */}
        <div className="flex h-16 shrink-0 items-center justify-between bg-[#0B1221] px-4 text-white">
          <div className="flex items-center gap-3">
            <img
              src="/nexacore-bot.jpg"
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
              onClick={handleReset}
              title="New chat"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={() => setOpen(false)}
              title="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Messages (data-lenis-prevent stops smooth-scroll page hijacking) */}
        <div data-lenis-prevent className="flex-1 space-y-3.5 overflow-y-auto bg-slate-50 p-4">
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

        {/* Quick Prompts & Dynamic Follow-up Suggestions */}
        {!loading && !needsHuman && !createdTicket && suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3.5 py-2.5">
            {suggestions.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#C5A059] hover:bg-[#C5A059]/10 hover:text-[#0B1221]"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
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
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B1221] text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    );
  }

  // --- CLOSED STATE (standalone transparent 3D mascot + rotating speech bubble) ---
  return (
    <div className={`fixed ${bottomOffsetClass} right-4 z-40 sm:right-6`}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open NexaCore AI Assistant"
        className="group relative flex items-center justify-center bg-transparent p-0 outline-none transition-transform duration-300 hover:scale-105"
      >
        {/* Rotating Speech Bubble Tooltip */}
        <span
          key={tipIndex}
          className="animate-nexacore-tip pointer-events-none absolute right-[82%] top-[6%] whitespace-nowrap rounded-[12px_12px_2px_12px] border-[1.5px] border-[#C5A059] bg-white px-2.5 py-1 text-[11px] font-bold leading-tight text-[#0B1221] shadow-md"
        >
          {ROTATING_TIPS[tipIndex]}
        </span>

        {/* Transparent 3D Robot Mascot (no circle/pill wrapper) */}
        <img
          src="/nexacore-bot.png"
          alt="Ask NexaCore AI"
          className="animate-nexacore-bob h-[92px] w-[92px] select-none object-contain sm:h-[112px] sm:w-[112px]"
          draggable={false}
        />
      </button>
    </div>
  );
}
