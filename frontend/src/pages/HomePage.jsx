import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { pingHealth } from "../api/client";
import FloatingChatWidget from "../components/chat/FloatingChatWidget";

export default function HomePage() {
  useEffect(() => {
    pingHealth();
  }, []);

  return (
    <div className="min-h-screen bg-[#0B1221] text-white">
      <header className="border-b border-[#C5A059]/20 bg-[#0B1221]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C5A059]/50 bg-[#C5A059]/15 text-[#C5A059]">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-sm font-bold tracking-tight text-white">
              NexaCore IT PRO
            </span>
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

      <main className="mx-auto flex min-h-[calc(100vh-73px)] max-w-4xl flex-col items-center justify-center px-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C5A059]/40 bg-[#C5A059]/10 px-3.5 py-1 text-xs font-medium text-[#E5C98B]">
          Every industry. Every daily task. Automated your way.
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-6xl">
          NexaCore IT PRO
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Intelligent AI automation across 48 industries and 11 sectors.
          Click <span className="font-semibold text-[#E5C98B]">Ask NexaCore AI</span> in the
          bottom-right corner to chat with our assistant.
        </p>
      </main>

      {/* Single floating "Ask NexaCore AI" button */}
      <FloatingChatWidget bottomOffsetClass="bottom-6" />
    </div>
  );
}
