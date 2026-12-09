export interface FetchRetryOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export class ProxyError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status: number, code: string, retryable = false) {
    super(message);
    this.name = 'ProxyError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

export const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function toFriendlyErrorMessage(status: number, provider: string): string {
  if (status === 429) {
    return `${provider} rate limit reached. Please wait a few seconds and try again.`;
  }
  if (status === 401 || status === 403) {
    return `${provider} authentication failed. Check the server API key configuration.`;
  }
  if (status === 408 || status === 504) {
    return `${provider} took too long to respond. Please try again.`;
  }
  if (status >= 500) {
    return `${provider} is temporarily unavailable (${status}). Please try again shortly.`;
  }
  return `${provider} request failed (${status}).`;
}

/**
 * Performs fetch with AbortController timeout and exponential backoff retries for transient failures.
 */
export async function fetchWithTimeoutAndRetry(
  url: string,
  init: RequestInit,
  provider: string,
  options: FetchRetryOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 25000;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 400;
  const sleep = options.sleep ?? defaultSleep;

  let lastError: ProxyError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (response.ok) {
        return response;
      }

      const retryable = TRANSIENT_STATUSES.has(response.status);
      const code =
        response.status === 429
          ? 'RATE_LIMITED'
          : response.status === 401 || response.status === 403
            ? 'AUTH_ERROR'
            : response.status >= 500
              ? 'UPSTREAM_UNAVAILABLE'
              : 'UPSTREAM_ERROR';

      lastError = new ProxyError(
        toFriendlyErrorMessage(response.status, provider),
        response.status,
        code,
        retryable
      );

      if (!retryable || attempt === maxRetries) {
        throw lastError;
      }
    } catch (err) {
      clearTimeout(timer);

      if (err instanceof ProxyError) {
        if (!err.retryable || attempt === maxRetries) {
          throw err;
        }
        lastError = err;
      } else if (err instanceof Error && err.name === 'AbortError') {
        lastError = new ProxyError(
          `${provider} request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`,
          504,
          'TIMEOUT',
          true
        );
        if (attempt === maxRetries) throw lastError;
      } else {
        lastError = new ProxyError(
          `Network error while contacting ${provider}. Please check your connection and try again.`,
          502,
          'NETWORK_ERROR',
          true
        );
        if (attempt === maxRetries) throw lastError;
      }
    }

    const backoffMs = baseDelayMs * Math.pow(2, attempt);
    await sleep(backoffMs);
  }

  throw (
    lastError ??
    new ProxyError(`${provider} request failed after retries.`, 502, 'UNKNOWN_ERROR', false)
  );
}
