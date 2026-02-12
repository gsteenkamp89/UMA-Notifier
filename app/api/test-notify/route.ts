import { type NextRequest, NextResponse } from "next/server";
import { getAllUsersWithWallets } from "@/lib/db/queries";
import { formatWalletVoteNotification, sendMessage } from "@/lib/telegram";
import { getWalletVoteStatus } from "@/lib/uma";
import type { User, Wallet } from "@/types";
import { validateCronAuth } from "../_utils/auth";
import { handleApiError } from "../_utils/errors";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type WalletResult = {
  walletId: string;
  walletAddress: string;
  notified: boolean;
  error?: string;
  status?: {
    roundId: number;
    phase: string;
    pendingRequestsCount: number;
    committedAs: { staker: boolean; delegate: boolean };
    revealedAs: { staker: boolean; delegate: boolean };
  };
};

async function processWallet(
  wallet: Wallet,
  user: User,
): Promise<WalletResult> {
  const result: WalletResult = {
    walletId: wallet.id,
    walletAddress: wallet.address,
    notified: false,
  };

  try {
    const voteStatus = await getWalletVoteStatus(
      wallet.address,
      wallet.responsibilities,
    );

    result.status = {
      roundId: voteStatus.roundId,
      phase: voteStatus.phase,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      committedAs: voteStatus.committedAs,
      revealedAs: voteStatus.revealedAs,
    };

    // Always send notification for test (regardless of action required)
    const message = formatWalletVoteNotification({
      walletAddress: wallet.address,
      roundId: voteStatus.roundId,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      actionsRequired:
        voteStatus.actionsRequired.length > 0
          ? voteStatus.actionsRequired
          : wallet.responsibilities.map((r) => ({
              responsibility: r,
              action: voteStatus.phase as "commit" | "reveal",
            })),
    });

    const sent = await sendMessage(user.telegramChatId, message);

    if (sent) {
      result.notified = true;
    } else {
      result.error = "Failed to send Telegram message";
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : "Unknown error";
    console.error(`Error processing wallet ${wallet.address}:`, error);
  }

  return result;
}

export async function GET(request: NextRequest) {
  try {
    validateCronAuth(request);

    const usersWithWallets = await getAllUsersWithWallets();

    if (usersWithWallets.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No users to process",
        processed: 0,
        notified: 0,
      });
    }

    // Process all wallets for all users
    const allResults: Array<{
      userId: string;
      walletResults: WalletResult[];
    }> = [];

    for (const { user, wallets } of usersWithWallets) {
      const walletResults = await Promise.all(
        wallets.map((wallet) => processWallet(wallet, user)),
      );
      allResults.push({ userId: user.id, walletResults });
    }

    const totalNotified = allResults.reduce(
      (sum, r) => sum + r.walletResults.filter((wr) => wr.notified).length,
      0,
    );

    const totalProcessed = allResults.reduce(
      (sum, r) => sum + r.walletResults.length,
      0,
    );

    console.log("Test notify completed:", {
      usersProcessed: allResults.length,
      walletsProcessed: totalProcessed,
      walletsNotified: totalNotified,
    });

    return NextResponse.json({
      success: true,
      usersProcessed: allResults.length,
      walletsProcessed: totalProcessed,
      walletsNotified: totalNotified,
      details: allResults,
    });
  } catch (error) {
    return handleApiError(error, "Test notify error");
  }
}
