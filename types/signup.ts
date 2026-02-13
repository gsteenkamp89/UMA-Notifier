import type { VotingResponsibility, WalletRoleResult } from "@/types";

// Wallet entry in the form data
export interface WalletEntry {
  address: string;
  roleResult: WalletRoleResult | null;
  isLoading: boolean;
  error: string | null;
}

// Main form data
export interface FormData {
  wallets: WalletEntry[];
  timezone: string;
  notificationHours: number[];
}

// Form validation errors
export interface FormErrors {
  wallets?: string;
  timezone?: string;
  notificationHours?: string;
}

// Input preview state for role detection
export interface InputPreview {
  address: string;
  roleResult: WalletRoleResult | null;
  isLoading: boolean;
  error: string | null;
}

// Submit result state
export interface SubmitResult {
  type: "success" | "error";
  message: string;
}

// Form step state
export type ConnectStep = "form" | "connect";

// Hook return types
export interface UseWalletInputReturn {
  inputValue: string;
  setInputValue: (value: string) => void;
  isInvalidFormat: boolean;
  isDuplicate: boolean;
  preview: InputPreview | null;
  canAddWallet: boolean;
  addWallet: () => WalletEntry | null;
  clearInput: () => void;
}

export interface UseSignupFormReturn {
  wallets: WalletEntry[];
  addWallet: (entry: WalletEntry) => void;
  removeWallet: (address: string) => void;
  timezone: string;
  setTimezone: (tz: string) => void;
  detectedTimezone: string | null;
  notificationHours: number[];
  setNotificationHours: (hours: number[]) => void;
  errors: FormErrors;
  setErrors: (errors: FormErrors) => void;
  clearWalletError: () => void;
  validateForm: () => boolean;
  validWalletCount: number;
  invalidWalletCount: number;
}

// Component prop types
export interface ResponsibilityBadgeProps {
  responsibility: VotingResponsibility;
}

export interface WalletInputProps {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  isInvalid: boolean;
  isLoading: boolean;
  canAdd: boolean;
}

export interface WalletPreviewProps {
  preview: InputPreview;
}

export interface WalletCardProps {
  wallet: WalletEntry;
  onRemove: (address: string) => void;
}

export interface WalletInputSectionProps {
  wallets: WalletEntry[];
  onAddWallet: (entry: WalletEntry) => void;
  onRemoveWallet: (address: string) => void;
  error?: string;
  onClearError: () => void;
  isExistingUser: boolean;
}

export interface TimezoneSelectorProps {
  value: string;
  onChange: (value: string) => void;
  detectedTimezone: string | null;
  timezones: { value: string; label: string }[];
  error?: string;
}

export interface SubmitButtonProps {
  isSubmitting: boolean;
  isCheckingUser: boolean;
  isExistingUser: boolean;
  validWalletCount: number;
}
