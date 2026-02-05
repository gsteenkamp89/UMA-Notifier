import { createClient, type RedisClientType } from "redis";
import { v4 as uuidv4 } from "uuid";
import type { CreateUserInput, User } from "@/types";

const USER_PREFIX = "user:";
const USERS_SET = "users:all";
const WALLET_PREFIX = "wallet:";
const PENDING_PREFIX = "pending:";
const PENDING_TTL_SECONDS = 15 * 60; // 15 minutes

// ============ In-Memory Mock (Development) ============

const memoryStore = new Map<string, string>();
const memorySets = new Map<string, Set<string>>();
const memoryExpiry = new Map<string, number>();

function cleanExpired(key: string): void {
  const expiry = memoryExpiry.get(key);
  if (expiry && Date.now() > expiry) {
    memoryStore.delete(key);
    memoryExpiry.delete(key);
  }
}

const memoryClient = {
  async get(key: string): Promise<string | null> {
    cleanExpired(key);
    return memoryStore.get(key) ?? null;
  },
  async set(key: string, value: string): Promise<void> {
    memoryStore.set(key, value);
  },
  async setEx(key: string, ttl: number, value: string): Promise<void> {
    memoryStore.set(key, value);
    memoryExpiry.set(key, Date.now() + ttl * 1000);
  },
  async del(key: string): Promise<void> {
    memoryStore.delete(key);
    memoryExpiry.delete(key);
  },
  async sAdd(key: string, members: string[]): Promise<void> {
    if (!memorySets.has(key)) {
      memorySets.set(key, new Set());
    }
    const set = memorySets.get(key)!;
    for (const member of members) {
      set.add(member);
    }
  },
  async sRem(key: string, members: string[]): Promise<void> {
    const set = memorySets.get(key);
    if (set) {
      for (const member of members) {
        set.delete(member);
      }
    }
  },
  async sMembers(key: string): Promise<string[]> {
    return Array.from(memorySets.get(key) ?? []);
  },
};

// ============ Redis Client ============

type RedisLike = typeof memoryClient;

let client: RedisLike | null = null;

async function getClient(): Promise<RedisLike> {
  if (client) return client;

  const isDev = process.env.NODE_ENV === "development" || !process.env.REDIS_URL;

  if (isDev) {
    console.log("📦 Using in-memory store (data will not persist)");
    client = memoryClient;
    return client;
  }

  const redisClient: RedisClientType = createClient({
    url: process.env.REDIS_URL,
  });

  redisClient.on("error", (err) => {
    console.error("Redis client error:", err);
  });

  await redisClient.connect();
  console.log("🔗 Connected to Redis");

  client = redisClient as unknown as RedisLike;
  return client;
}

// ============ User Functions ============

export async function createUser(input: CreateUserInput): Promise<User> {
  const redis = await getClient();

  const existingUserId = await redis.get(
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
    redis.set(`${USER_PREFIX}${id}`, JSON.stringify(user)),
    redis.sAdd(USERS_SET, [id]),
    redis.set(`${WALLET_PREFIX}${user.walletAddress}`, id),
  ]);

  return user;
}

export async function getUserById(id: string): Promise<User | null> {
  const redis = await getClient();
  const data = await redis.get(`${USER_PREFIX}${id}`);
  if (!data) return null;
  return JSON.parse(data) as User;
}

export async function getUserByWallet(
  walletAddress: string
): Promise<User | null> {
  const redis = await getClient();
  const userId = await redis.get(
    `${WALLET_PREFIX}${walletAddress.toLowerCase()}`
  );
  if (!userId) return null;
  return getUserById(userId);
}

export async function getAllUsers(): Promise<User[]> {
  const redis = await getClient();
  const userIds = await redis.sMembers(USERS_SET);
  if (!userIds || userIds.length === 0) return [];

  const users = await Promise.all(userIds.map((id) => getUserById(id)));
  return users.filter((user): user is User => user !== null);
}

export async function updateUser(
  id: string,
  updates: Partial<Omit<User, "id" | "createdAt">>
): Promise<User | null> {
  const redis = await getClient();
  const user = await getUserById(id);
  if (!user) return null;

  const updatedUser: User = {
    ...user,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await redis.set(`${USER_PREFIX}${id}`, JSON.stringify(updatedUser));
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
  const redis = await getClient();
  const user = await getUserByWallet(walletAddress);
  if (!user) return false;

  await Promise.all([
    redis.del(`${USER_PREFIX}${user.id}`),
    redis.sRem(USERS_SET, [user.id]),
    redis.del(`${WALLET_PREFIX}${user.walletAddress}`),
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
  data: Omit<PendingRegistration, "createdAt">
): Promise<string> {
  const redis = await getClient();
  const token = crypto.randomUUID();
  const pending: PendingRegistration = {
    ...data,
    walletAddress: data.walletAddress.toLowerCase(),
    createdAt: new Date().toISOString(),
  };

  await redis.setEx(
    `${PENDING_PREFIX}${token}`,
    PENDING_TTL_SECONDS,
    JSON.stringify(pending)
  );
  return token;
}

export async function getPendingRegistration(
  token: string
): Promise<PendingRegistration | null> {
  const redis = await getClient();
  const key = `${PENDING_PREFIX}${token}`;
  const data = await redis.get(key);
  if (!data) return null;

  // Delete the pending registration (one-time use)
  await redis.del(key);
  return JSON.parse(data) as PendingRegistration;
}
