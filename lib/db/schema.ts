import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  walletAddress: text("wallet_address").notNull().unique(),
  telegramChatId: text("telegram_chat_id").notNull(),
  timezone: text("timezone").notNull(),
  notificationWindow: jsonb("notification_window")
    .$type<{ startHour: number; endHour: number }>()
    .notNull(),
  notificationInterval: integer("notification_interval")
    .$type<30 | 60 | 120>()
    .notNull(),
  lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
  lastNotifiedRound: integer("last_notified_round"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const pendingRegistrations = pgTable("pending_registrations", {
  token: uuid("token").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  walletAddress: text("wallet_address").notNull(),
  timezone: text("timezone").notNull(),
  notificationWindow: jsonb("notification_window")
    .$type<{ startHour: number; endHour: number }>()
    .notNull(),
  notificationInterval: integer("notification_interval")
    .$type<30 | 60 | 120>()
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type PendingRegistration = typeof pendingRegistrations.$inferSelect;
export type NewPendingRegistration = typeof pendingRegistrations.$inferInsert;
