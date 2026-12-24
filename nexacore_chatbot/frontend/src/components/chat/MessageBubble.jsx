import React from "react";
import { User, BookOpen } from "lucide-react";

export default function MessageBubble({ message }) {
  const isUser = message.sender === "customer";

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      {isUser ? (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
          <User className="h-4 w-4" />
        </div>
      ) : (
        <img
          src="/nexacore-bot.jpg"
          alt="NexaCore AI"
          className="h-8 w-8 shrink-0 rounded-full border border-[#C5A059]/70 object-cover shadow-sm"
        />
      )}

      <div className={`max-w-[80%] space-y-1.5 ${isUser ? "items-end text-right" : ""}`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
            isUser
              ? "rounded-tr-sm bg-indigo-600 text-white"
              : "rounded-tl-sm border border-slate-200 bg-white text-slate-800 shadow-sm"
          }`}
        >
          {message.content}
        </div>

        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="flex items-center gap-1.5 px-1 text-[11px] text-slate-500">
            <BookOpen className="h-3 w-3" />
            <span>
              Grounded in {message.sources.length} knowledge base{" "}
              {message.sources.length === 1 ? "excerpt" : "excerpts"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
