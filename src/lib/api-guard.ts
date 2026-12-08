import { NextRequest, NextResponse } from "next/server";
import { AuthUser, getCurrentUserStrict, hasPermission } from "./auth";
import { verifySameOrigin } from "./security";

export async function requireStaffPermission(
  request: NextRequest,
  permissionKey?: string
): Promise<
  { ok: true; user: AuthUser } | { ok: false; response: NextResponse }
> {
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(request.method) &&
    !verifySameOrigin(request)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Cross-origin state-changing request rejected." },
        { status: 403 }
      ),
    };
  }

  let user: AuthUser | null;
  try {
    user = await getCurrentUserStrict();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Temporary database connection issue. Please try again in a few seconds." },
        { status: 503 }
      ),
    };
  }
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (user.role_slug === "reader") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Editorial staff access required." }, { status: 403 }),
    };
  }
  if (permissionKey && !hasPermission(user, permissionKey)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Missing permission: ${permissionKey}` },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
