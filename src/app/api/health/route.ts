import { NextResponse } from "next/server";

/** Liveness probe used by deployment smoke tests. Exposes no data. */
export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
