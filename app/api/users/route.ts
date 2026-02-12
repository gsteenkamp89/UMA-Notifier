import { type NextRequest, NextResponse } from "next/server";
import {
  createUser,
  deleteUserById,
  getUserById,
  getUserByWalletAddress,
  getWalletsByUserId,
  updateUser,
} from "@/lib/db/queries";
import { validateBodyParams, validateQueryParams } from "../_utils/_validation";
import { validateSameOrigin } from "../_utils/auth";
import { handleApiError } from "../_utils/errors";
import {
  createUserSchema,
  updateUserSchema,
  walletQuerySchema,
} from "../_utils/schemas";

export async function POST(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const body = await request.json();
    const validatedBody = validateBodyParams(body, createUserSchema);

    const result = await createUser({
      wallets: validatedBody.wallets,
      telegramChatId: validatedBody.telegramChatId,
      timezone: validatedBody.timezone,
      notificationHours: validatedBody.notificationHours,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("already exists")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return handleApiError(error, "Error creating user");
  }
}

export async function GET(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const url = new URL(request.url);
    const queryParams = Object.fromEntries(url.searchParams.entries());
    const { wallet: walletAddress } = validateQueryParams(
      queryParams,
      walletQuerySchema,
    );

    const result = await getUserByWalletAddress(walletAddress);

    if (!result) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Return user with all their wallets
    const allWallets = await getWalletsByUserId(result.user.id);

    return NextResponse.json({
      user: result.user,
      wallets: allWallets,
    });
  } catch (error) {
    return handleApiError(error, "Error fetching user");
  }
}

export async function PUT(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const body = await request.json();
    const { userId, ...updates } = validateBodyParams(body, updateUserSchema);

    const existingUser = await getUserById(userId);
    if (!existingUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updatedUser = await updateUser(existingUser.id, updates);
    return NextResponse.json(updatedUser);
  } catch (error) {
    return handleApiError(error, "Error updating user");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const url = new URL(request.url);
    const queryParams = Object.fromEntries(url.searchParams.entries());
    const { wallet: walletAddress } = validateQueryParams(
      queryParams,
      walletQuerySchema,
    );

    console.log("[UNSUBSCRIBE] Attempting to delete user:", {
      timestamp: new Date().toISOString(),
      walletAddress,
    });

    // Find user by wallet, then delete user (wallets cascade)
    const result = await getUserByWalletAddress(walletAddress);

    if (!result) {
      console.log("[UNSUBSCRIBE] Failed - user not found:", {
        timestamp: new Date().toISOString(),
        walletAddress,
      });
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const deleted = await deleteUserById(result.user.id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Failed to delete user" },
        { status: 500 },
      );
    }

    console.log("[UNSUBSCRIBE] User deleted successfully:", {
      timestamp: new Date().toISOString(),
      userId: result.user.id,
      walletAddress,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[UNSUBSCRIBE] Failed - unexpected error:", {
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error),
    });
    return handleApiError(error, "Error deleting user");
  }
}
