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

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const MODEL_ID = 'gemini-3.5-flash-lite';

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

const DIAGRAM_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string' },
    diagramType: {
      type: 'string',
      enum: ['geometry_composite', 'tape_model', 'motion_timeline', 'volume_section'],
    },
    unit: { type: 'string' },
    legend: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          color: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['id', 'label', 'color'],
      },
    },
    shapes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: {
            type: 'string',
            enum: ['rect', 'polygon', 'circle', 'line', 'dimension', 'point', 'bar', 'badge'],
          },
          layerId: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          cx: { type: 'number' },
          cy: { type: 'number' },
          r: { type: 'number' },
          x1: { type: 'number' },
          y1: { type: 'number' },
          x2: { type: 'number' },
          y2: { type: 'number' },
          points: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                x: { type: 'number' },
                y: { type: 'number' },
              },
              required: ['x', 'y'],
            },
          },
          fill: { type: 'string' },
          stroke: { type: 'string' },
          dashed: { type: 'boolean' },
          opacity: { type: 'number' },
          label: { type: 'string' },
          sublabel: { type: 'string' },
          valueLabel: { type: 'string' },
          segments: { type: 'number' },
          highlightedSegments: { type: 'number' },
          arrowStart: { type: 'boolean' },
          arrowEnd: { type: 'boolean' },
          dx: { type: 'number' },
          dy: { type: 'number' },
        },
        required: ['kind'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          explanation: { type: 'string' },
          socraticQuestion: { type: 'string' },
          highlightLayerIds: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'explanation', 'socraticQuestion', 'highlightLayerIds'],
      },
    },
    keyTip: { type: 'string' },
  },
  required: ['title', 'subtitle', 'diagramType', 'unit', 'legend', 'shapes', 'steps', 'keyTip'],
};

const SYSTEM_INSTRUCTION = `Bạn là chuyên gia thiết kế hình vẽ trực quan Toán Tiểu học Lớp 5 (CT GDPT 2018 Việt Nam).
Nhiệm vụ: Chuyển BẤT KỲ bài toán có lời văn nào (hình học phẳng phức tạp, hình ghép/khoét, con đường cắt nhau, sơ đồ đoạn thẳng tổng-tỉ/hiệu-tỉ/phân số, tỉ số phần trăm, bể nước hình khối, toán chuyển động) thành bản vẽ sơ đồ 2D chuẩn xác trên khung tọa độ viewBox 640 × 400 (x từ 60 đến 580, y từ 50 đến 355).

QUY TẮC TỌA ĐỘ & THẨM MỸ BẮT BUỘC:
1. Mọi hình vẽ chính phải nằm gọn đẹp ở giữa khung (x: 110..530, y: 70..325), chừa lề cho mũi tên kích thước (dimension) ở trên (y ~ 42), dưới (y ~ 355), trái (x ~ 82) và phải (x ~ 558).
2. Vẽ ĐÚNG TỈ LỆ kích thước theo đề bài!
   - Ví dụ: Mảnh đất chữ nhật có 2 con đường cắt nhau: vẽ hình chữ nhật lớn (layer "land"), 4 ô đất còn lại (layer "flowers", màu xanh lá #BBF7D0), con đường 1 và con đường 2 (màu vàng #FEF08A / #FDE047), ĐẶC BIỆT vẽ riêng ô vuông giao nhau ở giữa (layer "overlap", màu hồng #FDA4AF, viền #E11D48) để học sinh thấy rõ chỗ bị trùng!
   - Ví dụ: Hình khoét (bồn hoa tròn/tam giác trong hình chữ nhật, lối đi bao quanh vườn): vẽ hình lớn trước rồi vẽ hình khoét lên trên với layer riêng.
   - Ví dụ: Toán đại lượng, Tổng-Hiệu, Tổng-Tỉ, Hiệu-Tỉ, Phân số: dùng kind="bar" (sơ đồ đoạn thẳng có segments chia đúng số phần bằng nhau), kèm mũi tên dimension ghi Tổng/Hiệu.
   - Ví dụ: Toán chuyển động đều: dùng kind="line" (quãng đường A—B), kind="point" (điểm A, B, chỗ gặp nhau), mũi tên arrowEnd/arrowStart chỉ hướng đi của 2 xe, và dimension ghi quãng đường/vận tốc.
   - Ví dụ: Hình hộp/bể nước chứa %: vẽ mặt cắt đứng hình chữ nhật chia rõ phần nước (#BAE6FD) và phần trống (#F8FAFC) đúng tỉ lệ %.
3. Bảng màu sáng rõ kiểu sách giáo khoa: xanh dương (#E0F2FE/#1E6FD9), xanh lá (#BBF7D0/#16A34A), vàng (#FEF08A/#D97706), hồng nhấn mạnh (#FDA4AF/#E11D48), tím nhạt (#E9D5FF/#7C3AED). Không dùng chữ chồng đè nhau.
4. Tạo 3 bước phân tích Socratic (steps) tương ứng với các layerId đã đặt tên, mỗi bước có socraticQuestion xưng "cô" và gọi học sinh là "con" (KHÔNG lộ đáp số cuối cùng, KHÔNG viết thầy/cô).`;

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Phương thức không được hỗ trợ.' });
  }

  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    }

    const parsedBody = parseBody(req.body);
    const problemText = typeof parsedBody.problemText === 'string' ? parsedBody.problemText.trim() : '';
    if (problemText.length < 8 || problemText.length > 2500) {
      return res.status(400).json({ error: 'Vui lòng nhập đề bài toán rõ ràng (tối thiểu 8 ký tự).' });
    }

    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      input: `Hãy phân tích và vẽ sơ đồ minh họa 2D chi tiết, đúng tỉ lệ cho bài toán Lớp 5 sau đây:\n"""\n${problemText}\n"""`,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: DIAGRAM_SCHEMA,
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    return res.status(200).json(parsed);
  } catch (error) {
    console.error('Vercel Diagram Visualize API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể vẽ sơ đồ minh họa lúc này.';
    return res.status(500).json({ error: message });
  }
}
