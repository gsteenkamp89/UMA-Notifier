export interface User {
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
}

export interface CreateUserInput {
  name: string;
  walletAddress: string;
  telegramChatId: string;
  timezone: string;
  notificationWindow: {
    startHour: number;
    endHour: number;
  };
  notificationInterval: 30 | 60 | 120;
}

export interface VoteStatus {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  hasCommitted: boolean;
  hasRevealed: boolean;
  actionRequired: "commit" | "reveal" | null;
}
