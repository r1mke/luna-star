/**
 * Thrown for programmer errors and rule violations detected by domain logic
 * (invalid amounts, forbidden status transitions, ...). `code` is stable and
 * machine-readable; `message` is for logs, not for end users.
 */
export class DomainError extends Error {
  readonly code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = "DomainError";
    this.code = code;
  }
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
