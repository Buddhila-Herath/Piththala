import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Error contract (spec p.10): stable code, localized message key, field errors and request ID.
 * 401 missing identity · 403 denied · 404 inaccessible scoped record · 409 stale state ·
 * 422 validation · 429 throttling. Internal details stay in protected logs.
 */
export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "RATE_LIMITED"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export type FieldErrors = Record<string, string[]>;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly messageKey: string;
  readonly fieldErrors?: FieldErrors;

  constructor(code: ErrorCode, messageKey?: string, fieldErrors?: FieldErrors) {
    super(messageKey ?? `errors.${code.toLowerCase()}`);
    this.name = "AppError";
    this.code = code;
    this.messageKey = messageKey ?? `errors.${code.toLowerCase()}`;
    this.fieldErrors = fieldErrors;
  }

  get status(): number {
    return STATUS[this.code];
  }
}

export const unauthenticated = () => new AppError("UNAUTHENTICATED");
export const forbidden = () => new AppError("FORBIDDEN");
export const notFound = () => new AppError("NOT_FOUND");
export const conflict = (key = "errors.conflict") => new AppError("CONFLICT", key);

export interface ErrorBody {
  error: {
    code: ErrorCode;
    messageKey: string;
    fieldErrors?: FieldErrors;
    requestId: string;
  };
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    const fieldErrors: FieldErrors = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "_";
      (fieldErrors[path] ??= []).push(issue.message);
    }
    return new AppError("VALIDATION", "errors.validation", fieldErrors);
  }
  return new AppError("INTERNAL");
}

export function errorBody(err: AppError, requestId: string): ErrorBody {
  return {
    error: {
      code: err.code,
      messageKey: err.messageKey,
      ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      requestId,
    },
  };
}

export function errorResponse(err: unknown, requestId: string): NextResponse<ErrorBody> {
  const appError = toAppError(err);
  return NextResponse.json(errorBody(appError, requestId), {
    status: appError.status,
    headers: { "x-request-id": requestId },
  });
}
