import { handleSchedule } from "@vercel/schedules";
import {
  getAllUsersWithWallets,
  updateUserLastNotifiedAt,
  updateWalletNotification,
} from "@/lib/db/queries";
import { formatWalletVoteNotification, sendMessage } from "@/lib/telegram";
import { getWalletVoteStatus } from "@/lib/uma";
import {
  getCurrentHourInTimezone,
  isNotificationHour,
  shouldNotify,
} from "@/lib/utils";
import type { User, Wallet } from "@/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type WalletResult = {
  walletId: string;
  walletAddress: string;
  notified: boolean;
  reason: string;
};

type UserResult = {
  userId: string;
  walletResults: WalletResult[];
};

async function processWallet(
  wallet: Wallet,
  user: User,
  currentHour: number,
): Promise<WalletResult> {
  const result: WalletResult = {
    walletId: wallet.id,
    walletAddress: wallet.address,
    notified: false,
    reason: "",
  };

  try {
    // Check notification timing per wallet (at most one per hour per round)
    const voteStatus = await getWalletVoteStatus(
      wallet.address,
      wallet.responsibilities,
    );

    // Check if there are pending requests
    if (voteStatus.pendingRequestsCount === 0) {
      result.reason = "No pending requests";
      return result;
    }

    // Check if action is required for any responsibility
    if (voteStatus.actionsRequired.length === 0) {
      result.reason = "No action required";
      return result;
    }

    // Check if already notified this hour for this round
    if (
      !shouldNotify(
        wallet.lastNotifiedRound,
        wallet.lastNotifiedHour,
        voteStatus.roundId,
        currentHour,
      )
    ) {
      result.reason = "Already notified this hour";
      return result;
    }

    // Send notification for this wallet
    const message = formatWalletVoteNotification({
      walletAddress: wallet.address,
      roundId: voteStatus.roundId,
      pendingRequestsCount: voteStatus.pendingRequestsCount,
      actionsRequired: voteStatus.actionsRequired,
    });

    const sent = await sendMessage(user.telegramChatId, message);

    if (sent) {
      await updateWalletNotification(
        wallet.id,
        voteStatus.roundId,
        currentHour,
      );
      result.notified = true;
      const actions = voteStatus.actionsRequired
        .map((a) => `${a.action} (${a.responsibility.type})`)
        .join(", ");
      result.reason = `Notified: ${actions}`;
    } else {
      result.reason = "Failed to send Telegram message";
    }
  } catch (error) {
    result.reason = `Error: ${
      error instanceof Error ? error.message : "Unknown error"
    }`;
    console.error(`Error processing wallet ${wallet.address}:`, error);
  }

  return result;
}

async function processUser(user: User, wallets: Wallet[]): Promise<UserResult> {
  const result: UserResult = {
    userId: user.id,
    walletResults: [],
  };

  // Check if current hour is a notification hour for this user
  if (!isNotificationHour(user.timezone, user.notificationHours)) {
    result.walletResults = wallets.map((w) => ({
      walletId: w.id,
      walletAddress: w.address,
      notified: false,
      reason: "Not a notification hour",
    }));
    return result;
  }

  const currentHour = getCurrentHourInTimezone(user.timezone);

  // Process all wallets for this user in parallel
  result.walletResults = await Promise.all(
    wallets.map((wallet) => processWallet(wallet, user, currentHour)),
  );

  // Update user's lastNotifiedAt if any wallet was notified
  const anyNotified = result.walletResults.some((r) => r.notified);
  if (anyNotified) {
    await updateUserLastNotifiedAt(user.id);
  }

  return result;
}

export const POST = handleSchedule(async ({ executionId }) => {
  const usersWithWallets = await getAllUsersWithWallets();
  const results = await Promise.all(
    usersWithWallets.map(({ user, wallets }) => processUser(user, wallets)),
  );

  const walletResults = results.flatMap((r) => r.walletResults);

  console.log("Cron job completed:", {
    executionId,
    usersProcessed: results.length,
    walletsProcessed: walletResults.length,
    walletsNotified: walletResults.filter((wr) => wr.notified).length,
    details: results.map((r) => ({
      userId: r.userId.slice(0, 8),
      wallets: r.walletResults.map((wr) => ({
        address: `${wr.walletAddress.slice(0, 10)}...`,
        notified: wr.notified,
        reason: wr.reason,
      })),
    })),
  });
});
