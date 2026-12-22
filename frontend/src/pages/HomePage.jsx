import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { Bot, MailCheck, ShieldCheck, Ticket, ArrowRight } from "lucide-react";
import { pingHealth } from "../api/client";
import ChatWidget from "../components/chat/ChatWidget";

export default function HomePage() {
  // Wake up Render free-tier backend early on page load.
  useEffect(() => {
    pingHealth();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900">
                Acme Cloud Support
              </span>
              <span className="ml-2 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700">
                AI Powered
              </span>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Staff Dashboard
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
            Instant answers + automatic ticket escalation
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Customer support that resolves first and escalates smartly.
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Ask questions about pricing, billing, accounts, or policies and get accurate answers
            right away. If something needs a specialist, we&apos;ll open a support ticket with your
            conversation summary and keep you updated by email.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3 lg:grid-cols-1">
            <FeatureRow
              icon={ShieldCheck}
              title="Instant answers, 24/7"
              desc="Get clear help on plans, accounts, and policies anytime"
            />
            <FeatureRow
              icon={Ticket}
              title="Seamless human handoff"
              desc="Complex issues are escalated directly to our support team"
            />
            <FeatureRow
              icon={MailCheck}
              title="Email confirmations & updates"
              desc="Receive your ticket number and follow-ups right in your inbox"
            />
          </div>
        </div>

        <div className="lg:col-span-7">
          <ChatWidget />
        </div>
      </main>
    </div>
  );
}

function FeatureRow({ icon: Icon, title, desc }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{desc}</p>
      </div>
    </div>
  );
}
