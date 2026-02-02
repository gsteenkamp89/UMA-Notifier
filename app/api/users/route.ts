import { NextRequest, NextResponse } from "next/server";
import { validateApiToken, unauthorizedResponse } from "@/lib/auth";
import {
  createUser,
  getUserByWallet,
  deleteUser,
  updateUser,
} from "@/lib/kv";
import {
  isValidEthereumAddress,
  isValidTelegramChatId,
} from "@/lib/utils";
import type { CreateUserInput } from "@/types";

export async function POST(request: NextRequest) {
  if (!validateApiToken(request)) {
    return unauthorizedResponse();
  }

  try {
    const body = await request.json();
    const {
      name,
      walletAddress,
      telegramChatId,
      timezone,
      notificationWindow,
      notificationInterval,
    } = body as CreateUserInput;

    // Validation
    if (!name || name.trim().length === 0) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    if (!walletAddress || !isValidEthereumAddress(walletAddress)) {
      return NextResponse.json(
        { error: "Valid Ethereum address is required" },
        { status: 400 }
      );
    }

    if (!telegramChatId || !isValidTelegramChatId(telegramChatId)) {
      return NextResponse.json(
        { error: "Valid Telegram chat ID is required" },
        { status: 400 }
      );
    }

    if (!timezone) {
      return NextResponse.json(
        { error: "Timezone is required" },
        { status: 400 }
      );
    }

    if (
      !notificationWindow ||
      typeof notificationWindow.startHour !== "number" ||
      typeof notificationWindow.endHour !== "number" ||
      notificationWindow.startHour < 0 ||
      notificationWindow.startHour > 23 ||
      notificationWindow.endHour < 0 ||
      notificationWindow.endHour > 23
    ) {
      return NextResponse.json(
        { error: "Valid notification window is required (hours 0-23)" },
        { status: 400 }
      );
    }

    if (![30, 60, 120].includes(notificationInterval)) {
      return NextResponse.json(
        { error: "Notification interval must be 30, 60, or 120 minutes" },
        { status: 400 }
      );
    }

    const user = await createUser({
      name: name.trim(),
      walletAddress,
      telegramChatId,
      timezone,
      notificationWindow,
      notificationInterval,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes("already exists")) {
        return NextResponse.json(
          { error: error.message },
          { status: 409 }
        );
      }
    }
    console.error("Error creating user:", error);
    return NextResponse.json(
      { error: "Failed to create user" },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  if (!validateApiToken(request)) {
    return unauthorizedResponse();
  }

  const url = new URL(request.url);
  const walletAddress = url.searchParams.get("wallet");

  if (!walletAddress) {
    return NextResponse.json(
      { error: "Wallet address query parameter is required" },
      { status: 400 }
    );
  }

  if (!isValidEthereumAddress(walletAddress)) {
    return NextResponse.json(
      { error: "Invalid Ethereum address format" },
      { status: 400 }
    );
  }

  try {
    const user = await getUserByWallet(walletAddress);

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  if (!validateApiToken(request)) {
    return unauthorizedResponse();
  }

  try {
    const body = await request.json();
    const { walletAddress, ...updates } = body;

    if (!walletAddress || !isValidEthereumAddress(walletAddress)) {
      return NextResponse.json(
        { error: "Valid Ethereum address is required" },
        { status: 400 }
      );
    }

    const existingUser = await getUserByWallet(walletAddress);
    if (!existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    // Validate updates if provided
    if (updates.telegramChatId && !isValidTelegramChatId(updates.telegramChatId)) {
      return NextResponse.json(
        { error: "Valid Telegram chat ID is required" },
        { status: 400 }
      );
    }

    if (
      updates.notificationInterval &&
      ![30, 60, 120].includes(updates.notificationInterval)
    ) {
      return NextResponse.json(
        { error: "Notification interval must be 30, 60, or 120 minutes" },
        { status: 400 }
      );
    }

    const updatedUser = await updateUser(existingUser.id, updates);
    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!validateApiToken(request)) {
    return unauthorizedResponse();
  }

  const url = new URL(request.url);
  const walletAddress = url.searchParams.get("wallet");

  if (!walletAddress) {
    return NextResponse.json(
      { error: "Wallet address query parameter is required" },
      { status: 400 }
    );
  }

  if (!isValidEthereumAddress(walletAddress)) {
    return NextResponse.json(
      { error: "Invalid Ethereum address format" },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteUser(walletAddress);

    if (!deleted) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting user:", error);
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    );
  }
}
