export type GeometryShapeKind =
  | 'triangle'
  | 'trapezoid'
  | 'circle'
  | 'rectangle'
  | 'parallelogram'
  | 'composite';

export interface Point2D {
  x: number; // Grid units (cm), 0..16
  y: number; // Grid units (cm), 0..10 (math y-up or canvas y-down; we use math y-up: 0 at bottom!)
  label: string;
}

export interface GeometryObject {
  id: string;
  name: string;
  kind: GeometryShapeKind;
  vertices: Point2D[]; // For circle: [center, radiusHandle]
  description: string;
  formulaHint: string;
  topicId: string;
}

export interface SideMetric {
  label: string;
  length: number;
  from: Point2D;
  to: Point2D;
}

export interface AngleMetric {
  vertexLabel: string;
  degrees: number;
  isRightAngle: boolean;
}

export interface AltitudeInfo {
  from: Point2D;
  foot: Point2D;
  length: number;
  baseLength: number;
  baseLabel: string;
}

export interface GeometryValidationResult {
  valid: boolean;
  warnings: string[];
  checksPassed: string[];
}

export interface GeometryMetrics {
  perimeter: number;
  area: number;
  sides: SideMetric[];
  angles: AngleMetric[];
  altitude?: AltitudeInfo;
  radius?: number;
  diameter?: number;
  topBase?: number;
  bottomBase?: number;
  isValidTrapezoid?: boolean;
  formulaBreakdown: string;
  validation: GeometryValidationResult;
}

export const PI_GRADE5 = 3.14;
export const GRID_COLS = 16;
export const GRID_ROWS = 10;

export const GEOMETRY_PRESETS: Record<string, GeometryObject> = {
  triangle_acute: {
    id: 'triangle_acute',
    name: 'Hình tam giác ABC',
    kind: 'triangle',
    vertices: [
      { x: 4, y: 2, label: 'B' },
      { x: 12, y: 2, label: 'C' },
      { x: 7, y: 7, label: 'A' },
    ],
    description: 'Tam giác nhọn đáy BC = 8 cm, chiều cao AH = 5 cm.',
    formulaHint: 'S = (đáy × chiều cao) : 2',
    topicId: 'g5-hh-01',
  },
  triangle_right: {
    id: 'triangle_right',
    name: 'Hình tam giác vuông ABC',
    kind: 'triangle',
    vertices: [
      { x: 4, y: 2, label: 'A' },
      { x: 10, y: 2, label: 'C' },
      { x: 4, y: 6, label: 'B' },
    ],
    description: 'Tam giác vuông tại A có hai cạnh góc vuông 6 cm và 4 cm.',
    formulaHint: 'S = (cạnh góc vuông 1 × cạnh góc vuông 2) : 2',
    topicId: 'g5-hh-01',
  },
  trapezoid_standard: {
    id: 'trapezoid_standard',
    name: 'Hình thang ABCD',
    kind: 'trapezoid',
    vertices: [
      { x: 4, y: 2, label: 'D' },
      { x: 12, y: 2, label: 'C' },
      { x: 10, y: 6, label: 'B' },
      { x: 6, y: 6, label: 'A' },
    ],
    description: 'Hình thang có đáy bé AB = 4 cm, đáy lớn DC = 8 cm, chiều cao h = 4 cm.',
    formulaHint: 'S = ((đáy lớn + đáy bé) × chiều cao) : 2',
    topicId: 'g5-hh-02',
  },
  circle_grade5: {
    id: 'circle_grade5',
    name: 'Hình tròn tâm O',
    kind: 'circle',
    vertices: [
      { x: 8, y: 5, label: 'O' },
      { x: 11, y: 5, label: 'M' },
    ],
    description: 'Hình tròn tâm O bán kính r = OM = 3 cm (đường kính d = 6 cm).',
    formulaHint: 'C = r × 2 × 3,14 · S = r × r × 3,14',
    topicId: 'g5-hh-03',
  },
  rectangle_garden: {
    id: 'rectangle_garden',
    name: 'Hình chữ nhật ABCD',
    kind: 'rectangle',
    vertices: [
      { x: 4, y: 2, label: 'D' },
      { x: 12, y: 2, label: 'C' },
      { x: 12, y: 7, label: 'B' },
      { x: 4, y: 7, label: 'A' },
    ],
    description: 'Mảnh đất hình chữ nhật dài 8 cm, rộng 5 cm.',
    formulaHint: 'P = (dài + rộng) × 2 · S = dài × rộng',
    topicId: 'g5-hh-04',
  },
  composite_house: {
    id: 'composite_house',
    name: 'Bồn hoa ghép 2D (Ngũ giác)',
    kind: 'composite',
    vertices: [
      { x: 5, y: 2, label: 'E' },
      { x: 11, y: 2, label: 'D' },
      { x: 11, y: 6, label: 'C' },
      { x: 8, y: 9, label: 'B' },
      { x: 5, y: 6, label: 'A' },
    ],
    description: 'Ghép từ hình chữ nhật ACDE (6 × 4 cm) và tam giác ABC (đáy 6 cm, cao 3 cm).',
    formulaHint: 'Chia thành hình chữ nhật + hình tam giác rồi cộng hai diện tích',
    topicId: 'g5-th-01',
  },
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatVN(n: number): string {
  const r = round2(n);
  return r.toString().replace('.', ',');
}

export function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function projectPointToLine(p: Point2D, a: Point2D, b: Point2D): Point2D {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-9) return { x: a.x, y: a.y, label: 'H' };
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq;
  return {
    x: a.x + t * abx,
    y: a.y + t * aby,
    label: 'H',
  };
}

function polygonShoelaceArea(pts: Point2D[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(sum) / 2;
}

function interiorAngleDeg(prev: Point2D, curr: Point2D, next: Point2D): number {
  const v1x = prev.x - curr.x;
  const v1y = prev.y - curr.y;
  const v2x = next.x - curr.x;
  const v2y = next.y - curr.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 < 1e-9 || mag2 < 1e-9) return 0;
  const cosVal = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return (Math.acos(cosVal) * 180) / Math.PI;
}

export function computeGeometryMetrics(obj: GeometryObject): GeometryMetrics {
  const warnings: string[] = [];
  const checksPassed: string[] = [];

  if (obj.kind === 'circle' && obj.vertices.length >= 2) {
    const [center, handle] = obj.vertices;
    const r = round2(dist(center, handle));
    const d = round2(r * 2);
    const perimeter = round2(d * PI_GRADE5);
    const area = round2(r * r * PI_GRADE5);

    if (r <= 0.1) {
      warnings.push('Bán kính r phải lớn hơn 0 cm.');
    } else {
      checksPassed.push(`Bán kính r = ${formatVN(r)} cm > 0`);
      checksPassed.push(`Đường kính d = 2 × r = ${formatVN(d)} cm`);
      checksPassed.push('Áp dụng chuẩn π ≈ 3,14 theo CT GDPT 2018 Lớp 5');
    }

    return {
      perimeter,
      area,
      sides: [{ label: `r (${center.label}${handle.label})`, length: r, from: center, to: handle }],
      angles: [],
      radius: r,
      diameter: d,
      formulaBreakdown: `C = ${formatVN(d)} × 3,14 = ${formatVN(perimeter)} cm · S = ${formatVN(r)} × ${formatVN(r)} × 3,14 = ${formatVN(area)} cm²`,
      validation: { valid: warnings.length === 0, warnings, checksPassed },
    };
  }

  const pts = obj.vertices;
  const sides: SideMetric[] = [];
  let perimeter = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = round2(dist(a, b));
    perimeter += len;
    sides.push({ label: `${a.label}${b.label}`, length: len, from: a, to: b });
  }
  perimeter = round2(perimeter);

  const angles: AngleMetric[] = pts.map((curr, idx) => {
    const prev = pts[(idx - 1 + pts.length) % pts.length];
    const next = pts[(idx + 1) % pts.length];
    const deg = round2(interiorAngleDeg(prev, curr, next));
    return {
      vertexLabel: curr.label,
      degrees: deg,
      isRightAngle: Math.abs(deg - 90) <= 0.8,
    };
  });

  const area = round2(polygonShoelaceArea(pts));
  let altitude: AltitudeInfo | undefined;
  let topBase: number | undefined;
  let bottomBase: number | undefined;
  let isValidTrapezoid: boolean | undefined;
  let formulaBreakdown = `P = ${formatVN(perimeter)} cm · S = ${formatVN(area)} cm²`;

  if (obj.kind === 'triangle' && pts.length === 3) {
    const [bPt, cPt, aPt] = pts;
    const baseLen = round2(dist(bPt, cPt));
    const foot = projectPointToLine(aPt, bPt, cPt);
    const heightLen = round2(dist(aPt, foot));
    altitude = {
      from: aPt,
      foot,
      length: heightLen,
      baseLength: baseLen,
      baseLabel: `${bPt.label}${cPt.label}`,
    };

    const [s1, s2, s3] = sides.map((s) => s.length);
    if (area < 0.05 || s1 + s2 <= s3 + 1e-4 || s1 + s3 <= s2 + 1e-4 || s2 + s3 <= s1 + 1e-4) {
      warnings.push('Ba điểm đang thẳng hàng hoặc vi phạm bất đẳng thức tam giác.');
    } else {
      checksPassed.push('Thỏa mãn bất đẳng thức tam giác (tổng 2 cạnh > cạnh còn lại)');
      const angleSum = round2(angles.reduce((acc, a) => acc + a.degrees, 0));
      checksPassed.push(`Tổng 3 góc trong = ${formatVN(angleSum)}°`);
      checksPassed.push(`Kiểm chứng công thức: (${formatVN(baseLen)} × ${formatVN(heightLen)}) : 2 = ${formatVN(area)} cm²`);
    }

    formulaBreakdown = `S = (${formatVN(baseLen)} × ${formatVN(heightLen)}) : 2 = ${formatVN(area)} cm²`;
  } else if (obj.kind === 'trapezoid' && pts.length === 4) {
    // pts order: [D (bottom-left), C (bottom-right), B (top-right), A (top-left)]
    const [dPt, cPt, bPt, aPt] = pts;
    bottomBase = round2(dist(dPt, cPt));
    topBase = round2(dist(aPt, bPt));
    const foot = projectPointToLine(aPt, dPt, cPt);
    const heightLen = round2(dist(aPt, foot));
    altitude = {
      from: aPt,
      foot,
      length: heightLen,
      baseLength: bottomBase,
      baseLabel: `${dPt.label}${cPt.label}`,
    };

    // Check parallelism between AB and DC using cross product
    const v1x = cPt.x - dPt.x;
    const v1y = cPt.y - dPt.y;
    const v2x = bPt.x - aPt.x;
    const v2y = bPt.y - aPt.y;
    const cross = Math.abs(v1x * v2y - v1y * v2x);
    const scale = Math.max(1, Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y));
    isValidTrapezoid = cross / scale < 0.03 && heightLen > 0.1;

    if (!isValidTrapezoid) {
      warnings.push('Hai cạnh đáy AB và DC hiện chưa song song hoàn toàn (đã chuyển thành tứ giác thường).');
    } else {
      checksPassed.push(`Hai đáy song song: AB = ${formatVN(topBase)} cm, DC = ${formatVN(bottomBase)} cm`);
      checksPassed.push(`Chiều cao h = ${formatVN(heightLen)} cm`);
      checksPassed.push(`Kiểm chứng: ((${formatVN(bottomBase)} + ${formatVN(topBase)}) × ${formatVN(heightLen)}) : 2 = ${formatVN(area)} cm²`);
    }

    formulaBreakdown = isValidTrapezoid
      ? `S = ((${formatVN(bottomBase)} + ${formatVN(topBase)}) × ${formatVN(heightLen)}) : 2 = ${formatVN(area)} cm²`
      : `S (tứ giác bất kỳ) = ${formatVN(area)} cm²`;
  } else if (obj.kind === 'rectangle' && pts.length === 4) {
    const w = sides[0]?.length ?? 0;
    const h = sides[1]?.length ?? 0;
    const allRight = angles.every((a) => a.isRightAngle);
    if (!allRight) {
      warnings.push('Các góc không còn vuông 90° — hình đã biến đổi thành tứ giác khác.');
    } else {
      checksPassed.push('4 góc vuông chuẩn 90°');
      checksPassed.push(`S = ${formatVN(w)} × ${formatVN(h)} = ${formatVN(area)} cm²`);
    }
    formulaBreakdown = allRight
      ? `P = (${formatVN(w)} + ${formatVN(h)}) × 2 = ${formatVN(perimeter)} cm · S = ${formatVN(w)} × ${formatVN(h)} = ${formatVN(area)} cm²`
      : `P = ${formatVN(perimeter)} cm · S = ${formatVN(area)} cm²`;
  } else {
    if (area < 0.05) {
      warnings.push('Diện tích hình quá nhỏ hoặc các cạnh tự cắt nhau.');
    } else {
      checksPassed.push(`Đa giác ghép ${pts.length} đỉnh hợp lệ`);
      checksPassed.push(`Tổng diện tích hình ghép S = ${formatVN(area)} cm²`);
    }
    formulaBreakdown = `Chu vi ngoài P = ${formatVN(perimeter)} cm · Tổng diện tích S = ${formatVN(area)} cm²`;
  }

  return {
    perimeter,
    area,
    sides,
    angles,
    altitude,
    topBase,
    bottomBase,
    isValidTrapezoid,
    formulaBreakdown,
    validation: {
      valid: warnings.length === 0,
      warnings,
      checksPassed,
    },
  };
}

export function buildGeometrySVG(obj: GeometryObject): string {
  const cell = 36;
  const pad = 28;
  const width = GRID_COLS * cell + pad * 2;
  const height = GRID_ROWS * cell + pad * 2;
  const toX = (gx: number) => pad + gx * cell;
  const toY = (gy: number) => height - pad - gy * cell;
  const metrics = computeGeometryMetrics(obj);

  const gridLines: string[] = [];
  for (let x = 0; x <= GRID_COLS; x++) {
    gridLines.push(
      `<line x1="${toX(x)}" y1="${pad}" x2="${toX(x)}" y2="${height - pad}" stroke="#e2e8f0" stroke-width="1" />`
    );
  }
  for (let y = 0; y <= GRID_ROWS; y++) {
    gridLines.push(
      `<line x1="${pad}" y1="${toY(y)}" x2="${width - pad}" y2="${toY(y)}" stroke="#e2e8f0" stroke-width="1" />`
    );
  }

  let shapeSvg = '';
  if (obj.kind === 'circle' && obj.vertices.length >= 2) {
    const [c, m] = obj.vertices;
    const rPx = dist(c, m) * cell;
    shapeSvg = `
      <circle cx="${toX(c.x)}" cy="${toY(c.y)}" r="${rPx}" fill="rgba(2, 132, 199, 0.14)" stroke="#0284c7" stroke-width="2.5" />
      <line x1="${toX(c.x)}" y1="${toY(c.y)}" x2="${toX(m.x)}" y2="${toY(m.y)}" stroke="#059669" stroke-width="2" stroke-dasharray="5 4" />
    `;
  } else {
    const ptsAttr = obj.vertices.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ');
    shapeSvg = `<polygon points="${ptsAttr}" fill="rgba(2, 132, 199, 0.14)" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round" />`;
    if (metrics.altitude) {
      const { from, foot } = metrics.altitude;
      shapeSvg += `<line x1="${toX(from.x)}" y1="${toY(from.y)}" x2="${toX(foot.x)}" y2="${toY(foot.y)}" stroke="#d97706" stroke-width="2" stroke-dasharray="6 4" />`;
    }
  }

  const labelsSvg = obj.vertices
    .map(
      (p) => `
      <circle cx="${toX(p.x)}" cy="${toY(p.y)}" r="5" fill="#0369a1" stroke="#ffffff" stroke-width="2" />
      <text x="${toX(p.x) + 8}" y="${toY(p.y) - 8}" font-family="Plus Jakarta Sans, sans-serif" font-size="13" font-weight="700" fill="#0f172a">${p.label}</text>
    `
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#ffffff" />
    ${gridLines.join('\n')}
    ${shapeSvg}
    ${labelsSvg}
  </svg>`;
}
