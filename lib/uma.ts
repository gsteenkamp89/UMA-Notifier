import {
  getVotingV2Abi,
  type VotingV2Ethers,
  VotingV2Ethers__factory,
} from "@uma/contracts-frontend";
import { JsonRpcProvider } from "ethers";
import type { VoteStatus } from "@/types";

const VOTING_CONTRACT_ADDRESS =
  process.env.VOTING_CONTRACT_ADDRESS ||
  "0x004395edb43EFca9885CEdad51EC9fAf93Bd34ac";

let provider: JsonRpcProvider | null = null;
let votingContract: VotingV2Ethers | null = null;

function getProvider(): JsonRpcProvider {
  if (!provider) {
    const rpcUrl = process.env.ETHEREUM_RPC_URL;
    if (!rpcUrl) {
      throw new Error("ETHEREUM_RPC_URL environment variable is required");
    }
    provider = new JsonRpcProvider(rpcUrl);
  }
  return provider;
}

function getVotingContract(): VotingV2Ethers {
  if (!votingContract) {
    votingContract = VotingV2Ethers__factory.connect(
      VOTING_CONTRACT_ADDRESS,
      getProvider(),
    );
  }
  return votingContract;
}

export async function getCurrentRoundId(): Promise<number> {
  const contract = getVotingContract();
  const roundId = await contract.getCurrentRoundId();
  return Number(roundId);
}

export async function getVotePhase(): Promise<"commit" | "reveal"> {
  const contract = getVotingContract();
  const phase = await contract.getVotePhase();
  return Number(phase) === 0 ? "commit" : "reveal";
}

export async function getPendingRequestsCount(): Promise<number> {
  const contract = getVotingContract();
  const pendingRequests = await contract.getPendingRequests();
  return pendingRequests.length;
}

export async function hasVoterCommitted(
  voterAddress: string,
  roundId: number,
): Promise<boolean> {
  const contract = getVotingContract();
  const provider = getProvider();

  // Look back ~50000 blocks (~7 days on mainnet)
  const currentBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, currentBlock - 50000);

  // VoteCommitted event: (voter, caller, roundId, identifier, time, ancillaryData)
  const filter = contract.filters.VoteCommitted(null, voterAddress);
  const events = await contract.queryFilter(filter, fromBlock, "latest");

  // Filter events by roundId in JavaScript
  return events.some((event) => {
    if ("args" in event && event.args) {
      return Number(event.args.roundId) === roundId;
    }
    return false;
  });
}

export async function hasVoterRevealed(
  voterAddress: string,
  roundId: number,
): Promise<boolean> {
  const contract = getVotingContract();
  const provider = getProvider();

  const currentBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, currentBlock - 50000);

  // VoteRevealed event: (voter, caller, roundId, identifier, time, ancillaryData, price, numTokens)
  // Note: roundId is not indexed, so we filter by voter only and check roundId in JS
  const filter = contract.filters.VoteRevealed(voterAddress);
  const events = await contract.queryFilter(filter, fromBlock, "latest");

  // Filter events by roundId in JavaScript
  return events.some((event) => {
    if ("args" in event && event.args) {
      return Number(event.args.roundId) === roundId;
    }
    return false;
  });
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
