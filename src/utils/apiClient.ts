export interface ApiRequestOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  isFallbackRecommended: boolean;

  constructor(message: string, status: number, code: string, isFallbackRecommended = false) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.isFallbackRecommended = isFallbackRecommended;
  }
}

const RETRYABLE_HTTP_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function friendlyClientError(status: number, fallbackMsg?: string): string {
  if (fallbackMsg) return fallbackMsg;
  if (status === 429) {
    return 'Rate limit reached — too many AI requests. Please wait a few seconds and try again.';
  }
  if (status === 408 || status === 504) {
    return 'The AI request timed out. Please try again.';
  }
  if (status >= 500) {
    return 'The AI service is temporarily unavailable. Please try again shortly.';
  }
  return `Request failed (${status}).`;
}

/**
 * Calls our serverless /api proxy with AbortController timeout, exponential backoff retry
 * on transient errors (429 / 5xx / network / timeout), and user-friendly error messages.
 */
export async function postJsonWithRetry<T>(
  endpoint: string,
  payload: unknown,
  options: ApiRequestOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 25000;
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 350;
  const sleep = options.sleep ?? defaultSleep;

  let lastError: ApiClientError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      let data: Record<string, unknown> = {};
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        if (res.ok) {
          throw new ApiClientError(
            'Received an unexpected non-JSON response from the server.',
            502,
            'MALFORMED_JSON',
            true
          );
        }
      }

      if (res.ok) {
        return data as T;
      }

      const code = typeof data.code === 'string' ? data.code : `HTTP_${res.status}`;
      const serverMsg = typeof data.error === 'string' ? data.error : undefined;
      const isNotConfigured =
        code === 'AI_NOT_CONFIGURED' ||
        code === 'GEMINI_NOT_CONFIGURED' ||
        code === 'FAL_NOT_CONFIGURED' ||
        Boolean(data.fallback);

      // Do NOT retry when server explicitly tells us no API key is configured
      const retryable = !isNotConfigured && RETRYABLE_HTTP_STATUSES.has(res.status);

      lastError = new ApiClientError(
        friendlyClientError(res.status, serverMsg),
        res.status,
        code,
        isNotConfigured || res.status === 404
      );

      if (!retryable || attempt === maxRetries) {
        throw lastError;
      }
    } catch (err) {
      clearTimeout(timer);

      if (err instanceof ApiClientError) {
        // Non-retryable client/config error or final attempt
        const retryable =
          !err.isFallbackRecommended && RETRYABLE_HTTP_STATUSES.has(err.status);
        if (!retryable || attempt === maxRetries) {
          throw err;
        }
        lastError = err;
      } else if (err instanceof Error && err.name === 'AbortError') {
        lastError = new ApiClientError(
          `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`,
          504,
          'TIMEOUT',
          true
        );
        if (attempt === maxRetries) throw lastError;
      } else {
        lastError = new ApiClientError(
          'Could not reach the AI proxy server. Check your connection or use the built-in parametric engine.',
          502,
          'NETWORK_ERROR',
          true
        );
        if (attempt === maxRetries) throw lastError;
      }
    }

    const delay = baseDelayMs * Math.pow(2, attempt);
    await sleep(delay);
  }

  throw (
    lastError ??
    new ApiClientError('Request failed after retries.', 502, 'RETRY_EXHAUSTED', true)
  );
}

export interface ServerAiStatus {
  geminiConfigured: boolean;
  falConfigured: boolean;
}

export async function fetchServerAiStatus(): Promise<ServerAiStatus> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch('/api/status', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { geminiConfigured: false, falConfigured: false };
    const data = (await res.json()) as Partial<ServerAiStatus>;
    return {
      geminiConfigured: Boolean(data.geminiConfigured),
      falConfigured: Boolean(data.falConfigured),
    };
  } catch {
    return { geminiConfigured: false, falConfigured: false };
  }
}
