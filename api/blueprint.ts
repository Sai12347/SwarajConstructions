import { fetchWithTimeoutAndRetry, ProxyError } from './_lib/http';

export interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

export interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
}

const SYSTEM_INSTRUCTION = `You are a master structural & architectural CAD blueprint generator.
Return ONLY valid JSON (no markdown fences) matching this schema:
{
  "id": "string",
  "name": "short project title",
  "category": "Residential | Commercial | Civil Infrastructure | Industrial | Healthcare | Special Architecture | Custom",
  "description": "1 sentence engineering description",
  "units": "m",
  "gridSize": 32,
  "floorCount": 2,
  "floorHeight": 3.4,
  "rooms": [
    {
      "id": "room-1",
      "name": "Living Room",
      "type": "living | bedroom | kitchen | bathroom | office | hallway | garage | balcony | lobby | storage | custom",
      "floor": 1,
      "x": 0,
      "z": 0,
      "width": 5,
      "depth": 4,
      "elevation": 0.5,
      "height": 3.1
    }
  ],
  "elements": [
    {
      "id": "unique-id",
      "name": "element name",
      "type": "slab | wall | column | beam | cylinder | arch | dome | cone | cable | ramp | roof",
      "phase": 1,
      "floor": 1,
      "material": "concrete | steel | glass | brick | timber | asphalt | stone | copper",
      "position": [0, 0, 0],
      "size": [10, 0.5, 8]
    }
  ]
}`;

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'AI blueprint generation is not configured on this server. Using built-in parametric engine.',
      code: 'AI_NOT_CONFIGURED',
      fallback: true,
    });
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | { prompt?: string }
    | undefined;
  const prompt = body?.prompt?.trim();

  if (!prompt) {
    return res.status(400).json({ error: 'Prompt is required.', code: 'BAD_REQUEST' });
  }

  try {
    const response = await fetchWithTimeoutAndRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${SYSTEM_INSTRUCTION}\n\nConstruct a detailed 2D/3D blueprint with floor rooms for: ${prompt}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
      },
      'Gemini Blueprint API',
      { timeoutMs: 25000, maxRetries: 2 }
    );

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({
        error: 'Gemini returned an empty response. Please try again.',
        code: 'EMPTY_RESPONSE',
      });
    }

    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      id?: string;
      gridSize?: number;
      rooms?: unknown[];
      elements?: unknown[];
    };

    if (!Array.isArray(parsed.elements) || parsed.elements.length === 0) {
      return res.status(502).json({
        error: 'Generated blueprint contained no structural elements.',
        code: 'INVALID_BLUEPRINT',
      });
    }

    return res.status(200).json({
      project: {
        ...parsed,
        id: parsed.id || `ai-${Date.now()}`,
        units: 'm',
        gridSize: parsed.gridSize || 32,
        rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      },
    });
  } catch (err) {
    if (err instanceof ProxyError) {
      return res.status(err.status).json({ error: err.message, code: err.code });
    }
    return res.status(502).json({
      error: 'Received malformed blueprint data from AI service. Falling back to parametric engine.',
      code: 'MALFORMED_RESPONSE',
    });
  }
}
