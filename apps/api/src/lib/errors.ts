import type { ApiErrorCode } from '@temuinrekan/shared';

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ApiErrorCode;
  readonly action?: string;

  constructor(statusCode: number, code: ApiErrorCode, message: string, action?: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.action = action;
  }
}

