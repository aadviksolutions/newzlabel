"use client";

import { useState } from "react";
import { getDictionary } from "@/lib/i18n";
import type { Lang } from "@/lib/queries";

export function NewsletterBand({ lang }: { lang: Lang }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const dict = getDictionary(lang);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    setMessage("");
    try {
      const res = await fetch("/api/public/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), preferred_language: lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setMessage(data.error || dict.footer.subscribeErr);
        return;
      }
      setStatus("success");
      setMessage(dict.footer.subscribeOk);
      setEmail("");
    } catch {
      setStatus("error");
      setMessage(dict.footer.networkErr);
    }
  }

  return (
    <section
      id="newsletter"
      className="w-full bg-[#080808] text-white border-t-4 border-[#F20D18] mt-14 no-print"
    >
      <div className="max-w-7xl mx-auto px-4 py-9 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="space-y-1.5 max-w-xl">
          <div className="text-[10px] font-bold uppercase tracking-[1.7px] text-[#FF2525]">
            {dict.home.newsletterKicker}
          </div>
          <h2
            className={`text-3xl sm:text-[38px] font-bold leading-tight text-white ${
              lang === "en" ? "font-serif tracking-tight" : ""
            }`}
          >
            {dict.home.newsletterHeadline}
          </h2>
          <p className="text-sm text-neutral-300 leading-relaxed">
            {dict.home.newsletterSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="w-full lg:w-[420px] space-y-2 shrink-0">
          <label
            htmlFor="nl-newsletter-email"
            className="block text-xs font-bold text-white"
          >
            {dict.home.newsletterEmailLabel}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="nl-newsletter-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={dict.home.newsletterPlaceholder}
              className="flex-1 bg-white text-[#080808] placeholder:text-[#707070] px-3.5 py-2.5 text-sm rounded-[3px] border border-transparent focus:border-[#F20D18] outline-none"
            />
            <button
              type="submit"
              disabled={status === "loading"}
              className="px-5 py-2.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-sm font-bold rounded-[3px] transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {status === "loading" ? dict.footer.subscribing : dict.home.newsletterCta}
            </button>
          </div>
          <p className="text-[11px] text-neutral-400">{dict.home.newsletterTrust}</p>
          {message && (
            <p
              role="status"
              className={`text-xs font-semibold ${
                status === "success" ? "text-emerald-400" : "text-[#FF2525]"
              }`}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
