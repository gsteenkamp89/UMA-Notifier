# UMA Vote Notifier

A Telegram notification bot for UMA token holders and delegates. Get notified when you need to commit or reveal votes during active UMA voting rounds.

![UMA Vote Notifier sign-up form on two phones, dark and light mode](docs/hero.png)

> [!NOTE]
> The [live demo](https://uma-notifier.vercel.app) is inactive: you can browse the sign-up form, but no Telegram bot is connected, so it won't send notifications. To try it end to end, follow [Getting Started](#getting-started) to run your own copy.

## Features

- **Telegram Notifications** - Receive timely reminders directly in Telegram
- **Timezone Aware** - Configure notifications in your local timezone
- **Flexible Scheduling** - Choose specific hours when you want to receive notifications
- **Smart Alerts** - Only notifies when action is required (pending commit or reveal)
- **Duplicate Prevention** - At most one notification per hour per voting round
- **Existing User Support** - Update your notification schedule anytime

## How It Works

1. Enter your wallet or delegate address
2. Select your timezone and preferred notification hours
3. Connect your Telegram account via the bot
4. Receive notifications when there are pending votes requiring your action

The bot checks the UMA VotingV2 contract hourly and sends notifications during commit and reveal phases when you haven't yet participated.

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: PostgreSQL (Neon serverless)
- **ORM**: Drizzle ORM with Drizzle Kit for migrations
- **Blockchain**: Ethereum mainnet via viem
- **Notifications**: Telegram Bot API
- **Styling**: Tailwind CSS + shadcn/ui
- **Deployment**: Vercel

## Getting Started

### Prerequisites

- Node.js 22+
- pnpm
- A Telegram bot token (create one via [@BotFather](https://t.me/BotFather))
- Ethereum RPC URL (e.g., Alchemy, Infura)
- Neon PostgreSQL database

### Installation

1. Clone the repository:

```bash
git clone https://github.com/gsteenkamp89/UMA-Notifier.git
cd UMA-Notifier
```

2. Install dependencies:

```bash
pnpm install
```

3. Copy the environment file and configure it:

```bash
cp .env.example .env.local
```

4. Set up your environment variables in `.env.local`:

| Variable | Description |
|----------|-------------|
| `ETHEREUM_RPC_URL` | Ethereum mainnet RPC endpoint |
| `POSTGRES_URL` | Neon PostgreSQL connection string (pooled) |
| `POSTGRES_URL_NON_POOLING` | Neon PostgreSQL connection string (direct), used by Drizzle Kit |
| `TELEGRAM_BOT_TOKEN` | Your Telegram bot token from BotFather |
| `TELEGRAM_BOT_USERNAME` | Your Telegram bot username (without @) |
| `TELEGRAM_WEBHOOK_SECRET` | Random string Telegram sends with every webhook call; requests without it are rejected |
| `CRON_SECRET` | Protects `/api/test-notify` (send a test notification for one wallet) |
| `NEXT_PUBLIC_APP_URL` | Your deployed app URL |
| `DEMO_INACTIVE` | Optional. `true` shows a banner saying the deployment is a demo with no bot connected |

5. Push the database schema:

```bash
pnpm db:push
```

6. Run the development server:

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

### Telegram Bot Setup

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Create a new bot with `/newbot`
3. Copy the bot token to `TELEGRAM_BOT_TOKEN` and the username to `TELEGRAM_BOT_USERNAME`
4. Set `TELEGRAM_WEBHOOK_SECRET` (`openssl rand -hex 32`) both in `.env.local` and in your Vercel env vars
5. Register the webhook. This points the bot at `NEXT_PUBLIC_APP_URL/api/telegram/webhook`:

```bash
pnpm setup:webhook
```

Telegram can't reach `localhost`. For local development, create a separate dev bot, expose your dev server with a tunnel such as `ngrok http 3000`, and pass the tunnel URL:

```bash
pnpm setup:webhook https://your-tunnel.ngrok-free.app
```

## Deployment

The app is designed for deployment on Vercel:

1. Connect your repository to Vercel
2. Add environment variables in the Vercel dashboard
3. Add Neon PostgreSQL via Vercel integrations (auto-populates DB env vars)
4. Deploy. The hourly `notify` job is declared in `vercel.json` as a [Vercel Schedule](https://vercel.com/docs/schedules) and works on the Hobby plan.

`/api/cron` is a private function: it has no public URL and only Vercel's scheduler can invoke it. To run it manually:

```bash
vercel schedules invoke notify          # production
vercel schedules invoke notify --local  # while `vercel dev` is running
```

Or open the project in the Vercel dashboard, go to **Schedules**, and click **Run Schedule**.

On Hobby, runs can arrive up to 15 minutes after the hour, and manual runs count toward the 5,000 runs per billing period.

Schedules only run on Vercel. If you host elsewhere, you'll need another scheduler to trigger the notification job hourly.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production |
| `pnpm start` | Start production server |
| `pnpm lint` | Run Biome linter |
| `pnpm format` | Format code with Biome |
| `pnpm db:push` | Push schema to database |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm setup:webhook [url]` | Register the Telegram webhook (defaults to `NEXT_PUBLIC_APP_URL`) |

## License

[MIT](LICENSE)
