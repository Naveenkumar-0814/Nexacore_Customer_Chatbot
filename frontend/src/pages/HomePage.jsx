import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MailCheck, ShieldCheck, Sparkles, Ticket } from "lucide-react";
import { pingHealth } from "../api/client";
import ChatWidget from "../components/chat/ChatWidget";
import FloatingChatWidget from "../components/chat/FloatingChatWidget";

export default function HomePage() {
  useEffect(() => {
    pingHealth();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-[#C5A059]/10">
      <header className="border-b border-slate-200/80 bg-[#0B1221] text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C5A059]/50 bg-[#C5A059]/15 text-[#C5A059]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-white">
                NexaCore IT PRO
              </span>
              <span className="ml-2 rounded-full border border-[#C5A059]/40 bg-[#C5A059]/15 px-2 py-0.5 text-[10px] font-medium text-[#E5C98B]">
                AI Automation
              </span>
            </div>
          </div>

          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/20"
          >
            Staff Dashboard
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-6 py-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A059]/40 bg-[#C5A059]/10 px-3 py-1 text-xs font-medium text-[#8B6B2E]">
            Every industry. Every daily task. Automated your way.
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-[#0B1221] sm:text-5xl">
            Ask our AI assistant anything about automation.
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Explore how NexaCore IT PRO automates workflows across 48 industries and 11 sectors.
            When you&apos;re ready to scope a 30-day pilot or speak with a specialist, we&apos;ll
            open a support ticket with your conversation summary and follow up by email.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3 lg:grid-cols-1">
            <FeatureRow
              icon={ShieldCheck}
              title="Instant answers, 24/7"
              desc="Explore our 6 AI capabilities and 48 industry solutions anytime"
            />
            <FeatureRow
              icon={Ticket}
              title="Seamless human handoff"
              desc="Pilot inquiries & complex requests escalate straight to our team"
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

      {/* Preview of the drop-in floating widget positioned for nexacoreit.in */}
      <FloatingChatWidget bottomOffsetClass="bottom-6" />
    </div>
  );
}

function FeatureRow({ icon: Icon, title, desc }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B1221] text-[#C5A059]">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <h3 className="text-xs font-semibold text-[#0B1221]">{title}</h3>
        <p className="text-xs text-slate-500">{desc}</p>
      </div>
    </div>
  );
}
