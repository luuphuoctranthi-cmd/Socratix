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

// Audio transcription requires v1beta (SDK 3.0+ defaults to v1).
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
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
      });
    }

    const parsedBody = parseBody(req.body);
    const audioBase64 = typeof parsedBody.audioBase64 === 'string' ? parsedBody.audioBase64 : '';
    const mimeType = typeof parsedBody.mimeType === 'string' ? parsedBody.mimeType : 'audio/webm';

    if (!audioBase64 || audioBase64.length < 40 || audioBase64.length > 5_000_000) {
      return res.status(400).json({ error: 'Đoạn ghi âm không hợp lệ hoặc quá dài.' });
    }
    if (!mimeType.startsWith('audio/')) {
      return res.status(400).json({ error: 'Định dạng âm thanh không hợp lệ.' });
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType.split(';')[0],
        },
        {
          type: 'text',
          text: 'Chép chính xác lời học sinh tiểu học Việt Nam nói về bài Toán Lớp 5 trong đoạn âm thanh này thành chữ tiếng Việt tự nhiên (giữ đúng các con số, phân số, đơn vị cm, dm, m, %). Chỉ trả về nguyên văn lời nói, không thêm lời bình.',
        },
      ],
      store: false,
    });

    return res.status(200).json({ text: (interaction.output_text || '').trim() });
  } catch (error) {
    console.error('Vercel Audio Transcribe API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể chuyển giọng nói thành chữ.';
    return res.status(500).json({ error: message });
  }
}
