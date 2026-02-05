import { type NextRequest, NextResponse } from "next/server";
import { getAllUsers } from "@/lib/db/queries";
import { formatVoteStatusMessage, sendMessage } from "@/lib/telegram";
import { getVoteStatus } from "@/lib/uma";
import type { User } from "@/types";
import { validateCronAuth } from "../_utils/auth";
import { handleApiError } from "../_utils/errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function processUser(user: User): Promise<{
  userId: string;
  walletAddress: string;
  notified: boolean;
  error?: string;
  status?: {
    roundId: number;
    phase: string;
    pendingRequestsCount: number;
    hasCommitted: boolean;
    hasRevealed: boolean;
  };
}> {
  const result: {
    userId: string;
    walletAddress: string;
    notified: boolean;
    error?: string;
    status?: {
      roundId: number;
      phase: string;
      pendingRequestsCount: number;
      hasCommitted: boolean;
      hasRevealed: boolean;
    };
  } = {
    userId: user.id,
    walletAddress: user.walletAddress,
    notified: false,
  };

  try {
    // Get vote status from UMA contract
    const voteStatus = await getVoteStatus(user.walletAddress);

    result.status = {
      roundId: voteStatus.roundId,
      phase: voteStatus.phase,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      hasCommitted: voteStatus.hasCommitted,
      hasRevealed: voteStatus.hasRevealed,
    };

    // Always send status message regardless of action required or notification window
    const message = formatVoteStatusMessage({
      roundId: voteStatus.roundId,
      phase: voteStatus.phase,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      hasCommitted: voteStatus.hasCommitted,
      hasRevealed: voteStatus.hasRevealed,
      walletAddress: user.walletAddress,
    });

    const sent = await sendMessage(user.telegramChatId, message);

    if (sent) {
      result.notified = true;
    } else {
      result.error = "Failed to send Telegram message";
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : "Unknown error";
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

    console.log("Test notify completed:", {
      processed: results.length,
      notified: notifiedCount,
    });

    return NextResponse.json({
      success: true,
      processed: results.length,
      notified: notifiedCount,
      details: results,
    });
  } catch (error) {
    return handleApiError(error, "Test notify error");
  }
}
