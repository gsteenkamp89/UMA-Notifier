import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { isAddress } from "viem";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isValidEthereumAddress(address: string): boolean {
  return isAddress(address);
}

export function isValidTelegramChatId(chatId: string): boolean {
  // Chat ID can be a numeric ID or a username starting with @
  if (chatId.startsWith("@")) {
    return chatId.length > 1 && /^@[a-zA-Z0-9_]+$/.test(chatId);
  }
  return /^-?\d+$/.test(chatId);
}

export function getCurrentHourInTimezone(timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      hour12: false,
    });
    const hour = formatter.format(new Date());
    return parseInt(hour, 10);
  } catch {
    // Fallback to UTC if timezone is invalid
    return new Date().getUTCHours();
  }
}

export function isNotificationHour(
  timezone: string,
  notificationHours: number[],
): boolean {
  const currentHour = getCurrentHourInTimezone(timezone);
  return notificationHours.includes(currentHour);
}

export function shouldNotify(
  lastNotifiedRound: number | null,
  lastNotifiedHour: number | null,
  currentRound: number,
  currentHour: number,
): boolean {
  // Always notify if this is a new round
  if (lastNotifiedRound !== currentRound) {
    return true;
  }

  // Notify if we haven't notified this hour yet
  return lastNotifiedHour !== currentHour;
}

export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function getTimezoneOffset(timezone: string): number {
  const now = new Date();
  const utcDate = new Date(now.toLocaleString("en-US", { timeZone: "UTC" }));
  const tzDate = new Date(now.toLocaleString("en-US", { timeZone: timezone }));
  return (tzDate.getTime() - utcDate.getTime()) / (1000 * 60);
}

function formatOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absMinutes = Math.abs(offsetMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  return `GMT${sign}${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

function formatTimezoneName(timezone: string): string {
  // Convert "America/New_York" to "America/New York"
  return timezone.replace(/_/g, " ");
}

let cachedTimezones: { value: string; label: string }[] | null = null;

// Only include canonical Continent/City format timezones
const CANONICAL_PREFIXES = [
  "Africa/",
  "America/",
  "Antarctica/",
  "Asia/",
  "Atlantic/",
  "Australia/",
  "Europe/",
  "Indian/",
  "Pacific/",
];

function isCanonicalTimezone(tz: string): boolean {
  if (tz === "UTC") return true;
  return CANONICAL_PREFIXES.some((prefix) => tz.startsWith(prefix));
}

export function getTimezones(): { value: string; label: string }[] {
  if (cachedTimezones) {
    return cachedTimezones;
  }

  const allTimezones = Intl.supportedValuesOf("timeZone");
  const canonicalTimezones = allTimezones.filter(isCanonicalTimezone);

  const timezonesWithOffset = canonicalTimezones.map((tz) => {
    const offset = getTimezoneOffset(tz);
    const offsetStr = formatOffset(offset);
    return {
      value: tz,
      label: `(${offsetStr}) ${formatTimezoneName(tz)}`,
      offset,
    };
  });

  // Sort by offset, then alphabetically by name
  timezonesWithOffset.sort((a, b) => {
    if (a.offset !== b.offset) {
      return a.offset - b.offset;
    }
    return a.value.localeCompare(b.value);
  });

  cachedTimezones = timezonesWithOffset.map(({ value, label }) => ({
    value,
    label,
  }));

  return cachedTimezones;
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

export function truncateAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

const PHASE_LENGTH = 86400; // 24 hours in seconds (matches UMA voting contract)

/** Computes the time remaining until the current vote phase ends, as a human-readable string. */
export function getTimeRemainingInPhase(): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const roundLength = PHASE_LENGTH * 2;
  const roundId = Math.floor(nowSeconds / roundLength);
  const phase = Math.floor(nowSeconds / PHASE_LENGTH) % 2;
  const roundEndTime = roundLength * (roundId + 1);
  const phaseEndTime = phase === 0 ? roundEndTime - PHASE_LENGTH : roundEndTime;

  const remainingSeconds = phaseEndTime - nowSeconds;
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);

  if (hours > 0) {
    return `~${hours}h ${minutes}m`;
  }
  return `~${minutes}m`;
}
