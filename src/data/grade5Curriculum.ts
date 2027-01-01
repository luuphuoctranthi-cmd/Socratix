export type StrandId = 'so_phep_tinh' | 'hinh_hoc_do_luong' | 'thong_ke_xac_suat' | 'thuc_hanh_trai_nghiem';

export type TextbookId = 'ket_noi' | 'chan_troi' | 'canh_dieu';

export type DifficultyLevel = 'co_ban' | 'trung_binh' | 'nang_cao';

export interface StrandInfo {
  id: StrandId;
  name: string;
  shortName: string;
  description: string;
  accentHex: string;
  bgTint: string;
  borderTint: string;
  textAccent: string;
}

export interface CurriculumNode {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  strand: StrandId;
  semester: 1 | 2;
  difficulty: DifficultyLevel;
  prerequisites: string[];
  textbookWeeks: Record<TextbookId, string>;
  objectives: string[];
  keyFormulas: string[];
  commonMistake: string;
  sampleProblem: string;
  geometryPresetId?: string;
  graphPos: { x: number; y: number };
}

export const TEXTBOOKS: { id: TextbookId; name: string }[] = [
  { id: 'ket_noi', name: 'Kết nối tri thức' },
  { id: 'chan_troi', name: 'Chân trời sáng tạo' },
  { id: 'canh_dieu', name: 'Cánh diều' },
];

export const STRANDS: StrandInfo[] = [
  {
    id: 'so_phep_tinh',
    name: 'Số và phép tính',
    shortName: 'Số & Phép tính',
    description: 'Số thập phân, 4 phép tính với số thập phân, tỉ số phần trăm và giải toán lời văn.',
    accentHex: '#0284c7',
    bgTint: 'bg-sky-50/70',
    borderTint: 'border-sky-200',
    textAccent: 'text-sky-700',
  },
  {
    id: 'hinh_hoc_do_luong',
    name: 'Hình học và đo lường',
    shortName: 'Hình học & Đo lường',
    description: 'Diện tích tam giác, hình thang, chu vi và diện tích hình tròn, hình hộp, thể tích và chuyển động đều.',
    accentHex: '#059669',
    bgTint: 'bg-emerald-50/70',
    borderTint: 'border-emerald-200',
    textAccent: 'text-emerald-700',
  },
  {
    id: 'thong_ke_xac_suat',
    name: 'Một số yếu tố thống kê và xác suất',
    shortName: 'Thống kê & Xác suất',
    description: 'Đọc, mô tả biểu đồ hình quạt tròn và dùng tỉ số mô tả số lần lặp lại của một khả năng xảy ra.',
    accentHex: '#d97706',
    bgTint: 'bg-amber-50/70',
    borderTint: 'border-amber-200',
    textAccent: 'text-amber-700',
  },
  {
    id: 'thuc_hanh_trai_nghiem',
    name: 'Hoạt động thực hành và trải nghiệm',
    shortName: 'Thực hành & Trải nghiệm',
    description: 'Vận dụng liên môn số thập phân, phần trăm và hình học 2D vào các dự án thực tế quanh trường lớp.',
    accentHex: '#4f46e5',
    bgTint: 'bg-indigo-50/70',
    borderTint: 'border-indigo-200',
    textAccent: 'text-indigo-700',
  },
];

export const GRADE5_CURRICULUM: CurriculumNode[] = [
  // 1. Số và phép tính
  {
    id: 'g5-sp-01',
    code: '5.SP.1',
    title: 'Phân số thập phân và Hỗn số',
    shortTitle: 'Phân số thập phân',
    strand: 'so_phep_tinh',
    semester: 1,
    difficulty: 'co_ban',
    prerequisites: [],
    textbookWeeks: { ket_noi: 'Tuần 1–2', chan_troi: 'Tuần 1–2', canh_dieu: 'Tuần 1–2' },
    objectives: [
      'Nhận biết phân số thập phân (mẫu số 10, 100, 1000) và chuyển đổi từ phân số thường.',
      'Đọc, viết hỗn số và chuyển hỗn số thành phân số để tính toán.',
    ],
    keyFormulas: ['a + b/c = (a × c + b) / c', 'Mẫu số thập phân: 10, 100, 1000'],
    commonMistake: 'Nhầm lẫn giữa phần nguyên và tử số khi đổi hỗn số sang phân số.',
    sampleProblem: 'Một đoạn dây dài 3 2/5 m. Hãy đổi độ dài đoạn dây sang phân số thập phân (đơn vị mét) rồi tính xem cần thêm bao nhiêu mét nữa để đủ 5 m?',
    graphPos: { x: 110, y: 80 },
  },
  {
    id: 'g5-sp-02',
    code: '5.SP.2',
    title: 'Khái niệm, hàng và so sánh Số thập phân',
    shortTitle: 'Số thập phân',
    strand: 'so_phep_tinh',
    semester: 1,
    difficulty: 'co_ban',
    prerequisites: ['g5-sp-01'],
    textbookWeeks: { ket_noi: 'Tuần 4–6', chan_troi: 'Tuần 5–7', canh_dieu: 'Tuần 4–6' },
    objectives: [
      'Xác định hàng phần mười, phần trăm, phần nghìn trong số thập phân.',
      'So sánh, sắp xếp và làm tròn số thập phân đến số tự nhiên hoặc hàng phần mười, phần trăm.',
    ],
    keyFormulas: ['0,1 = 1/10 · 0,01 = 1/100 · 0,001 = 1/1000'],
    commonMistake: 'Cho rằng 2,15 lớn hơn 2,4 vì thấy 15 lớn hơn 4.',
    sampleProblem: 'Ba bạn An, Bình, Chi nhảy xa lần lượt được 2,4 m; 2,38 m và 2,45 m. Bạn nào nhảy xa nhất và bạn nào nhảy gần nhất? Giải thích cách so sánh.',
    graphPos: { x: 310, y: 80 },
  },
  {
    id: 'g5-sp-03',
    code: '5.SP.3',
    title: 'Bốn phép tính với Số thập phân',
    shortTitle: 'Phép tính thập phân',
    strand: 'so_phep_tinh',
    semester: 1,
    difficulty: 'trung_binh',
    prerequisites: ['g5-sp-02'],
    textbookWeeks: { ket_noi: 'Tuần 7–11', chan_troi: 'Tuần 8–12', canh_dieu: 'Tuần 7–11' },
    objectives: [
      'Đặt tính và tính thành thạo cộng, trừ, nhân, chia số thập phân.',
      'Nhân nhẩm và chia nhẩm với 10, 100, 1000 và 0,1; 0,01; 0,001.',
    ],
    keyFormulas: ['a × 0,1 = a : 10', 'a : 0,5 = a × 2'],
    commonMistake: 'Quên đặt thẳng dấu phẩy khi cộng/trừ hoặc đếm sai số chữ số phần thập phân ở tích.',
    sampleProblem: 'Mẹ mua 2,5 kg cam giá 32 000 đồng/kg và 1,5 kg táo giá 48 000 đồng/kg. Hỏi mẹ phải trả tất cả bao nhiêu tiền?',
    graphPos: { x: 520, y: 80 },
  },
  {
    id: 'g5-sp-04',
    code: '5.SP.4',
    title: 'Tỉ số phần trăm và 3 dạng toán cơ bản',
    shortTitle: 'Tỉ số phần trăm (%)',
    strand: 'so_phep_tinh',
    semester: 2,
    difficulty: 'nang_cao',
    prerequisites: ['g5-sp-03'],
    textbookWeeks: { ket_noi: 'Tuần 19–21', chan_troi: 'Tuần 20–22', canh_dieu: 'Tuần 19–21' },
    objectives: [
      'Tìm tỉ số phần trăm của hai số (a : b × 100%).',
      'Tìm giá trị phần trăm của một số và tìm một số khi biết giá trị phần trăm của nó.',
    ],
    keyFormulas: ['Tỉ số % = (a : b) × 100%', 'p% của A = A × p : 100'],
    commonMistake: 'Nhầm giữa dạng toán tìm p% của một số với dạng tìm một số biết p% của nó.',
    sampleProblem: 'Lớp 5A có 40 học sinh, trong đó có 24 học sinh tham gia câu lạc bộ Toán học. Hỏi số học sinh tham gia câu lạc bộ chiếm bao nhiêu phần trăm số học sinh cả lớp?',
    graphPos: { x: 740, y: 80 },
  },

  // 2. Hình học và đo lường
  {
    id: 'g5-hh-01',
    code: '5.HH.1',
    title: 'Diện tích Hình tam giác',
    shortTitle: 'Diện tích Tam giác',
    strand: 'hinh_hoc_do_luong',
    semester: 1,
    difficulty: 'co_ban',
    prerequisites: ['g5-sp-03'],
    textbookWeeks: { ket_noi: 'Tuần 13–14', chan_troi: 'Tuần 14–15', canh_dieu: 'Tuần 13–14' },
    objectives: [
      'Nhận diện đúng đáy và đường cao tương ứng trong tam giác nhọn, tam giác vuông và tam giác tù.',
      'Tính diện tích hình tam giác khi cùng đơn vị đo: S = (a × h) : 2.',
    ],
    keyFormulas: ['S = (a × h) : 2', 'a = (S × 2) : h', 'h = (S × 2) : a'],
    commonMistake: 'Quên chia cho 2 sau khi nhân đáy với chiều cao, hoặc nhầm cạnh bên thành chiều cao.',
    sampleProblem: 'Một lá cờ hình tam giác có độ dài đáy 8 cm và chiều cao tương ứng 5 cm. Hãy dựng hình trên lưới ô ly và tính diện tích lá cờ đó.',
    geometryPresetId: 'triangle_acute',
    graphPos: { x: 180, y: 210 },
  },
  {
    id: 'g5-hh-02',
    code: '5.HH.2',
    title: 'Diện tích Hình thang',
    shortTitle: 'Diện tích Hình thang',
    strand: 'hinh_hoc_do_luong',
    semester: 1,
    difficulty: 'trung_binh',
    prerequisites: ['g5-hh-01'],
    textbookWeeks: { ket_noi: 'Tuần 14–15', chan_troi: 'Tuần 15–16', canh_dieu: 'Tuần 14–15' },
    objectives: [
      'Nhận biết hai đáy song song (đáy lớn, đáy bé) và chiều cao của hình thang.',
      'Vận dụng công thức S = (a + b) × h : 2 cho hình thang thường và hình thang vuông.',
    ],
    keyFormulas: ['S = ((a + b) × h) : 2', 'Tổng hai đáy = (S × 2) : h'],
    commonMistake: 'Quên đóng ngoặc tổng hai đáy (a + b) trước khi nhân chiều cao, hoặc cộng luôn cạnh bên.',
    sampleProblem: 'Một thửa ruộng mô phỏng hình thang có đáy bé 4 cm, đáy lớn 8 cm và chiều cao 4 cm trên bản đồ ô ly. Tính diện tích hình thang đó.',
    geometryPresetId: 'trapezoid_standard',
    graphPos: { x: 400, y: 210 },
  },
  {
    id: 'g5-hh-03',
    code: '5.HH.3',
    title: 'Chu vi và Diện tích Hình tròn',
    shortTitle: 'Hình tròn (C & S)',
    strand: 'hinh_hoc_do_luong',
    semester: 1,
    difficulty: 'trung_binh',
    prerequisites: ['g5-sp-03'],
    textbookWeeks: { ket_noi: 'Tuần 16–17', chan_troi: 'Tuần 17–18', canh_dieu: 'Tuần 16–17' },
    objectives: [
      'Phân biệt bán kính (r) và đường kính (d = 2 × r) trên hình vẽ.',
      'Tính chu vi C = d × 3,14 = r × 2 × 3,14 và diện tích S = r × r × 3,14.',
    ],
    keyFormulas: ['C = d × 3,14 = r × 2 × 3,14', 'S = r × r × 3,14'],
    commonMistake: 'Nhầm công thức diện tích thành r × 2 × 3,14 hoặc dùng đường kính thay cho bán kính khi tính diện tích.',
    sampleProblem: 'Một mặt bàn tròn có bán kính r = 3 cm trên bản vẽ tỉ lệ. Hãy đo trên lưới tọa độ và tính chu vi, diện tích hình tròn đó.',
    geometryPresetId: 'circle_grade5',
    graphPos: { x: 610, y: 210 },
  },
  {
    id: 'g5-hh-04',
    code: '5.HH.4',
    title: 'Hình hộp chữ nhật, Hình lập phương & Thể tích',
    shortTitle: 'Hình khối & Thể tích',
    strand: 'hinh_hoc_do_luong',
    semester: 2,
    difficulty: 'nang_cao',
    prerequisites: ['g5-hh-02', 'g5-hh-03'],
    textbookWeeks: { ket_noi: 'Tuần 22–25', chan_troi: 'Tuần 23–26', canh_dieu: 'Tuần 22–25' },
    objectives: [
      'Tính diện tích xung quanh, diện tích toàn phần và thể tích hình hộp chữ nhật, hình lập phương.',
      'Chuyển đổi chính xác đơn vị đo thể tích cm³, dm³, m³ (mỗi hàng gấp 1000 lần).',
    ],
    keyFormulas: ['V_hhcn = a × b × c', 'V_hlp = a × a × a', '1 dm³ = 1000 cm³ = 1 lít'],
    commonMistake: 'Đổi 1 dm³ = 100 cm³ (nhầm với đơn vị diện tích) hoặc quên trừ mặt đáy khi tính bể không nắp.',
    sampleProblem: 'Một bể cá dạng hình hộp chữ nhật không nắp có chiều dài 8 dm, chiều rộng 5 dm và chiều cao 4 dm. Tính thể tích nước khi bể chứa đầy 75% chiều cao.',
    geometryPresetId: 'rectangle_garden',
    graphPos: { x: 820, y: 210 },
  },
  {
    id: 'g5-hh-05',
    code: '5.HH.5',
    title: 'Số đo thời gian & Toán Chuyển động đều',
    shortTitle: 'Chuyển động đều',
    strand: 'hinh_hoc_do_luong',
    semester: 2,
    difficulty: 'nang_cao',
    prerequisites: ['g5-sp-03'],
    textbookWeeks: { ket_noi: 'Tuần 27–30', chan_troi: 'Tuần 28–31', canh_dieu: 'Tuần 27–30' },
    objectives: [
      'Cộng, trừ, nhân, chia số đo thời gian (giờ, phút, giây) và đổi sang số thập phân.',
      'Vận dụng bộ ba công thức s = v × t, v = s : t, t = s : v cho bài toán đi cùng chiều / ngược chiều.',
    ],
    keyFormulas: ['v = s : t', 's = v × t', 't = s : v', '1 giờ 30 phút = 1,5 giờ'],
    commonMistake: 'Viết 1 giờ 30 phút thành 1,3 giờ thay vì 1,5 giờ.',
    sampleProblem: 'Một người đi xe đạp từ nhà lúc 7 giờ 15 phút với vận tốc 12 km/giờ và đến công viên lúc 8 giờ 45 phút. Tính quãng đường từ nhà đến công viên.',
    graphPos: { x: 960, y: 120 },
  },

  // 3. Thống kê và xác suất
  {
    id: 'g5-tk-01',
    code: '5.TK.1',
    title: 'Biểu đồ hình quạt tròn',
    shortTitle: 'Biểu đồ quạt tròn',
    strand: 'thong_ke_xac_suat',
    semester: 2,
    difficulty: 'trung_binh',
    prerequisites: ['g5-sp-04', 'g5-hh-03'],
    textbookWeeks: { ket_noi: 'Tuần 21–22', chan_troi: 'Tuần 22–23', canh_dieu: 'Tuần 21–22' },
    objectives: [
      'Đọc và mô tả dữ liệu biểu diễn trên biểu đồ hình quạt tròn (tổng các phần = 100%).',
      'Tính số lượng cụ thể từng nhóm khi biết tổng số đối tượng khảo sát.',
    ],
    keyFormulas: ['Tổng tỉ lệ các hình quạt = 100%', 'Số lượng nhóm = Tổng × % : 100'],
    commonMistake: 'Cộng các phần trăm trên biểu đồ không đối chiếu tổng 100% hoặc quên nhân với tổng số học sinh.',
    sampleProblem: 'Biểu đồ quạt tròn thống kê 40 học sinh lớp 5B cho thấy: 35% thích Bóng đá, 25% thích Bơi lội, 20% thích Cầu lông, còn lại thích Cờ vua. Tính số học sinh thích Cờ vua.',
    graphPos: { x: 310, y: 340 },
  },
  {
    id: 'g5-tk-02',
    code: '5.TK.2',
    title: 'Tỉ số mô tả số lần lặp lại khả năng xảy ra',
    shortTitle: 'Tỉ số xác suất',
    strand: 'thong_ke_xac_suat',
    semester: 2,
    difficulty: 'trung_binh',
    prerequisites: ['g5-sp-04'],
    textbookWeeks: { ket_noi: 'Tuần 26', chan_troi: 'Tuần 27', canh_dieu: 'Tuần 26' },
    objectives: [
      'Ghi chép kết quả thí nghiệm lặp lại nhiều lần (tung đồng xu, quay vòng quay, rút thẻ).',
      'Dùng tỉ số (phân số hoặc %) mô tả số lần xuất hiện của một sự kiện so với tổng số lần thực hiện.',
    ],
    keyFormulas: ['Tỉ số lặp lại = Số lần xuất hiện / Tổng số lần thử'],
    commonMistake: 'Lấy số lần xuất hiện chia cho số lần KHÔNG xuất hiện thay vì chia cho tổng số lần thử.',
    sampleProblem: 'Nam quay vòng quay màu 20 lần, trong đó kim chỉ vào ô màu xanh 7 lần, màu vàng 9 lần và màu đỏ 4 lần. Viết tỉ số mô tả số lần kim chỉ vào ô màu xanh so với tổng số lần quay.',
    graphPos: { x: 560, y: 340 },
  },

  // 4. Thực hành và trải nghiệm
  {
    id: 'g5-th-01',
    code: '5.TH.1',
    title: 'Dự án: Thiết kế Bồn hoa sân trường 2D',
    shortTitle: 'Thiết kế Bồn hoa',
    strand: 'thuc_hanh_trai_nghiem',
    semester: 1,
    difficulty: 'nang_cao',
    prerequisites: ['g5-hh-01', 'g5-hh-02', 'g5-hh-03'],
    textbookWeeks: { ket_noi: 'Tuần 18', chan_troi: 'Tuần 18', canh_dieu: 'Tuần 18' },
    objectives: [
      'Ghép và đo trực tiếp các mảnh đất hình tam giác, hình thang, hình tròn trên lưới ô ly.',
      'Tính tổng diện tích trồng hoa và chi phí mua hạt giống theo số thập phân.',
    ],
    keyFormulas: ['S_tổng = S_hình_1 + S_hình_2', 'Chi phí = S_tổng × Đơn giá'],
    commonMistake: 'Tính trùng phần diện tích giao nhau hoặc nhầm chu vi hàng rào với diện tích trồng hoa.',
    sampleProblem: 'Thiết kế một bồn hoa gồm phần giữa là hình chữ nhật 6 cm × 4 cm và ghép thêm hình tam giác cạnh đáy 6 cm, chiều cao 3 cm ở phía trên. Tính tổng diện tích bồn hoa.',
    geometryPresetId: 'composite_house',
    graphPos: { x: 790, y: 340 },
  },
];

export interface DemoStudentGap {
  id: string;
  studentName: string;
  avatarInitials: string;
  masteryByTopic: Record<string, number>; // 0 - 100
  recentMistake: string;
  weakTopicId: string;
  badges: string[];
  sessionsThisWeek: number;
  parentTip: string;
}

export const INITIAL_DEMO_STUDENTS: DemoStudentGap[] = [
  {
    id: 'hs-minh-anh',
    studentName: 'Nguyễn Minh Anh',
    avatarInitials: 'MA',
    masteryByTopic: {
      'g5-sp-03': 92,
      'g5-sp-04': 85,
      'g5-hh-01': 94,
      'g5-hh-02': 78,
      'g5-hh-03': 62,
      'g5-tk-01': 88,
    },
    recentMistake: 'Nhầm công thức diện tích hình tròn thành d × 3,14 thay vì r × r × 3,14.',
    weakTopicId: 'g5-hh-03',
    badges: ['Tự sửa lỗi xuất sắc', 'Nhà thám hiểm hình học', 'Kiên trì Socratic'],
    sessionsThisWeek: 5,
    parentTip: 'Cuối tuần, phụ huynh có thể cùng bé đo đường kính 1 chiếc đĩa tròn ở nhà (cm), chia đôi tìm bán kính rồi tính nhẩm chu vi và diện tích trong 5 phút.',
  },
  {
    id: 'hs-gia-bao',
    studentName: 'Trần Gia Bảo',
    avatarInitials: 'GB',
    masteryByTopic: {
      'g5-sp-03': 84,
      'g5-sp-04': 71,
      'g5-hh-01': 58,
      'g5-hh-02': 52,
      'g5-hh-03': 74,
      'g5-tk-01': 80,
    },
    recentMistake: 'Quên chia 2 khi tính diện tích hình tam giác và hình thang.',
    weakTopicId: 'g5-hh-02',
    badges: ['Tư duy logic', 'Khám phá lưới ô ly'],
    sessionsThisWeek: 4,
    parentTip: 'Cùng con cắt 2 hình tam giác giống hệt nhau bằng giấy ghép lại thành hình bình hành để bé tự thấy vì sao diện tích tam giác phải chia cho 2.',
  },
  {
    id: 'hs-khanh-linh',
    studentName: 'Lê Khánh Linh',
    avatarInitials: 'KL',
    masteryByTopic: {
      'g5-sp-03': 96,
      'g5-sp-04': 91,
      'g5-hh-01': 90,
      'g5-hh-02': 88,
      'g5-hh-03': 86,
      'g5-tk-01': 94,
    },
    recentMistake: 'Chuyển đổi 1 giờ 45 phút sang số thập phân còn hơi chậm.',
    weakTopicId: 'g5-hh-05',
    badges: ['Bậc thầy số thập phân', 'Socratic Vàng', 'Nhà thiết kế 2D'],
    sessionsThisWeek: 6,
    parentTip: 'Con đang nắm chắc kiến thức nền! Có thể thử thách con lập bảng tính chi phí giảm giá 15%–20% khi đi siêu thị cùng gia đình.',
  },
  {
    id: 'hs-duc-phuc',
    studentName: 'Phạm Đức Phúc',
    avatarInitials: 'ĐP',
    masteryByTopic: {
      'g5-sp-03': 64,
      'g5-sp-04': 49,
      'g5-hh-01': 76,
      'g5-hh-02': 70,
      'g5-hh-03': 68,
      'g5-tk-01': 55,
    },
    recentMistake: 'Nhầm dạng tìm p% của một số với tìm một số khi biết p% của nó.',
    weakTopicId: 'g5-sp-04',
    badges: ['Kiên trì Socratic'],
    sessionsThisWeek: 3,
    parentTip: 'Hỏi con các câu gần gũi như "Hộp sữa 200 ml uống hết 50% là bao nhiêu ml?" trước khi làm bài tập tỉ số phần trăm trên lớp.',
  },
];

export const THINKING_BADGES = [
  {
    id: 'badge-self-correct',
    title: 'Tự sửa lỗi xuất sắc',
    criteria: 'Nhận ra lỗi sai qua câu hỏi gợi mở và tự điều chỉnh đúng đáp án.',
    category: 'Tư duy Socratic',
  },
  {
    id: 'badge-geometry-explorer',
    title: 'Nhà thám hiểm Hình học 2D',
    criteria: 'Kéo thả tạo hình đúng chuẩn trên lưới ô ly và kiểm chứng công thức.',
    category: 'Phòng lab 2D',
  },
  {
    id: 'badge-persistent',
    title: 'Kiên trì Socratic',
    criteria: 'Hoàn thành trọn vẹn bài toán lời văn nhiều bước không bỏ cuộc.',
    category: 'Bền bỉ',
  },
  {
    id: 'badge-decimal-master',
    title: 'Bậc thầy Số thập phân',
    criteria: 'Đạt từ 90% trở lên mạch Số và phép tính Lớp 5.',
    category: 'Số học Lớp 5',
  },
];

export function getStrandInfo(id: StrandId): StrandInfo {
  return STRANDS.find((s) => s.id === id) || STRANDS[0];
}

export function getTopicById(id: string): CurriculumNode {
  return GRADE5_CURRICULUM.find((t) => t.id === id) || GRADE5_CURRICULUM[4];
}
