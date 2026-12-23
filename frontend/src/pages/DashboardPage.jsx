import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
} from "lucide-react";
import { fetchAnalytics, fetchDocuments, fetchTickets } from "../api/client";
import { supabase } from "../lib/supabase";
import { PriorityBadge, StatusBadge } from "../components/dashboard/Badges";
import TicketDrawer from "../components/dashboard/TicketDrawer";
import AnalyticsCharts from "../components/dashboard/AnalyticsCharts";
import KBUploadTab from "../components/dashboard/KBUploadTab";

const TABS = [
  { id: "tickets", label: "Tickets", icon: Ticket },
  { id: "analytics", label: "Reports", icon: BarChart3 },
  { id: "kb", label: "Knowledge Base", icon: BookOpen },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("tickets");
  const [tickets, setTickets] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ticketRows, analyticsData, docRows] = await Promise.all([
        fetchTickets({
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          search: search || undefined,
        }),
        fetchAnalytics(),
        fetchDocuments(),
      ]);
      setTickets(ticketRows);
      setAnalytics(analyticsData);
      setDocuments(docRows);
    } catch (err) {
      if (err?.response?.status === 401) {
        navigate("/login");
        return;
      }
      setError(err?.response?.data?.detail || "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, search, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-[#C5A059]/30 bg-[#0B1221] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C5A059]/50 bg-[#C5A059]/15 text-[#C5A059]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white">NexaCore Support Dashboard</h1>
              <p className="text-[11px] text-slate-300">Tickets, Reports &amp; Knowledge Base</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Open Chatbot
            </Link>
            <button
              onClick={loadData}
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg bg-[#C5A059] px-3 py-1.5 text-xs font-semibold text-[#0B1221] hover:bg-[#d6b36e]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl gap-1 px-6">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-medium transition ${
                activeTab === id
                  ? "border-[#C5A059] text-[#E5C98B]"
                  : "border-transparent text-slate-300 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        )}

        {activeTab === "tickets" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket #, customer, or subject..."
                  className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              >
                <option value="">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {loading ? (
                <div className="flex items-center justify-center py-14 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : tickets.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No tickets match your filters yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Ticket</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Subject</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tickets.map((t) => (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedTicketId(t.id)}
                          className="cursor-pointer transition hover:bg-indigo-50/40"
                        >
                          <td className="px-4 py-3 font-semibold text-indigo-600">
                            {t.ticket_number}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-900">{t.customer_name}</p>
                            <p className="text-[11px] text-slate-500">{t.customer_email}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{t.subject}</td>
                          <td className="px-4 py-3 text-slate-600">{t.category}</td>
                          <td className="px-4 py-3">
                            <PriorityBadge priority={t.priority} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={t.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "analytics" && <AnalyticsCharts analytics={analytics} />}
        {activeTab === "kb" && <KBUploadTab documents={documents} onRefresh={loadData} />}
      </main>

      <TicketDrawer
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
        onUpdated={loadData}
      />
    </div>
  );
}
