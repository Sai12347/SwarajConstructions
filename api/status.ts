import type { ServerlessRequest, ServerlessResponse } from './blueprint';

export default function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  return res.status(200).json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    falConfigured: Boolean(process.env.FAL_API_KEY),
  });
}
