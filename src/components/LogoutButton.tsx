"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ redirectTo = "/en" }: { redirectTo?: string }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="px-4 py-1.5 border border-[#080808] text-xs font-bold uppercase tracking-wider hover:bg-[#080808] hover:text-white rounded transition-colors"
    >
      Sign Out
    </button>
  );
}
