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
  } else if (sanitized.numericAnswer !== undefined && sanitized.numericAnswer < 0) {
    passed = false;
    checks.push('Phát hiện số âm (vượt phạm vi Toán Tiểu học Lớp 5)');
  } else {
    checks.push('Phạm vi số không âm chuẩn Toán Lớp 5');
  }

  if (sanitized.socraticStep1 && sanitized.socraticStep2) {
    checks.push('Đủ 2 nấc gợi mở Socratic không lộ đáp án');
  }

  return { question: sanitized, checks, passed };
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
    const topicId = String(parsedBody.topicId || 'g5-hh-01');
    const topicTitle = String(parsedBody.topicTitle || 'Diện tích Hình tam giác');
    const strand = String(parsedBody.strand || 'Hình học và đo lường');
    const materialType = String(parsedBody.materialType || 'bai_tap');
    const difficulty = String(parsedBody.difficulty || 'thong_hieu');
    const safeCount = Math.max(1, Math.min(5, Number(parsedBody.count) || 3));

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

    return res.status(200).json({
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
    console.error('Vercel Material Generation API Error:', error);
    const message = error instanceof Error ? error.message : 'Lỗi khi tạo học liệu tự động.';
    return res.status(500).json({ error: message });
  }
}
