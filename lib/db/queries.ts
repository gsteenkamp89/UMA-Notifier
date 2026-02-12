import { eq, lt } from "drizzle-orm";
import { db, pendingRegistrations, users, wallets } from "./index";
import type {
  PendingRegistration,
  PendingWallet,
  User,
  VotingResponsibility,
  Wallet,
} from "./schema";

const PENDING_TTL_SECONDS = 15 * 60; // 15 minutes

// ============ User Functions ============

export type CreateUserInput = {
  wallets: Array<{
    address: string;
    responsibilities: VotingResponsibility[];
  }>;
  telegramChatId: string;
  timezone: string;
  notificationHours: number[];
};

export async function createUser(
  input: CreateUserInput,
): Promise<{ user: User; wallets: Wallet[] }> {
  // Create user first
  const [user] = await db
    .insert(users)
    .values({
      telegramChatId: input.telegramChatId,
      timezone: input.timezone,
      notificationHours: input.notificationHours,
    })
    .returning();

  // Create all wallets
  const walletRecords = await db
    .insert(wallets)
    .values(
      input.wallets.map((w) => ({
        userId: user.id,
        address: w.address.toLowerCase(),
        responsibilities: w.responsibilities,
      })),
    )
    .returning();

  return { user, wallets: walletRecords };
}

export async function getUserById(id: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function getUserByTelegramChatId(
  telegramChatId: string,
): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.telegramChatId, telegramChatId))
    .limit(1);
  return user ?? null;
}

export async function getUserByWalletAddress(
  walletAddress: string,
): Promise<{ user: User; wallet: Wallet } | null> {
  const result = await db
    .select({ user: users, wallet: wallets })
    .from(wallets)
    .innerJoin(users, eq(wallets.userId, users.id))
    .where(eq(wallets.address, walletAddress.toLowerCase()))
    .limit(1);

  if (result.length === 0) return null;
  return result[0];
}

export async function getAllUsers(): Promise<User[]> {
  return db.select().from(users);
}

export async function getAllUsersWithWallets(): Promise<
  Array<{ user: User; wallets: Wallet[] }>
> {
  const allUsers = await db.select().from(users);
  const allWallets = await db.select().from(wallets);

  return allUsers.map((user) => ({
    user,
    wallets: allWallets.filter((w) => w.userId === user.id),
  }));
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

export async function deleteUserById(id: string): Promise<boolean> {
  // Wallets are deleted via cascade
  const result = await db
    .delete(users)
    .where(eq(users.id, id))
    .returning({ id: users.id });
  return result.length > 0;
}

// ============ Wallet Functions ============

export async function getWalletsByUserId(userId: string): Promise<Wallet[]> {
  return db.select().from(wallets).where(eq(wallets.userId, userId));
}

export async function getWalletById(id: string): Promise<Wallet | null> {
  const [wallet] = await db
    .select()
    .from(wallets)
    .where(eq(wallets.id, id))
    .limit(1);
  return wallet ?? null;
}

export async function addWalletToUser(
  userId: string,
  address: string,
  responsibilities: VotingResponsibility[],
): Promise<Wallet> {
  const [wallet] = await db
    .insert(wallets)
    .values({
      userId,
      address: address.toLowerCase(),
      responsibilities,
    })
    .returning();
  return wallet;
}

export async function removeWallet(walletId: string): Promise<boolean> {
  const result = await db
    .delete(wallets)
    .where(eq(wallets.id, walletId))
    .returning({ id: wallets.id });
  return result.length > 0;
}

export async function updateWalletNotification(
  walletId: string,
  roundId: number,
  hour: number,
): Promise<void> {
  await db
    .update(wallets)
    .set({
      lastNotifiedRound: roundId,
      lastNotifiedHour: hour,
      updatedAt: new Date(),
    })
    .where(eq(wallets.id, walletId));
}

export async function updateUserLastNotifiedAt(userId: string): Promise<void> {
  await db
    .update(users)
    .set({
      lastNotifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}

// ============ Pending Registration Functions ============

export type CreatePendingRegistrationInput = {
  wallets: PendingWallet[];
  timezone: string;
  notificationHours: number[];
};

export async function createPendingRegistration(
  data: CreatePendingRegistrationInput,
): Promise<string> {
  const expiresAt = new Date(Date.now() + PENDING_TTL_SECONDS * 1000);

  const [pending] = await db
    .insert(pendingRegistrations)
    .values({
      wallets: data.wallets.map((w) => ({
        ...w,
        address: w.address.toLowerCase(),
      })),
      timezone: data.timezone,
      notificationHours: data.notificationHours,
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
    wallets: pending.wallets,
    timezone: pending.timezone,
    notificationHours: pending.notificationHours,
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
