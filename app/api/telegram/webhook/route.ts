import { type NextRequest, NextResponse } from "next/server";
import {
  createUser,
  deletePendingRegistration,
  getPendingRegistration,
  getUserByWalletAddress,
} from "@/lib/db/queries";
import {
  sendConnectionErrorMessage,
  sendConnectionSuccessMessage,
  sendWelcomeMessage,
} from "@/lib/telegram";
import { validateBodyParams } from "../../_utils/_validation";
import { validateTelegramWebhookAuth } from "../../_utils/auth";
import { handleApiError } from "../../_utils/errors";
import { telegramUpdateSchema } from "../../_utils/schemas";

export async function POST(request: NextRequest) {
  try {
    validateTelegramWebhookAuth(request);
  } catch (error) {
    return handleApiError(error, "[WEBHOOK] Rejected request");
  }

  try {
    const update = await validateBodyParams(request, telegramUpdateSchema);

    console.log("[WEBHOOK] Received update:", JSON.stringify(update, null, 2));

    // Only process messages
    if (!update.message) {
      console.log("[WEBHOOK] No message in update, skipping");
      return NextResponse.json({ ok: true });
    }

    const { message } = update;
    const chatId = message.chat.id.toString();
    const text = message.text?.trim() ?? "";

    console.log("[WEBHOOK] Processing message:", { chatId, text });

    // Handle /start command (with or without token)
    if (text.startsWith("/start")) {
      const parts = text.split(/\s+/);
      const token = parts[1]; // may be undefined

      console.log("[WEBHOOK] /start command detected:", {
        hasToken: !!token,
        token: token?.slice(0, 8),
      });

      if (token) {
        // Token provided - attempt to complete registration
        await handleStartWithToken(chatId, token);
      } else {
        // No token - send generic welcome
        console.log("[WEBHOOK] No token provided, sending welcome message");
        await sendWelcomeMessage(chatId);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[WEBHOOK] Error processing update:", error);
    return NextResponse.json({ ok: true }); // Always return 200 to Telegram
  }
}

async function handleStartWithToken(chatId: string, token: string) {
  // Fetch and consume the pending registration
  const pending = await getPendingRegistration(token);

  if (!pending) {
    console.log("[REGISTRATION] Failed - token expired or invalid:", {
      timestamp: new Date().toISOString(),
      chatId,
      token: `${token.slice(0, 8)}...`,
    });
    await sendConnectionErrorMessage(chatId);
    return;
  }

  // Check if any wallet was registered while user was clicking the link
  for (const wallet of pending.wallets) {
    const existingUser = await getUserByWalletAddress(wallet.address);
    if (existingUser) {
      console.log("[REGISTRATION] Failed - wallet already registered:", {
        timestamp: new Date().toISOString(),
        chatId,
        walletAddress: wallet.address,
      });
      await sendConnectionErrorMessage(chatId);
      return;
    }
  }

  console.log("[REGISTRATION] Creating user:", {
    timestamp: new Date().toISOString(),
    wallets: pending.wallets.map((w) => w.address),
    telegramChatId: chatId,
    timezone: pending.timezone,
    notificationHours: pending.notificationHours,
  });

  // Create the user with all wallets and delete the pending registration
  const { user, wallets } = await createUser({
    wallets: pending.wallets,
    telegramChatId: chatId,
    timezone: pending.timezone,
    notificationHours: pending.notificationHours,
  });

  await deletePendingRegistration(token);

  console.log("[REGISTRATION] User created successfully:", {
    timestamp: new Date().toISOString(),
    userId: user.id,
    walletCount: wallets.length,
    telegramChatId: user.telegramChatId,
    timezone: user.timezone,
    notificationHours: user.notificationHours,
  });

  // Send success message with schedule details
  await sendConnectionSuccessMessage(chatId, {
    wallets: pending.wallets.map((w) => w.address),
    timezone: pending.timezone,
    notificationHours: pending.notificationHours,
  });
}

// Telegram might send GET requests for verification
export async function GET() {
  return NextResponse.json({ ok: true, message: "Telegram webhook endpoint" });
}
