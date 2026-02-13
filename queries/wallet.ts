import type { WalletRoleResult } from "@/types";

export async function detectWalletRole(
  address: string,
): Promise<WalletRoleResult> {
  const response = await fetch(
    `/api/wallets/detect-role?address=${encodeURIComponent(address)}`,
  );
  if (!response.ok) {
    throw new Error("Failed to detect role");
  }
  return response.json();
}
