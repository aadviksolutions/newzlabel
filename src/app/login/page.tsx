"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        setLoading(false);
        return;
      }
      const nextParam = new URLSearchParams(window.location.search).get("next");
      if (nextParam && nextParam.startsWith("/")) {
        router.push(nextParam);
      } else if (data.user?.role_slug !== "reader") {
        router.push("/admin");
      } else {
        router.push("/en");
      }
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen nl-animated-red-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white text-[#080808] border-2 border-[#080808] p-8 shadow-xl rounded-[4px]">
        <div className="mb-6 flex justify-center">
          <BrandLogo href="/en" size="md" subtitle="Newsroom & Reader Sign In" />
        </div>

        <h1 className="text-xl font-black text-[#080808] text-center mb-6">
          Sign In to NEWZ LABEL
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#080808] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@newzlabel.com"
              className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#080808] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
            />
          </div>

          {error && (
            <div className="p-2.5 bg-red-50 border border-[#F20D18] text-xs font-semibold text-[#F20D18] rounded">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#F20D18] hover:bg-[#C90913] text-white text-sm font-black uppercase tracking-wider rounded transition-colors disabled:opacity-60"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#E5E5E5] flex items-center justify-between text-xs text-[#707070]">
          <Link href="/register" className="font-bold text-[#080808] hover:text-[#F20D18]">
            Create Reader Account
          </Link>
          <Link href="/reset-password" className="hover:text-[#F20D18]">
            Reset Password
          </Link>
        </div>
      </div>
    </div>
  );
}
