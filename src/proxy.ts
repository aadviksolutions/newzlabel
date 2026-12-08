import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE_NAME = "nl_session";

function getSecret(): Uint8Array | null {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) return null;
  return new TextEncoder().encode(s);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const secret = getSecret();
    if (!token || !secret) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    try {
      const { payload } = await jwtVerify(token, secret);
      if (!payload.sub || payload.role === "reader") {
        const homeUrl = new URL("/en", request.url);
        return NextResponse.redirect(homeUrl);
      }
    } catch {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();

  // Persist user's active language selection across navigation & refreshes
  if (pathname === "/hi" || pathname.startsWith("/hi/")) {
    if (request.cookies.get("nl_lang")?.value !== "hi") {
      response.cookies.set("nl_lang", "hi", {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
  } else if (pathname === "/en" || pathname.startsWith("/en/")) {
    if (request.cookies.get("nl_lang")?.value !== "en") {
      response.cookies.set("nl_lang", "en", {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/en", "/en/:path*", "/hi", "/hi/:path*"],
};
