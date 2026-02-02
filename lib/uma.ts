import { Contract, JsonRpcProvider, type EventLog } from "ethers";
import { getVotingV2Abi } from "@uma/contracts-frontend";
import type { VoteStatus } from "@/types";

const VOTING_CONTRACT_ADDRESS =
  process.env.VOTING_CONTRACT_ADDRESS ||
  "0x004395edb43EFca9885CEdad51EC9fAf93Bd34ac";

let provider: JsonRpcProvider | null = null;
let votingContract: Contract | null = null;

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

function getVotingContract(): Contract {
  if (!votingContract) {
    const abi = getVotingV2Abi();
    votingContract = new Contract(
      VOTING_CONTRACT_ADDRESS,
      abi,
      getProvider()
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
  roundId: number
): Promise<boolean> {
  const contract = getVotingContract();
  const provider = getProvider();

  // Look back ~50000 blocks (~7 days on mainnet)
  const currentBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, currentBlock - 50000);

  // VoteCommitted event: (voter, caller, roundId, identifier, time, ancillaryData)
  const filter = contract.filters.VoteCommitted(voterAddress, null, roundId);
  const events = await contract.queryFilter(filter, fromBlock, "latest");

  return events.length > 0;
}

export async function hasVoterRevealed(
  voterAddress: string,
  roundId: number
): Promise<boolean> {
  const contract = getVotingContract();
  const provider = getProvider();

  const currentBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, currentBlock - 50000);

  // VoteRevealed event: (voter, caller, roundId, identifier, time, ancillaryData, price, numTokens)
  const filter = contract.filters.VoteRevealed(voterAddress, null, roundId);
  const events = await contract.queryFilter(filter, fromBlock, "latest");

  return events.length > 0;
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
