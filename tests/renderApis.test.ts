import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  generateTimelapseVideoWithFal,
  renderPhotorealisticWithGemini,
} from '../src/utils/renderApis';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('renderApis — /api/render proxy calls & error handling', () => {
  it('returns image data URL when /api/render succeeds', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ imageUrl: 'data:image/png;base64,QUJD' }),
      })
    );

    const url = await renderPhotorealisticWithGemini(
      'data:image/png;base64,AAAA',
      'Villa',
      'golden-hour',
      { maxRetries: 0, sleep: async () => {} }
    );
    expect(url).toBe('data:image/png;base64,QUJD');
  });

  it('throws friendly error when /api/render returns no image', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      })
    );

    await expect(
      renderPhotorealisticWithGemini('data:image/png;base64,AA', 'House', 'night-architectural', {
        maxRetries: 0,
        sleep: async () => {},
      })
    ).rejects.toThrow(/did not return an image/i);
  });

  it('handles fal.ai video generation success and errors via /api/render', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ videoUrl: 'https://cdn.fal.ai/timelapse.mp4' }),
      })
    );

    const videoUrl = await generateTimelapseVideoWithFal(
      'data:image/png;base64,AA',
      'Tower',
      'golden-hour',
      { maxRetries: 0, sleep: async () => {} }
    );
    expect(videoUrl).toBe('https://cdn.fal.ai/timelapse.mp4');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 429,
        json: async () => ({ error: 'fal.ai rate limit reached.' }),
      })
    );

    await expect(
      generateTimelapseVideoWithFal('data:image/png;base64,AA', 'Tower', 'golden-hour', {
        maxRetries: 0,
        sleep: async () => {},
      })
    ).rejects.toThrow(/rate limit/i);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      })
    );

    await expect(
      generateTimelapseVideoWithFal('data:image/png;base64,AA', 'Tower', 'golden-hour', {
        maxRetries: 0,
        sleep: async () => {},
      })
    ).rejects.toThrow(/did not return a video URL/i);
  });
});
