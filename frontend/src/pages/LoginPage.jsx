import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Loader2, Shield } from "lucide-react";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setError("Supabase environment variables are missing in frontend/.env.");
      return;
    }
    setLoading(true);
    setError("");
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    navigate("/dashboard");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1221] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#C5A059]/30 bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1221] text-[#C5A059]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-[#0B1221]">NexaCore Staff Portal</h1>
            <p className="text-xs text-slate-500">Protected by Supabase Auth</p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="support@nexacoreit.in"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0B1221] focus:ring-1 focus:ring-[#C5A059]"
              required
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0B1221] focus:ring-1 focus:ring-[#C5A059]"
              required
            />
          </label>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B1221] px-4 py-2.5 text-xs font-semibold text-[#C5A059] transition hover:bg-[#16233d] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Sign In
          </button>
        </form>

        <Link
          to="/"
          className="mt-5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#0B1221]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to chatbot
        </Link>
      </div>
    </div>
  );
}
