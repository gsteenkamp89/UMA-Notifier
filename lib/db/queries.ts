import { eq, lt } from "drizzle-orm";
import { db, pendingRegistrations, users } from "./index";
import type { PendingRegistration, User } from "./schema";

const PENDING_TTL_SECONDS = 15 * 60; // 15 minutes

// ============ User Functions ============

export type CreateUserInput = {
  name: string;
  walletAddress: string;
  telegramChatId: string;
  timezone: string;
  notificationWindow: { startHour: number; endHour: number };
  notificationInterval: 30 | 60 | 120;
};

export async function createUser(input: CreateUserInput): Promise<User> {
  const existing = await getUserByWallet(input.walletAddress);
  if (existing) {
    throw new Error("User with this wallet address already exists");
  }

  const [user] = await db
    .insert(users)
    .values({
      name: input.name,
      walletAddress: input.walletAddress.toLowerCase(),
      telegramChatId: input.telegramChatId,
      timezone: input.timezone,
      notificationWindow: input.notificationWindow,
      notificationInterval: input.notificationInterval,
    })
    .returning();

  return user;
}

export async function getUserById(id: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function getUserByWallet(
  walletAddress: string,
): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.walletAddress, walletAddress.toLowerCase()))
    .limit(1);
  return user ?? null;
}

export async function getAllUsers(): Promise<User[]> {
  return db.select().from(users);
}

export async function updateUser(
  id: string,
  updates: Partial<Omit<User, "id" | "createdAt">>,
): Promise<User | null> {
  const [user] = await db
    .update(users)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning();
  return user ?? null;
}

export async function updateUserNotification(
  id: string,
  roundId: number,
): Promise<void> {
  await db
    .update(users)
    .set({
      lastNotifiedAt: new Date(),
      lastNotifiedRound: roundId,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id));
}

export async function deleteUser(walletAddress: string): Promise<boolean> {
  const result = await db
    .delete(users)
    .where(eq(users.walletAddress, walletAddress.toLowerCase()))
    .returning({ id: users.id });
  return result.length > 0;
}

// ============ Pending Registration Functions ============

export type CreatePendingRegistrationInput = {
  name: string;
  walletAddress: string;
  timezone: string;
  notificationWindow: { startHour: number; endHour: number };
  notificationInterval: 30 | 60 | 120;
};

export async function createPendingRegistration(
  data: CreatePendingRegistrationInput,
): Promise<string> {
  const expiresAt = new Date(Date.now() + PENDING_TTL_SECONDS * 1000);

  const [pending] = await db
    .insert(pendingRegistrations)
    .values({
      name: data.name,
      walletAddress: data.walletAddress.toLowerCase(),
      timezone: data.timezone,
      notificationWindow: data.notificationWindow,
      notificationInterval: data.notificationInterval,
      expiresAt,
    })
    .returning();

  return pending.token;
}

export async function getPendingRegistration(
  token: string,
): Promise<Omit<PendingRegistration, "token" | "expiresAt"> | null> {
  const [pending] = await db
    .select()
    .from(pendingRegistrations)
    .where(eq(pendingRegistrations.token, token))
    .limit(1);

  if (!pending) return null;

  // Check if expired
  if (pending.expiresAt < new Date()) {
    return null;
  }

  return {
    name: pending.name,
    walletAddress: pending.walletAddress,
    timezone: pending.timezone,
    notificationWindow: pending.notificationWindow,
    notificationInterval: pending.notificationInterval,
    createdAt: pending.createdAt,
  };
}

export async function deletePendingRegistration(
  token: string,
): Promise<boolean> {
  const result = await db
    .delete(pendingRegistrations)
    .where(eq(pendingRegistrations.token, token))
    .returning({ token: pendingRegistrations.token });
  return result.length > 0;
}

// Cleanup expired pending registrations (can be called periodically)
export async function cleanupExpiredPendingRegistrations(): Promise<number> {
  const result = await db
    .delete(pendingRegistrations)
    .where(lt(pendingRegistrations.expiresAt, new Date()))
    .returning({ token: pendingRegistrations.token });
  return result.length;
}
