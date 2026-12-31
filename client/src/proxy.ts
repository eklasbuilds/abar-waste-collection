import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/** A quick first check that a session cookie exists. The layouts and the API do the real verification. */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request, { cookiePrefix: "abar" })) return NextResponse.next();
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/dashboard/:path*", "/operator/:path*", "/admin/:path*"] };
