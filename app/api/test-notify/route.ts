import { type NextRequest, NextResponse } from "next/server";
import { getUserByWallet } from "@/lib/db/queries";
import { sendMessage } from "@/lib/telegram";
import { getVoteStatus } from "@/lib/uma";
import { validateCronAuth } from "../_utils/auth";
import { HttpError, handleApiError } from "../_utils/errors";
import { walletQuerySchema } from "../_utils/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function formatTestNotification(params: {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  hasCommitted: boolean;
  hasRevealed: boolean;
  walletAddress: string;
}): string {
  const {
    roundId,
    phase,
    pendingRequestsCount,
    hasCommitted,
    hasRevealed,
    walletAddress,
  } = params;
  const truncatedAddress = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
  const phaseLabel = phase === "commit" ? "Commit" : "Reveal";
  const commitStatus = hasCommitted ? "Yes" : "No";
  const revealStatus = hasRevealed ? "Yes" : "No";

  let statusMessage: string;
  if (pendingRequestsCount === 0) {
    statusMessage = "No active votes this round.";
  } else if (phase === "commit" && !hasCommitted) {
    statusMessage = "Action needed: Please commit your vote.";
  } else if (phase === "reveal" && hasCommitted && !hasRevealed) {
    statusMessage = "Action needed: Please reveal your vote.";
  } else {
    statusMessage = "You're all caught up!";
  }

  return `🚧🚧🚧 *TEST NOTIFICATION* 🚧🚧🚧

This is a test message to verify your notification setup is working correctly.

*Current Vote Status:*
• Round: ${roundId}
• Phase: ${phaseLabel}
• Pending Requests: ${pendingRequestsCount}
• Committed: ${commitStatus}
• Revealed: ${revealStatus}

${statusMessage}

*Wallet:* \`${truncatedAddress}\`

🚧🚧🚧 *END OF TEST* 🚧🚧🚧`;
}

export async function GET(request: NextRequest) {
  try {
    validateCronAuth(request);

    const searchParams = request.nextUrl.searchParams;
    const wallet = searchParams.get("wallet");

    const parsed = walletQuerySchema.safeParse({ wallet });
    if (!parsed.success) {
      throw new HttpError({
        statusCode: 400,
        msg: parsed.error.issues[0]?.message ?? "Invalid wallet address",
      });
    }

    const user = await getUserByWallet(parsed.data.wallet);

    if (!user) {
      throw new HttpError({
        statusCode: 404,
        msg: "No user found with this wallet address",
      });
    }

    // Get vote status from UMA contract
    const voteStatus = await getVoteStatus(user.walletAddress);

    // Send test notification
    const message = formatTestNotification({
      roundId: voteStatus.roundId,
      phase: voteStatus.phase,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      hasCommitted: voteStatus.hasCommitted,
      hasRevealed: voteStatus.hasRevealed,
      walletAddress: user.walletAddress,
    });

    const sent = await sendMessage(user.telegramChatId, message);

    if (!sent) {
      throw new HttpError({
        statusCode: 500,
        msg: "Failed to send Telegram message",
      });
    }

    console.log("[TEST-NOTIFY] Sent test notification:", {
      timestamp: new Date().toISOString(),
      walletAddress: user.walletAddress,
      telegramChatId: user.telegramChatId,
      voteStatus: {
        roundId: voteStatus.roundId,
        phase: voteStatus.phase,
        pendingRequestsCount: voteStatus.pendingRequestsCount,
        hasCommitted: voteStatus.hasCommitted,
        hasRevealed: voteStatus.hasRevealed,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Test notification sent",
      wallet: user.walletAddress,
      voteStatus: {
        roundId: voteStatus.roundId,
        phase: voteStatus.phase,
        pendingRequestsCount: voteStatus.pendingRequestsCount,
        hasCommitted: voteStatus.hasCommitted,
        hasRevealed: voteStatus.hasRevealed,
      },
    });
  } catch (error) {
    return handleApiError(error, "Test notify error");
  }
}
