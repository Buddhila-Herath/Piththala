import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * Error contract: RFC 9457 Problem Details (07 ERR01; 06 API07; spec p.10 as amended 2026-12-20).
 *
 *   Content-Type: application/problem+json
 *   { type, title, status, code, messageKey, errors?, traceId }
 *
 * - `type` is a stable URN per code; clients branch on `code`, never on `title` (07 ERR02).
 * - `messageKey` is the localized message key the UI translates (en/si/ta).
 * - `errors` lists field problems for 422 responses.
 * - `traceId` equals the `x-request-id` response header and the `traceId` field in server logs.
 *
 * 401 missing identity · 403 denied · 404 inaccessible scoped record · 409 stale state ·
 * 422 validation · 429 throttling · 500 unexpected. Internal details stay in protected logs.
 */
export type ErrorCode =
  "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "VALIDATION" | "RATE_LIMITED" | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

/** Short English titles for operators and tools; end users see the localized `messageKey`. */
const TITLE: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Sign-in required",
  FORBIDDEN: "Access denied",
  NOT_FOUND: "Not found",
  CONFLICT: "Conflicting change",
  VALIDATION: "Invalid input",
  RATE_LIMITED: "Too many requests",
  INTERNAL: "Unexpected error",
};

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

export const problemType = (code: ErrorCode) => `urn:piththala:problem:${code.toLowerCase().replace(/_/g, "-")}`;

export interface FieldProblem {
  /** Dotted path of the input field, or "_" for the whole body. */
  field: string;
  /** Machine code from the validator, e.g. "too_small", "invalid_format". */
  code: string;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly messageKey: string;
  readonly fieldProblems?: FieldProblem[];

  constructor(code: ErrorCode, messageKey?: string, fieldProblems?: FieldProblem[]) {
    super(messageKey ?? `errors.${code.toLowerCase()}`);
    this.name = "AppError";
    this.code = code;
    this.messageKey = messageKey ?? `errors.${code.toLowerCase()}`;
    this.fieldProblems = fieldProblems;
  }

  get status(): number {
    return STATUS[this.code];
  }
}

export const unauthenticated = () => new AppError("UNAUTHENTICATED");
export const forbidden = () => new AppError("FORBIDDEN");
export const notFound = () => new AppError("NOT_FOUND");
export const conflict = (key = "errors.conflict") => new AppError("CONFLICT", key);

export interface Problem {
  type: string;
  title: string;
  status: number;
  code: ErrorCode;
  messageKey: string;
  errors?: FieldProblem[];
  traceId: string;
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    const problems = err.issues.map((issue) => ({ field: issue.path.join(".") || "_", code: issue.code }));
    return new AppError("VALIDATION", "errors.validation", problems);
  }
  return new AppError("INTERNAL");
}

/** Builds the Problem body. Only fields chosen here leave the server; the error message never does. */
export function problemOf(code: ErrorCode, traceId: string, messageKey?: string, errors?: FieldProblem[]): Problem {
  return {
    type: problemType(code),
    title: TITLE[code],
    status: STATUS[code],
    code,
    messageKey: messageKey ?? `errors.${code.toLowerCase()}`,
    ...(errors?.length ? { errors } : {}),
    traceId,
  };
}

export function problemBody(err: AppError, traceId: string): Problem {
  return problemOf(err.code, traceId, err.messageKey, err.fieldProblems);
}

export function problemResponse(problem: Problem, headers: Record<string, string> = {}): NextResponse<Problem> {
  return NextResponse.json(problem, {
    status: problem.status,
    headers: {
      "content-type": PROBLEM_CONTENT_TYPE,
      "x-request-id": problem.traceId,
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export function errorResponse(err: unknown, traceId: string): NextResponse<Problem> {
  return problemResponse(problemBody(toAppError(err), traceId));
}
