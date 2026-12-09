import { ApiRequestOptions, postJsonWithRetry } from './apiClient';

export type RenderStylePreset =
  | 'golden-hour'
  | 'active-construction'
  | 'interior-cutaway'
  | 'night-architectural';

export const RENDER_STYLE_PROMPTS: Record<
  RenderStylePreset,
  { label: string; prompt: string }
> = {
  'golden-hour': {
    label: 'Golden Hour Photorealistic',
    prompt:
      'Ultra-photorealistic architectural photography of this exact structure at golden hour sunset, realistic concrete, glass reflections, natural landscaping, dramatic soft sunlight, 8k ArchDaily style, keeping the exact geometry and camera angle.',
  },
  'active-construction': {
    label: 'Real Construction Site Timelapse',
    prompt:
      'Photorealistic documentary photograph of this exact structure under active real-world construction, steel rebar, concrete pump trucks, tower crane, scaffolding, safety barriers, realistic sunlight and shadows, 8k engineering photography.',
  },
  'interior-cutaway': {
    label: 'Photorealistic Floor Cutaway',
    prompt:
      'Photorealistic 3D architectural isometric floor plan cutaway render of this exact layout, realistic hardwood & tile flooring, modern designer furniture, natural sunlight through windows, Unreal Engine 5 ArchViz quality.',
  },
  'night-architectural': {
    label: 'Night Illuminated Render',
    prompt:
      'Photorealistic twilight architectural photography of this exact structure, warm glowing interior lights, subtle facade uplighting, deep blue dusk sky, crisp glass reflections, 8k magazine quality.',
  },
};

/**
 * Calls our serverless /api/render proxy to transform the live 3D viewport snapshot
 * into a photorealistic architectural render via Gemini (server-side API key).
 */
export async function renderPhotorealisticWithGemini(
  snapshotDataUrl: string,
  projectName: string,
  style: RenderStylePreset,
  options?: ApiRequestOptions
): Promise<string> {
  const data = await postJsonWithRetry<{ imageUrl?: string }>(
    '/api/render',
    {
      mode: 'image',
      snapshotDataUrl,
      projectName,
      style,
    },
    { timeoutMs: 32000, maxRetries: 2, ...options }
  );

  if (!data.imageUrl) {
    throw new Error('The render service did not return an image. Please try again.');
  }
  return data.imageUrl;
}

/**
 * Calls our serverless /api/render proxy to transform the live 3D viewport snapshot
 * into a cinema-grade photorealistic construction timelapse video via fal.ai (server-side API key).
 */
export async function generateTimelapseVideoWithFal(
  snapshotDataUrl: string,
  projectName: string,
  style: RenderStylePreset,
  options?: ApiRequestOptions
): Promise<string> {
  const data = await postJsonWithRetry<{ videoUrl?: string }>(
    '/api/render',
    {
      mode: 'video',
      snapshotDataUrl,
      projectName,
      style,
    },
    { timeoutMs: 48000, maxRetries: 2, ...options }
  );

  if (!data.videoUrl) {
    throw new Error('The video service did not return a video URL. Please try again.');
  }
  return data.videoUrl;
}
