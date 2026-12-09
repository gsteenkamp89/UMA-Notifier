import { type NextRequest, NextResponse } from "next/server";
import { getUserByWalletAddress } from "@/lib/db/queries";
import { formatWalletVoteNotification, sendMessage } from "@/lib/telegram";
import { getWalletVoteStatus } from "@/lib/uma";
import type { User, Wallet } from "@/types";
import { validateQueryParams } from "../_utils/_validation";
import { validateCronAuth } from "../_utils/auth";
import { HttpError, handleApiError } from "../_utils/errors";
import { walletQuerySchema } from "../_utils/schemas";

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

    const { wallet: address } = validateQueryParams(request, walletQuerySchema);

    const _user = await getUserByWalletAddress(address);

    if (!_user) {
      throw new HttpError({
        statusCode: 404,
      });
    }

    const { user, wallet } = _user;

    const results = await processWallet(wallet, user);

    console.log("Test notify completed:", {
      wallet: wallet,
      userId: user.id,
    });

    return NextResponse.json({
      success: true,
      walletProcessed: wallet.address,
      notified: results.notified,
      details: results.status,
    });
  } catch (error) {
    return handleApiError(error, "Test notify error");
  }
}
