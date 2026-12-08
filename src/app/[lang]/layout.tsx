import { notFound } from "next/navigation";
import type { Lang } from "@/lib/queries";

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== "en" && lang !== "hi") {
    notFound();
  }
  return <div data-lang={lang as Lang}>{children}</div>;
}
