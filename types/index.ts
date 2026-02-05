// Re-export Zod-inferred types from schemas
export type {
  CreateUserInput,
  UpdateUserInput,
} from "@/app/api/_utils/schemas";

export type User = {
  id: string;
  name: string;
  walletAddress: string;
  telegramChatId: string;
  timezone: string;
  notificationWindow: {
    startHour: number;
    endHour: number;
  };
  notificationInterval: 30 | 60 | 120;
  lastNotifiedAt?: string;
  lastNotifiedRound?: number;
  createdAt: string;
  updatedAt: string;
};

export type VoteStatus = {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  hasCommitted: boolean;
  hasRevealed: boolean;
  actionRequired: "commit" | "reveal" | null;
};
