import { NextResponse, type NextRequest } from "next/server";
import { destinationFor } from "@/lib/roles";
import { getOptionalUser } from "@/lib/server";

/** Google sends people back here, where we know their role and can pick the right dashboard. */
export async function GET(request: NextRequest) {
  const user = await getOptionalUser();
  const path = user ? destinationFor(user.role, request.nextUrl.searchParams.get("next")) : "/login?error=session";
  return NextResponse.redirect(new URL(path, request.url));
}
