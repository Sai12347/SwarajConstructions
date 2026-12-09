import { describe, it, expect, vi, afterEach } from 'vitest';
import blueprintHandler, { ServerlessResponse } from '../api/blueprint';
import renderHandler from '../api/render';
import statusHandler from '../api/status';
import { fetchWithTimeoutAndRetry } from '../api/_lib/http';

function createMockRes() {
  let statusCode = 200;
  let jsonBody: unknown = null;
  const res: ServerlessResponse = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(body: unknown) {
      jsonBody = body;
    },
  };
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as Record<string, unknown>,
  };
}

const origGemini = process.env.GEMINI_API_KEY;
const origFal = process.env.FAL_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (origGemini === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = origGemini;
  if (origFal === undefined) delete process.env.FAL_API_KEY;
  else process.env.FAL_API_KEY = origFal;
});

describe('Serverless /api proxy functions', () => {
  it('/api/status reports whether server keys are configured without leaking them', () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.FAL_API_KEY;
    const r1 = createMockRes();
    statusHandler({ method: 'GET' }, r1.res);
    expect(r1.getStatus()).toBe(200);
    expect(r1.getBody()).toEqual({ geminiConfigured: false, falConfigured: false });

    process.env.GEMINI_API_KEY = 'secret-gemini';
    const r2 = createMockRes();
    statusHandler({ method: 'GET' }, r2.res);
    expect(r2.getBody()).toEqual({ geminiConfigured: true, falConfigured: false });
    expect(JSON.stringify(r2.getBody())).not.toContain('secret-gemini');
  });

  it('/api/blueprint returns 503 AI_NOT_CONFIGURED fallback when GEMINI_API_KEY is unset', async () => {
    delete process.env.GEMINI_API_KEY;
    const r = createMockRes();
    await blueprintHandler({ method: 'POST', body: { prompt: 'House' } }, r.res);
    expect(r.getStatus()).toBe(503);
    expect(r.getBody().code).toBe('AI_NOT_CONFIGURED');
    expect(r.getBody().fallback).toBe(true);
  });

  it('/api/blueprint validates method and prompt and forwards to Gemini securely', async () => {
    const badMethod = createMockRes();
    await blueprintHandler({ method: 'GET' }, badMethod.res);
    expect(badMethod.getStatus()).toBe(405);

    process.env.GEMINI_API_KEY = 'server-secret';
    const badBody = createMockRes();
    await blueprintHandler({ method: 'POST', body: { prompt: '   ' } }, badBody.res);
    expect(badBody.getStatus()).toBe(400);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: 'Proxy Villa',
                      elements: [
                        {
                          id: 's1',
                          name: 'Slab',
                          type: 'slab',
                          phase: 1,
                          material: 'concrete',
                          position: [0, 0, 0],
                          size: [10, 0.5, 8],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
    );

    const okRes = createMockRes();
    await blueprintHandler({ method: 'POST', body: { prompt: 'Modern villa' } }, okRes.res);
    expect(okRes.getStatus()).toBe(200);
    expect((okRes.getBody().project as { name: string }).name).toBe('Proxy Villa');
  });

  it('/api/render handles missing keys, image fallback, and fal.ai video', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.FAL_API_KEY;

    const noGemini = createMockRes();
    await renderHandler(
      { method: 'POST', body: { mode: 'image', snapshotDataUrl: 'data:image/png;base64,AA' } },
      noGemini.res
    );
    expect(noGemini.getStatus()).toBe(503);
    expect(noGemini.getBody().code).toBe('GEMINI_NOT_CONFIGURED');

    const noFal = createMockRes();
    await renderHandler(
      { method: 'POST', body: { mode: 'video', snapshotDataUrl: 'data:image/png;base64,AA' } },
      noFal.res
    );
    expect(noFal.getStatus()).toBe(503);
    expect(noFal.getBody().code).toBe('FAL_NOT_CONFIGURED');

    process.env.GEMINI_API_KEY = 'server-gemini';
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 404 })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            candidates: [
              { content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'QUJD' } }] } },
            ],
          }),
        })
    );

    const imgRes = createMockRes();
    await renderHandler(
      {
        method: 'POST',
        body: { mode: 'image', snapshotDataUrl: 'data:image/png;base64,AA', projectName: 'Villa' },
      },
      imgRes.res
    );
    expect(imgRes.getStatus()).toBe(200);
    expect(imgRes.getBody().imageUrl).toBe('data:image/png;base64,QUJD');

    process.env.FAL_API_KEY = 'server-fal';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ video: { url: 'https://cdn.fal.ai/out.mp4' } }),
      })
    );
    const vidRes = createMockRes();
    await renderHandler(
      {
        method: 'POST',
        body: { mode: 'video', snapshotDataUrl: 'data:image/png;base64,AA', projectName: 'Villa' },
      },
      vidRes.res
    );
    expect(vidRes.getStatus()).toBe(200);
    expect(vidRes.getBody().videoUrl).toBe('https://cdn.fal.ai/out.mp4');
  });

  it('api/_lib/http retries transient 503 and returns friendly rate-limit message on 429', async () => {
    const delays: number[] = [];
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal('fetch', mockFetch);

    const ok = await fetchWithTimeoutAndRetry('https://example.com', {}, 'TestProvider', {
      maxRetries: 2,
      baseDelayMs: 10,
      sleep: async (ms) => { delays.push(ms); },
    });
    expect(ok.ok).toBe(true);
    expect(delays).toEqual([10]);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    await expect(
      fetchWithTimeoutAndRetry('https://example.com', {}, 'Gemini', {
        maxRetries: 1,
        baseDelayMs: 5,
        sleep: async () => {},
      })
    ).rejects.toThrow(/Gemini rate limit reached/i);
  });
});
