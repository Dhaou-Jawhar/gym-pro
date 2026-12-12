import { NextResponse, type NextRequest } from "next/server";

const locales = ["fr", "ar"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;

  // Saved choice wins; otherwise Arabic only if it's the browser's first language.
  const saved = request.cookies.get("lang")?.value;
  const preferred = request.headers.get("accept-language")?.trim().toLowerCase().startsWith("ar") ? "ar" : "fr";
  const locale = saved && locales.includes(saved) ? saved : preferred;

  request.nextUrl.pathname = `/${locale}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Skip Next internals, API routes, generated icons and files with an extension (icon.svg, manifest.webmanifest...).
  matcher: ["/((?!_next|api/|apple-icon|.*\\..*).*)"],
};
