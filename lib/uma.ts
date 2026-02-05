import { type Address, createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";
import { VotingV2 } from "@/lib/abis/VotingV2";
import type { VoteStatus } from "@/types";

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
