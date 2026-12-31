import type { NextRequest } from "next/server";
import { readEnv } from "@/server/env";

/** Throws on purpose, to prove errors reach error tracking. Not found unless the token matches. */
export function GET(request: NextRequest): Response {
  const token = readEnv().DEBUG_ERROR_TOKEN;
  if (!token || request.nextUrl.searchParams.get("token") !== token) {
    return new Response("Not found", { status: 404 });
  }
  throw new Error("Deliberate error from /api/debug-error");
}
