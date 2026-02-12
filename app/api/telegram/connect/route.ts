import { type NextRequest, NextResponse } from "next/server";
import {
  createPendingRegistration,
  getUserByWalletAddress,
} from "@/lib/db/queries";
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

    // Check if any wallet is already registered
    for (const wallet of data.wallets) {
      const existingUser = await getUserByWalletAddress(wallet.address);
      if (existingUser) {
        throw new HttpError({
          statusCode: 409,
          msg: `Wallet ${wallet.address} is already registered`,
        });
      }
    }

    // Create pending registration with all wallets
    const token = await createPendingRegistration({
      wallets: data.wallets,
      timezone: data.timezone,
      notificationHours: data.notificationHours,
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
