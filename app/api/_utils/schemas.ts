import { z } from "zod";

// Regex patterns
const ETHEREUM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;
const TELEGRAM_CHAT_ID_REGEX = /^-?\d+$/;
const TELEGRAM_USERNAME_REGEX = /^@[a-zA-Z0-9_]+$/;

// Custom refinements
const ethereumAddress = z
  .string()
  .regex(ETHEREUM_ADDRESS_REGEX, "Invalid Ethereum address format");

const telegramChatId = z.string().refine(
  (val) => {
    if (val.startsWith("@")) {
      return val.length > 1 && TELEGRAM_USERNAME_REGEX.test(val);
    }
    return TELEGRAM_CHAT_ID_REGEX.test(val);
  },
  { message: "Invalid Telegram chat ID format" },
);

const notificationWindow = z.object({
  startHour: z
    .number()
    .int()
    .min(0, "Start hour must be between 0-23")
    .max(23, "Start hour must be between 0-23"),
  endHour: z
    .number()
    .int()
    .min(0, "End hour must be between 0-23")
    .max(23, "End hour must be between 0-23"),
});

const notificationInterval = z
  .number()
  .refine((val): val is 30 | 60 | 120 => [30, 60, 120].includes(val), {
    message: "Notification interval must be 30, 60, or 120 minutes",
  });

// ============ User Schemas ============

export const createUserSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .transform((val) => val.trim()),
  walletAddress: ethereumAddress,
  telegramChatId: telegramChatId,
  timezone: z.string().min(1, "Timezone is required"),
  notificationWindow: notificationWindow,
  notificationInterval: notificationInterval,
});

export const connectTelegramSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .transform((val) => val.trim()),
  walletAddress: ethereumAddress,
  timezone: z.string().min(1, "Timezone is required"),
  notificationWindow: notificationWindow,
  notificationInterval: notificationInterval,
});

export const updateUserSchema = z.object({
  walletAddress: ethereumAddress,
  name: z
    .string()
    .min(1, "Name cannot be empty")
    .transform((val) => val.trim())
    .optional(),
  telegramChatId: telegramChatId.optional(),
  timezone: z.string().min(1, "Timezone cannot be empty").optional(),
  notificationWindow: notificationWindow.optional(),
  notificationInterval: notificationInterval.optional(),
});

export const walletQuerySchema = z.object({
  wallet: ethereumAddress,
});

// ============ Telegram Schemas ============

export const telegramUpdateSchema = z.object({
  update_id: z.number(),
  message: z
    .object({
      message_id: z.number(),
      from: z.object({
        id: z.number(),
        is_bot: z.boolean(),
        first_name: z.string(),
        username: z.string().optional(),
      }),
      chat: z.object({
        id: z.number(),
        first_name: z.string().optional(),
        username: z.string().optional(),
        type: z.string(),
      }),
      date: z.number(),
      text: z.string().optional(),
    })
    .optional(),
});

// ============ Type Exports ============

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type WalletQuery = z.infer<typeof walletQuerySchema>;
export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;
export type ConnectTelegramInput = z.infer<typeof connectTelegramSchema>;
