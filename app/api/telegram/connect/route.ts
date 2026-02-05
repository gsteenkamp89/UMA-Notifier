import { type NextRequest, NextResponse } from "next/server";
import { createPendingRegistration, getUserByWallet } from "@/lib/db/queries";
import { getDeepLink } from "@/lib/telegram";
import { validateBodyParams } from "../../_utils/_validation";
import { validateSameOrigin } from "../../_utils/auth";
import { HttpError, handleApiError } from "../../_utils/errors";
import { connectTelegramSchema } from "../../_utils/schemas";

const PENDING_TTL_SECONDS = 15 * 60; // 15 minutes

export async function POST(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const body = await request.json();
    const data = validateBodyParams(body, connectTelegramSchema);

    // Check if wallet is already registered
    const existingUser = await getUserByWallet(data.walletAddress);
    if (existingUser) {
      throw new HttpError({
        statusCode: 409,
        msg: "This wallet address is already registered",
      });
    }

    // Create pending registration
    const token = await createPendingRegistration({
      name: data.name,
      walletAddress: data.walletAddress,
      timezone: data.timezone,
      notificationWindow: data.notificationWindow,
      notificationInterval: data.notificationInterval,
    });

    const deepLink = getDeepLink(token);
    const expiresAt = new Date(
      Date.now() + PENDING_TTL_SECONDS * 1000,
    ).toISOString();

    return NextResponse.json({
      token,
      deepLink,
      expiresAt,
    });
  } catch (error) {
    return handleApiError(error, "Telegram connect error");
  }
}
