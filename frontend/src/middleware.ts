import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_AUTH_ROUTES = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/coding-profiles",
  "/ai-analysis",
  "/mock-interview",
  "/cs-fundamentals",
  "/revisions",
  "/billing",
  "/onboarding",
] as const;

const REFRESH_COOKIE_NAME = "refresh_token";

function isProtectedRoute(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function redirectToPath(request: NextRequest, pathname: string, nextParam?: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  if (nextParam) {
    url.searchParams.set("next", nextParam);
  }
  return NextResponse.redirect(url);
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasRefreshCookie = Boolean(request.cookies.get(REFRESH_COOKIE_NAME)?.value);

  // Always serve the public landing page at "/" so new and visiting users start here.
  if (pathname === "/") {
    return NextResponse.next();
  }

  if (PUBLIC_AUTH_ROUTES.has(pathname)) {
    const isExpired = request.nextUrl.searchParams.get("reason") === "expired";
    if (hasRefreshCookie && !isExpired) {
      return redirectToPath(request, "/dashboard");
    }
    const response = NextResponse.next();
    if (isExpired && hasRefreshCookie) {
      response.cookies.delete(REFRESH_COOKIE_NAME);
    }
    return response;
  }

  // Unauthenticated / new visitors hitting protected app routes start at the landing page.
  if (isProtectedRoute(pathname) && !hasRefreshCookie) {
    return redirectToPath(request, "/");
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
