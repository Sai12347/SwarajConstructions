import { fetchWithTimeoutAndRetry, ProxyError } from './_lib/http';
import type { ServerlessRequest, ServerlessResponse } from './blueprint';

const STYLE_PROMPTS: Record<string, string> = {
  'golden-hour':
    'Ultra-photorealistic architectural photography of this exact structure at golden hour sunset, realistic concrete, glass reflections, natural landscaping, dramatic soft sunlight, 8k ArchDaily style, keeping the exact geometry and camera angle.',
  'active-construction':
    'Photorealistic documentary photograph of this exact structure under active real-world construction, steel rebar, concrete pump trucks, tower crane, scaffolding, safety barriers, realistic sunlight and shadows, 8k engineering photography.',
  'interior-cutaway':
    'Photorealistic 3D architectural isometric floor plan cutaway render of this exact layout, realistic hardwood & tile flooring, modern designer furniture, natural sunlight through windows, Unreal Engine 5 ArchViz quality.',
  'night-architectural':
    'Photorealistic twilight architectural photography of this exact structure, warm glowing interior lights, subtle facade uplighting, deep blue dusk sky, crisp glass reflections, 8k magazine quality.',
};

interface RenderRequestBody {
  mode?: 'image' | 'video';
  snapshotDataUrl?: string;
  projectName?: string;
  style?: string;
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | RenderRequestBody
    | undefined;
  const mode = body?.mode ?? 'image';
  const snapshotDataUrl = body?.snapshotDataUrl;
  const projectName = body?.projectName || 'Construction Project';
  const stylePrompt = STYLE_PROMPTS[body?.style || 'golden-hour'] || STYLE_PROMPTS['golden-hour'];

  if (!snapshotDataUrl) {
    return res.status(400).json({ error: 'A 3D viewport snapshot is required.', code: 'BAD_REQUEST' });
  }

  if (mode === 'video') {
    const falKey = process.env.FAL_API_KEY;
    if (!falKey) {
      return res.status(503).json({
        error: 'fal.ai video generation is not configured on this server (missing FAL_API_KEY).',
        code: 'FAL_NOT_CONFIGURED',
      });
    }

    try {
      const response = await fetchWithTimeoutAndRetry(
        'https://fal.run/fal-ai/kling-video/v1.6/standard/image-to-video',
        {
          method: 'POST',
          headers: {
            Authorization: `Key ${falKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            prompt: `Cinematic photorealistic architectural drone timelapse of "${projectName}". ${stylePrompt} Smooth cinematic camera orbit, realistic shadows and construction motion.`,
            image_url: snapshotDataUrl,
            duration: '5',
            aspect_ratio: '16:9',
          }),
        },
        'fal.ai Video API',
        { timeoutMs: 45000, maxRetries: 2 }
      );

      const data = (await response.json()) as { video?: { url?: string } };
      const videoUrl = data?.video?.url;
      if (!videoUrl) {
        return res.status(502).json({
          error: 'fal.ai did not return a video URL. Please try again.',
          code: 'EMPTY_VIDEO',
        });
      }
      return res.status(200).json({ videoUrl });
    } catch (err) {
      if (err instanceof ProxyError) {
        return res.status(err.status).json({ error: err.message, code: err.code });
      }
      return res.status(502).json({ error: 'Video generation failed.', code: 'VIDEO_FAILED' });
    }
  }

  // Default: Gemini Photorealistic Image Render
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return res.status(503).json({
      error: 'Gemini photorealistic rendering is not configured on this server (missing GEMINI_API_KEY).',
      code: 'GEMINI_NOT_CONFIGURED',
    });
  }

  const base64 = snapshotDataUrl.replace(/^data:image\/\w+;base64,/, '');
  const models = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
  let lastErr: ProxyError | null = null;

  for (const model of models) {
    try {
      const response = await fetchWithTimeoutAndRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Transform this 3D CAD model of "${projectName}" into a photorealistic render. ${stylePrompt}`,
                  },
                  {
                    inlineData: {
                      mimeType: 'image/png',
                      data: base64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              responseModalities: ['TEXT', 'IMAGE'],
            },
          }),
        },
        'Gemini Render API',
        { timeoutMs: 30000, maxRetries: 2 }
      );

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>;
          };
        }>;
      };
      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part?.inlineData?.data) {
          const mime = part.inlineData.mimeType || 'image/png';
          return res.status(200).json({ imageUrl: `data:${mime};base64,${part.inlineData.data}` });
        }
      }
      lastErr = new ProxyError(
        'Gemini did not return an image for this prompt. Try a different style or angle.',
        502,
        'NO_IMAGE_RETURNED',
        false
      );
    } catch (err) {
      if (err instanceof ProxyError) {
        lastErr = err;
        // If 404 model not found, try next model; otherwise stop on auth/rate limit
        if (err.status !== 404) {
          return res.status(err.status).json({ error: err.message, code: err.code });
        }
      } else {
        lastErr = new ProxyError('Unexpected error during image render.', 502, 'RENDER_FAILED');
      }
    }
  }

  return res.status(lastErr?.status ?? 502).json({
    error: lastErr?.message ?? 'Photorealistic render failed.',
    code: lastErr?.code ?? 'RENDER_FAILED',
  });
}
