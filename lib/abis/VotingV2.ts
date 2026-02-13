export const VotingV2 = [
  {
    inputs: [],
    name: "getCurrentRoundId",
    outputs: [{ internalType: "uint32", name: "", type: "uint32" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getVotePhase",
    outputs: [
      { internalType: "enum VotingV2Interface.Phase", name: "", type: "uint8" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "getPendingRequests",
    outputs: [
      {
        components: [
          { internalType: "uint32", name: "lastVotingRound", type: "uint32" },
          { internalType: "bool", name: "isGovernance", type: "bool" },
          { internalType: "uint64", name: "time", type: "uint64" },
          { internalType: "uint32", name: "rollCount", type: "uint32" },
          { internalType: "bytes32", name: "identifier", type: "bytes32" },
          { internalType: "bytes", name: "ancillaryData", type: "bytes" },
        ],
        internalType:
          "struct VotingV2Interface.PendingRequestAncillaryAugmented[]",
        name: "",
        type: "tuple[]",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  // Staker functions for role detection
  {
    inputs: [{ internalType: "address", name: "voter", type: "address" }],
    name: "voterStakes",
    outputs: [
      { internalType: "uint128", name: "stake", type: "uint128" },
      { internalType: "uint128", name: "pendingUnstake", type: "uint128" },
      { internalType: "uint128", name: "rewardsPaidPerToken", type: "uint128" },
      { internalType: "uint128", name: "outstandingRewards", type: "uint128" },
      { internalType: "int128", name: "unappliedSlash", type: "int128" },
      { internalType: "uint64", name: "nextIndexToProcess", type: "uint64" },
      { internalType: "uint64", name: "unstakeTime", type: "uint64" },
      { internalType: "address", name: "delegate", type: "address" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "delegate", type: "address" }],
    name: "delegateToStaker",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
] as const;
