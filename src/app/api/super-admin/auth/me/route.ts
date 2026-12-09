import { NextResponse } from "next/server";
import { requireSuperAdminApi } from "@/lib/auth";

export async function GET() {
  const auth = await requireSuperAdminApi();
  if (auth.error) return auth.error;
  return NextResponse.json({ user: auth.admin });
}
