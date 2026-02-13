import type { NextRequest } from "next/server";
import type { z } from "zod";
import { HttpError } from "./errors";

/**
 * Validates query parameters against a Zod schema.
 * Throws an HttpError with status 400 if validation fails.
 */
export function validateQueryParams<T extends z.ZodType>(
  request: NextRequest,
  schema: T,
): z.infer<T> {
  const url = new URL(request.url);
  const queryParams = Object.fromEntries(url.searchParams.entries());
  return validateSchema(queryParams, schema, "query");
}

/**
 * Validates request body against a Zod schema.
 * Throws an HttpError with status 400 if validation fails.
 */
export async function validateBodyParams<T extends z.ZodType>(
  request: NextRequest,
  schema: T,
): Promise<z.infer<T>> {
  const body = await request.json();
  return validateSchema(body, schema, "body");
}

function validateSchema<T extends z.ZodType>(
  value: unknown,
  schema: T,
  type: "body" | "query",
): z.infer<T> {
  const result = schema.safeParse(value);

  if (result.success) {
    return result.data;
  }

  const msg = type === "body" ? "Invalid Request Body" : "Invalid Request";

  console.warn("Validation error:", result.error.message);

  const issues = result.error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${path}: ${issue.message}`;
    })
    .join("; ");

  throw new HttpError({
    statusCode: 400,
    msg: `${msg}: ${issues}`,
  });
}
