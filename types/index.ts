// Re-export Zod-inferred types from schemas
export type {
  CreateUserInput,
  UpdateUserInput,
} from "@/app/api/_utils/schemas";

// Re-export Drizzle types
export type {
  DelegateResponsibility,
  PendingWallet,
  StakerResponsibility,
  User,
  VotingResponsibility,
  Wallet,
} from "@/lib/db/schema";

// Import for local use
import type { VotingResponsibility as VR } from "@/lib/db/schema";

export type VoteStatus = {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  hasCommitted: boolean;
  hasRevealed: boolean;
  actionRequired: "commit" | "reveal" | null;
};

// Role detection result from on-chain data
export type WalletRoleResult = {
  isValid: boolean;
  responsibilities: VR[];
  rejectReason?: string;
};

// Vote status per responsibility type
export type WalletVoteStatus = {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  committedAs: {
    staker: boolean;
    delegate: boolean;
  };
  revealedAs: {
    staker: boolean;
    delegate: boolean;
  };
  actionsRequired: Array<{
    responsibility: VR;
    action: "commit" | "reveal";
  }>;
};
