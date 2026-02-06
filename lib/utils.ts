import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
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

export function getTimezones(): { value: string; label: string }[] {
  return [
    { value: "America/New_York", label: "Eastern Time (ET)" },
    { value: "America/Chicago", label: "Central Time (CT)" },
    { value: "America/Denver", label: "Mountain Time (MT)" },
    { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
    { value: "America/Anchorage", label: "Alaska Time (AKT)" },
    { value: "Pacific/Honolulu", label: "Hawaii Time (HT)" },
    { value: "Europe/London", label: "London (GMT/BST)" },
    { value: "Europe/Paris", label: "Central European (CET)" },
    { value: "Europe/Helsinki", label: "Eastern European (EET)" },
    { value: "Asia/Dubai", label: "Gulf Standard (GST)" },
    { value: "Asia/Kolkata", label: "India Standard (IST)" },
    { value: "Asia/Singapore", label: "Singapore (SGT)" },
    { value: "Asia/Tokyo", label: "Japan Standard (JST)" },
    { value: "Asia/Shanghai", label: "China Standard (CST)" },
    { value: "Australia/Sydney", label: "Australian Eastern (AEST)" },
    { value: "Pacific/Auckland", label: "New Zealand (NZST)" },
    { value: "UTC", label: "UTC" },
  ];
}

export function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}
