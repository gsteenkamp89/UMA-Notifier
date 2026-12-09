const REPO_URL = "https://github.com/gsteenkamp89/UMA-Notifier";

export function DemoBanner() {
  if (process.env.DEMO_INACTIVE !== "true") return null;

  return (
    <div className="w-full border-b border-border bg-muted">
      <p className="mx-auto max-w-7xl px-4 py-2.5 text-center text-sm text-muted-foreground">
        <span className="mr-2 rounded-full bg-red-600/10 px-2 py-0.5 font-medium text-red-600">
          Demo
        </span>
        No Telegram bot is connected, so sign-ups won&apos;t get notifications.{" "}
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Run your own copy
        </a>
      </p>
    </div>
  );
}
