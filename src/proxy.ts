import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isValidSessionToken } from "@/lib/server/session-token";

const LOGIN_PATH = "/prihlasenie";
const PUBLIC_PATHS = new Set([LOGIN_PATH, "/registracia"]);
const SELF_AUTHENTICATED_PATHS = new Set(["/api/cviky/video-upload"]);

export function proxy(request: NextRequest) {
  if (SELF_AUTHENTICATED_PATHS.has(request.nextUrl.pathname)) return NextResponse.next();
  let authenticated = false;
  try {
    authenticated = isValidSessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  } catch {
    authenticated = false;
  }

  const onPublicPage = PUBLIC_PATHS.has(request.nextUrl.pathname);
  if (!authenticated && request.nextUrl.pathname.startsWith("/api/")) {
    return Response.json({ error: "Nie ste prihlásená." }, { status: 401 });
  }
  if (!authenticated && !onPublicPage) {
    return NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  }
  if (authenticated && onPublicPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|svg|ico|webp|jpg)$).*)"],
};
