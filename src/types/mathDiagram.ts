export type MathDiagramType =
  | 'geometry_composite'
  | 'tape_model'
  | 'motion_timeline'
  | 'volume_section';

export interface DiagramPoint2D {
  x: number;
  y: number;
}

export interface DiagramLegendItem {
  id: string;
  label: string;
  color: string;
  note?: string;
}

export interface DiagramShapeItem {
  kind: 'rect' | 'polygon' | 'circle' | 'line' | 'dimension' | 'point' | 'bar' | 'badge';
  layerId?: string;
  // Common coordinates (on 640 x 400 viewBox)
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  cx?: number;
  cy?: number;
  r?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  points?: DiagramPoint2D[];
  // Styling
  fill?: string;
  stroke?: string;
  color?: string;
  dashed?: boolean;
  opacity?: number;
  // Labels & extras
  label?: string;
  sublabel?: string;
  text?: string;
  valueLabel?: string;
  segments?: number;
  highlightedSegments?: number;
  arrowStart?: boolean;
  arrowEnd?: boolean;
  offset?: number;
  dx?: number;
  dy?: number;
}

export interface DiagramStepGuide {
  title: string;
  explanation: string;
  socraticQuestion: string;
  highlightLayerIds: string[];
}

export interface MathDiagramSpec {
  title: string;
  subtitle: string;
  diagramType: MathDiagramType;
  unit: string;
  legend: DiagramLegendItem[];
  shapes: DiagramShapeItem[];
  steps: DiagramStepGuide[];
  keyTip: string;
}

export interface AdvancedDiagramPreset {
  id: string;
  shortLabel: string;
  category: string;
  topicId: string;
  problemText: string;
  diagram: MathDiagramSpec;
}

export const ADVANCED_DIAGRAM_PRESETS: AdvancedDiagramPreset[] = [
  {
    id: 'crossroads-garden',
    shortLabel: 'Mảnh đất & 2 con đường cắt nhau',
    category: 'Hình học nâng cao',
    topicId: 'g5-hh-04',
    problemText:
      'Một mảnh đất hình chữ nhật ABCD có chiều dài AB = 24 m và chiều rộng BC = 16 m. Người ta làm hai con đường thẳng cắt nhau bên trong mảnh đất để chia thành các khu trồng hoa, biết: Con đường thứ nhất song song với cạnh BC và rộng 2 m; con đường thứ hai song song với cạnh AB và rộng 2 m. Phần đất còn lại (không tính hai con đường) được dùng để trồng hoa.\n1. Tính tổng diện tích mảnh đất hình chữ nhật ABCD lúc ban đầu.\n2. Tính diện tích phần đất dùng để làm hai con đường (lưu ý chỗ giao nhau của hai con đường).\n3. Tính diện tích phần đất còn lại dùng để trồng hoa.',
    diagram: {
      title: 'Mảnh đất hình chữ nhật ABCD và 2 con đường cắt nhau',
      subtitle: 'Tỉ lệ chuẩn 24 m × 16 m · Chú ý ô giao nhau rộng 2 m × 2 m',
      diagramType: 'geometry_composite',
      unit: 'm',
      legend: [
        { id: 'flowers', label: '4 khu đất trồng hoa', color: '#86EFAC', note: 'Phần đất còn lại' },
        { id: 'road_v', label: 'Con đường 1 (// BC)', color: '#FDE68A', note: 'Rộng 2 m, dài 16 m' },
        { id: 'road_h', label: 'Con đường 2 (// AB)', color: '#FCD34D', note: 'Rộng 2 m, dài 24 m' },
        { id: 'overlap', label: 'Phần giao nhau (2 m × 2 m)', color: '#FB7185', note: 'Chỉ tính 1 lần!' },
      ],
      shapes: [
        // Main rectangle ABCD: 24m x 16m mapped to 384 x 256 (scale 16px/m) at (128, 72)
        {
          kind: 'rect',
          layerId: 'land',
          x: 128,
          y: 72,
          width: 384,
          height: 256,
          fill: '#DCFCE7',
          stroke: '#1E6FD9',
          opacity: 0.95,
        },
        // 4 flower zones for crisp highlighting
        {
          kind: 'rect',
          layerId: 'flowers',
          x: 128,
          y: 72,
          width: 176,
          height: 112,
          fill: '#BBF7D0',
          stroke: '#16A34A',
          label: 'Khu hoa 1',
        },
        {
          kind: 'rect',
          layerId: 'flowers',
          x: 336,
          y: 72,
          width: 176,
          height: 112,
          fill: '#BBF7D0',
          stroke: '#16A34A',
          label: 'Khu hoa 2',
        },
        {
          kind: 'rect',
          layerId: 'flowers',
          x: 128,
          y: 216,
          width: 176,
          height: 112,
          fill: '#BBF7D0',
          stroke: '#16A34A',
          label: 'Khu hoa 3',
        },
        {
          kind: 'rect',
          layerId: 'flowers',
          x: 336,
          y: 216,
          width: 176,
          height: 112,
          fill: '#BBF7D0',
          stroke: '#16A34A',
          label: 'Khu hoa 4',
        },
        // Road 1 parallel to BC (vertical, width = 2m = 32px, height = 16m = 256px)
        {
          kind: 'rect',
          layerId: 'road_v',
          x: 304,
          y: 72,
          width: 32,
          height: 256,
          fill: '#FEF08A',
          stroke: '#D97706',
          label: 'Đường 1',
        },
        // Road 2 parallel to AB (horizontal, width = 24m = 384px, height = 2m = 32px)
        {
          kind: 'rect',
          layerId: 'road_h',
          x: 128,
          y: 184,
          width: 384,
          height: 32,
          fill: '#FDE047',
          stroke: '#D97706',
          label: 'Đường 2 (song song AB)',
        },
        // Overlap square 2m x 2m (32px x 32px)
        {
          kind: 'rect',
          layerId: 'overlap',
          x: 304,
          y: 184,
          width: 32,
          height: 32,
          fill: '#FDA4AF',
          stroke: '#E11D48',
          label: '2×2',
        },
        // Outer border crisp redraw
        {
          kind: 'rect',
          layerId: 'land',
          x: 128,
          y: 72,
          width: 384,
          height: 256,
          fill: 'none',
          stroke: '#0F294A',
        },
        // Vertices A, B, C, D
        { kind: 'point', layerId: 'land', x: 128, y: 72, label: 'A', dx: -16, dy: -8 },
        { kind: 'point', layerId: 'land', x: 512, y: 72, label: 'B', dx: 12, dy: -8 },
        { kind: 'point', layerId: 'land', x: 512, y: 328, label: 'C', dx: 12, dy: 16 },
        { kind: 'point', layerId: 'land', x: 128, y: 328, label: 'D', dx: -16, dy: 16 },
        // Dimension arrows
        { kind: 'dimension', layerId: 'land', x1: 128, y1: 42, x2: 512, y2: 42, label: 'AB = 24 m', color: '#1E6FD9' },
        { kind: 'dimension', layerId: 'land', x1: 552, y1: 72, x2: 552, y2: 328, label: 'BC = 16 m', color: '#1E6FD9' },
        { kind: 'dimension', layerId: 'road_v', x1: 304, y1: 356, x2: 336, y2: 356, label: '2 m', color: '#B45309' },
        { kind: 'dimension', layerId: 'road_h', x1: 88, y1: 184, x2: 88, y2: 216, label: '2 m', color: '#B45309' },
        {
          kind: 'badge',
          layerId: 'overlap',
          x: 425,
          y: 252,
          text: 'Chỗ giao nhau: hình vuông cạnh 2 m',
          fill: '#FFF1F2',
          stroke: '#E11D48',
        },
      ],
      steps: [
        {
          title: 'Bước 1: Nhìn toàn bộ mảnh đất ABCD',
          explanation: 'Mảnh đất ban đầu là hình chữ nhật có chiều dài AB = 24 m và chiều rộng BC = 16 m.',
          socraticQuestion: 'Con tính tổng diện tích hình chữ nhật ABCD lúc ban đầu bằng phép tính nào?',
          highlightLayerIds: ['land', 'flowers', 'road_v', 'road_h', 'overlap'],
        },
        {
          title: 'Bước 2: Quan sát 2 con đường & ô giao nhau màu hồng',
          explanation:
            'Đường 1 (dài 16 m, rộng 2 m) và Đường 2 (dài 24 m, rộng 2 m) cắt nhau tạo thành 1 hình vuông cạnh 2 m ở chính giữa. Nếu cộng thẳng diện tích 2 đường thì ô vuông giữa bị tính mấy lần nhỉ?',
          socraticQuestion: 'Sau khi cộng diện tích 2 con đường, con cần trừ đi diện tích phần nào để không bị tính trùng?',
          highlightLayerIds: ['road_v', 'road_h', 'overlap'],
        },
        {
          title: 'Bước 3: Tìm diện tích 4 khu đất trồng hoa',
          explanation:
            'Lấy tổng diện tích mảnh đất ABCD trừ đi diện tích thực của 2 con đường (hoặc ghép 4 khu hoa lại thành 1 hình chữ nhật mới dài 24 − 2 và rộng 16 − 2!).',
          socraticQuestion: 'Con thử tính theo cách trừ diện tích đường, rồi kiểm tra lại bằng cách ghép 4 khu hoa xem có khớp nhau không nhé!',
          highlightLayerIds: ['flowers'],
        },
      ],
      keyTip: 'Mẹo hay: Khi 2 con đường cắt nhau tạo chữ thập, nhớ trừ đi 1 lần diện tích ô vuông giao nhau ở giữa!',
    },
  },
  {
    id: 'garden-circle-cutout',
    shortLabel: 'Sân chữ nhật khoét bồn hoa tròn',
    category: 'Hình ghép & khoét',
    topicId: 'g5-hh-03',
    problemText:
      'Một sân trường hình chữ nhật dài 20 m, rộng 12 m. Ở chính giữa sân, nhà trường xây một bồn hoa hình tròn có bán kính 3 m. Tính diện tích phần sân lát gạch còn lại xung quanh bồn hoa.',
    diagram: {
      title: 'Sân trường hình chữ nhật và bồn hoa hình tròn ở giữa',
      subtitle: 'Sân 20 m × 12 m · Bồn hoa tròn bán kính r = 3 m',
      diagramType: 'geometry_composite',
      unit: 'm',
      legend: [
        { id: 'yard', label: 'Phần sân lát gạch còn lại', color: '#BAE6FD', note: 'S chữ nhật − S hình tròn' },
        { id: 'flowerbed', label: 'Bồn hoa hình tròn tâm O', color: '#FDE68A', note: 'Bán kính r = 3 m' },
      ],
      shapes: [
        {
          kind: 'rect',
          layerId: 'yard',
          x: 120,
          y: 80,
          width: 400,
          height: 240,
          fill: '#E0F2FE',
          stroke: '#1E6FD9',
          label: 'Phần sân lát gạch',
          sublabel: '20 m × 12 m',
        },
        {
          kind: 'circle',
          layerId: 'flowerbed',
          cx: 320,
          cy: 200,
          r: 60,
          fill: '#FEF08A',
          stroke: '#D97706',
          label: 'Bồn hoa',
        },
        {
          kind: 'line',
          layerId: 'flowerbed',
          x1: 320,
          y1: 200,
          x2: 380,
          y2: 200,
          stroke: '#B45309',
          dashed: true,
          label: 'r = 3 m',
        },
        { kind: 'point', layerId: 'flowerbed', x: 320, y: 200, label: 'O', dx: -14, dy: -6 },
        { kind: 'dimension', layerId: 'yard', x1: 120, y1: 50, x2: 520, y2: 50, label: 'Chiều dài = 20 m', color: '#1E6FD9' },
        { kind: 'dimension', layerId: 'yard', x1: 556, y1: 80, x2: 556, y2: 320, label: 'Rộng = 12 m', color: '#1E6FD9' },
      ],
      steps: [
        {
          title: 'Bước 1: Tính diện tích cả sân hình chữ nhật',
          explanation: 'Cả sân có chiều dài 20 m và chiều rộng 12 m.',
          socraticQuestion: 'Diện tích toàn bộ sân hình chữ nhật là bao nhiêu mét vuông?',
          highlightLayerIds: ['yard'],
        },
        {
          title: 'Bước 2: Tính diện tích bồn hoa hình tròn',
          explanation: 'Bồn hoa có bán kính r = 3 m. Nhớ công thức diện tích hình tròn S = r × r × 3,14.',
          socraticQuestion: 'Con thay r = 3 vào công thức diện tích hình tròn thì được bao nhiêu m²?',
          highlightLayerIds: ['flowerbed'],
        },
        {
          title: 'Bước 3: Trừ phần bồn hoa để ra phần sân lát gạch',
          explanation: 'Phần lát gạch nằm bên ngoài bồn hoa nên ta lấy diện tích cả sân trừ diện tích bồn hoa.',
          socraticQuestion: 'Con lấy kết quả Bước 1 trừ Bước 2 sẽ ra diện tích phần lát gạch là bao nhiêu?',
          highlightLayerIds: ['yard', 'flowerbed'],
        },
      ],
      keyTip: 'Với bài toán hình khoét, luôn tính diện tích hình lớn bên ngoài rồi trừ đi diện tích phần khoét bên trong.',
    },
  },
  {
    id: 'tape-sum-ratio',
    shortLabel: 'Sơ đồ đoạn thẳng · Tổng & Tỉ số',
    category: 'Toán đại lượng',
    topicId: 'g5-sp-04',
    problemText:
      'Hai kho lương thực chứa tất cả 120 tấn gạo. Số gạo ở kho thứ nhất bằng 2/3 số gạo ở kho thứ hai. Hỏi mỗi kho chứa bao nhiêu tấn gạo?',
    diagram: {
      title: 'Sơ đồ đoạn thẳng: Bài toán Tìm hai số khi biết Tổng và Tỉ số',
      subtitle: 'Kho 1 chiếm 2 phần · Kho 2 chiếm 3 phần · Tổng = 120 tấn',
      diagramType: 'tape_model',
      unit: 'tấn',
      legend: [
        { id: 'kho1', label: 'Kho thứ nhất (2 phần)', color: '#93C5FD' },
        { id: 'kho2', label: 'Kho thứ hai (3 phần)', color: '#86EFAC' },
        { id: 'total', label: 'Tổng cộng 120 tấn (5 phần bằng nhau)', color: '#FDE68A' },
      ],
      shapes: [
        {
          kind: 'bar',
          layerId: 'kho1',
          x: 150,
          y: 105,
          width: 200,
          height: 46,
          segments: 2,
          fill: '#BFDBFE',
          stroke: '#1E6FD9',
          label: 'Kho thứ nhất',
          valueLabel: '? tấn',
        },
        {
          kind: 'bar',
          layerId: 'kho2',
          x: 150,
          y: 195,
          width: 300,
          height: 46,
          segments: 3,
          fill: '#BBF7D0',
          stroke: '#16A34A',
          label: 'Kho thứ hai',
          valueLabel: '? tấn',
        },
        {
          kind: 'dimension',
          layerId: 'total',
          x1: 520,
          y1: 105,
          x2: 520,
          y2: 241,
          label: 'Tổng = 120 tấn',
          color: '#D97706',
        },
        {
          kind: 'badge',
          layerId: 'total',
          x: 320,
          y: 310,
          text: 'Tổng số phần bằng nhau: 2 + 3 = 5 phần',
          fill: '#FEF9C3',
          stroke: '#CA8A04',
        },
      ],
      steps: [
        {
          title: 'Bước 1: Đếm tổng số phần bằng nhau trên sơ đồ',
          explanation: 'Kho thứ nhất có 2 đoạn bằng nhau, kho thứ hai có 3 đoạn bằng nhau.',
          socraticQuestion: 'Nhìn sơ đồ, cả hai kho có tất cả bao nhiêu phần bằng nhau?',
          highlightLayerIds: ['kho1', 'kho2', 'total'],
        },
        {
          title: 'Bước 2: Tìm giá trị của 1 phần',
          explanation: 'Cả 5 phần bằng nhau ứng với 120 tấn gạo.',
          socraticQuestion: 'Vậy 1 phần (1 đoạn thẳng) ứng với bao nhiêu tấn gạo?',
          highlightLayerIds: ['total'],
        },
        {
          title: 'Bước 3: Tìm số gạo ở mỗi kho',
          explanation: 'Biết 1 phần rồi, nhân với 2 ra Kho thứ nhất, nhân với 3 ra Kho thứ hai.',
          socraticQuestion: 'Con tính được Kho thứ nhất và Kho thứ hai mỗi kho có bao nhiêu tấn gạo nào?',
          highlightLayerIds: ['kho1', 'kho2'],
        },
      ],
      keyTip: 'Sơ đồ đoạn thẳng giúp nhìn ngay ra tổng số phần bằng nhau để chia tìm 1 phần trước!',
    },
  },
  {
    id: 'percent-water-tank',
    shortLabel: 'Bể nước chứa 75% thể tích',
    category: 'Tỉ số % & Hình khối',
    topicId: 'g5-hh-06',
    problemText:
      'Một bể nước hình hộp chữ nhật có chiều dài 2 m, chiều rộng 1,5 m và chiều cao 1,2 m. Hiện trong bể đang chứa nước bằng 75% chiều cao bể. Hỏi trong bể đang có bao nhiêu lít nước và cần đổ thêm bao nhiêu lít nữa thì đầy bể?',
    diagram: {
      title: 'Mặt cắt bể nước hình hộp chữ nhật (chứa 75% chiều cao)',
      subtitle: 'Dài 2 m · Rộng 1,5 m · Cao 1,2 m (1 dm³ = 1 lít)',
      diagramType: 'volume_section',
      unit: 'm',
      legend: [
        { id: 'water', label: 'Phần nước hiện có (75% bể)', color: '#7DD3FC' },
        { id: 'empty', label: 'Phần còn trống (25% bể)', color: '#F1F5F9' },
      ],
      shapes: [
        // Tank outer box
        {
          kind: 'rect',
          layerId: 'empty',
          x: 170,
          y: 80,
          width: 300,
          height: 220,
          fill: '#F8FAFC',
          stroke: '#0F294A',
        },
        // Water 75% height = 165px from bottom (y=135..300)
        {
          kind: 'rect',
          layerId: 'water',
          x: 172,
          y: 135,
          width: 296,
          height: 163,
          fill: '#BAE6FD',
          stroke: '#0284C7',
          label: 'Lượng nước hiện có (75%)',
          sublabel: 'Dài 2 m × Rộng 1,5 m',
        },
        {
          kind: 'badge',
          layerId: 'empty',
          x: 320,
          y: 108,
          text: 'Phần trống cần đổ thêm: 100% − 75% = 25%',
          fill: '#FEF3C7',
          stroke: '#D97706',
        },
        { kind: 'dimension', layerId: 'empty', x1: 170, y1: 332, x2: 470, y2: 332, label: 'Dài = 2 m (Rộng = 1,5 m)', color: '#1E6FD9' },
        { kind: 'dimension', layerId: 'empty', x1: 515, y1: 80, x2: 515, y2: 300, label: 'Cao = 1,2 m', color: '#0F294A' },
        { kind: 'dimension', layerId: 'water', x1: 122, y1: 135, x2: 122, y2: 300, label: '75% cao', color: '#0284C7' },
      ],
      steps: [
        {
          title: 'Bước 1: Đổi đơn vị sang dm (hoặc tính m³ rồi đổi dm³)',
          explanation: 'Vì 1 dm³ = 1 lít, ta có thể đổi 2 m = 20 dm; 1,5 m = 15 dm; 1,2 m = 12 dm cho dễ tính.',
          socraticQuestion: 'Khi bể đầy nước, tổng thể tích của cả bể là bao nhiêu đề-xi-mét khối (tức là bao nhiêu lít)?',
          highlightLayerIds: ['empty', 'water'],
        },
        {
          title: 'Bước 2: Tính lượng nước chiếm 75% bể',
          explanation: 'Nước đang chiếm 75% chiều cao nên thể tích nước bằng 75% thể tích cả bể.',
          socraticQuestion: 'Con tính 75% của tổng thể tích bể bằng phép tính nào?',
          highlightLayerIds: ['water'],
        },
        {
          title: 'Bước 3: Tìm lượng nước cần đổ thêm (25% còn trống)',
          explanation: 'Phần trống màu trắng phía trên chính là thể tích nước cần đổ thêm để đầy bể.',
          socraticQuestion: 'Con lấy thể tích cả bể trừ lượng nước hiện có sẽ ra bao nhiêu lít cần đổ thêm?',
          highlightLayerIds: ['empty'],
        },
      ],
      keyTip: 'Đừng quên quy đổi 1 m³ = 1 000 dm³ = 1 000 lít khi làm bài toán bể nước Lớp 5 nhé!',
    },
  },
];
