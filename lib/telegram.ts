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
  text: string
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
  const phaseLabel = phase === "commit" ? "Commit" : "Reveal";
  const actionMessage =
    phase === "commit"
      ? "Please commit your vote before the phase ends."
      : "Please reveal your vote before the phase ends.";

  return `*UMA Vote Action Required*

*Phase:* ${phaseLabel}
*Round:* ${roundId}
*Pending Requests:* ${pendingRequestsCount}

${actionMessage}

*Wallet:* \`${truncatedAddress}\``;
}

export async function sendWelcomeMessage(chatId: string): Promise<boolean> {
  const text = `Welcome to UMA Vote Notifier!

Your chat ID is: \`${chatId}\`

Enter this ID in the sign-up form to receive vote notifications.`;

  return sendMessage(chatId, text);
}
