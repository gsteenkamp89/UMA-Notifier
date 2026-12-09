import { type Address, createPublicClient, http, zeroAddress } from "viem";
import { mainnet } from "viem/chains";
import { VotingV2 } from "@/lib/abis/VotingV2";
import type {
  VoteStatus,
  VotingResponsibility,
  WalletRoleResult,
  WalletVoteStatus,
} from "@/types";

const VOTING_CONTRACT_ADDRESS = (process.env.VOTING_CONTRACT_ADDRESS ||
  "0x004395edb43EFca9885CEdad51EC9fAf93Bd34ac") as Address;

function getClient() {
  const rpcUrl = process.env.ETHEREUM_RPC_URL;
  if (!rpcUrl) {
    throw new Error("ETHEREUM_RPC_URL environment variable is required");
  }
  return createPublicClient({
    chain: mainnet,
    transport: http(rpcUrl),
  });
}

export async function getCurrentRoundId(): Promise<number> {
  const client = getClient();
  const roundId = await client.readContract({
    address: VOTING_CONTRACT_ADDRESS,
    abi: VotingV2,
    functionName: "getCurrentRoundId",
  });
  return Number(roundId);
}

export async function getVotePhase(): Promise<"commit" | "reveal"> {
  const client = getClient();
  const phase = await client.readContract({
    address: VOTING_CONTRACT_ADDRESS,
    abi: VotingV2,
    functionName: "getVotePhase",
  });
  return Number(phase) === 0 ? "commit" : "reveal";
}

export async function getPendingRequestsCount(): Promise<number> {
  const client = getClient();
  const pendingRequests = await client.readContract({
    address: VOTING_CONTRACT_ADDRESS,
    abi: VotingV2,
    functionName: "getPendingRequests",
  });
  return pendingRequests.length;
}

export async function hasVoterCommitted(
  voterAddress: string,
  roundId: number,
): Promise<boolean> {
  const client = getClient();

  // Look back ~50000 blocks (~7 days on mainnet)
  const currentBlock = await client.getBlockNumber();
  const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

  // VoteCommitted event: voter (indexed), caller (indexed), roundId, identifier (indexed)
  // Filter by caller (delegate address) - second indexed parameter
  const logs = await client.getLogs({
    address: VOTING_CONTRACT_ADDRESS,
    event: {
      type: "event",
      name: "VoteCommitted",
      inputs: [
        { indexed: true, name: "voter", type: "address" },
        { indexed: true, name: "caller", type: "address" },
        { indexed: false, name: "roundId", type: "uint32" },
        { indexed: true, name: "identifier", type: "bytes32" },
        { indexed: false, name: "time", type: "uint256" },
        { indexed: false, name: "ancillaryData", type: "bytes" },
      ],
    },
    args: {
      caller: voterAddress as Address,
    },
    fromBlock,
    toBlock: "latest",
  });

  // Filter events by roundId in JavaScript since it's not indexed
  return logs.some((log) => Number(log.args.roundId) === roundId);
}

export async function hasVoterRevealed(
  voterAddress: string,
  roundId: number,
): Promise<boolean> {
  const client = getClient();

  const currentBlock = await client.getBlockNumber();
  const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

  // VoteRevealed event: voter (indexed), caller (indexed), roundId, identifier (indexed)
  // Filter by caller (delegate address) - second indexed parameter
  const logs = await client.getLogs({
    address: VOTING_CONTRACT_ADDRESS,
    event: {
      type: "event",
      name: "VoteRevealed",
      inputs: [
        { indexed: true, name: "voter", type: "address" },
        { indexed: true, name: "caller", type: "address" },
        { indexed: false, name: "roundId", type: "uint32" },
        { indexed: true, name: "identifier", type: "bytes32" },
        { indexed: false, name: "time", type: "uint256" },
        { indexed: false, name: "ancillaryData", type: "bytes" },
        { indexed: false, name: "price", type: "int256" },
        { indexed: false, name: "numTokens", type: "uint128" },
      ],
    },
    args: {
      caller: voterAddress as Address,
    },
    fromBlock,
    toBlock: "latest",
  });

  // Filter events by roundId in JavaScript since it's not indexed
  return logs.some((log) => Number(log.args.roundId) === roundId);
}

export async function getVoteStatus(voterAddress: string): Promise<VoteStatus> {
  const [roundId, phase, pendingRequestsCount] = await Promise.all([
    getCurrentRoundId(),
    getVotePhase(),
    getPendingRequestsCount(),
  ]);

  // If no pending requests, no action is required
  if (pendingRequestsCount === 0) {
    return {
      roundId,
      phase,
      pendingRequestsCount,
      hasCommitted: false,
      hasRevealed: false,
      actionRequired: null,
    };
  }

  const [hasCommitted, hasRevealed] = await Promise.all([
    hasVoterCommitted(voterAddress, roundId),
    hasVoterRevealed(voterAddress, roundId),
  ]);

  let actionRequired: "commit" | "reveal" | null = null;

  if (phase === "commit" && !hasCommitted) {
    actionRequired = "commit";
  } else if (phase === "reveal" && hasCommitted && !hasRevealed) {
    actionRequired = "reveal";
  }

  return {
    roundId,
    phase,
    pendingRequestsCount,
    hasCommitted,
    hasRevealed,
    actionRequired,
  };
}

/**
 * Detect the voting responsibilities for an address.
 * An address can be:
 * - A staker (has stake, votes for themselves)
 * - A delegate (votes on behalf of someone else)
 * - Both (has own stake AND is a delegate for others)
 */
export async function getAddressRole(
  address: string,
): Promise<WalletRoleResult> {
  const client = getClient();
  const addr = address.toLowerCase() as Address;

  const [voterStakeResult, delegatorAddress] = await Promise.all([
    client.readContract({
      address: VOTING_CONTRACT_ADDRESS,
      abi: VotingV2,
      functionName: "voterStakes",
      args: [addr],
    }),
    client.readContract({
      address: VOTING_CONTRACT_ADDRESS,
      abi: VotingV2,
      functionName: "delegateToStaker",
      args: [addr],
    }),
  ]);

  // voterStakes returns tuple: [stake, pendingUnstake, rewardsPaidPerToken, outstandingRewards, unappliedSlash, nextIndexToProcess, unstakeTime, delegate]
  const stake = voterStakeResult[0];
  const delegate = voterStakeResult[7];

  const responsibilities: VotingResponsibility[] = [];

  // Check if self-voting staker (has stake AND hasn't delegated to someone else)
  const hasStake = stake > 0n;
  const delegateAddr = delegate.toLowerCase() as Address;
  const hasDelegated = delegateAddr !== addr && delegateAddr !== zeroAddress;

  if (hasStake && !hasDelegated) {
    responsibilities.push({
      type: "staker",
      stakeAmount: stake.toString(),
    });
  }

  // Check if delegate for someone else
  const delegatorAddr = delegatorAddress.toLowerCase() as Address;
  const isDelegateFor = delegatorAddr !== zeroAddress;

  if (isDelegateFor) {
    responsibilities.push({
      type: "delegate",
      delegatorAddress: delegatorAddr,
    });
  }

  // Reject if no responsibilities
  if (responsibilities.length === 0) {
    const reason =
      hasStake && hasDelegated
        ? `This wallet has delegated voting to ${delegate}. Add the delegate address instead.`
        : "This address has no stake and is not a delegate for anyone.";

    return { isValid: false, responsibilities: [], rejectReason: reason };
  }

  return { isValid: true, responsibilities };
}

/**
 * Check if a wallet has committed based on its responsibilities.
 * - For staker responsibility: filter by `voter` field
 * - For delegate responsibility: filter by `caller` field
 */
export async function hasWalletCommitted(
  address: string,
  responsibilities: VotingResponsibility[],
  roundId: number,
): Promise<{ asStaker: boolean; asDelegate: boolean }> {
  const client = getClient();
  const currentBlock = await client.getBlockNumber();
  const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

  const hasStakerRole = responsibilities.some((r) => r.type === "staker");
  const hasDelegateRole = responsibilities.some((r) => r.type === "delegate");

  const voteCommittedEvent = {
    type: "event" as const,
    name: "VoteCommitted",
    inputs: [
      { indexed: true, name: "voter", type: "address" },
      { indexed: true, name: "caller", type: "address" },
      { indexed: false, name: "roundId", type: "uint32" },
      { indexed: true, name: "identifier", type: "bytes32" },
      { indexed: false, name: "time", type: "uint256" },
      { indexed: false, name: "ancillaryData", type: "bytes" },
    ],
  };

  const [stakerLogs, delegateLogs] = await Promise.all([
    hasStakerRole
      ? client.getLogs({
          address: VOTING_CONTRACT_ADDRESS,
          event: voteCommittedEvent,
          args: { voter: address as Address },
          fromBlock,
          toBlock: "latest",
        })
      : Promise.resolve([]),
    hasDelegateRole
      ? client.getLogs({
          address: VOTING_CONTRACT_ADDRESS,
          event: voteCommittedEvent,
          args: { caller: address as Address },
          fromBlock,
          toBlock: "latest",
        })
      : Promise.resolve([]),
  ]);

  return {
    asStaker: stakerLogs.some(
      (log) => Number((log.args as { roundId?: number })?.roundId) === roundId,
    ),
    asDelegate: delegateLogs.some(
      (log) => Number((log.args as { roundId?: number })?.roundId) === roundId,
    ),
  };
}

/**
 * Check if a wallet has revealed based on its responsibilities.
 */
export async function hasWalletRevealed(
  address: string,
  responsibilities: VotingResponsibility[],
  roundId: number,
): Promise<{ asStaker: boolean; asDelegate: boolean }> {
  const client = getClient();
  const currentBlock = await client.getBlockNumber();
  const fromBlock = currentBlock > 50000n ? currentBlock - 50000n : 0n;

  const hasStakerRole = responsibilities.some((r) => r.type === "staker");
  const hasDelegateRole = responsibilities.some((r) => r.type === "delegate");

  const voteRevealedEvent = {
    type: "event" as const,
    name: "VoteRevealed",
    inputs: [
      { indexed: true, name: "voter", type: "address" },
      { indexed: true, name: "caller", type: "address" },
      { indexed: false, name: "roundId", type: "uint32" },
      { indexed: true, name: "identifier", type: "bytes32" },
      { indexed: false, name: "time", type: "uint256" },
      { indexed: false, name: "ancillaryData", type: "bytes" },
      { indexed: false, name: "price", type: "int256" },
      { indexed: false, name: "numTokens", type: "uint128" },
    ],
  };

  const [stakerLogs, delegateLogs] = await Promise.all([
    hasStakerRole
      ? client.getLogs({
          address: VOTING_CONTRACT_ADDRESS,
          event: voteRevealedEvent,
          args: { voter: address as Address },
          fromBlock,
          toBlock: "latest",
        })
      : Promise.resolve([]),
    hasDelegateRole
      ? client.getLogs({
          address: VOTING_CONTRACT_ADDRESS,
          event: voteRevealedEvent,
          args: { caller: address as Address },
          fromBlock,
          toBlock: "latest",
        })
      : Promise.resolve([]),
  ]);

  return {
    asStaker: stakerLogs.some(
      (log) => Number((log.args as { roundId?: number })?.roundId) === roundId,
    ),
    asDelegate: delegateLogs.some(
      (log) => Number((log.args as { roundId?: number })?.roundId) === roundId,
    ),
  };
}

/**
 * Get vote status for a wallet with responsibility-aware checking.
 * Returns which actions are required for each responsibility.
 */
export async function getWalletVoteStatus(
  address: string,
  responsibilities: VotingResponsibility[],
): Promise<WalletVoteStatus> {
  const [roundId, phase, pendingRequestsCount] = await Promise.all([
    getCurrentRoundId(),
    getVotePhase(),
    getPendingRequestsCount(),
  ]);

  // If no pending requests, no action is required
  if (pendingRequestsCount === 0) {
    return {
      roundId,
      phase,
      pendingRequestsCount,
      committedAs: { staker: false, delegate: false },
      revealedAs: { staker: false, delegate: false },
      actionsRequired: [],
    };
  }

  const [committed, revealed] = await Promise.all([
    hasWalletCommitted(address, responsibilities, roundId),
    hasWalletRevealed(address, responsibilities, roundId),
  ]);

  const actionsRequired: WalletVoteStatus["actionsRequired"] = [];

  for (const resp of responsibilities) {
    if (resp.type === "staker") {
      if (phase === "commit" && !committed.asStaker) {
        actionsRequired.push({ responsibility: resp, action: "commit" });
      } else if (
        phase === "reveal" &&
        committed.asStaker &&
        !revealed.asStaker
      ) {
        actionsRequired.push({ responsibility: resp, action: "reveal" });
      }
    } else if (resp.type === "delegate") {
      if (phase === "commit" && !committed.asDelegate) {
        actionsRequired.push({ responsibility: resp, action: "commit" });
      } else if (
        phase === "reveal" &&
        committed.asDelegate &&
        !revealed.asDelegate
      ) {
        actionsRequired.push({ responsibility: resp, action: "reveal" });
      }
    }
  }

  return {
    roundId,
    phase,
    pendingRequestsCount,
    committedAs: {
      staker: committed.asStaker,
      delegate: committed.asDelegate,
    },
    revealedAs: {
      staker: revealed.asStaker,
      delegate: revealed.asDelegate,
    },
    actionsRequired,
  };
}
