import { GoogleGenAI } from '@google/genai';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

// Gemini 3.8 TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return body as Record<string, unknown>;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Phương thức không được hỗ trợ.' });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Chưa cấu hình biến môi trường GEMINI_API_KEY trên máy chủ.',
      });
    }

    const parsedBody = parseBody(req.body);
    const text = typeof parsedBody.text === 'string' ? parsedBody.text.trim() : '';

    if (!text || text.length > 1500) {
      return res.status(400).json({ error: 'Nội dung cần đọc không hợp lệ hoặc quá dài.' });
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style:
                'Warm, gentle, expressive Vietnamese female Grade 5 elementary school teacher speaking naturally, clearly, and affectionately to a 10-year-old student at a friendly classroom pace.',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'vi-VN',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'Không nhận được dữ liệu âm thanh từ AI.' });
    }

    return res.status(200).json({
      audioBase64: audio.data,
      mimeType: 'audio/wav',
    });
  } catch (error) {
    console.error('Vercel Audio Speak API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể tạo giọng đọc lúc này.';
    return res.status(500).json({ error: message });
  }
}
