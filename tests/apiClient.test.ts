import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  ApiClientError,
  fetchServerAiStatus,
  postJsonWithRetry,
} from '../src/utils/apiClient';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiClient — timeouts, backoff retries, rate limits, and fallback signals', () => {
  it('retries transient 429 rate-limit errors with exponential backoff and succeeds', async () => {
    const delays: number[] = [];
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({ code: 'RATE_LIMITED' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      });

    vi.stubGlobal('fetch', mockFetch);

    const res = await postJsonWithRetry<{ ok: boolean }>(
      '/api/blueprint',
      { prompt: 'Villa' },
      { maxRetries: 2, baseDelayMs: 100, sleep: async (ms) => { delays.push(ms); } }
    );

    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(delays).toEqual([100]);
  });

  it('throws a user-friendly rate-limit error after exhausting retries on 429', async () => {
    const delays: number[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({}),
      })
    );

    await expect(
      postJsonWithRetry('/api/render', {}, {
        maxRetries: 2,
        baseDelayMs: 50,
        sleep: async (ms) => { delays.push(ms); },
      })
    ).rejects.toThrow(/Rate limit reached/i);

    expect(delays).toEqual([50, 100]);
  });

  it('handles AbortError timeouts with retry and user-friendly timeout message', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    const delays: number[] = [];

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr));

    await expect(
      postJsonWithRetry('/api/blueprint', { prompt: 'Bridge' }, {
        timeoutMs: 5000,
        maxRetries: 1,
        baseDelayMs: 25,
        sleep: async (ms) => { delays.push(ms); },
      })
    ).rejects.toThrow(/timed out after 5s/i);

    expect(delays).toEqual([25]);
  });

  it('does not retry when server reports AI_NOT_CONFIGURED and flags fallback', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        error: 'AI not configured',
        code: 'AI_NOT_CONFIGURED',
        fallback: true,
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    try {
      await postJsonWithRetry('/api/blueprint', { prompt: 'House' }, {
        maxRetries: 3,
        sleep: async () => {},
      });
      expect.fail('Expected ApiClientError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.code).toBe('AI_NOT_CONFIGURED');
      expect(apiErr.isFallbackRecommended).toBe(true);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    }
  });

  it('does not retry non-transient 400 errors', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: 'Prompt is required.', code: 'BAD_REQUEST' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    await expect(
      postJsonWithRetry('/api/blueprint', {}, { maxRetries: 2, sleep: async () => {} })
    ).rejects.toThrow('Prompt is required.');

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('handles malformed non-JSON 200 responses cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token <');
        },
      })
    );

    await expect(
      postJsonWithRetry('/api/blueprint', { prompt: 'Tower' }, { maxRetries: 0 })
    ).rejects.toThrow(/unexpected non-JSON response/i);
  });

  it('fetches server AI status and safely defaults to false when proxy is offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ geminiConfigured: true, falConfigured: false }),
      })
    );
    expect(await fetchServerAiStatus()).toEqual({
      geminiConfigured: true,
      falConfigured: false,
    });

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await fetchServerAiStatus()).toEqual({
      geminiConfigured: false,
      falConfigured: false,
    });
  });
});
