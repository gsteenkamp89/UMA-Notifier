import { kv } from "@vercel/kv";
import { v4 as uuidv4 } from "uuid";
import type { User, CreateUserInput } from "@/types";

const USER_PREFIX = "user:";
const USERS_SET = "users:all";
const WALLET_PREFIX = "wallet:";

export async function createUser(input: CreateUserInput): Promise<User> {
  const existingUserId = await kv.get<string>(
    `${WALLET_PREFIX}${input.walletAddress.toLowerCase()}`
  );
  if (existingUserId) {
    throw new Error("User with this wallet address already exists");
  }

  const id = uuidv4();
  const now = new Date().toISOString();

  const user: User = {
    id,
    name: input.name,
    walletAddress: input.walletAddress.toLowerCase(),
    telegramChatId: input.telegramChatId,
    timezone: input.timezone,
    notificationWindow: input.notificationWindow,
    notificationInterval: input.notificationInterval,
    createdAt: now,
    updatedAt: now,
  };

  await Promise.all([
    kv.set(`${USER_PREFIX}${id}`, user),
    kv.sadd(USERS_SET, id),
    kv.set(`${WALLET_PREFIX}${user.walletAddress}`, id),
  ]);

  return user;
}

export async function getUserById(id: string): Promise<User | null> {
  return kv.get<User>(`${USER_PREFIX}${id}`);
}

export async function getUserByWallet(
  walletAddress: string
): Promise<User | null> {
  const userId = await kv.get<string>(
    `${WALLET_PREFIX}${walletAddress.toLowerCase()}`
  );
  if (!userId) return null;
  return getUserById(userId);
}

export async function getAllUsers(): Promise<User[]> {
  const userIds = await kv.smembers(USERS_SET);
  if (!userIds || userIds.length === 0) return [];

  const users = await Promise.all(
    userIds.map((id) => kv.get<User>(`${USER_PREFIX}${id}`))
  );

  return users.filter((user): user is User => user !== null);
}

export async function updateUser(
  id: string,
  updates: Partial<Omit<User, "id" | "createdAt">>
): Promise<User | null> {
  const user = await getUserById(id);
  if (!user) return null;

  const updatedUser: User = {
    ...user,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await kv.set(`${USER_PREFIX}${id}`, updatedUser);
  return updatedUser;
}

export async function updateUserNotification(
  id: string,
  roundId: number
): Promise<void> {
  const user = await getUserById(id);
  if (!user) return;

  await updateUser(id, {
    lastNotifiedAt: new Date().toISOString(),
    lastNotifiedRound: roundId,
  });
}

export async function deleteUser(walletAddress: string): Promise<boolean> {
  const user = await getUserByWallet(walletAddress);
  if (!user) return false;

  await Promise.all([
    kv.del(`${USER_PREFIX}${user.id}`),
    kv.srem(USERS_SET, user.id),
    kv.del(`${WALLET_PREFIX}${user.walletAddress}`),
  ]);

  return true;
}
