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
 * Calls Google Gemini Image Generation API (image-to-image) to turn the live 3D viewport
 * snapshot into a photorealistic architectural render.
 */
export async function renderPhotorealisticWithGemini(
  snapshotDataUrl: string,
  projectName: string,
  style: RenderStylePreset,
  apiKey: string
): Promise<string> {
  const base64 = snapshotDataUrl.replace(/^data:image\/\w+;base64,/, '');
  const stylePrompt = RENDER_STYLE_PROMPTS[style].prompt;

  const models = ['gemini-2.5-flash-image', 'gemini-2.0-flash-exp-image-generation'];
  let lastError = 'Gemini Render API failed';

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
      }
    );

    if (!res.ok) {
      lastError = `Gemini Render API (${model}, ${res.status}): ${await res.text()}`;
      continue;
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part?.inlineData?.data) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    }
    lastError = `Model ${model} returned no image.`;
  }

  throw new Error(lastError);
}

/**
 * Calls fal.ai Image-to-Video (Kling) API to turn the live 3D viewport snapshot
 * into a cinema-grade photorealistic construction timelapse video (.mp4).
 */
export async function generateTimelapseVideoWithFal(
  snapshotDataUrl: string,
  projectName: string,
  style: RenderStylePreset,
  falApiKey: string
): Promise<string> {
  const prompt = `Cinematic photorealistic architectural drone timelapse of "${projectName}". ${RENDER_STYLE_PROMPTS[style].prompt} Smooth cinematic camera orbit, realistic shadows and construction motion.`;

  const res = await fetch('https://fal.run/fal-ai/kling-video/v1.6/standard/image-to-video', {
    method: 'POST',
    headers: {
      Authorization: `Key ${falApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      image_url: snapshotDataUrl,
      duration: '5',
      aspect_ratio: '16:9',
    }),
  });

  if (!res.ok) {
    throw new Error(`fal.ai Video API error (${res.status}): ${await res.text()}`);
  }

  const data = await res.json();
  const videoUrl = data?.video?.url;
  if (!videoUrl) {
    throw new Error('fal.ai did not return a video URL.');
  }
  return videoUrl;
}
