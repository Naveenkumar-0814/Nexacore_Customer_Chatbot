import React, { useState } from "react";
import { CheckCircle2, Headphones, Loader2 } from "lucide-react";
import { createTicket } from "../../api/client";

export default function EscalationCard({ conversationId, reason, createdTicket, onTicketCreated }) {
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (createdTicket) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <div className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Ticket {createdTicket.ticket_number} created
        </div>
        <p className="mt-1 text-xs text-emerald-800">
          Confirmation sent to <span className="font-medium">{createdTicket.customer_email}</span>.
          Category: <span className="font-medium">{createdTicket.category}</span> · Priority:{" "}
          <span className="font-medium">{createdTicket.priority}</span>.
        </p>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!customerName.trim() || !customerEmail.trim()) {
      setError("Please enter both your name and email address.");
      return;
    }
    setSubmitting(true);
    try {
      const ticket = await createTicket({
        conversationId,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
      });
      onTicketCreated(ticket);
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not create ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-slate-800 shadow-sm"
    >
      <div className="flex items-center gap-2 font-semibold text-amber-900">
        <Headphones className="h-4 w-4 text-amber-600" />
        Connect with human support
      </div>
      <p className="mt-1 text-xs text-amber-800">
        {reason || "I'll open a prioritized ticket with a summary of this conversation for our team."}
      </p>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          placeholder="Your name"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          required
        />
        <input
          type="email"
          placeholder="you@example.com"
          value={customerEmail}
          onChange={(e) => setCustomerEmail(e.target.value)}
          className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          required
        />
      </div>

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {submitting ? "Creating ticket..." : "Create Support Ticket"}
      </button>
    </form>
  );
}
