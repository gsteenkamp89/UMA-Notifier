import type { NextRequest } from "next/server";
import { HttpError } from "./errors";

/**
 * Validates that a request has the correct cron secret.
 * Throws HttpError 401 if invalid.
 */
export function validateCronAuth(request: NextRequest): void {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    throw new HttpError({
      statusCode: 500,
      msg: "CRON_SECRET not configured",
    });
  }

  // Check Authorization header
  const authHeader = request.headers.get("authorization");
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "");
    if (token === cronSecret) return;
  }

  // Vercel cron sends secret in query param
  const url = new URL(request.url);
  const secret = url.searchParams.get("secret");
  if (secret === cronSecret) return;

  throw new HttpError({ statusCode: 401, msg: "Unauthorized" });
}

/**
 * Validates the secret Telegram echoes back on every webhook call,
 * as registered by `pnpm setup:webhook`.
 * Throws HttpError 401 if invalid.
 */
export function validateTelegramWebhookAuth(request: NextRequest): void {
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const received = request.headers.get("x-telegram-bot-api-secret-token");
  if (!webhookSecret || received !== webhookSecret) {
    throw new HttpError({ statusCode: 401, msg: "Unauthorized" });
  }
}

/**
 * Validates that a request originates from the same domain.
 * Throws HttpError 403 if the origin is not allowed.
 */
export function validateSameOrigin(request: NextRequest): void {
  // In development, allow all requests for easier testing
  if (process.env.NODE_ENV === "development") {
    return;
  }

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  const allowedHost = process.env.NEXT_PUBLIC_APP_URL;
  if (!allowedHost) {
    console.warn("NEXT_PUBLIC_APP_URL not set, rejecting request");
    throw new HttpError({ statusCode: 403, msg: "Forbidden" });
  }

  // Check origin header (set by browsers for cross-origin requests)
  if (origin && origin === allowedHost) {
    return;
  }

  // Fall back to referer for same-origin requests
  if (referer?.startsWith(allowedHost)) {
    return;
  }

  throw new HttpError({ statusCode: 403, msg: "Forbidden" });
}
