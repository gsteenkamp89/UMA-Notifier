import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required. Set it in .env.local.`);
  }
  return value;
}

async function callTelegram(
  token: string,
  method: string,
  body?: Record<string, unknown>,
): Promise<unknown> {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    },
  );
  const data = (await response.json()) as {
    ok: boolean;
    description?: string;
    result?: unknown;
  };
  if (!data.ok) {
    throw new Error(`${method} failed: ${data.description ?? response.status}`);
  }
  return data.result;
}

async function main() {
  const token = requireEnv("TELEGRAM_BOT_TOKEN");
  const secret = requireEnv("TELEGRAM_WEBHOOK_SECRET");
  const baseUrl = process.argv[2] ?? requireEnv("NEXT_PUBLIC_APP_URL");
  const url = `${baseUrl.replace(/\/$/, "")}/api/telegram/webhook`;

  await callTelegram(token, "setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });

  const info = (await callTelegram(token, "getWebhookInfo")) as {
    url: string;
    pending_update_count: number;
    last_error_message?: string;
  };
  console.log(`Webhook set: ${info.url}`);
  if (info.last_error_message) {
    console.log(`Last error from Telegram: ${info.last_error_message}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
