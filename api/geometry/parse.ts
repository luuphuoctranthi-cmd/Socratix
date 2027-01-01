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

const FAST_MODEL_ID = 'gemini-3.5-flash-lite';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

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
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'Chưa cấu hình biến môi trường GEMINI_API_KEY trên máy chủ (Vercel → Settings → Environment Variables).',
      });
    }

    const parsedBody = parseBody(req.body);
    const problemText = String(parsedBody.problemText || '');
    if (problemText.trim().length < 5) {
      return res.status(400).json({ error: 'Vui lòng nhập mô tả bài toán hình học rõ ràng.' });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const interaction = await ai.interactions.create({
      model: FAST_MODEL_ID,
      input: `Phân tích đề bài hình học Toán Lớp 5 sau đây thành thông số hình học 2D chuẩn xác để dựng trên lưới tọa độ 16×10 ô ly:\n"${problemText}"`,
      system_instruction: `Trích xuất loại hình (triangle, trapezoid, circle, rectangle) và kích thước dương theo cm (nếu đề bài cho số lớn hơn 12, giữ tỷ lệ hợp lý để nằm vừa trong lưới 16x10 và ghi chú tỉ lệ trong description).`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['triangle', 'trapezoid', 'circle', 'rectangle'] },
            name: { type: 'string' },
            description: { type: 'string' },
            baseBottom: { type: 'number', description: 'Đáy lớn / chiều dài / đáy tam giác (cm)' },
            baseTop: { type: 'number', description: 'Đáy bé hình thang (cm, nếu có)' },
            height: { type: 'number', description: 'Chiều cao / chiều rộng (cm)' },
            radius: { type: 'number', description: 'Bán kính hình tròn (cm, nếu có)' },
            isRightTriangle: { type: 'boolean', description: 'True nếu là tam giác vuông' },
            scaleFactor: { type: 'number', description: 'Tỉ lệ thu gọn nếu kích thước thực lớn hơn lưới (mặc định 1)' },
          },
          required: ['kind', 'name', 'description'],
        },
      },
    });

    const spec = JSON.parse(interaction.output_text?.trim() || '{}');
    const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, round2(val)));

    let vertices: { x: number; y: number; label: string }[] = [];
    let formulaHint = '';
    let topicId = 'g5-hh-01';

    if (spec.kind === 'circle') {
      const r = clamp(Number(spec.radius) || 3, 1, 4.5);
      vertices = [
        { x: 8, y: 5, label: 'O' },
        { x: round2(8 + r), y: 5, label: 'M' },
      ];
      formulaHint = 'C = r × 2 × 3,14 · S = r × r × 3,14';
      topicId = 'g5-hh-03';
    } else if (spec.kind === 'trapezoid') {
      const bBot = clamp(Number(spec.baseBottom) || 8, 2, 12);
      const bTop = clamp(Number(spec.baseTop) || Math.max(2, bBot - 4), 1, 11);
      const h = clamp(Number(spec.height) || 4, 2, 7);
      const xStart = round2((16 - bBot) / 2);
      const topStart = round2((16 - bTop) / 2);
      const yBot = 2;
      vertices = [
        { x: xStart, y: yBot, label: 'D' },
        { x: round2(xStart + bBot), y: yBot, label: 'C' },
        { x: round2(topStart + bTop), y: round2(yBot + h), label: 'B' },
        { x: topStart, y: round2(yBot + h), label: 'A' },
      ];
      formulaHint = 'S = ((đáy lớn + đáy bé) × chiều cao) : 2';
      topicId = 'g5-hh-02';
    } else if (spec.kind === 'rectangle') {
      const w = clamp(Number(spec.baseBottom) || 8, 2, 12);
      const h = clamp(Number(spec.height) || 5, 2, 7);
      const xStart = round2((16 - w) / 2);
      const yBot = 2;
      vertices = [
        { x: xStart, y: yBot, label: 'D' },
        { x: round2(xStart + w), y: yBot, label: 'C' },
        { x: round2(xStart + w), y: round2(yBot + h), label: 'B' },
        { x: xStart, y: round2(yBot + h), label: 'A' },
      ];
      formulaHint = 'P = (dài + rộng) × 2 · S = dài × rộng';
      topicId = 'g5-hh-04';
    } else {
      const base = clamp(Number(spec.baseBottom) || 8, 2, 12);
      const h = clamp(Number(spec.height) || 5, 2, 7);
      const xStart = round2((16 - base) / 2);
      const yBot = 2;
      const apexX = spec.isRightTriangle ? xStart : round2(xStart + base * 0.35);
      vertices = [
        { x: xStart, y: yBot, label: 'B' },
        { x: round2(xStart + base), y: yBot, label: 'C' },
        { x: apexX, y: round2(yBot + h), label: 'A' },
      ];
      formulaHint = 'S = (đáy × chiều cao) : 2';
      topicId = 'g5-hh-01';
    }

    return res.status(200).json({
      id: `parsed-${Date.now()}`,
      name: spec.name || 'Hình học dựng từ đề bài',
      kind: spec.kind || 'triangle',
      vertices,
      description: spec.description || problemText,
      formulaHint,
      topicId,
    });
  } catch (error) {
    console.error('Vercel Geometry Parse API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể chuyển đề bài sang hình 2D.';
    return res.status(500).json({ error: message });
  }
}
