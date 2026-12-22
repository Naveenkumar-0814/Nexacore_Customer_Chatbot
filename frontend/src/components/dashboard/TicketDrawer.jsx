import React, { useEffect, useState } from "react";
import { Loader2, Mail, Save, Sparkles, X } from "lucide-react";
import { fetchTicketDetail, updateTicket } from "../../api/client";
import { PriorityBadge, StatusBadge } from "./Badges";

const STATUS_OPTIONS = ["Open", "In Progress", "Resolved", "Closed"];
const PRIORITY_OPTIONS = ["Low", "Medium", "High", "Critical"];

export default function TicketDrawer({ ticketId, onClose, onUpdated }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("Open");
  const [priority, setPriority] = useState("Medium");
  const [assignedTo, setAssignedTo] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ticketId) return;
    setLoading(true);
    setError("");
    fetchTicketDetail(ticketId)
      .then((data) => {
        setDetail(data);
        setStatus(data.status);
        setPriority(data.priority);
        setAssignedTo(data.assigned_to || "");
        setNotes(data.internal_notes || "");
      })
      .catch((err) => setError(err?.response?.data?.detail || "Failed to load ticket."))
      .finally(() => setLoading(false));
  }, [ticketId]);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const updated = await updateTicket(ticketId, {
        status,
        priority,
        assigned_to: assignedTo || null,
        internal_notes: notes || null,
      });
      setDetail((prev) => ({ ...prev, ...updated }));
      onUpdated?.(updated);
    } catch (err) {
      setError(err?.response?.data?.detail || "Could not update ticket.");
    } finally {
      setSaving(false);
    }
  };

  if (!ticketId) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-xs font-medium text-indigo-600">{detail?.ticket_number || "Loading..."}</p>
            <h2 className="text-base font-semibold text-slate-900">{detail?.subject || "Ticket Details"}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : error && !detail ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>
          ) : detail ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={detail.status} />
                <PriorityBadge priority={detail.priority} />
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {detail.category}
                </span>
                <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-500">
                  <Mail className="h-3 w-3" />
                  {detail.notification_sent ? "Email sent" : "Webhook pending"}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">{detail.customer_name}</p>
                <p className="text-slate-500">{detail.customer_email}</p>
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                  AI Conversation Summary
                </h3>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-indigo-950">
                  {detail.ai_summary}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-slate-700">Status</span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-slate-700">Priority</span>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  >
                    {PRIORITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-700">Assigned Agent</span>
                <input
                  type="text"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="e.g. Naveen Kumar"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-slate-700">Internal Notes</span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Add resolution notes or follow-up steps..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </label>

              {error && <p className="text-xs text-rose-600">{error}</p>}

              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <div className="border-t border-slate-200 pt-4">
                <h3 className="mb-3 text-xs font-semibold text-slate-900">Conversation Transcript</h3>
                <div className="space-y-2.5">
                  {(detail.messages || []).map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-xl px-3.5 py-2.5 text-xs ${
                        msg.sender === "customer"
                          ? "bg-slate-100 text-slate-800"
                          : "border border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        {msg.sender}
                      </p>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
