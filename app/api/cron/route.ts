import { type NextRequest, NextResponse } from "next/server";
import { getAllUsers, updateUserNotification } from "@/lib/db/queries";
import { formatVoteNotification, sendMessage } from "@/lib/telegram";
import { getVoteStatus } from "@/lib/uma";
import {
  getCurrentHourInTimezone,
  isNotificationHour,
  shouldNotify,
} from "@/lib/utils";
import type { User } from "@/types";
import { validateCronAuth } from "../_utils/auth";
import { handleApiError } from "../_utils/errors";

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
    // Check if current hour is a notification hour
    if (!isNotificationHour(user.timezone, user.notificationHours)) {
      result.reason = "Not a notification hour";
      return result;
    }

    const currentHour = getCurrentHourInTimezone(user.timezone);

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

    // Check notification timing (at most one per hour per round)
    if (
      !shouldNotify(
        user.lastNotifiedRound,
        user.lastNotifiedHour,
        voteStatus.roundId,
        currentHour,
      )
    ) {
      result.reason = "Already notified this hour";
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
      await updateUserNotification(user.id, voteStatus.roundId, currentHour);
      result.notified = true;
      result.reason = `Notified: ${voteStatus.actionRequired} required`;
    } else {
      result.reason = "Failed to send Telegram message";
    }
  } catch (error) {
    result.reason = `Error: ${
      error instanceof Error ? error.message : "Unknown error"
    }`;
    console.error(`Error processing user ${user.id}:`, error);
  }

  return result;
}

export async function GET(request: NextRequest) {
  try {
    validateCronAuth(request);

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
        wallet: `${r.walletAddress.slice(0, 10)}...`,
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
    return handleApiError(error, "Cron job error");
  }
}
