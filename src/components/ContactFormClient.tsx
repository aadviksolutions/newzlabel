"use client";

import { useState } from "react";
import { getDictionary } from "@/lib/i18n";
import type { Lang } from "@/lib/queries";

export function ContactFormClient({ lang }: { lang: Lang }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [feedback, setFeedback] = useState("");
  const dict = getDictionary(lang);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setFeedback("");
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus("error");
        setFeedback(data.error || dict.contact.error);
        return;
      }
      setStatus("sent");
      setFeedback(dict.contact.success);
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch {
      setStatus("error");
      setFeedback(dict.footer.networkErr);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 bg-white/5 border border-white/15 p-6 rounded space-y-4">
      <h3 className="text-lg font-black text-white">{dict.contact.submit}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={dict.contact.nameLabel}
          className="px-3 py-2.5 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={dict.contact.emailLabel}
          className="px-3 py-2.5 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
        />
      </div>
      <input
        type="text"
        required
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder={dict.contact.subjectLabel}
        className="w-full px-3 py-2.5 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
      />
      <textarea
        required
        rows={5}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={dict.contact.messageLabel}
        className="w-full px-3 py-2.5 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
      />
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={status === "sending"}
          className="px-6 py-2.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-sm font-bold uppercase tracking-wider rounded transition-colors disabled:opacity-60"
        >
          {status === "sending" ? dict.contact.sending : dict.contact.submit}
        </button>
        {feedback && (
          <p className={`text-sm font-medium ${status === "sent" ? "text-emerald-400" : "text-[#FF2525]"}`}>
            {feedback}
          </p>
        )}
      </div>
    </form>
  );
}
