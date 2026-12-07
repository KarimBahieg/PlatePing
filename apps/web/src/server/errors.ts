export class HttpError extends Error {
  constructor(public status: number, public code: string, message?: string, public details?: unknown, public headers?: Record<string, string>) {
    super(message ?? code);
  }
}
export const badRequest = (code: string, msg?: string, details?: unknown) => new HttpError(400, code, msg, details);
export const unauthorized = (code = 'unauthorized') => new HttpError(401, code, 'Authentication required');
export const forbidden = (code = 'forbidden') => new HttpError(403, code, 'You do not have access to this resource');
export const notFound = (code = 'not_found') => new HttpError(404, code, 'Not found');
export const conflict = (code: string, msg?: string) => new HttpError(409, code, msg);
export const tooMany = (retryAfter: number) => new HttpError(429, 'rate_limited', 'Too many requests', { retryAfter }, { 'Retry-After': String(retryAfter) });
