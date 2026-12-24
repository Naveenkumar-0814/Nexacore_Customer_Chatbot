import React, { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare, RotateCcw, Send, Sparkles } from "lucide-react";
import { sendChatMessage } from "../../api/client";
import MessageBubble from "./MessageBubble";
import EscalationCard from "./EscalationCard";

const QUICK_PROMPTS = [
  "What are your 6 core AI capabilities?",
  "How does the 30-day pilot work?",
  "How do you automate Hospitals & Healthcare?",
];

export default function ChatWidget() {
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      sender: "ai",
      content:
        "Hi! Welcome to NexaCore IT PRO. Ask me about our AI Automation Stack, any of our 48 industries, or our 30-day pilot — and if you need a specialist, I'll open a ticket right here.",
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
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, needsHuman, createdTicket]);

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
          "Could not reach the support API. Check that FastAPI is running and .env keys are set."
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
        content:
          "Started a fresh conversation! How can I help you today?",
        sources: [],
      },
    ]);
    setNeedsHuman(false);
    setEscalationReason(null);
    setCreatedTicket(null);
    setError("");
  };

  return (
    <div className="flex h-[600px] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">NexaCore AI Assistant</h2>
            <p className="flex items-center gap-1 text-[11px] text-slate-300">
              <Sparkles className="h-3 w-3 text-[#C5A059]" />
              Online · Typically replies in seconds
            </p>
          </div>
        </div>
        <button
          onClick={handleReset}
          title="Start new conversation"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 transition hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Chat
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
            <span>Searching knowledge base & drafting reply...</span>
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

      {/* Quick Prompts */}
      {messages.length === 1 && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-4 py-2.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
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
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question about billing, accounts, or technical issues..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-1 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
