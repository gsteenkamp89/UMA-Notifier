import { NextResponse } from "next/server";

export const STATUS_CODES = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  405: "Method Not Allowed",
  409: "Conflict",
  422: "Unprocessable Entity",
  429: "Too Many Requests",
  500: "Internal Server Error",
  501: "Not Implemented",
  502: "Bad Gateway",
  503: "Service Unavailable",
} as const;

export class HttpError extends Error {
  public statusCode: keyof typeof STATUS_CODES;
  public statusText: string;

  constructor(params: {
    statusCode: keyof typeof STATUS_CODES;
    msg?: ConstructorParameters<typeof Error>[0] | undefined;
    options?: ConstructorParameters<typeof Error>[1] | undefined;
  }) {
    const msg = params.msg ?? STATUS_CODES[params.statusCode];
    super(msg, params.options);
    this.statusCode = params.statusCode;
    this.statusText = STATUS_CODES[params.statusCode];
  }

  toJSON() {
    return {
      error: this.message,
      status: this.statusCode,
      statusText: this.statusText,
    };
  }
}

/**
 * Handles API errors and returns an appropriate NextResponse.
 * - For HttpError instances, returns the error with its status code
 * - For all other errors, logs and returns a generic 500 response
 */
export function handleApiError(error: unknown, context?: string): NextResponse {
  console.error(context ?? "API error:", error);
  if (error instanceof HttpError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.statusCode },
    );
  }

  return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
}
