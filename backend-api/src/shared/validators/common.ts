import { AppError } from '../errors/AppError.js';

const IDEMPOTENCY_RE = /^[a-zA-Z0-9:_-]{8,128}$/;
const DOC_ID_RE = /^[a-zA-Z0-9_-]{3,64}$/;

export function assertPositiveInt(value: unknown, field: string, max = 1_000_000_000): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0 || value > max) {
    throw new AppError(400, 'INVALID_AMOUNT', `${field} must be a positive integer`);
  }
  return value;
}

export function assertNonEmptyString(value: unknown, field: string, maxLen = 120): string {
  if (typeof value !== 'string') {
    throw new AppError(400, 'INVALID_STRING', `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) {
    throw new AppError(400, 'INVALID_STRING', `${field} must be 1-${maxLen} characters`);
  }
  return trimmed;
}

export function assertDocId(value: unknown, field: string): string {
  const id = assertNonEmptyString(value, field, 64);
  if (!DOC_ID_RE.test(id)) {
    throw new AppError(400, 'INVALID_ID', `${field} contains invalid characters`);
  }
  return id;
}

export function assertIdempotencyKey(value: unknown): string {
  if (typeof value !== 'string' || !IDEMPOTENCY_RE.test(value.trim())) {
    throw new AppError(
      400,
      'INVALID_IDEMPOTENCY_KEY',
      'Idempotency-Key header (8-128 safe chars) is required'
    );
  }
  return value.trim();
}
