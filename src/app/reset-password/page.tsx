"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"request" | "confirm">("request");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setError("");
    const payload =
      mode === "request" ? { email } : { token, password };
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed.");
      return;
    }
    setNotice(data.message);
  }

  return (
    <div className="min-h-screen nl-animated-red-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white text-[#080808] border-2 border-[#080808] p-8 shadow-xl rounded-[4px]">
        <div className="mb-6 flex justify-center">
          <BrandLogo href="/en" size="md" subtitle="Password Recovery" />
        </div>

        <div className="flex gap-2 mb-6">
          <button
            type="button"
            onClick={() => setMode("request")}
            className={`flex-1 py-2 text-xs font-bold uppercase border ${
              mode === "request" ? "bg-[#080808] text-white border-[#080808]" : "bg-white border-[#D4D4D4]"
            }`}
          >
            Request Token
          </button>
          <button
            type="button"
            onClick={() => setMode("confirm")}
            className={`flex-1 py-2 text-xs font-bold uppercase border ${
              mode === "confirm" ? "bg-[#080808] text-white border-[#080808]" : "bg-white border-[#D4D4D4]"
            }`}
          >
            Set New Password
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "request" ? (
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Registered Email Address"
              className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded"
            />
          ) : (
            <>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste Reset Token"
                className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded"
              />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="New Password (min 8 chars)"
                className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded"
              />
            </>
          )}

          {notice && <p className="text-xs font-semibold text-emerald-700">{notice}</p>}
          {error && <p className="text-xs font-semibold text-[#F20D18]">{error}</p>}

          <button
            type="submit"
            className="w-full py-2.5 bg-[#F20D18] text-white text-sm font-black uppercase tracking-wider rounded"
          >
            {mode === "request" ? "Send Reset Instructions" : "Update Password"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs">
          <Link href="/login" className="font-bold text-[#080808] hover:text-[#F20D18]">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
