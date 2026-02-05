import { type NextRequest, NextResponse } from "next/server";
import {
  createUser,
  deletePendingRegistration,
  getPendingRegistration,
  getUserByWallet,
} from "@/lib/db/queries";
import {
  sendConnectionErrorMessage,
  sendConnectionSuccessMessage,
  sendWelcomeMessage,
} from "@/lib/telegram";
import { validateBodyParams } from "../../_utils/_validation";
import { telegramUpdateSchema } from "../../_utils/schemas";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    console.log("[WEBHOOK] Received update:", JSON.stringify(body, null, 2));

    const update = validateBodyParams(body, telegramUpdateSchema);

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

  // Check if wallet was registered while user was clicking the link
  const existingUser = await getUserByWallet(pending.walletAddress);
  if (existingUser) {
    console.log("[REGISTRATION] Failed - wallet already registered:", {
      timestamp: new Date().toISOString(),
      chatId,
      walletAddress: pending.walletAddress,
    });
    await sendConnectionErrorMessage(chatId);
    return;
  }

  console.log("[REGISTRATION] Creating user:", {
    timestamp: new Date().toISOString(),
    name: pending.name,
    walletAddress: pending.walletAddress,
    telegramChatId: chatId,
    timezone: pending.timezone,
    notificationWindow: pending.notificationWindow,
    notificationInterval: pending.notificationInterval,
  });

  // Create the user and delete the pending registration
  const user = await createUser({
    name: pending.name,
    walletAddress: pending.walletAddress,
    telegramChatId: chatId,
    timezone: pending.timezone,
    notificationWindow: pending.notificationWindow,
    notificationInterval: pending.notificationInterval,
  });

  await deletePendingRegistration(token);

  console.log("[REGISTRATION] User created successfully:", {
    timestamp: new Date().toISOString(),
    userId: user.id,
    name: user.name,
    walletAddress: user.walletAddress,
    telegramChatId: user.telegramChatId,
    timezone: user.timezone,
    notificationWindow: user.notificationWindow,
    notificationInterval: user.notificationInterval,
  });

  // Send success message with schedule details
  await sendConnectionSuccessMessage(chatId, {
    name: pending.name,
    walletAddress: pending.walletAddress,
    timezone: pending.timezone,
    notificationWindow: pending.notificationWindow,
    notificationInterval: pending.notificationInterval,
  });
}

// Telegram might send GET requests for verification
export async function GET() {
  return NextResponse.json({ ok: true, message: "Telegram webhook endpoint" });
}
