// Optimistic auth redirects. Real authorization happens in requireStaff()
// on every page and server action; this only avoids rendering for anonymous users.
import { NextResponse, type NextRequest } from "next/server";
import { CUSTOMER_COOKIE, STAFF_COOKIE, verifyToken } from "@/lib/jwt";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/erp") && pathname !== "/erp/login") {
    const t = await verifyToken(req.cookies.get(STAFF_COOKIE)?.value);
    if (!t || t.kind !== "staff") return NextResponse.redirect(new URL("/erp/login", req.url));
  }

  const customerOnly =
    pathname === "/checkout" ||
    (pathname.startsWith("/account") && !["/account/login", "/account/register"].includes(pathname));
  if (customerOnly) {
    const t = await verifyToken(req.cookies.get(CUSTOMER_COOKIE)?.value);
    if (!t || t.kind !== "customer") {
      const url = new URL("/account/login", req.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/erp/:path*", "/account/:path*", "/checkout"],
};
