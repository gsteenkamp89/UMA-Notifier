import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Voting responsibility types
export type StakerResponsibility = {
  type: "staker";
  stakeAmount: string; // bigint as string for JSON storage
};

export type DelegateResponsibility = {
  type: "delegate";
  delegatorAddress: string;
};

export type VotingResponsibility =
  | StakerResponsibility
  | DelegateResponsibility;

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  telegramChatId: text("telegram_chat_id").notNull(),
  timezone: text("timezone").notNull(),
  notificationHours: jsonb("notification_hours").$type<number[]>().notNull(),
  lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const wallets = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  address: text("address").notNull(),
  responsibilities: jsonb("responsibilities")
    .$type<VotingResponsibility[]>()
    .notNull(),
  lastNotifiedRound: integer("last_notified_round"),
  lastNotifiedHour: integer("last_notified_hour"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Wallet data stored in pending registration
export type PendingWallet = {
  address: string;
  responsibilities: VotingResponsibility[];
};

export const pendingRegistrations = pgTable("pending_registrations", {
  token: uuid("token").primaryKey().defaultRandom(),
  wallets: jsonb("wallets").$type<PendingWallet[]>().notNull(),
  timezone: text("timezone").notNull(),
  notificationHours: jsonb("notification_hours").$type<number[]>().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Wallet = typeof wallets.$inferSelect;
export type NewWallet = typeof wallets.$inferInsert;
export type PendingRegistration = typeof pendingRegistrations.$inferSelect;
export type NewPendingRegistration = typeof pendingRegistrations.$inferInsert;
