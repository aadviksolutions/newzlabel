"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [prefLang, setPrefLang] = useState<"en" | "hi">("en");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          preferred_language: prefLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed.");
        setLoading(false);
        return;
      }
      router.push(`/${prefLang}`);
      router.refresh();
    } catch {
      setError("Network error.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen nl-animated-red-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white text-[#080808] border-2 border-[#080808] p-8 shadow-xl rounded-[4px]">
        <div className="mb-6 flex justify-center">
          <BrandLogo href="/en" size="md" subtitle="Reader Account" />
        </div>
        <h1 className="text-xl font-black text-[#080808] text-center mb-6">
          Create Your Reader Account
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full Name"
            className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 8 characters)"
            className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
          />
          <select
            value={prefLang}
            onChange={(e) => setPrefLang(e.target.value === "hi" ? "hi" : "en")}
            className="w-full px-3 py-2.5 border border-[#D4D4D4] text-sm rounded"
          >
            <option value="en">Preferred Edition: English</option>
            <option value="hi">पसंदीदा भाषा: हिन्दी (Hindi)</option>
          </select>

          {error && <p className="text-xs font-semibold text-[#F20D18]">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-[#080808] hover:bg-[#F20D18] text-white text-sm font-black uppercase tracking-wider rounded transition-colors"
          >
            {loading ? "Creating Account..." : "Register"}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-[#707070]">
          Already registered?{" "}
          <Link href="/login" className="font-bold text-[#080808] hover:text-[#F20D18]">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
