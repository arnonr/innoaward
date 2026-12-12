export interface PrizeBreakdownItem {
  tier: 'GRAND_WINNER' | 'RUNNER_UP_1' | 'RUNNER_UP_2' | 'HONORABLE_MENTION';
  labelTh: string;
  count: number;
  amountEach: number;
  totalAmount: number;
  honorTextTh: string;
}

export interface YearLevelSeedSpec {
  code: string;
  nameTh: string;
  nameEn: string;
  eligibleTh: string;
  eligibleEn: string;
  trophyTitleTh: string;
  trophyShortTh: string;
  isRoyalTrophy: boolean;
  totalPrizeAmount: number;
  requiresPrototype: boolean;
  prototypeRuleTh: string;
  orderIndex: number;
  prizeBreakdown: PrizeBreakdownItem[];
}

export interface SharedCriterionItem {
  key: string;
  titleTh: string;
  detailTh: string;
  badgeTh?: string;
}

export interface SharedCriteriaConfig {
  headlineTh: string;
  summaryTh: string;
  eligibilitySummaryTh: string;
  admissionRules: SharedCriterionItem[];
}

export interface CategorySubTopicItem {
  title: string;
  detail: string;
}

export interface CategoryExtraCriterionItem {
  title: string;
  detail: string;
}

export interface CategorySeedSpec {
  code: string;
  nameTh: string;
  nameEn: string;
  descriptionTh: string;
  descriptionEn: string;
  icon: string;
  color: string;
  bgImage: string;
  orderIndex: number;
  summaryTh?: string;
  subTopics?: CategorySubTopicItem[];
  exampleWorks?: string[];
  overlapHintTh?: string;
  extraCriteria?: CategoryExtraCriterionItem[];
}

export interface Category2570SeedSpec extends CategorySeedSpec {
  summaryTh: string;
  subTopics: CategorySubTopicItem[];
  exampleWorks: string[];
  overlapHintTh: string;
  extraCriteria: CategoryExtraCriterionItem[];
}

export const PROTOTYPE_RULE_TH =
  'ต้องมีชิ้นงานต้นแบบ (Prototype) เป็นขั้นต่ำ ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)';

export const DEFAULT_SHARED_CRITERIA_2570: SharedCriteriaConfig = {
  headlineTh: 'เปิดรับสมัครทุกประเภทการแข่งขันในทุกหมวดนวัตกรรม',
  summaryTh:
    'ผู้สมัครทั้ง 3 ประเภท (บุคคลทั่วไป, อุดมศึกษา และต่ำกว่าอุดมศึกษา) สามารถส่งผลงานเข้าประกวดได้ในทุกหมวดหมู่ โดยมีคุณสมบัติและเกณฑ์การรับสมัครกลางร่วมกันดังนี้',
  eligibilitySummaryTh:
    'ส่งได้ทั้งแบบเดี่ยวหรือทีม (3–5 คน) ครบทั้ง 3 ประเภท: บุคคลทั่วไป, อุดมศึกษา และต่ำกว่าอุดมศึกษา (มัธยมศึกษา/ปวช./ปวส. ต้องมีอาจารย์ที่ปรึกษารับรองอย่างน้อย 1 ท่าน)',
  admissionRules: [
    {
      key: 'prototype_baseline',
      badgeTh: 'บังคับ',
      titleTh: 'ระดับความพร้อมของผลงาน (Prototype)',
      detailTh: PROTOTYPE_RULE_TH,
    },
    {
      key: 'submission_deliverables',
      badgeTh: 'เอกสารที่ต้องส่ง',
      titleTh: 'เอกสารและสื่อประกอบการสมัคร',
      detailTh:
        'เอกสารข้อเสนอโครงการ (Proposal PDF ไม่เกิน 10 หน้า A4), ภาพถ่ายชิ้นงานต้นแบบ และคลิปวิดีโอสาธิตการทำงานความยาว 2–3 นาที',
    },
    {
      key: 'ip_ownership',
      badgeTh: 'ทรัพย์สินทางปัญญา',
      titleTh: 'สิทธิ์ในทรัพย์สินทางปัญญา (IP)',
      detailTh:
        'ผลงานต้องเป็นลิขสิทธิ์ของผู้สมัครเอง ไม่คัดลอกหรือละเมิดทรัพย์สินทางปัญญา สิทธิบัตร หรือสิทธิของผู้อื่น',
    },
    {
      key: 'prior_awards',
      badgeTh: 'สถานะรางวัล',
      titleTh: 'สถานะรางวัลเดิม',
      detailTh:
        'ผลงานต้องไม่เคยได้รับรางวัลชนะเลิศระดับชาติหรือนานาชาติที่ติดสัญญาเงื่อนไขผูกพันห้ามเผยแพร่',
    },
    {
      key: 'academic_publication',
      badgeTh: 'การเผยแพร่',
      titleTh: 'การเผยแพร่เพื่อการศึกษา',
      detailTh:
        'ยินยอมให้ผู้จัดงานเผยแพร่ภาพถ่าย วิดีโอ และบทคัดย่อ เพื่อประโยชน์ทางวิชาการและส่งเสริมนวัตกรรม',
    },
  ],
};

export const ROYAL_TROPHY_TITLE_TH =
  'ถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี';
export const ROYAL_TROPHY_SHORT_TH = 'ถ้วยพระราชทานฯ';
export const HONORARY_TROPHY_TITLE_TH = 'ถ้วยรางวัลเกียรติยศ';
export const HONORARY_TROPHY_SHORT_TH = 'ถ้วยรางวัลเกียรติยศ';
export const KMUTNB_TROPHY_TITLE_TH = 'ถ้วยรางวัล มจพ.';
export const KMUTNB_TROPHY_SHORT_TH = 'ถ้วยรางวัล มจพ.';

function createStandardPrizeBreakdown(
  amounts: [number, number, number, number],
  championTrophyShortTh: string
): PrizeBreakdownItem[] {
  const [grand, firstRunnerUp, secondRunnerUp, honorableEach] = amounts;
  return [
    {
      tier: 'GRAND_WINNER',
      labelTh: 'ชนะเลิศ',
      count: 1,
      amountEach: grand,
      totalAmount: grand,
      honorTextTh: `${championTrophyShortTh} + เกียรติบัตร`,
    },
    {
      tier: 'RUNNER_UP_1',
      labelTh: 'รองชนะเลิศอันดับ 1',
      count: 1,
      amountEach: firstRunnerUp,
      totalAmount: firstRunnerUp,
      honorTextTh: 'เกียรติบัตร',
    },
    {
      tier: 'RUNNER_UP_2',
      labelTh: 'รองชนะเลิศอันดับ 2',
      count: 1,
      amountEach: secondRunnerUp,
      totalAmount: secondRunnerUp,
      honorTextTh: 'เกียรติบัตร',
    },
    {
      tier: 'HONORABLE_MENTION',
      labelTh: 'ชมเชย',
      count: 3,
      amountEach: honorableEach,
      totalAmount: honorableEach * 3,
      honorTextTh: 'เกียรติบัตร',
    },
  ];
}

export const LEVELS_2570_DEFAULTS: YearLevelSeedSpec[] = [
  {
    code: 'general_public',
    nameTh: 'บุคคลทั่วไป',
    nameEn: 'General Public',
    eligibleTh:
      'อาจารย์, นักวิจัย, ผู้ประกอบการ, วิสาหกิจเริ่มต้น (Startup) และประชาชนทั่วไป (ส่งเดี่ยวหรือทีม 3–5 คน)',
    eligibleEn:
      'Faculty members, researchers, entrepreneurs, startups, and general public (individual or 3–5 members)',
    trophyTitleTh: ROYAL_TROPHY_TITLE_TH,
    trophyShortTh: ROYAL_TROPHY_SHORT_TH,
    isRoyalTrophy: true,
    totalPrizeAmount: 105000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH,
    orderIndex: 1,
    prizeBreakdown: createStandardPrizeBreakdown([40000, 30000, 20000, 5000], ROYAL_TROPHY_SHORT_TH),
  },
  {
    code: 'higher_education',
    nameTh: 'อุดมศึกษา',
    nameEn: 'Higher Education',
    eligibleTh:
      'นิสิต นักศึกษาระดับปริญญาตรี ปริญญาโท และปริญญาเอก ทุกสถาบัน (ส่งเดี่ยวหรือทีม 3–5 คน)',
    eligibleEn:
      'Undergraduate, master’s, and doctoral students from all institutions (individual or 3–5 members)',
    trophyTitleTh: KMUTNB_TROPHY_TITLE_TH,
    trophyShortTh: KMUTNB_TROPHY_SHORT_TH,
    isRoyalTrophy: false,
    totalPrizeAmount: 75000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH,
    orderIndex: 2,
    prizeBreakdown: createStandardPrizeBreakdown([30000, 20000, 10000, 5000], KMUTNB_TROPHY_SHORT_TH),
  },
  {
    code: 'below_higher',
    nameTh: 'ต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา)',
    nameEn: 'Below Higher Education (Secondary / Vocational)',
    eligibleTh:
      'นักเรียนระดับมัธยมศึกษา และนักเรียน/นักศึกษาสายอาชีวศึกษา (ปวช. / ปวส. หรือเทียบเท่า) ต้องมีอาจารย์ที่ปรึกษารับรองอย่างน้อย 1 ท่าน',
    eligibleEn:
      'Secondary school and vocational students (Voc. Cert. / High Voc. Cert. or equivalent) with at least 1 certifying advisor',
    trophyTitleTh: KMUTNB_TROPHY_TITLE_TH,
    trophyShortTh: KMUTNB_TROPHY_SHORT_TH,
    isRoyalTrophy: false,
    totalPrizeAmount: 75000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH,
    orderIndex: 3,
    prizeBreakdown: createStandardPrizeBreakdown([30000, 20000, 10000, 5000], KMUTNB_TROPHY_SHORT_TH),
  },
];

export const LEVELS_2569_DEFAULTS: YearLevelSeedSpec[] = [
  {
    code: 'higher_and_above',
    nameTh: 'ระดับอุดมศึกษาและบุคคลทั่วไป',
    nameEn: 'Higher Education & General Public',
    eligibleTh:
      'นิสิต นักศึกษา (ป.ตรี-โท-เอก), อาจารย์, นักวิจัย, ผู้ประกอบการ และประชาชนทั่วไป',
    eligibleEn:
      'Undergraduate, graduate students, researchers, startups, and general public',
    trophyTitleTh: ROYAL_TROPHY_TITLE_TH,
    trophyShortTh: ROYAL_TROPHY_SHORT_TH,
    isRoyalTrophy: true,
    totalPrizeAmount: 105000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH,
    orderIndex: 1,
    prizeBreakdown: createStandardPrizeBreakdown([40000, 30000, 20000, 5000], ROYAL_TROPHY_SHORT_TH),
  },
  {
    code: 'below_higher',
    nameTh: 'ระดับต่ำกว่าอุดมศึกษา',
    nameEn: 'Below Higher Education',
    eligibleTh: 'นักเรียนระดับมัธยมศึกษา, ปวช., ปวส. หรือเทียบเท่า',
    eligibleEn:
      'High school and vocational students (Voc. Cert. / High Voc. Cert. or equivalent)',
    trophyTitleTh: ROYAL_TROPHY_TITLE_TH,
    trophyShortTh: ROYAL_TROPHY_SHORT_TH,
    isRoyalTrophy: true,
    totalPrizeAmount: 75000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH,
    orderIndex: 2,
    prizeBreakdown: createStandardPrizeBreakdown([30000, 20000, 10000, 5000], ROYAL_TROPHY_SHORT_TH),
  },
];

export const CATEGORIES_2570_DEFAULTS: Category2570SeedSpec[] = [
  {
    code: 'agri_food',
    nameTh: 'ด้านการเกษตรและอุตสาหกรรมอาหาร',
    nameEn: 'Agriculture & Food Industry',
    summaryTh:
      'นวัตกรรมการเกษตรอัจฉริยะ พืช ประมง ปศุสัตว์ แมลงเศรษฐกิจ การแปรรูปอาหาร อาหารฟังก์ชัน และการเพิ่มมูลค่าวัสดุเหลือทิ้งทางการเกษตร',
    descriptionTh:
      'เป็นผลงานนวัตกรรมที่ออกแบบและพัฒนาเพื่อการใช้ประโยชน์ต่อการผลิตผลทางการเกษตร พืช ประมง ปศุสัตว์ ป่าไม้ แมลงเศรษฐกิจ สาหร่าย เทคโนโลยีการเกษตร เกษตรอัจฉริยะ การอนุรักษ์ดิน น้ำ และสิ่งแวดล้อมในระบบนิเวศเกษตร วิศวกรรมและเครื่องจักรกลการเกษตร ธุรกิจการเกษตร อุตสาหกรรมเกษตร เทคโนโลยีในกระบวนการผลิตแปรรูปอาหาร อาหารฟังก์ชัน (Functional Foods) บรรจุภัณฑ์ และจัดจำหน่ายไปยังผู้บริโภค ตลอดจนการใช้ประโยชน์จากผลพลอยได้ทางการเกษตร กากของเหลือหรือวัสดุเหลือทิ้งจากภาคการเกษตร และอื่น ๆ ที่เกี่ยวข้อง',
    descriptionEn:
      'Innovations in crop, fishery, livestock, forestry, economic insects, algae, smart agriculture, agricultural machinery, food processing, functional foods, packaging, and agricultural by-product valorization.',
    subTopics: [
      {
        title: 'เกษตรอัจฉริยะและผลิตผลชีวภาพเศรษฐกิจ (Smart Agriculture & Bio-Production)',
        detail:
          'พืช ประมง ปศุสัตว์ ป่าไม้ แมลงเศรษฐกิจ สาหร่าย เทคโนโลยีการเกษตร เกษตรอัจฉริยะ และการอนุรักษ์ดิน น้ำ และสิ่งแวดล้อมในระบบนิเวศเกษตร',
      },
      {
        title: 'วิศวกรรมเกษตร การแปรรูป และอาหารฟังก์ชัน (Agri-Machinery & Functional Foods)',
        detail:
          'วิศวกรรมและเครื่องจักรกลการเกษตร ธุรกิจและอุตสาหกรรมเกษตร กระบวนการผลิตแปรรูปอาหาร อาหารฟังก์ชัน (Functional Foods) บรรจุภัณฑ์ และการจัดจำหน่าย',
      },
      {
        title: 'การเพิ่มมูลค่าผลพลอยได้และวัสดุเหลือทิ้งภาคเกษตร (Agri-Byproduct Valorization)',
        detail:
          'การใช้ประโยชน์จากผลพลอยได้ทางการเกษตร กากของเหลือ หรือวัสดุเหลือทิ้งจากภาคการเกษตรเพื่อสร้างมูลค่าเพิ่มอย่างยั่งยืน',
      },
    ],
    exampleWorks: [
      'ระบบโรงเรือนอัจฉริยะควบคุมน้ำ-ปุ๋ยอัตโนมัติ',
      'อาหารฟังก์ชันหรือโปรตีนทางเลือกจากแมลงเศรษฐกิจ/พืชท้องถิ่น',
      'เครื่องจักรกลเกษตรขนาดเล็กสำหรับเพาะปลูกหรือแปรรูปผลผลิต',
      'บรรจุภัณฑ์ยืดอายุผักผลไม้และอาหารพร้อมบริโภค',
      'การแปรรูปเปลือกหรือกากเหลือทิ้งเกษตรเป็นผลิตภัณฑ์มูลค่าเพิ่ม',
    ],
    overlapHintTh:
      'หากผลงานใช้ AI/IoT หรือหุ่นยนต์เพื่อแก้ปัญหาการปลูก เลี้ยง หรือแปรรูปอาหารโดยตรง ให้ส่งหมวดนี้ (แต่หากเน้นตัวอัลกอริทึมหรือฮาร์ดแวร์อุตสาหกรรมทั่วไป ให้ส่งหมวดวิศวกรรมฯ และ AI)',
    extraCriteria: [],
    icon: 'Leaf',
    color: '#16A34A',
    bgImage: '/domain-food.jpg',
    orderIndex: 1,
  },
  {
    code: 'health_medtech',
    nameTh: 'ด้านการสาธารณสุข สุขภาพ และเทคโนโลยีทางการแพทย์',
    nameEn: 'Public Health, Healthcare & Medical Technology',
    summaryTh:
      'นวัตกรรมส่งเสริมสุขภาพ การป้องกัน วินิจฉัย และบำบัดโรค อุปกรณ์การแพทย์ กายภาพบำบัด สมุนไพร Healthtech, Medtech และ Smart Healthcare',
    descriptionTh:
      'เป็นผลงานนวัตกรรมที่ออกแบบและพัฒนาเพื่อการใช้ประโยชน์ด้านส่งเสริมสุขภาพ ป้องกัน ดูแล รักษา บำบัดโรค ตรวจสอบและวินิจฉัยโรค อุปกรณ์ทางการแพทย์ อุปกรณ์กายภาพบำบัด สมุนไพร เทคโนโลยีสุขภาพ (Healthtech) เทคโนโลยีการแพทย์ (Medtech) เครื่องสำอาง ผลิตภัณฑ์สุขภาพ ผลิตภัณฑ์จากธรรมชาติ (Natural Products) ผลิตภัณฑ์เสริมอาหาร (Supplementary Products) การดูแลสุขภาพอย่างชาญฉลาด (Smart Healthcare) และการสร้างเสริมสุขภาพและคุณภาพชีวิตของผู้ป่วยและประชากร และอื่น ๆ ที่เกี่ยวข้อง',
    descriptionEn:
      'Innovations for health promotion, disease prevention, diagnostics, medical and rehabilitation devices, herbal and natural products, Healthtech, Medtech, and Smart Healthcare.',
    subTopics: [
      {
        title: 'อุปกรณ์การแพทย์ การวินิจฉัย และกายภาพบำบัด (Medtech, Diagnostics & Rehab)',
        detail:
          'นวัตกรรมตรวจสอบและวินิจฉัยโรค การป้องกัน ดูแล รักษา บำบัดโรค อุปกรณ์ทางการแพทย์ และอุปกรณ์กายภาพบำบัดเพื่อฟื้นฟูผู้ป่วย',
      },
      {
        title: 'เทคโนโลยีสุขภาพและระบบดูแลสุขภาพอัจฉริยะ (Healthtech & Smart Healthcare)',
        detail:
          'เทคโนโลยีสุขภาพ (Healthtech) เทคโนโลยีการแพทย์ (Medtech) การดูแลสุขภาพอย่างชาญฉลาด (Smart Healthcare) และการยกระดับคุณภาพชีวิตของผู้ป่วยและประชากร',
      },
      {
        title: 'สมุนไพร ผลิตภัณฑ์ธรรมชาติ และผลิตภัณฑ์สุขภาพ (Natural & Health Products)',
        detail:
          'สมุนไพร เครื่องสำอาง ผลิตภัณฑ์สุขภาพ ผลิตภัณฑ์จากธรรมชาติ (Natural Products) และผลิตภัณฑ์เสริมอาหาร (Supplementary Products)',
      },
    ],
    exampleWorks: [
      'อุปกรณ์ตรวจคัดกรองโรคเบื้องต้นหรือชุดทดสอบวินิจฉัย',
      'เครื่องช่วยกายภาพบำบัดหรืออุปกรณ์ช่วยผู้สูงอายุและผู้พิการ',
      'ระบบ AI คัดกรองภาพถ่ายทางการแพทย์หรือติดตามสัญญาณชีพผู้ป่วย',
      'ผลิตภัณฑ์สมุนไพร เวชสำอาง หรืออาหารเสริมที่มีผลทดสอบประสิทธิภาพ',
    ],
    overlapHintTh:
      'หากผลงานเป็นซอฟต์แวร์ AI, แอปพลิเคชัน หรืออุปกรณ์ IoT ที่มีเป้าหมายหลักเพื่อดูแลสุขภาพ วินิจฉัย หรือฟื้นฟูผู้ป่วย ให้ส่งหมวดนี้',
    extraCriteria: [],
    icon: 'Activity',
    color: '#E11D48',
    bgImage: '/domain-medical.jpg',
    orderIndex: 2,
  },
  {
    code: 'engineering_ai',
    nameTh: 'ด้านวิศวกรรมศาสตร์ เทคโนโลยีปัญญาประดิษฐ์และอุปกรณ์อัจฉริยะ',
    nameEn: 'Engineering, AI & Smart Devices',
    summaryTh:
      'นวัตกรรมวิศวกรรมและอุตสาหกรรมทั้ง Software และ Hardware หุ่นยนต์ ระบบราง IoT, Automation, Big Data, Machine Learning และระบบอัจฉริยะ',
    descriptionTh:
      'เป็นผลงานนวัตกรรมที่ออกแบบและพัฒนาเพื่อการใช้ประโยชน์ด้านวิศวกรรมศาสตร์ วิทยาศาสตร์ และอุตสาหกรรม เป็นผลงานทั้งประเภท Software และ Hardware การออกแบบและปรับปรุงกระบวนการผลิตและสภาวะแวดล้อม เช่น เทคโนโลยีหุ่นยนต์ (Robotics) เทคโนโลยีระบบราง เทคโนโลยีด้านการเงิน (Fintech) ธุรกิจพาณิชย์อิเล็กทรอนิกส์ (e-Commerce) อุปกรณ์เชื่อมต่อผ่านระบบอินเทอร์เน็ต (IoT) เทคโนโลยีการศึกษา (Edtech) Big Data ระบบอัตโนมัติ (Automation) Machine Learning ระบบควบคุมและเครื่องมือวัด (Control System and Instrument) ระบบเทคโนโลยีเสมือนจริง (Virtual Reality) และอื่น ๆ ที่เกี่ยวข้อง',
    descriptionEn:
      'Software and hardware innovations in engineering, science, industry, Robotics, rail technology, Fintech, e-Commerce, IoT, Edtech, Big Data, Automation, Machine Learning, control systems, and Virtual Reality.',
    subTopics: [
      {
        title: 'หุ่นยนต์ ระบบอัตโนมัติ และวิศวกรรมระบบราง (Robotics, Automation & Rail Tech)',
        detail:
          'เทคโนโลยีหุ่นยนต์ (Robotics) ระบบอัตโนมัติ (Automation) ระบบควบคุมและเครื่องมือวัด (Control System and Instrument) เทคโนโลยีระบบราง และกระบวนการผลิตอุตสาหกรรม',
      },
      {
        title: 'ปัญญาประดิษฐ์ ข้อมูลขนาดใหญ่ และอุปกรณ์อัจฉริยะ (AI, Machine Learning & IoT)',
        detail:
          'Machine Learning, Big Data และอุปกรณ์เชื่อมต่อผ่านระบบอินเทอร์เน็ต (IoT) ทั้งประเภท Software และ Hardware เพื่อการวิเคราะห์และควบคุมอัจฉริยะ',
      },
      {
        title: 'แพลตฟอร์มดิจิทัลและเทคโนโลยีเสมือนจริง (Fintech, Edtech, e-Commerce & VR)',
        detail:
          'เทคโนโลยีด้านการเงิน (Fintech) ธุรกิจพาณิชย์อิเล็กทรอนิกส์ (e-Commerce) เทคโนโลยีการศึกษา (Edtech) และระบบเทคโนโลยีเสมือนจริง (Virtual Reality)',
      },
    ],
    exampleWorks: [
      'หุ่นยนต์อุตสาหกรรมหรือหุ่นยนต์บริการอัตโนมัติ',
      'ระบบตรวจสอบคุณภาพสินค้าด้วย Computer Vision / Machine Learning',
      'อุปกรณ์ IoT และระบบควบคุมเครื่องจักรหรือระบบราง',
      'แพลตฟอร์ม Fintech / Edtech / e-Commerce / VR ที่มีต้นแบบใช้งานได้จริง',
    ],
    overlapHintTh:
      'เหมาะกับผลงานที่จุดเด่นหลักอยู่ที่ตัววิศวกรรม ซอฟต์แวร์ อัลกอริทึม หรือระบบอัตโนมัติ (หากประยุกต์เฉพาะทางเกษตร การแพทย์ หรือพลังงาน/สิ่งแวดล้อมเป็นหลัก ให้พิจารณาหมวดเฉพาะด้านนั้นก่อน)',
    extraCriteria: [],
    icon: 'Cpu',
    color: '#06B6D4',
    bgImage: '/domain-engineering.jpg',
    orderIndex: 3,
  },
  {
    code: 'energy_env_material_bcg',
    nameTh: 'ด้านพลังงาน สิ่งแวดล้อม เทคโนโลยีวัสดุ และ BCG Economy Model',
    nameEn: 'Energy, Environment, Materials & BCG Economy',
    summaryTh:
      'นวัตกรรมพลังงานสะอาด ยานยนต์ไฟฟ้า แบตเตอรี่ การจัดการขยะ มลพิษและน้ำเสีย เทคโนโลยีวัสดุ และเศรษฐกิจชีวภาพ-หมุนเวียน-สีเขียว (BCG)',
    descriptionTh:
      'เป็นผลงานนวัตกรรมที่ออกแบบและพัฒนาเพื่อการใช้ประโยชน์ด้านพลังงานและสิ่งแวดล้อม การแก้ไข ฟื้นฟู บำรุงรักษา ปรับปรุงคุณภาพ ตรวจวิเคราะห์ทางพลังงานและสิ่งแวดล้อม การอนุรักษ์พลังงาน นวัตกรรมเพื่อการประหยัดพลังงาน พลังงานรูปแบบใหม่ เทคโนโลยียานยนต์ไฟฟ้า เทคโนโลยีแบตเตอรี่และวัสดุพลังงาน การพัฒนาระบบพลังงานทางเลือก เช่น การผลิตพลังงานจากธรรมชาติ โซล่าเซลล์ พลังงานจากขยะ เป็นต้น เทคโนโลยีเพื่อสิ่งแวดล้อม เช่น การจัดการขยะ มลพิษทางอากาศ และน้ำเสีย เป็นต้น เซ็นเซอร์ทางสิ่งแวดล้อมและพลังงาน เทคโนโลยีแบตเตอรี่และวัสดุพลังงาน เทคโนโลยีวัสดุ รวมถึงการพัฒนาเศรษฐกิจที่คำนึงถึงความยั่งยืนของทรัพยากรและสิ่งแวดล้อม (BCG Economy Model) ทั้งเศรษฐกิจชีวภาพ (Bio Economy) เศรษฐกิจหมุนเวียน (Circular Economy) และเศรษฐกิจสีเขียว (Green Economy) และอื่น ๆ ที่เกี่ยวข้อง',
    descriptionEn:
      'Innovations in clean energy, EVs, batteries and energy materials, waste/air/water management, environmental sensors, advanced materials, and BCG Economy Model (Bio, Circular, and Green Economy).',
    subTopics: [
      {
        title: 'พลังงานทางเลือก ยานยนต์ไฟฟ้า และการอนุรักษ์พลังงาน (Clean Energy & EV)',
        detail:
          'โซล่าเซลล์ พลังงานจากขยะ พลังงานรูปแบบใหม่ นวัตกรรมเพื่อการประหยัดพลังงาน เทคโนโลยียานยนต์ไฟฟ้า และการตรวจวิเคราะห์ทางพลังงาน',
      },
      {
        title: 'เทคโนโลยีวัสดุและวัสดุกักเก็บพลังงาน (Advanced & Energy Materials)',
        detail:
          'เทคโนโลยีแบตเตอรี่และวัสดุพลังงาน เทคโนโลยีวัสดุวิศวกรรมสมรรถนะสูง และวัสดุทางเลือกที่เป็นมิตรต่อสิ่งแวดล้อม',
      },
      {
        title: 'สิ่งแวดล้อมและโมเดลเศรษฐกิจความยั่งยืน (Environment & BCG Economy Model)',
        detail:
          'การจัดการขยะ มลพิษทางอากาศ น้ำเสีย เซ็นเซอร์ทางสิ่งแวดล้อม และการพัฒนา BCG Economy Model (Bio Economy, Circular Economy และ Green Economy)',
      },
    ],
    exampleWorks: [
      'ระบบโซล่าเซลล์ พลังงานทางเลือก หรืออุปกรณ์ประหยัดพลังงาน',
      'แบตเตอรี่และชิ้นส่วนเทคโนโลยียานยนต์ไฟฟ้า (EV)',
      'ระบบบำบัดน้ำเสีย ดักจับฝุ่น PM2.5 หรือแปรรูปขยะเป็นพลังงาน',
      'วัสดุวิศวกรรม จีโอโพลิเมอร์ หรือพลาสติกชีวภาพจากของเหลือทิ้งตามแนวทาง BCG',
    ],
    overlapHintTh:
      'หากผลงานเน้นการพัฒนาสูตรวัสดุใหม่ การจัดการขยะ/มลพิษ การลดคาร์บอน หรือพลังงานสะอาด ให้ส่งหมวดนี้ (หากเป็นการนำวัสดุเหลือทิ้งเกษตรมาทำอาหาร/เกษตร ให้ส่งหมวดเกษตรและอาหาร)',
    extraCriteria: [],
    icon: 'Zap',
    color: '#059669',
    bgImage: '/domain-energy.jpg',
    orderIndex: 4,
  },
  {
    code: 'quality_of_life_soft_power',
    nameTh: 'ด้านคุณภาพชีวิต และ Soft Power',
    nameEn: 'Quality of Life & Soft Power',
    summaryTh:
      'นวัตกรรมการออกแบบ ความคิดสร้างสรรค์ ศิลปะ วัฒนธรรม ภูมิปัญญาท้องถิ่น สื่อมัลติมีเดีย Traveltech และอุตสาหกรรมสร้างสรรค์ 11 สาขาเพื่อพัฒนา Soft Power',
    descriptionTh:
      'เป็นผลงานนวัตกรรมที่ออกแบบและพัฒนาเพื่อการใช้ประโยชน์และการสร้างมูลค่าจากการออกแบบ ความคิดสร้างสรรค์ ศิลปะ วัฒนธรรม และภูมิปัญญาท้องถิ่น เช่น การออกแบบสถาปัตยกรรม ออกแบบภายใน การออกแบบผลิตภัณฑ์หรือบรรจุภัณฑ์ การออกแบบเครื่องแต่งกาย ออกแบบเครื่องประดับ สื่อมัลติมีเดีย สื่อการเรียนการสอนและสื่อการเรียนรู้ การออกแบบศิลปะ การแสดง และงานศิลป์อื่น ๆ ธุรกิจไลฟ์สไตล์ (Lifestyle Business) เทคโนโลยีการท่องเที่ยว (Traveltech) รูปแบบการท่องเที่ยว การเพิ่มประสิทธิภาพการบริการ (Service Enhancing) โดยเฉพาะผลงานที่ทำให้เกิดผลผลิตที่เป็นนวัตกรรมที่เกี่ยวข้องกับอุตสาหกรรมสร้างสรรค์ 11 สาขา (อาหาร กีฬา งานเทศกาล ท่องเที่ยว ดนตรี หนังสือ ภาพยนตร์ เกม ศิลปะ การออกแบบ และแฟชั่น) ซึ่งจะนำไปสู่การพัฒนา Soft Power',
    descriptionEn:
      'Value-creating innovations from design, creativity, arts, culture, local wisdom, architecture, product/fashion design, multimedia, Traveltech, service enhancement, and the 11 creative industries driving Soft Power.',
    subTopics: [
      {
        title: 'นวัตกรรมการออกแบบและภูมิปัญญาสร้างสรรค์ (Creative Design & Cultural Craft)',
        detail:
          'การออกแบบสถาปัตยกรรม ออกแบบภายใน ผลิตภัณฑ์ บรรจุภัณฑ์ เครื่องแต่งกาย เครื่องประดับ และการต่อยอดศิลปะ วัฒนธรรม และภูมิปัญญาท้องถิ่น',
      },
      {
        title: 'สื่อมัลติมีเดีย การเรียนรู้ และเทคโนโลยีบริการ (Multimedia, Learning & Traveltech)',
        detail:
          'สื่อมัลติมีเดีย สื่อการเรียนรู้ ธุรกิจไลฟ์สไตล์ (Lifestyle Business) เทคโนโลยีการท่องเที่ยว (Traveltech) และการเพิ่มประสิทธิภาพการบริการ (Service Enhancing)',
      },
      {
        title: 'อุตสาหกรรมสร้างสรรค์ 11 สาขาเพื่อ Soft Power (11 Creative Industries & Soft Power)',
        detail:
          'นวัตกรรมที่สร้างมูลค่าในอุตสาหกรรมสร้างสรรค์ 11 สาขา ได้แก่ อาหาร กีฬา งานเทศกาล ท่องเที่ยว ดนตรี หนังสือ ภาพยนตร์ เกม ศิลปะ การออกแบบ และแฟชั่น',
      },
    ],
    exampleWorks: [
      'ผลิตภัณฑ์ออกแบบเชิงสร้างสรรค์ แฟชั่น หรือบรรจุภัณฑ์ต่อยอดภูมิปัญญาท้องถิ่น',
      'เกม แอนิเมชัน สื่อมัลติมีเดีย หรือสื่อการเรียนรู้เชิงสร้างสรรค์',
      'แพลตฟอร์ม Traveltech หรือนวัตกรรมยกระดับประสบการณ์ท่องเที่ยวและบริการ',
      'งานออกแบบสถาปัตยกรรมหรือพื้นที่เพื่อคุณภาพชีวิตชุมชน',
    ],
    overlapHintTh:
      'เหมาะกับผลงานที่สร้างมูลค่าจากความคิดสร้างสรรค์ การออกแบบ วัฒนธรรม การบริการ หรืออุตสาหกรรมสร้างสรรค์ 11 สาขา (อาหาร กีฬา เทศกาล ท่องเที่ยว ดนตรี หนังสือ ภาพยนตร์ เกม ศิลปะ การออกแบบ และแฟชั่น)',
    extraCriteria: [],
    icon: 'Sparkles',
    color: '#D97706',
    bgImage: '/domain-softpower.jpg',
    orderIndex: 5,
  },
];

export const CATEGORIES_2569_LEGACY: CategorySeedSpec[] = [
  {
    code: 'energy_environment',
    nameTh: 'Energy & Environment (พลังงานและสิ่งแวดล้อม)',
    nameEn: 'Energy & Environment',
    descriptionTh:
      'นวัตกรรมด้านพลังงานทดแทน การจัดการสิ่งแวดล้อม เทคโนโลยีสีเขียว และการลดการปล่อยคาร์บอน',
    descriptionEn:
      'Renewable energy, environmental management, green technology, and carbon reduction innovations.',
    icon: 'Zap',
    color: '#059669',
    bgImage: '/domain-energy.jpg',
    orderIndex: 1,
  },
  {
    code: 'food_agriculture',
    nameTh: 'Food & Agriculture (เกษตรและอาหารแปรรูป)',
    nameEn: 'Food & Agriculture',
    descriptionTh:
      'นวัตกรรมเกษตรอัจฉริยะ (AgriTech) อาหารแห่งอนาคต การแปรรูปผลิตผล และความมั่นคงทางอาหาร',
    descriptionEn:
      'Smart agricultural technology (AgriTech), future food, food processing, and food security.',
    icon: 'Leaf',
    color: '#16A34A',
    bgImage: '/domain-food.jpg',
    orderIndex: 2,
  },
  {
    code: 'social_economy',
    nameTh: 'Social & Economy (เศรษฐกิจและสังคมดิจิทัล)',
    nameEn: 'Social & Economy',
    descriptionTh:
      'นวัตกรรมเพื่อการพัฒนาสังคม เศรษฐกิจดิจิทัล เทคโนโลยีการศึกษา และการยกระดับคุณภาพชีวิตชุมชน',
    descriptionEn:
      'Digital economy, educational technology, social development, and community quality of life enhancement.',
    icon: 'Users',
    color: '#06B6D4',
    bgImage: '/domain-social.jpg',
    orderIndex: 3,
  },
  {
    code: 'medical_device',
    nameTh: 'Medical Device (เครื่องมือแพทย์และสาธารณสุข)',
    nameEn: 'Medical Device',
    descriptionTh:
      'อุปกรณ์และเครื่องมือทางการแพทย์ เทคโนโลยีสุขภาพ (HealthTech) ชีวการแพทย์ และอุปกรณ์ช่วยดูแลสุขภาพ',
    descriptionEn:
      'Medical devices, healthcare technology (HealthTech), biomedical engineering, and assistive health tools.',
    icon: 'Activity',
    color: '#E11D48',
    bgImage: '/domain-medical.jpg',
    orderIndex: 4,
  },
  {
    code: 'material',
    nameTh: 'Material (วัสดุศาสตร์และเทคโนโลยีก้าวหน้า)',
    nameEn: 'Material',
    descriptionTh:
      'นวัตกรรมด้านวัสดุศาสตร์ คอมโพสิต โพลีเมอร์ สารเคลือบผิว นาโนเทคโนโลยี และวัสดุก้าวหน้า',
    descriptionEn:
      'Materials science, composites, polymers, functional coatings, nanotechnology, and advanced materials.',
    icon: 'Box',
    color: '#D97706',
    bgImage: '/domain-material.jpg',
    orderIndex: 5,
  },
];

export function formatLevelPrizeSummaryLine(level: {
  prizeBreakdown?: unknown;
  trophyShortTh?: string;
  totalPrizeAmount?: number;
}): string {
  const trophy =
    (typeof level.trophyShortTh === 'string' && level.trophyShortTh.trim()) ||
    KMUTNB_TROPHY_SHORT_TH;
  const rawItems = Array.isArray(level.prizeBreakdown)
    ? level.prizeBreakdown.filter(
        (raw): raw is Partial<PrizeBreakdownItem> =>
          Boolean(raw && typeof raw === 'object' && !Array.isArray(raw))
      )
    : [];

  if (rawItems.length > 0) {
    return rawItems
      .map((item) => {
        const labelTh =
          (typeof item.labelTh === 'string' && item.labelTh.trim()) || 'รางวัล';
        const count = Number(item.count) > 0 ? Number(item.count) : 1;
        const amountEach = Number(item.amountEach) >= 0 ? Number(item.amountEach) : 0;
        const totalAmount =
          Number(item.totalAmount) > 0 ? Number(item.totalAmount) : count * amountEach;
        const defaultHonor =
          item.tier === 'GRAND_WINNER' ? `${trophy} + เกียรติบัตร` : 'เกียรติบัตร';
        const honorTextTh =
          (typeof item.honorTextTh === 'string' && item.honorTextTh.trim()) || defaultHonor;

        if (count > 1) {
          return `${labelTh} (${count} รางวัล) รางวัลละ ${amountEach.toLocaleString('en-US')} บาท (รวม ${totalAmount.toLocaleString('en-US')} บาท) + ${honorTextTh}`;
        }
        return `${labelTh} (${count} รางวัล) ${amountEach.toLocaleString('en-US')} บาท + ${honorTextTh}`;
      })
      .join(' | ');
  }

  if (typeof level.totalPrizeAmount === 'number' && level.totalPrizeAmount > 0) {
    return `ชนะเลิศ ${trophy} พร้อมเกียรติบัตร และเงินรางวัลรวม ${level.totalPrizeAmount.toLocaleString('en-US')} บาท`;
  }
  return `ชนะเลิศ ${trophy} พร้อมเกียรติบัตร`;
}

export function maskRoyalTrophyText(
  text: string | null | undefined,
  royalTrophyPublished: boolean
): string {
  if (typeof text !== 'string') return '';
  if (royalTrophyPublished) return text;

  let masked = text
    .replace(
      /ได้รับถ้วยพระราชทานจาก\s*สมเด็จพระกนิษฐาธิราชเจ้า\s*กรมสมเด็จพระเทพรัตนราชสุดา\s*ฯ?\s*สยามบรมราชกุมารี/g,
      `ได้รับ${HONORARY_TROPHY_TITLE_TH}`
    )
    .replace(
      /ถ้วยพระราชทาน\s*สมเด็จพระกนิษฐาธิราชเจ้า\s*กรมสมเด็จพระเทพรัตนราชสุดา\s*ฯ?\s*สยามบรมราชกุมารี/g,
      HONORARY_TROPHY_TITLE_TH
    )
    .replace(
      /สมเด็จพระกนิษฐาธิราชเจ้า\s*กรมสมเด็จพระเทพรัตนราชสุดา\s*ฯ?\s*สยามบรมราชกุมารี/g,
      ''
    )
    .replace(/สมเด็จพระกนิษฐาธิราชเจ้า/g, '')
    .replace(/กรมสมเด็จพระเทพรัตนราชสุดา\s*ฯ?/g, '')
    .replace(/สยามบรมราชกุมารี/g, '')
    .replace(/พระเทพฯ?/g, '')
    .replace(/ถ้วยพระราชทานจาก/g, HONORARY_TROPHY_TITLE_TH)
    .replace(/ถ้วยพระราชทานฯ/g, HONORARY_TROPHY_SHORT_TH)
    .replace(/ถ้วยพระราชทาน/g, HONORARY_TROPHY_TITLE_TH)
    .replace(/Royal Trophy of HRH Princess Maha Chakri Sirindhorn/gi, 'Honorary Trophy')
    .replace(/\s*of HRH Princess Maha Chakri Sirindhorn/gi, '')
    .replace(/\s*HRH Princess Maha Chakri Sirindhorn/gi, '')
    .replace(/Royal Trophy/gi, 'Honorary Trophy')
    .replace(/\bPrincess\b/gi, '')
    .replace(/\bSirindhorn\b/gi, '');

  masked = masked.replace(/[ \t]{2,}/g, ' ').replace(/\s+([),])/g, '$1').trim();
  return masked;
}

export function resolvePublicTrophyFields(params: {
  isRoyalTrophy: boolean;
  royalTrophyPublished: boolean;
  trophyTitleTh?: string | null;
  trophyShortTh?: string | null;
}): { trophyTitleTh: string; trophyShortTh: string } {
  if (params.isRoyalTrophy) {
    if (!params.royalTrophyPublished) {
      return {
        trophyTitleTh: HONORARY_TROPHY_TITLE_TH,
        trophyShortTh: HONORARY_TROPHY_SHORT_TH,
      };
    }
    return {
      trophyTitleTh:
        (typeof params.trophyTitleTh === 'string' && params.trophyTitleTh.trim()) ||
        ROYAL_TROPHY_TITLE_TH,
      trophyShortTh:
        (typeof params.trophyShortTh === 'string' && params.trophyShortTh.trim()) ||
        ROYAL_TROPHY_SHORT_TH,
    };
  }
  return {
    trophyTitleTh:
      (typeof params.trophyTitleTh === 'string' && params.trophyTitleTh.trim()) ||
      KMUTNB_TROPHY_TITLE_TH,
    trophyShortTh:
      (typeof params.trophyShortTh === 'string' && params.trophyShortTh.trim()) ||
      KMUTNB_TROPHY_SHORT_TH,
  };
}

export function maskPrizeBreakdown(
  rawBreakdown: unknown,
  royalTrophyPublished: boolean
): Record<string, unknown>[] {
  if (!Array.isArray(rawBreakdown)) return [];
  const items = rawBreakdown.filter(
    (raw): raw is Record<string, unknown> =>
      Boolean(raw && typeof raw === 'object' && !Array.isArray(raw))
  );
  if (royalTrophyPublished) return items;
  return items.map((item) => ({
    ...item,
    ...(typeof item.honorTextTh === 'string'
      ? { honorTextTh: maskRoyalTrophyText(item.honorTextTh, false) }
      : {}),
  }));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function cloneDefaultSharedCriteria(): SharedCriteriaConfig {
  return {
    headlineTh: DEFAULT_SHARED_CRITERIA_2570.headlineTh,
    summaryTh: DEFAULT_SHARED_CRITERIA_2570.summaryTh,
    eligibilitySummaryTh: DEFAULT_SHARED_CRITERIA_2570.eligibilitySummaryTh,
    admissionRules: DEFAULT_SHARED_CRITERIA_2570.admissionRules.map((rule) => ({ ...rule })),
  };
}

function sanitizeTitleDetailList(raw: unknown): Array<{ title: string; detail: string }> {
  if (!Array.isArray(raw)) return [];
  const cleaned: Array<{ title: string; detail: string }> = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const detail = typeof item.detail === 'string' ? item.detail.trim() : '';
    if (!title || !detail) continue;
    cleaned.push({ title, detail });
  }
  return cleaned;
}

export function sanitizeSubTopics(raw: unknown): CategorySubTopicItem[] {
  return sanitizeTitleDetailList(raw);
}

export function sanitizeExtraCriteria(raw: unknown): CategoryExtraCriterionItem[] {
  return sanitizeTitleDetailList(raw);
}

export function sanitizeExampleWorks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    cleaned.push(trimmed);
  }
  return cleaned;
}

export function getDefaultCategory2570ByCode(code: string): Category2570SeedSpec | undefined {
  if (typeof code !== 'string') return undefined;
  const trimmed = code.trim();
  if (!trimmed) return undefined;
  return CATEGORIES_2570_DEFAULTS.find((c) => c.code === trimmed);
}

export function normalizeSharedCriteriaConfig(raw: unknown): SharedCriteriaConfig {
  const defaults = cloneDefaultSharedCriteria();
  if (!isPlainObject(raw)) {
    return defaults;
  }

  const headlineTh =
    typeof raw.headlineTh === 'string' && raw.headlineTh.trim()
      ? raw.headlineTh.trim()
      : defaults.headlineTh;
  const summaryTh =
    typeof raw.summaryTh === 'string' && raw.summaryTh.trim()
      ? raw.summaryTh.trim()
      : defaults.summaryTh;
  const eligibilitySummaryTh =
    typeof raw.eligibilitySummaryTh === 'string' && raw.eligibilitySummaryTh.trim()
      ? raw.eligibilitySummaryTh.trim()
      : defaults.eligibilitySummaryTh;

  const cleanedRules: SharedCriterionItem[] = [];
  if (Array.isArray(raw.admissionRules)) {
    for (const item of raw.admissionRules) {
      if (!isPlainObject(item)) continue;
      const titleTh = typeof item.titleTh === 'string' ? item.titleTh.trim() : '';
      const detailTh = typeof item.detailTh === 'string' ? item.detailTh.trim() : '';
      if (!titleTh || !detailTh) continue;

      const key =
        typeof item.key === 'string' && item.key.trim()
          ? item.key.trim()
          : `rule_${cleanedRules.length + 1}`;
      const badgeTh =
        typeof item.badgeTh === 'string' && item.badgeTh.trim()
          ? item.badgeTh.trim()
          : undefined;

      cleanedRules.push(
        badgeTh ? { key, titleTh, detailTh, badgeTh } : { key, titleTh, detailTh }
      );
    }
  }

  return {
    headlineTh,
    summaryTh,
    eligibilitySummaryTh,
    admissionRules: cleanedRules.length > 0 ? cleanedRules : defaults.admissionRules,
  };
}

export function validateSharedCriteriaInput(raw: unknown): {
  valid: boolean;
  config?: SharedCriteriaConfig;
  message?: string;
} {
  if (!isPlainObject(raw)) {
    return { valid: false, message: 'ข้อมูลคุณสมบัติและเกณฑ์การรับสมัครกลางไม่ถูกต้อง' };
  }

  const headlineTh = typeof raw.headlineTh === 'string' ? raw.headlineTh.trim() : '';
  if (!headlineTh) {
    return { valid: false, message: 'กรุณาระบุหัวข้อหลักของเกณฑ์การรับสมัครกลาง' };
  }

  const summaryTh = typeof raw.summaryTh === 'string' ? raw.summaryTh.trim() : '';
  if (!summaryTh) {
    return { valid: false, message: 'กรุณาระบุคำอธิบายสรุปของเกณฑ์การรับสมัครกลาง' };
  }

  const eligibilitySummaryTh =
    typeof raw.eligibilitySummaryTh === 'string' ? raw.eligibilitySummaryTh.trim() : '';
  if (!eligibilitySummaryTh) {
    return { valid: false, message: 'กรุณาระบุสรุปสิทธิ์ผู้สมัครของเกณฑ์การรับสมัครกลาง' };
  }

  if (!Array.isArray(raw.admissionRules) || raw.admissionRules.length === 0) {
    return { valid: false, message: 'กรุณาระบุข้อกำหนดการรับสมัครกลางอย่างน้อย 1 ข้อ' };
  }

  const admissionRules: SharedCriterionItem[] = [];
  for (let i = 0; i < raw.admissionRules.length; i++) {
    const item = raw.admissionRules[i];
    if (!isPlainObject(item)) {
      return { valid: false, message: `ข้อมูลเกณฑ์กลางข้อที่ ${i + 1} ไม่ถูกต้อง` };
    }
    const titleTh = typeof item.titleTh === 'string' ? item.titleTh.trim() : '';
    const detailTh = typeof item.detailTh === 'string' ? item.detailTh.trim() : '';
    if (!titleTh || !detailTh) {
      return {
        valid: false,
        message: `กรุณาระบุชื่อหัวข้อและรายละเอียดของเกณฑ์กลางข้อที่ ${i + 1} ให้ครบถ้วน`,
      };
    }

    const key =
      typeof item.key === 'string' && item.key.trim() ? item.key.trim() : `rule_${i + 1}`;
    const badgeTh =
      typeof item.badgeTh === 'string' && item.badgeTh.trim()
        ? item.badgeTh.trim()
        : undefined;

    admissionRules.push(
      badgeTh ? { key, titleTh, detailTh, badgeTh } : { key, titleTh, detailTh }
    );
  }

  return {
    valid: true,
    config: {
      headlineTh,
      summaryTh,
      eligibilitySummaryTh,
      admissionRules,
    },
  };
}
