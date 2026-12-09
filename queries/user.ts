import { useQuery } from "@tanstack/react-query";

export interface UserByWalletResponse {
  user: { id: string; notificationHours: number[]; timezone: string };
  wallets: Array<{ address: string }>;
}

export async function fetchUserByWallet(
  walletAddress: string,
): Promise<UserByWalletResponse | null> {
  const response = await fetch(
    `/api/users?wallet=${encodeURIComponent(walletAddress)}`,
  );
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error("Failed to fetch user");
  }
  return response.json();
}

export function useUserByWallet(walletAddress: string | undefined) {
  return useQuery({
    queryKey: ["user", walletAddress?.toLowerCase()],
    queryFn: () => (walletAddress ? fetchUserByWallet(walletAddress) : null),
    enabled: !!walletAddress,
    retry: false,
  });
}
