import { NextRequest, NextResponse } from "next/server";

export function validateApiToken(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  if (!authHeader) return false;

  const token = authHeader.replace("Bearer ", "");
  return token === process.env.API_SECRET_TOKEN;
}

export function unauthorizedResponse(): NextResponse {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function validateCronSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "");
    if (token === process.env.CRON_SECRET) return true;
  }

  // Vercel cron sends secret in query param
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret");
  return secret === process.env.CRON_SECRET;
}
