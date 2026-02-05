import { kv as vercelKv } from "@vercel/kv";
import { v4 as uuidv4 } from "uuid";
import type { CreateUserInput, User } from "@/types";

const USER_PREFIX = "user:";
const USERS_SET = "users:all";
const WALLET_PREFIX = "wallet:";
const PENDING_PREFIX = "pending:";
const PENDING_TTL_SECONDS = 15 * 60; // 15 minutes

// ============ In-Memory Store for Development ============

const memoryStore = new Map<string, unknown>();
const memorySets = new Map<string, Set<string>>();
const memoryExpiry = new Map<string, number>();

const memoryKv = {
  async get<T>(key: string): Promise<T | null> {
    const expiry = memoryExpiry.get(key);
    if (expiry && Date.now() > expiry) {
      memoryStore.delete(key);
      memoryExpiry.delete(key);
      return null;
    }
    return (memoryStore.get(key) as T) ?? null;
  },
  async set(
    key: string,
    value: unknown,
    options?: { ex?: number },
  ): Promise<void> {
    memoryStore.set(key, value);
    if (options?.ex) {
      memoryExpiry.set(key, Date.now() + options.ex * 1000);
    }
  },
  async del(key: string): Promise<void> {
    memoryStore.delete(key);
  },
  async sadd(key: string, ...members: string[]): Promise<void> {
    if (!memorySets.has(key)) {
      memorySets.set(key, new Set());
    }
    const set = memorySets.get(key);
    if (set) {
      for (const member of members) {
        set.add(member);
      }
    }
  },
  async srem(key: string, ...members: string[]): Promise<void> {
    const set = memorySets.get(key);
    if (set) {
      for (const member of members) {
        set.delete(member);
      }
    }
  },
  async smembers(key: string): Promise<string[]> {
    return Array.from(memorySets.get(key) ?? []);
  },
};

// Use in-memory store in development or when KV_REST_API_URL is not set
const isDev =
  process.env.NODE_ENV === "development" || !process.env.KV_REST_API_URL;

if (isDev) {
  console.log("📦 Using in-memory KV store (data will not persist)");
}

const kv = isDev ? memoryKv : vercelKv;

export async function createUser(input: CreateUserInput): Promise<User> {
  const existingUserId = await kv.get<string>(
    `${WALLET_PREFIX}${input.walletAddress.toLowerCase()}`,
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
  walletAddress: string,
): Promise<User | null> {
  const userId = await kv.get<string>(
    `${WALLET_PREFIX}${walletAddress.toLowerCase()}`,
  );
  if (!userId) return null;
  return getUserById(userId);
}

export async function getAllUsers(): Promise<User[]> {
  const userIds = await kv.smembers(USERS_SET);
  if (!userIds || userIds.length === 0) return [];

  const users = await Promise.all(
    userIds.map((id) => kv.get<User>(`${USER_PREFIX}${id}`)),
  );

  return users.filter((user): user is User => user !== null);
}

export async function updateUser(
  id: string,
  updates: Partial<Omit<User, "id" | "createdAt">>,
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
  roundId: number,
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

// ============ Pending Registration Functions ============

export interface PendingRegistration {
  name: string;
  walletAddress: string;
  timezone: string;
  notificationWindow: {
    startHour: number;
    endHour: number;
  };
  notificationInterval: 30 | 60 | 120;
  createdAt: string;
}

export async function createPendingRegistration(
  data: Omit<PendingRegistration, "createdAt">,
): Promise<string> {
  const token = crypto.randomUUID();
  const pending: PendingRegistration = {
    ...data,
    walletAddress: data.walletAddress.toLowerCase(),
    createdAt: new Date().toISOString(),
  };

  await kv.set(`${PENDING_PREFIX}${token}`, pending, {
    ex: PENDING_TTL_SECONDS,
  });
  return token;
}

export async function getPendingRegistration(
  token: string,
): Promise<PendingRegistration | null> {
  const key = `${PENDING_PREFIX}${token}`;
  const pending = await kv.get<PendingRegistration>(key);
  if (!pending) return null;

  // Delete the pending registration (one-time use)
  await kv.del(key);
  return pending;
}
