import { NextRequest, NextResponse } from "next/server";
import { validateCronSecret } from "@/lib/auth";
import { getAllUsers, updateUserNotification } from "@/lib/kv";
import { getVoteStatus } from "@/lib/uma";
import { sendMessage, formatVoteNotification } from "@/lib/telegram";
import { isWithinNotificationWindow, shouldNotify } from "@/lib/utils";
import type { User } from "@/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function processUser(user: User): Promise<{
  userId: string;
  walletAddress: string;
  notified: boolean;
  reason: string;
}> {
  const result = {
    userId: user.id,
    walletAddress: user.walletAddress,
    notified: false,
    reason: "",
  };

  try {
    // Check if within notification window
    if (
      !isWithinNotificationWindow(
        user.timezone,
        user.notificationWindow.startHour,
        user.notificationWindow.endHour
      )
    ) {
      result.reason = "Outside notification window";
      return result;
    }

    // Get vote status from UMA contract
    const voteStatus = await getVoteStatus(user.walletAddress);

    // Check if there are pending requests
    if (voteStatus.pendingRequestsCount === 0) {
      result.reason = "No pending requests";
      return result;
    }

    // Check if action is required
    if (!voteStatus.actionRequired) {
      result.reason = "No action required";
      return result;
    }

    // Check notification timing
    if (
      !shouldNotify(
        user.lastNotifiedAt,
        user.notificationInterval,
        user.lastNotifiedRound,
        voteStatus.roundId
      )
    ) {
      result.reason = "Too soon since last notification";
      return result;
    }

    // Send notification
    const message = formatVoteNotification({
      phase: voteStatus.actionRequired,
      roundId: voteStatus.roundId,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      walletAddress: user.walletAddress,
    });

    const sent = await sendMessage(user.telegramChatId, message);

    if (sent) {
      await updateUserNotification(user.id, voteStatus.roundId);
      result.notified = true;
      result.reason = `Notified: ${voteStatus.actionRequired} required`;
    } else {
      result.reason = "Failed to send Telegram message";
    }
  } catch (error) {
    result.reason = `Error: ${error instanceof Error ? error.message : "Unknown error"}`;
    console.error(`Error processing user ${user.id}:`, error);
  }

  return result;
}

export async function GET(request: NextRequest) {
  // Validate cron secret
  if (!validateCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const users = await getAllUsers();

    if (users.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No users to process",
        processed: 0,
        notified: 0,
      });
    }

    // Process all users in parallel
    const results = await Promise.all(users.map(processUser));

    const notifiedCount = results.filter((r) => r.notified).length;

    console.log("Cron job completed:", {
      processed: results.length,
      notified: notifiedCount,
      results: results.map((r) => ({
        wallet: r.walletAddress.slice(0, 10) + "...",
        notified: r.notified,
        reason: r.reason,
      })),
    });

    return NextResponse.json({
      success: true,
      processed: results.length,
      notified: notifiedCount,
      details: results,
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return NextResponse.json(
      { error: "Cron job failed", details: String(error) },
      { status: 500 }
    );
  }
}
