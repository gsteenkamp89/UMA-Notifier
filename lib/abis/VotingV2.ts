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
] as const;
