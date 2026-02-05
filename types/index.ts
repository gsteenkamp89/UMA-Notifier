// Re-export Zod-inferred types from schemas
export type {
  CreateUserInput,
  UpdateUserInput,
} from "@/app/api/_utils/schemas";

// Re-export Drizzle types
export type { User } from "@/lib/db/schema";

export type VoteStatus = {
  roundId: number;
  phase: "commit" | "reveal";
  pendingRequestsCount: number;
  hasCommitted: boolean;
  hasRevealed: boolean;
  actionRequired: "commit" | "reveal" | null;
};
