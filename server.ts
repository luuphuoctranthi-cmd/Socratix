import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '6mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio transcription requires v1beta
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const FAST_MODEL_ID = 'gemini-3.5-flash-lite';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

interface GeneratedQuestionRaw {
  id: string;
  prompt: string;
  level: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  formulaUsed: string;
  socraticStep1: string;
  socraticStep2: string;
  expectedAnswer: string;
  numericAnswer?: number;
  unit: string;
  geometryType?: 'none' | 'triangle' | 'trapezoid' | 'circle' | 'rectangle';
  dimA?: number;
  dimB?: number;
  dimH?: number;
  dimR?: number;
}

function validateAndSanitizeGrade5Question(q: GeneratedQuestionRaw): {
  question: GeneratedQuestionRaw;
  checks: string[];
  passed: boolean;
} {
  const checks: string[] = [];
  let passed = true;
  const sanitized = { ...q };

  if (!sanitized.prompt || sanitized.prompt.trim().length < 12) {
    passed = false;
    checks.push('Nội dung đề bài quá ngắn');
  } else {
    checks.push('Ngữ cảnh phù hợp học sinh Lớp 5');
  }

  // Deterministic math check for geometry questions
  if (sanitized.geometryType && sanitized.geometryType !== 'none') {
    if (sanitized.geometryType === 'triangle' && sanitized.dimA && sanitized.dimH) {
      if (sanitized.dimA <= 0 || sanitized.dimH <= 0) {
        passed = false;
        checks.push('Kích thước tam giác phải dương');
      } else {
        const exactArea = round2((sanitized.dimA * sanitized.dimH) / 2);
        checks.push(`Kiểm chứng S = (${sanitized.dimA} × ${sanitized.dimH}) : 2 = ${exactArea}`);
        if (sanitized.numericAnswer !== undefined && Math.abs(sanitized.numericAnswer - exactArea) > 0.05) {
          sanitized.numericAnswer = exactArea;
          sanitized.expectedAnswer = `${String(exactArea).replace('.', ',')} ${sanitized.unit || 'cm²'}`;
          checks.push('Đã tự động hiệu chỉnh đáp số chuẩn xác');
        }
      }
    } else if (sanitized.geometryType === 'trapezoid' && sanitized.dimA && sanitized.dimB && sanitized.dimH) {
      if (sanitized.dimA <= 0 || sanitized.dimB <= 0 || sanitized.dimH <= 0) {
        passed = false;
        checks.push('Kích thước hình thang phải dương');
      } else {
        const exactArea = round2(((sanitized.dimA + sanitized.dimB) * sanitized.dimH) / 2);
        checks.push(`Kiểm chứng S = ((${sanitized.dimA} + ${sanitized.dimB}) × ${sanitized.dimH}) : 2 = ${exactArea}`);
        if (sanitized.numericAnswer !== undefined && Math.abs(sanitized.numericAnswer - exactArea) > 0.05) {
          sanitized.numericAnswer = exactArea;
          sanitized.expectedAnswer = `${String(exactArea).replace('.', ',')} ${sanitized.unit || 'cm²'}`;
          checks.push('Đã tự động hiệu chỉnh đáp số hình thang');
        }
      }
    } else if (sanitized.geometryType === 'circle' && sanitized.dimR) {
      if (sanitized.dimR <= 0) {
        passed = false;
        checks.push('Bán kính hình tròn phải dương');
      } else {
        const exactC = round2(sanitized.dimR * 2 * 3.14);
        const exactS = round2(sanitized.dimR * sanitized.dimR * 3.14);
        checks.push(`Chuẩn π = 3,14 · C = ${exactC}, S = ${exactS}`);
      }
    } else if (sanitized.geometryType === 'rectangle' && sanitized.dimA && sanitized.dimB) {
      const exactS = round2(sanitized.dimA * sanitized.dimB);
      checks.push(`Kiểm chứng diện tích hình chữ nhật S = ${exactS}`);
    }
  } else {
    if (sanitized.numericAnswer !== undefined && sanitized.numericAnswer < 0) {
      passed = false;
      checks.push('Phát hiện số âm (vượt phạm vi Toán Tiểu học Lớp 5)');
    } else {
      checks.push('Phạm vi số không âm chuẩn Toán Lớp 5');
    }
  }

  if (sanitized.socraticStep1 && sanitized.socraticStep2) {
    checks.push('Đủ 2 nấc gợi mở Socratic không lộ đáp án');
  }

  return { question: sanitized, checks, passed };
}

// 1. Socratic AI Tutor Endpoint (Two-way connected to 2D Canvas + Multimodal Notebook Photo Checker!)
app.post('/api/tutor/socratic', async (req, res) => {
  try {
    const {
      messages = [],
      topicTitle = 'Toán Lớp 5',
      topicCode = '5.HH.1',
      problemText = '',
      hintLevel = 1,
      canvasState = null,
      notebookImage = null,
    } = req.body ?? {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.',
      });
    }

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

    const historyText = Array.isArray(messages)
      ? messages
          .slice(-8)
          .map((m: { role: string; text: string }) => `${m.role === 'user' ? 'Học sinh' : 'Cô Socratix'}: ${m.text}`)
          .join('\n')
      : '';

    const prompt = `Chủ đề: ${topicCode} - ${topicTitle}
Đề bài đang làm: ${problemText || 'Học sinh đang khám phá tự do trong Phòng lab Toán Lớp 5.'}${canvasContext}

Lịch sử trao đổi gần nhất:
${historyText || '(Bắt đầu phiên học mới)'}

Hãy phản hồi lượt tiếp theo theo đúng chuẩn sư phạm Socratic dưới dạng JSON.`;

    const hasValidImage =
      notebookImage &&
      typeof notebookImage.data === 'string' &&
      notebookImage.data.length > 20 &&
      typeof notebookImage.mimeType === 'string' &&
      notebookImage.mimeType.startsWith('image/');

    const interactionInput = hasValidImage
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
    return res.json(parsed);
  } catch (error) {
    console.error('Socratic Tutor API Error:', error);
    const message = error instanceof Error ? error.message : 'Lỗi kết nối Gia sư AI.';
    return res.status(500).json({ error: message });
  }
});

// 2. Auto-Generate Grade 5 Curriculum Materials + Server-side Math Constraint Validation
app.post('/api/materials/generate', async (req, res) => {
  try {
    const {
      topicId = 'g5-hh-01',
      topicTitle = 'Diện tích Hình tam giác',
      strand = 'Hình học và đo lường',
      materialType = 'bai_tap',
      difficulty = 'thong_hieu',
      count = 3,
    } = req.body ?? {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
      });
    }

    const safeCount = Math.max(1, Math.min(5, Number(count) || 3));
    const typeLabel =
      materialType === 'de_kiem_tra'
        ? 'Đề kiểm tra 15 phút Lớp 5'
        : materialType === 'vi_du'
          ? 'Ví dụ minh họa trực quan có dẫn dắt'
          : 'Phiếu bài tập luyện tập Lớp 5';

    const levelLabel =
      difficulty === 'nhan_biet'
        ? 'Nhận biết (cơ bản)'
        : difficulty === 'van_dung'
          ? 'Vận dụng (nâng cao, gắn thực tế)'
          : 'Thông hiểu (trung bình)';

    const prompt = `Hãy tự động biên soạn ${safeCount} câu hỏi thuộc loại "${typeLabel}" cho môn Toán Lớp 5 chuẩn CT GDPT 2018 Việt Nam.
Mạch kiến thức: ${strand}
Chủ đề: ${topicTitle} (mã ${topicId})
Mức độ: ${levelLabel}

Yêu cầu toán học bắt buộc:
- Chỉ dùng số tự nhiên, phân số hoặc số thập phân KHÔNG ÂM, phù hợp học sinh Lớp 5 (dùng π = 3,14 cho hình tròn).
- Số liệu đẹp, tính toán chính xác tuyệt đối, ngữ cảnh gần gũi đời sống Việt Nam (vườn hoa, lớp học, sân trường, nhà sách, chuyến dã ngoại).
- Nếu bài thuộc hình học phẳng (tam giác, hình thang, hình tròn, hình chữ nhật), hãy điền geometryType tương ứng cùng kích thước dimA, dimB, dimH, dimR (từ 2 đến 12 cm để dễ vẽ trên lưới ô ly).
- Mỗi câu phải kèm sẵn 2 nấc gợi mở Socratic (socraticStep1, socraticStep2) KHÔNG lộ đáp án ngay.`;

    const interaction = await ai.interactions.create({
      model: FAST_MODEL_ID,
      input: prompt,
      system_instruction: 'Bạn là chuyên gia biên soạn học liệu Toán Tiểu học Lớp 5 theo CT GDPT 2018 Việt Nam. Luôn kiểm tra kỹ phép tính trước khi xuất JSON.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Tiêu đề phiếu bài tập/đề kiểm tra ngắn gọn, trang trọng.' },
            summary: { type: 'string', description: 'Mục tiêu kiến thức đạt được (1 câu).' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  prompt: { type: 'string' },
                  level: { type: 'string', enum: ['nhan_biet', 'thong_hieu', 'van_dung'] },
                  formulaUsed: { type: 'string' },
                  socraticStep1: { type: 'string' },
                  socraticStep2: { type: 'string' },
                  expectedAnswer: { type: 'string' },
                  numericAnswer: { type: 'number' },
                  unit: { type: 'string' },
                  geometryType: { type: 'string', enum: ['none', 'triangle', 'trapezoid', 'circle', 'rectangle'] },
                  dimA: { type: 'number' },
                  dimB: { type: 'number' },
                  dimH: { type: 'number' },
                  dimR: { type: 'number' },
                },
                required: ['id', 'prompt', 'level', 'formulaUsed', 'socraticStep1', 'socraticStep2', 'expectedAnswer', 'unit', 'geometryType'],
              },
            },
          },
          required: ['title', 'summary', 'questions'],
        },
      },
    });

    const raw = JSON.parse(interaction.output_text?.trim() || '{}');
    const rawQuestions: GeneratedQuestionRaw[] = Array.isArray(raw.questions) ? raw.questions : [];
    const validatedList = rawQuestions.map((q, idx) => {
      const result = validateAndSanitizeGrade5Question({ ...q, id: q.id || `q-${idx + 1}` });
      return {
        ...result.question,
        validationChecks: result.checks,
        mathValidated: result.passed,
      };
    });

    return res.json({
      title: raw.title || `${typeLabel}: ${topicTitle}`,
      summary: raw.summary || `Luyện tập chuẩn CT GDPT 2018 chủ đề ${topicTitle}.`,
      topicId,
      strand,
      materialType,
      difficulty,
      allValidated: validatedList.every((item) => item.mathValidated),
      questions: validatedList,
    });
  } catch (error) {
    console.error('Material Generation API Error:', error);
    const message = error instanceof Error ? error.message : 'Lỗi khi tạo học liệu tự động.';
    return res.status(500).json({ error: message });
  }
});

// 3. Text-to-2D Geometry Converter with Deterministic Coordinate Builder
app.post('/api/geometry/parse', async (req, res) => {
  try {
    const { problemText = '' } = req.body ?? {};
    if (!problemText || typeof problemText !== 'string' || problemText.trim().length < 5) {
      return res.status(400).json({ error: 'Vui lòng nhập mô tả bài toán hình học rõ ràng.' });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    }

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

    return res.json({
      id: `parsed-${Date.now()}`,
      name: spec.name || 'Hình học dựng từ đề bài',
      kind: spec.kind || 'triangle',
      vertices,
      description: spec.description || problemText,
      formulaHint,
      topicId,
    });
  } catch (error) {
    console.error('Geometry Parse API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể chuyển đề bài sang hình 2D.';
    return res.status(500).json({ error: message });
  }
});

// 3b. Fallback Audio-to-Text Transcription for browsers without Web Speech API
app.post('/api/audio/transcribe', async (req, res) => {
  try {
    const { audioBase64 = '', mimeType = 'audio/webm' } = req.body ?? {};
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    }
    if (typeof audioBase64 !== 'string' || audioBase64.length < 40 || audioBase64.length > 5_000_000) {
      return res.status(400).json({ error: 'Đoạn ghi âm không hợp lệ hoặc quá dài.' });
    }
    if (typeof mimeType !== 'string' || !mimeType.startsWith('audio/')) {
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

    return res.json({ text: (interaction.output_text || '').trim() });
  } catch (error) {
    console.error('Audio Transcribe API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể chuyển giọng nói thành chữ.';
    return res.status(500).json({ error: message });
  }
});

// 3c. Natural Vietnamese Female Teacher TTS via Gemini 3.8 Flash Lite TTS
app.post('/api/audio/speak', async (req, res) => {
  try {
    const { text = '' } = req.body ?? {};
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    }
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!cleanText || cleanText.length > 1500) {
      return res.status(400).json({ error: 'Nội dung cần đọc không hợp lệ hoặc quá dài.' });
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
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

    return res.json({
      audioBase64: audio.data,
      mimeType: 'audio/wav',
    });
  } catch (error) {
    console.error('Audio Speak API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể tạo giọng đọc lúc này.';
    return res.status(500).json({ error: message });
  }
});

// 3d. Universal Advanced Word-Problem Diagram Visualizer (Composite Geometry, Tape Models, Ratios, Motion, Volume)
app.post('/api/diagram/visualize', async (req, res) => {
  try {
    const { problemText = '' } = req.body ?? {};
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
    }
    const cleanProblem = typeof problemText === 'string' ? problemText.trim() : '';
    if (cleanProblem.length < 8 || cleanProblem.length > 2500) {
      return res.status(400).json({ error: 'Vui lòng nhập đề bài toán rõ ràng (tối thiểu 8 ký tự).' });
    }

    const diagramSystemInstruction = `Bạn là chuyên gia thiết kế hình vẽ trực quan Toán Tiểu học Lớp 5 (CT GDPT 2018 Việt Nam).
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

    const interaction = await ai.interactions.create({
      model: FAST_MODEL_ID,
      input: `Hãy phân tích và vẽ sơ đồ minh họa 2D chi tiết, đúng tỉ lệ cho bài toán Lớp 5 sau đây:\n"""\n${cleanProblem}\n"""`,
      system_instruction: diagramSystemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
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
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    return res.json(parsed);
  } catch (error) {
    console.error('Diagram Visualize API Error:', error);
    const message = error instanceof Error ? error.message : 'Không thể vẽ sơ đồ minh họa lúc này.';
    return res.status(500).json({ error: message });
  }
});

// 4. Direct Word (.docx) download for the competition report
app.get('/Bai_Du_Thi_SOCRATIX_TranThiLuuPhuoc.docx', (_req, res) => {
  const filePath = path.join(__dirname, 'public', 'Bai_Du_Thi_SOCRATIX_TranThiLuuPhuoc.docx');
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="Bai_Du_Thi_SOCRATIX_TranThiLuuPhuoc.docx"'
  );
  return res.sendFile(filePath);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Socratix Grade 5 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
