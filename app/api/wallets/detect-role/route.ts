import { type NextRequest, NextResponse } from "next/server";
import { HttpError, handleApiError } from "@/app/api/_utils/errors";
import { detectRoleQuerySchema } from "@/app/api/_utils/schemas";
import { getAddressRole } from "@/lib/uma";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const address = searchParams.get("address");

    const parsed = detectRoleQuerySchema.safeParse({ address });
    if (!parsed.success) {
      throw new HttpError({
        statusCode: 400,
        msg: parsed.error.issues[0]?.message ?? "Invalid address",
      });
    }

    const roleResult = await getAddressRole(parsed.data.address);

    return NextResponse.json(roleResult);
  } catch (error) {
    return handleApiError(error, "Failed to detect wallet role");
  }
}
