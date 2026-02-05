import { type NextRequest, NextResponse } from "next/server";
import {
  createUser,
  deleteUser,
  getUserByWallet,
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

    const user = await createUser({
      name: validatedBody.name,
      walletAddress: validatedBody.walletAddress,
      telegramChatId: validatedBody.telegramChatId,
      timezone: validatedBody.timezone,
      notificationWindow: validatedBody.notificationWindow,
      notificationInterval: validatedBody.notificationInterval,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    // Handle "already exists" errors with 409 Conflict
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

    const user = await getUserByWallet(walletAddress);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    return handleApiError(error, "Error fetching user");
  }
}

export async function PUT(request: NextRequest) {
  try {
    validateSameOrigin(request);

    const body = await request.json();
    const { walletAddress, ...updates } = validateBodyParams(
      body,
      updateUserSchema,
    );

    const existingUser = await getUserByWallet(walletAddress);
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

    const deleted = await deleteUser(walletAddress);

    if (!deleted) {
      console.log("[UNSUBSCRIBE] Failed - user not found:", {
        timestamp: new Date().toISOString(),
        walletAddress,
      });
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    console.log("[UNSUBSCRIBE] User deleted successfully:", {
      timestamp: new Date().toISOString(),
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
