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

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const parsedBody = parseBody(req.body);
    const messages = Array.isArray(parsedBody.messages) ? parsedBody.messages : [];
    const topicTitle = String(parsedBody.topicTitle || 'Toán Lớp 5');
    const topicCode = String(parsedBody.topicCode || '5.HH.1');
    const problemText = String(parsedBody.problemText || '');
    const hintLevel = Number(parsedBody.hintLevel) || 1;
    const canvasState = parsedBody.canvasState ?? null;
    const notebookImage = parsedBody.notebookImage as { data?: string; mimeType?: string } | null;

    const canvasContext = canvasState
      ? `\n[TRẠNG THÁI PHÒNG LAB HÌNH HỌC 2D HIỆN TẠI]:\n${JSON.stringify(canvasState, null, 2)}\nHãy đọc chính xác tọa độ/cạnh/góc/đường cao/diện tích thực tế trên Canvas này để dẫn dắt học sinh.`
      : '';

    const imageInstruction = notebookImage
      ? `\n8. Học sinh vừa gửi ẢNH BÀI LÀM TRONG VỞ. Hãy đọc kỹ từng dòng phép tính/lời giải viết tay trong ảnh, khen phần con đã làm đúng trước, chỉ nhẹ nhàng đúng dòng có sai sót (ví dụ đặt lệch dấu phẩy thập phân, quên chia 2, đổi sai đơn vị), rồi đặt 1 câu hỏi gợi mở để con tự sửa (KHÔNG giải hộ đáp số cuối).`
      : '';

    const systemInstruction = `Bạn là Cô giáo AI Socratic tên Cô Socratix dành riêng cho học sinh Lớp 5 Việt Nam (10–11 tuổi), bám sát CT GDPT 2018.
QUY TẮC SƯ PHẠM BẮT BUỘC:
1. Giọng văn dịu dàng, truyền cảm, gần gũi như cô giáo tiểu học. LUÔN xưng "cô" (hoặc "cô Socratix") và gọi học sinh là "con" (ví dụ: "con cho cô biết nhé", "cô khen con", "cô gợi ý con nhé"). TUYỆT ĐỐI KHÔNG viết "thầy/cô", "cô/thầy" hay xưng "thầy".
2. TUYỆT ĐỐI KHÔNG đưa ngay đáp số cuối cùng ở mức gợi ý 1 hoặc 2 khi học sinh chưa tự tính ra. Luôn đặt 1 câu hỏi gợi mở ngắn gọn, tập trung vào đúng 1 bước tư duy nhỏ.
3. Mức gợi ý hiện tại = ${hintLevel}:
   - Mức 1: Hỏi gợi mở nhận diện dữ kiện, công thức hoặc hình vẽ.
   - Mức 2: Chia bài toán thành bước tính nhỏ hơn hoặc gợi ý thao tác trực tiếp trên Canvas 2D.
   - Mức 3: Hướng dẫn từng phép tính trung gian để học sinh tự chốt kết quả cuối.
4. Nếu học sinh trả lời sai, khen sự cố gắng trước, chỉ ra nhẹ nhàng chỗ cần kiểm tra lại (ví dụ: quên chia 2, nhầm bán kính và đường kính, đổi sai đơn vị), và nếu hổng kiến thức nền thì gợi ý mã chủ đề nền (ví dụ g5-sp-03, g5-hh-01, g5-hh-02, g5-hh-03, g5-sp-04).
5. Nếu học sinh đã giải đúng kết quả cuối cùng, hãy chúc mừng nhiệt tình, tóm tắt ngắn quy tắc ghi nhớ, đặt solvedCorrectly = true và trao 1 huy hiệu tư duy phù hợp.
6. Khóa chặt chủ đề trong Toán học Lớp 5. Nếu học sinh hỏi chuyện ngoài Toán học, từ chối vui vẻ và mời quay lại bài toán.
7. Luôn trả lời ngắn gọn (tối đa 3–4 câu tự nhiên, mượt mà khi đọc thành tiếng cho trẻ em).${imageInstruction}`;

    const historyText = messages
      .slice(-8)
      .map((m: { role?: string; text?: string }) => `${m.role === 'user' ? 'Học sinh' : 'Cô Socratix'}: ${m.text || ''}`)
      .join('\n');

    const prompt = `Chủ đề: ${topicCode} - ${topicTitle}
Đề bài đang làm: ${problemText || 'Học sinh đang khám phá tự do trong Phòng lab Toán Lớp 5.'}${canvasContext}

Lịch sử trao đổi gần nhất:
${historyText || '(Bắt đầu phiên học mới)'}

Hãy phản hồi lượt tiếp theo theo đúng chuẩn sư phạm Socratic dưới dạng JSON.`;

    const hasValidImage = Boolean(
      notebookImage &&
        typeof notebookImage.data === 'string' &&
        notebookImage.data.length > 20 &&
        typeof notebookImage.mimeType === 'string' &&
        notebookImage.mimeType.startsWith('image/')
    );

    const interactionInput = hasValidImage && notebookImage?.data && notebookImage?.mimeType
      ? [
          {
            type: 'image' as const,
            mime_type: notebookImage.mimeType,
            data: notebookImage.data,
          },
          {
            type: 'text' as const,
            text: prompt,
          },
        ]
      : prompt;

    const interaction = await ai.interactions.create({
      model: FAST_MODEL_ID,
      input: interactionInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: hasValidImage ? 'low' : 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string', description: 'Câu trả lời gợi mở ngắn gọn, thân thiện bằng tiếng Việt, luôn xưng cô và gọi con.' },
            detectedMisconception: { type: 'string', description: 'Lỗi sai tư duy phát hiện được (để chuỗi rỗng nếu không có).' },
            prerequisiteTopicId: { type: 'string', description: 'Mã chủ đề nền cần ôn lại nếu phát hiện hổng kiến thức (vd: g5-hh-01, g5-sp-03, hoặc rỗng).' },
            suggestedQuickReplies: {
              type: 'array',
              items: { type: 'string' },
              description: '2 đến 3 câu trả lời gợi ý ngắn để học sinh bấm nhanh.',
            },
            canvasHighlight: { type: 'string', description: 'Gợi ý thao tác trên hình 2D nếu liên quan (để rỗng nếu không).' },
            solvedCorrectly: { type: 'boolean', description: 'True nếu học sinh đã tự tìm ra đáp số đúng của bài toán.' },
            encouragementBadge: { type: 'string', description: 'Tên huy hiệu tư duy nếu solvedCorrectly là true (hoặc chuỗi rỗng).' },
          },
          required: ['reply', 'detectedMisconception', 'prerequisiteTopicId', 'suggestedQuickReplies', 'canvasHighlight', 'solvedCorrectly', 'encouragementBadge'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}') as { reply?: string };
    if (typeof parsed.reply === 'string') {
      parsed.reply = parsed.reply
        .replace(/Cô\s*\/\s*Thầy|Thầy\s*\/\s*Cô/g, 'Cô')
        .replace(/cô\s*\/\s*thầy|thầy\s*\/\s*cô/gi, 'cô');
    }
    return res.status(200).json(parsed);
  } catch (error) {
    console.error('Vercel Socratic Tutor API Error:', error);
    const message = error instanceof Error ? error.message : 'Lỗi kết nối Gia sư AI.';
    return res.status(500).json({ error: message });
  }
}
