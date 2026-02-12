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

const notificationHours = z
  .array(z.number().int().min(0).max(23))
  .min(1, "At least one notification hour is required")
  .transform((hours) => [...new Set(hours)].sort((a, b) => a - b));

// Voting responsibility schemas
const stakerResponsibilitySchema = z.object({
  type: z.literal("staker"),
  stakeAmount: z.string(),
});

const delegateResponsibilitySchema = z.object({
  type: z.literal("delegate"),
  delegatorAddress: z.string(),
});

const votingResponsibilitySchema = z.discriminatedUnion("type", [
  stakerResponsibilitySchema,
  delegateResponsibilitySchema,
]);

// Wallet with responsibilities
const walletInputSchema = z.object({
  address: ethereumAddress,
  responsibilities: z.array(votingResponsibilitySchema).min(1),
});

// ============ User Schemas ============

export const createUserSchema = z.object({
  wallets: z.array(walletInputSchema).min(1, "At least one wallet is required"),
  telegramChatId: telegramChatId,
  timezone: z.string().min(1, "Timezone is required"),
  notificationHours: notificationHours,
});

export const connectTelegramSchema = z.object({
  wallets: z.array(walletInputSchema).min(1, "At least one wallet is required"),
  timezone: z.string().min(1, "Timezone is required"),
  notificationHours: notificationHours,
});

export const updateUserSchema = z.object({
  userId: z.string().uuid(),
  timezone: z.string().min(1, "Timezone cannot be empty").optional(),
  notificationHours: notificationHours.optional(),
});

export const walletQuerySchema = z.object({
  wallet: ethereumAddress,
});

export const detectRoleQuerySchema = z.object({
  address: ethereumAddress,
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
export type DetectRoleQuery = z.infer<typeof detectRoleQuerySchema>;
export type WalletInput = z.infer<typeof walletInputSchema>;
