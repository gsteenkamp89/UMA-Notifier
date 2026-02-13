import type { VotingResponsibility } from "@/types";

const TELEGRAM_API_BASE = "https://api.telegram.org/bot";

function getBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN environment variable is required");
  }
  return token;
}

export async function sendMessage(
  chatId: string,
  text: string,
): Promise<boolean> {
  const token = getBotToken();
  const url = `${TELEGRAM_API_BASE}${token}/sendMessage`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown",
      }),
    });

    const data = await response.json();
    return data.ok === true;
  } catch (error) {
    console.error("Failed to send Telegram message:", error);
    return false;
  }
}

export function formatVoteNotification(params: {
  phase: "commit" | "reveal";
  roundId: number;
  pendingRequestsCount: number;
  walletAddress: string;
}): string {
  const { phase, roundId, pendingRequestsCount, walletAddress } = params;
  const truncatedAddress = `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
  const phaseEmoji = phase === "commit" ? "📝" : "🔓";
  const phaseLabel = phase === "commit" ? "Commit" : "Reveal";
  const actionMessage =
    phase === "commit"
      ? "⏰ Please commit your vote before the phase ends."
      : "⏰ Please reveal your vote before the phase ends.";

  return `🗳️ *UMA Vote Action Required*

${phaseEmoji} *Phase:* ${phaseLabel}
🔢 *Round:* ${roundId}
📋 *Pending Requests:* ${pendingRequestsCount}

${actionMessage}

*Wallet:* \`${truncatedAddress}\``;
}

const truncateAddress = (addr: string) =>
  `${addr.slice(0, 6)}...${addr.slice(-4)}`;

export function formatWalletVoteNotification(params: {
  walletAddress: string;
  roundId: number;
  pendingRequestsCount: number;
  actionsRequired: Array<{
    responsibility: VotingResponsibility;
    action: "commit" | "reveal";
  }>;
}): string {
  const { walletAddress, roundId, pendingRequestsCount, actionsRequired } =
    params;

  const actionLines = actionsRequired.map((item) => {
    const actionLabel = item.action === "commit" ? "Commit" : "Reveal";
    if (item.responsibility.type === "staker") {
      return `• ${actionLabel} your vote (your tokens)`;
    } else {
      const delegator = truncateAddress(item.responsibility.delegatorAddress);
      return `• ${actionLabel} vote for \`${delegator}\` (delegated)`;
    }
  });

  return `*UMA Vote Action Required*

*Round:* ${roundId}
*Pending Requests:* ${pendingRequestsCount}
*Wallet:* \`${truncateAddress(walletAddress)}\`

*Actions needed:*
${actionLines.join("\n")}

Please complete these actions before the phase ends.`;
}

export async function sendWelcomeMessage(chatId: string): Promise<boolean> {
  const text = `👋 *Welcome to UMA Vote Notifier!*

🔔 To subscribe to notifications, please visit our website and use the "Connect Telegram" button.`;

  return sendMessage(chatId, text);
}

export async function sendConnectionSuccessMessage(
  chatId: string,
  params: {
    wallets: string[];
    timezone: string;
    notificationHours: number[];
  },
): Promise<boolean> {
  const { wallets, timezone, notificationHours } = params;
  const formatHour = (h: number) => `${h.toString().padStart(2, "0")}:00`;
  const truncateAddress = (addr: string) =>
    `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  const walletsText = wallets
    .map((addr) => `• \`${truncateAddress(addr)}\``)
    .join("\n");

  const hoursText =
    notificationHours.length <= 5
      ? notificationHours.map(formatHour).join(", ")
      : `${notificationHours.length} hours selected`;

  const text = `✅ *You're all set!*

🔔 You'll now receive notifications when you need to commit or reveal votes during active UMA voting rounds.

*Your notification schedule:*
*Wallets:*
${walletsText}
• Timezone: ${timezone}
• Notification hours: ${hoursText}

🔧 To unsubscribe or update your preferences, visit our website.`;

  return sendMessage(chatId, text);
}

export async function sendConnectionErrorMessage(
  chatId: string,
): Promise<boolean> {
  const text = `❌ *Link Expired*

Sorry, this link has expired or is invalid.

🔄 Please go back to the website and click "Connect Telegram" again to get a new link.`;

  return sendMessage(chatId, text);
}

export function getDeepLink(token: string): string {
  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) {
    throw new Error("TELEGRAM_BOT_USERNAME environment variable is required");
  }
  return `https://t.me/${botUsername}?start=${token}`;
}

export function formatVoteStatusMessage(params: {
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
  const phaseEmoji = phase === "commit" ? "📝" : "🔓";
  const phaseLabel = phase === "commit" ? "Commit" : "Reveal";
  const commitStatus = hasCommitted ? "✅ Yes" : "❌ No";
  const revealStatus = hasRevealed ? "✅ Yes" : "❌ No";

  let statusMessage: string;
  if (pendingRequestsCount === 0) {
    statusMessage = "😴 No active votes this round.";
  } else if (phase === "commit" && !hasCommitted) {
    statusMessage = "⚠️ *Action needed:* Please commit your vote!";
  } else if (phase === "reveal" && hasCommitted && !hasRevealed) {
    statusMessage = "⚠️ *Action needed:* Please reveal your vote!";
  } else {
    statusMessage = "✅ You're all caught up!";
  }

  return `🗳️ *UMA Vote Status*

${phaseEmoji} *Phase:* ${phaseLabel}
🔢 *Round:* ${roundId}
📋 *Pending Requests:* ${pendingRequestsCount}

📊 *Your Status:*
• Committed: ${commitStatus}
• Revealed: ${revealStatus}

${statusMessage}

💼 *Wallet:* \`${truncatedAddress}\``;
}
