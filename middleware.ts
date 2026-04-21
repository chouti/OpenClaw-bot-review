import { NextRequest, NextResponse } from "next/server";

const AUTH_COOKIE = "fz_mas_auth";

function unauthorizedResponse(): NextResponse {
  return new NextResponse("Authentication required", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Fengzhao MAS Console"',
      "Cache-Control": "no-store",
    },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isAuthorized(req: NextRequest): boolean {
  const username = process.env.DASHBOARD_BASIC_AUTH_USER || "";
  const password = process.env.DASHBOARD_BASIC_AUTH_PASS || "";
  if (!username || !password) return false;

  const cookie = req.cookies.get(AUTH_COOKIE)?.value;
  if (cookie && safeEqual(cookie, `${username}:${password}`)) return true;

  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Basic ")) return false;

  try {
    const decoded = atob(auth.slice(6));
    const idx = decoded.indexOf(":");
    if (idx < 0) return false;
    const user = decoded.slice(0, idx);
    const pass = decoded.slice(idx + 1);
    return safeEqual(user, username) && safeEqual(pass, password);
  } catch {
    return false;
  }
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/assets")
  ) {
    return NextResponse.next();
  }

  if (!isAuthorized(req)) {
    return unauthorizedResponse();
  }

  const username = process.env.DASHBOARD_BASIC_AUTH_USER || "";
  const password = process.env.DASHBOARD_BASIC_AUTH_PASS || "";
  const res = NextResponse.next();
  res.cookies.set({
    name: AUTH_COOKIE,
    value: `${username}:${password}`,
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
  });
  return res;
}

export const config = {
  matcher: ["/((?!.*\\..*).*)", "/api/:path*"],
};
