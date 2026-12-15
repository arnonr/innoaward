import { validateVideoUrl } from './artifactUploadUtils.js';

export { validateVideoUrl };

export const CATEGORY_LABELS_TH = {
  // 2570 Official 5 Innovation Domains
  agri_food: 'ด้านการเกษตรและอุตสาหกรรมอาหาร',
  health_medtech: 'ด้านการสาธารณสุข สุขภาพ และเทคโนโลยีทางการแพทย์',
  engineering_ai: 'ด้านวิศวกรรมศาสตร์ เทคโนโลยีปัญญาประดิษฐ์และอุปกรณ์อัจฉริยะ',
  energy_env_material_bcg: 'ด้านพลังงาน สิ่งแวดล้อม เทคโนโลยีวัสดุ และ BCG Economy Model',
  quality_of_life_soft_power: 'ด้านคุณภาพชีวิต และ Soft Power',
  // 2569 Historical Categories (Archive Compatibility)
  energy_environment: 'Energy & Environment (พลังงานและสิ่งแวดล้อม)',
  food_agriculture: 'Food & Agriculture (เกษตรและอาหารแปรรูป)',
  social_economy: 'Social & Economy (เศรษฐกิจและสังคมดิจิทัล)',
  medical_device: 'Medical Device (เครื่องมือแพทย์และสาธารณสุข)',
  material: 'Material (วัสดุศาสตร์และเทคโนโลยีก้าวหน้า)',
  others: 'อื่นๆ (Others) — สิ่งประดิษฐ์และนวัตกรรมทั่วไป'
};

export const LEVEL_LABELS_TH = {
  general_public: 'บุคคลทั่วไป',
  higher_education: 'อุดมศึกษา',
  below_higher: 'ต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา)',
  higher_and_above: 'ระดับอุดมศึกษาและบุคคลทั่วไป'
};

const PROTOTYPE_RULE_TH_2570 =
  'ต้องมีชิ้นงานต้นแบบ (Prototype) เป็นขั้นต่ำ ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด (Idea)';
const HONORARY_TROPHY_TITLE_TH_2570 = 'ถ้วยรางวัลเกียรติยศ';
const HONORARY_TROPHY_SHORT_TH_2570 = 'ถ้วยรางวัลเกียรติยศ';
const ROYAL_TROPHY_SHORT_TH_2570 = 'ถ้วยพระราชทานฯ';
const KMUTNB_TROPHY_TITLE_TH_2570 = 'ถ้วยรางวัล มจพ.';
export const KMUTNB_TROPHY_SHORT_TH_2570 = 'ถ้วยรางวัล มจพ.';

function buildStandardPrizeBreakdown(amounts, championTrophyShortTh) {
  const [grand, runnerUp1, runnerUp2, honorableEach] = amounts;
  return [
    {
      tier: 'GRAND_WINNER',
      labelTh: 'ชนะเลิศ',
      count: 1,
      amountEach: grand,
      totalAmount: grand,
      honorTextTh: `${championTrophyShortTh} + เกียรติบัตร`
    },
    {
      tier: 'RUNNER_UP_1',
      labelTh: 'รองชนะเลิศอันดับ 1',
      count: 1,
      amountEach: runnerUp1,
      totalAmount: runnerUp1,
      honorTextTh: 'เกียรติบัตร'
    },
    {
      tier: 'RUNNER_UP_2',
      labelTh: 'รองชนะเลิศอันดับ 2',
      count: 1,
      amountEach: runnerUp2,
      totalAmount: runnerUp2,
      honorTextTh: 'เกียรติบัตร'
    },
    {
      tier: 'HONORABLE_MENTION',
      labelTh: 'ชมเชย',
      count: 3,
      amountEach: honorableEach,
      totalAmount: honorableEach * 3,
      honorTextTh: 'เกียรติบัตร'
    }
  ];
}

export const DEFAULT_COMPETITION_LEVELS_2570 = [
  {
    id: 'general_public',
    code: 'general_public',
    educationLevelId: 'general_public',
    nameTh: 'บุคคลทั่วไป',
    nameEn: 'General Public',
    eligible:
      'อาจารย์ นักวิจัย ผู้ประกอบการ สตาร์ทอัป และประชาชนทั่วไป (ส่งเดี่ยวหรือทีม 3–5 คน)',
    trophyTitleTh: HONORARY_TROPHY_TITLE_TH_2570,
    trophyShortTh: HONORARY_TROPHY_SHORT_TH_2570,
    isRoyalTrophy: true,
    totalPrizeAmount: 105000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH_2570,
    prizeBreakdown: buildStandardPrizeBreakdown([40000, 30000, 20000, 5000], HONORARY_TROPHY_SHORT_TH_2570)
  },
  {
    id: 'higher_education',
    code: 'higher_education',
    educationLevelId: 'higher_education',
    nameTh: 'อุดมศึกษา',
    nameEn: 'Higher Education',
    eligible:
      'นิสิตและนักศึกษาระดับปริญญาตรี ปริญญาโท และปริญญาเอก ทุกสถาบัน (ส่งเดี่ยวหรือทีม 3–5 คน)',
    trophyTitleTh: KMUTNB_TROPHY_TITLE_TH_2570,
    trophyShortTh: KMUTNB_TROPHY_SHORT_TH_2570,
    isRoyalTrophy: false,
    totalPrizeAmount: 75000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH_2570,
    prizeBreakdown: buildStandardPrizeBreakdown([30000, 20000, 10000, 5000], KMUTNB_TROPHY_SHORT_TH_2570)
  },
  {
    id: 'below_higher',
    code: 'below_higher',
    educationLevelId: 'below_higher',
    nameTh: 'ต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา)',
    nameEn: 'Below Higher Education (Secondary / Vocational)',
    eligible:
      'นักเรียนระดับมัธยมศึกษาและสายอาชีวศึกษา (ปวช. ปวส. หรือเทียบเท่า) ต้องมีอาจารย์ที่ปรึกษารับรองอย่างน้อย 1 ท่าน',
    trophyTitleTh: KMUTNB_TROPHY_TITLE_TH_2570,
    trophyShortTh: KMUTNB_TROPHY_SHORT_TH_2570,
    isRoyalTrophy: false,
    totalPrizeAmount: 75000,
    requiresPrototype: true,
    prototypeRuleTh: PROTOTYPE_RULE_TH_2570,
    prizeBreakdown: buildStandardPrizeBreakdown([30000, 20000, 10000, 5000], KMUTNB_TROPHY_SHORT_TH_2570)
  }
];

const FALLBACK_DOSSIERS = {
  'KMUTNB-2569-0001': {
    id: 'sub-2026-01',
    trackingCode: 'KMUTNB-2569-0001',
    submittedAt: '10 เมษายน 2569',
    awardTier: 'grand_winner',
    awardNameTh: 'รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)',
    awardNameEn: 'Grand Prize - Royal Trophy',
    awardBadgeText: 'รางวัลชนะเลิศ • ถ้วยพระราชทานฯ',
    prizeDetails:
      'ได้รับถ้วยพระราชทานจาก สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดา ฯ สยามบรมราชกุมารี พร้อมเกียรติบัตร และเงินรางวัล 40,000 บาท',
    teamName: 'OsseBioMix',
    category: 'medical_device',
    categoryNameTh: CATEGORY_LABELS_TH.medical_device,
    educationLevel: 'higher_and_above',
    educationLevelNameTh: LEVEL_LABELS_TH.higher_and_above,
    affiliation: 'คณะวิทยาศาสตร์ประยุกต์ มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
    advisorName: 'คณะวิทยาศาสตร์ประยุกต์ มจพ.',
    titleTh: 'ไทเทเนียมที่พิมพ์ 3 มิติเคลือบด้วยไฮโดรเจลกรดไฮยาลูรอนิกที่มีฤทธิ์ทางชีวภาพสำหรับการประยุกต์ใช้ทางด้านศัลยกรรมกระดูก',
    titleEn: '3D-Printed Titanium Coated with Bioactive Hyaluronic Acid Hydrogel for Orthopedic Applications',
    abstractTh: 'นวัตกรรมวัสดุการแพทย์ขั้นสูง ไทเทเนียมที่ผ่านกระบวนการพิมพ์ 3 มิติร่วมกับการเคลือบไฮโดรเจลกรดไฮยาลูรอนิกที่มีฤทธิ์ทางชีวภาพ ช่วยเร่งการยึดติดของเซลล์กระดูกและลดการอักเสบติดเชื้อสำหรับการผ่าตัดทางศัลยกรรมกระดูก',
    memberDetails: [
      { orderIndex: 1, fullName: 'ทีมวิจัย OsseBioMix', role: 'หัวหน้าทีม', idCard: '1-1001-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'หัวหน้าโครงการ OsseBioMix',
      idCard: '1-1001-XXXXX-XX-X',
      phone: '02-XXX-2000',
      email: 'o***@sci.kmutnb.ac.th'
    },
    secondaryCoordinator: {
      name: '',
      idCard: '',
      phone: '',
      email: ''
    },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลชนะเลิศ (ถ้วยพระราชทานฯ)' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/Osbi_ver2.mp4',
      posterUrl: '/osbi-poster.jpg',
      imageUrl: '/osbi-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '03:54',
    status: 'AWARDED',
    feedback: 'ได้รับรางวัลชนะเลิศประจำปี 2569 พร้อมถ้วยพระราชทาน สมเด็จพระกนิษฐาธิราชเจ้า กรมสมเด็จพระเทพรัตนราชสุดาฯ สยามบรมราชกุมารี'
  },
  'KMUTNB-2569-0002': {
    id: 'sub-2026-02',
    trackingCode: 'KMUTNB-2569-0002',
    submittedAt: '12 เมษายน 2569',
    awardTier: 'runner_up_1',
    awardNameTh: 'รางวัลรองชนะเลิศอันดับ 1',
    awardNameEn: '1st Runner-Up',
    awardBadgeText: 'รองชนะเลิศอันดับ 1',
    prizeDetails: 'ได้รับเกียรติบัตร และเงินรางวัล 30,000 บาท',
    teamName: 'เขาชื่ออะไร',
    category: 'energy_environment',
    categoryNameTh: CATEGORY_LABELS_TH.energy_environment,
    educationLevel: 'higher_and_above',
    educationLevelNameTh: LEVEL_LABELS_TH.higher_and_above,
    affiliation: 'คณะครุศาสตร์อุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
    advisorName: 'อาจารย์ที่ปรึกษา คณะครุศาสตร์อุตสาหกรรม มจพ.',
    titleTh: 'เครื่องควบคุมและบันทึกผลการเชื่อมท่อ HDPE แบบ Butt Fusion',
    titleEn: 'Automatic HDPE Pipe Butt Fusion Welding Controller and Data Logger',
    abstractTh: 'อุปกรณ์ควบคุมและบันทึกข้อมูลการเชื่อมท่อพอลิเอทิลีนความหนาแน่นสูง (HDPE) แบบหลอมชนอัตโนมัติ เพื่อเพิ่มความแม่นยำ มาตรฐานความปลอดภัย และตรวจสอบย้อนกลับของคุณภาพแนวเชื่อมในงานวิศวกรรมระบบท่อ',
    memberDetails: [
      { orderIndex: 1, fullName: 'หัวหน้าทีม เขาชื่ออะไร', role: 'หัวหน้าทีม', idCard: '5-1601-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'ผู้ประสานงานโครงการ คณะครุศาสตร์อุตสาหกรรม มจพ.',
      idCard: '5-1601-XXXXX-XX-X',
      phone: '02-XXX-2000',
      email: 'f***@kmutnb.ac.th'
    },
    secondaryCoordinator: {
      name: '',
      idCard: '',
      phone: '',
      email: ''
    },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลรองชนะเลิศอันดับ 1' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/hdpe-welding.mp4',
      posterUrl: '/hdpe-poster.jpg',
      imageUrl: '/hdpe-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '02:46',
    status: 'AWARDED',
    feedback: 'ผ่านการพิจารณาทั้งรอบประกวดออนไลน์และรอบตัดสิน ได้รับรางวัลรองชนะเลิศอันดับ 1 ประจำปี 2569'
  },
  'KMUTNB-2569-0003': {
    id: 'sub-2026-03',
    trackingCode: 'KMUTNB-2569-0003',
    submittedAt: '14 เมษายน 2569',
    awardTier: 'runner_up_2',
    awardNameTh: 'รางวัลรองชนะเลิศอันดับ 2',
    awardNameEn: '2nd Runner-Up',
    awardBadgeText: 'รองชนะเลิศอันดับ 2',
    prizeDetails: 'ได้รับเกียรติบัตร และเงินรางวัล 20,000 บาท',
    teamName: 'Lucyne Innovia Lab',
    category: 'food_agriculture',
    categoryNameTh: CATEGORY_LABELS_TH.food_agriculture,
    educationLevel: 'higher_and_above',
    educationLevelNameTh: LEVEL_LABELS_TH.higher_and_above,
    affiliation: 'มหาวิทยาลัยเกษตรศาสตร์',
    advisorName: 'มหาวิทยาลัยเกษตรศาสตร์',
    titleTh: 'Growell: สารจับใบชีวภาพเพื่อเพิ่มประสิทธิภาพการใช้สารทางเกษตร',
    titleEn: 'Growell: Bio-Adjuvant for Agricultural Spraying Efficiency Enhancement',
    abstractTh: 'นวัตกรรมสารเสริมประสิทธิภาพการฉีดพ่นทางการเกษตร (Bio-adjuvant) จากสารสกัดชีวภาพ ช่วยเพิ่มการกระจายตัว ยึดเกาะ และการดูดซึมสารอาหารบนใบพืช ลดการชะล้างและเป็นมิตรต่อสิ่งแวดล้อม',
    memberDetails: [
      { orderIndex: 1, fullName: 'ทีม Lucyne Innovia Lab', role: 'หัวหน้าทีม', idCard: '1-1002-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'ผู้ประสานงานทีม Lucyne Innovia Lab',
      idCard: '1-1002-XXXXX-XX-X',
      phone: '02-XXX-2000',
      email: 'g***@ku.ac.th'
    },
    secondaryCoordinator: { name: '', idCard: '', phone: '', email: '' },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลรองชนะเลิศอันดับ 2' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/Growell.mp4',
      posterUrl: '/growell-poster.jpg',
      imageUrl: '/growell-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '03:01',
    status: 'AWARDED',
    feedback: 'ผ่านการพิจารณาทั้งรอบประกวดออนไลน์และรอบตัดสิน ได้รับรางวัลรองชนะเลิศอันดับ 2 ประจำปี 2569'
  },
  'KMUTNB-2569-0004': {
    id: 'sub-2026-04',
    trackingCode: 'KMUTNB-2569-0004',
    submittedAt: '15 เมษายน 2569',
    awardTier: 'honorable_mention',
    awardNameTh: 'รางวัลชมเชย',
    awardNameEn: 'Honorable Mention',
    awardBadgeText: 'รางวัลชมเชย',
    prizeDetails: 'ได้รับเกียรติบัตร และเงินรางวัล 5,000 บาท',
    teamName: 'ROAD AI',
    category: 'social_economy',
    categoryNameTh: CATEGORY_LABELS_TH.social_economy,
    educationLevel: 'below_higher',
    educationLevelNameTh: 'ระดับต่ำกว่าอุดมศึกษา',
    affiliation: 'โรงเรียนวารีเชียงใหม่',
    advisorName: 'โรงเรียนวารีเชียงใหม่',
    titleTh: 'ระบบกล้องติดยานพาหนะและเว็บแอปพลิเคชัน AI สำหรับวิเคราะห์ความเสียหายและประมาณการค่าซ่อมถนนคอนกรีต',
    titleEn: 'Vehicle-Mounted AI Vision System and Web Application for Concrete Road Damage Detection and Repair Cost Estimation',
    abstractTh: 'ระบบตรวจจับและประเมินสภาพความเสียหายของพื้นผิวถนนคอนกรีตแบบอัตโนมัติด้วยกล้องติดยานพาหนะร่วมกับโมเดล Deep Learning พร้อมเว็บแอปพลิเคชันประมาณการงบประมาณค่าซ่อมบำรุงแบบเรียลไทม์',
    memberDetails: [
      { orderIndex: 1, fullName: 'ทีม ROAD AI', role: 'หัวหน้าทีม', idCard: '1-5001-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'ผู้ประสานงานทีม ROAD AI',
      idCard: '1-5001-XXXXX-XX-X',
      phone: '053-XXX-200',
      email: 'r***@varee.ac.th'
    },
    secondaryCoordinator: { name: '', idCard: '', phone: '', email: '' },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลชมเชย' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/road-ai.mp4',
      posterUrl: '/road-ai-poster.jpg',
      imageUrl: '/road-ai-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '02:48',
    status: 'AWARDED',
    feedback: 'ผ่านการพิจารณาทั้งรอบประกวดออนไลน์และรอบตัดสิน ได้รับรางวัลชมเชย ประจำปี 2569'
  },
  'KMUTNB-2569-0005': {
    id: 'sub-2026-05',
    trackingCode: 'KMUTNB-2569-0005',
    submittedAt: '15 เมษายน 2569',
    awardTier: 'honorable_mention',
    awardNameTh: 'รางวัลชมเชย',
    awardNameEn: 'Honorable Mention',
    awardBadgeText: 'รางวัลชมเชย',
    prizeDetails: 'ได้รับเกียรติบัตร และเงินรางวัล 5,000 บาท',
    teamName: 'GeoWeld',
    category: 'material',
    categoryNameTh: CATEGORY_LABELS_TH.material,
    educationLevel: 'higher_and_above',
    educationLevelNameTh: LEVEL_LABELS_TH.higher_and_above,
    affiliation: 'วิทยาลัยเทคโนโลยีอุตสาหกรรม มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
    advisorName: 'วิทยาลัยเทคโนโลยีอุตสาหกรรม มจพ.',
    titleTh: 'แผ่นรองหลังแนวเชื่อมจีโอโพลิเมอร์ทนความร้อนสูงจากวัสดุเหลือทิ้งอุตสาหกรรม',
    titleEn: 'High-Temperature Resistant Geopolymer Backing Ceramic for Welding from Industrial By-products',
    abstractTh: 'นวัตกรรมแผ่นรองหลังแนวเชื่อมทนความร้อนสูงที่พัฒนาจากเถ้าลอยและกากของเสียอุตสาหกรรมด้วยกระบวนการจีโอโพลิเมอร์ ช่วยลดต้นทุนการนำเข้าวัสดุทนไฟจากต่างประเทศ และส่งเสริมเศรษฐกิจหมุนเวียน (Circular Economy)',
    memberDetails: [
      { orderIndex: 1, fullName: 'ทีม GeoWeld', role: 'หัวหน้าทีม', idCard: '1-1005-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'ผู้ประสานงานทีม GeoWeld',
      idCard: '1-1005-XXXXX-XX-X',
      phone: '02-XXX-2000',
      email: 'g***@cit.kmutnb.ac.th'
    },
    secondaryCoordinator: { name: '', idCard: '', phone: '', email: '' },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลชมเชย' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/geoweld.mp4',
      posterUrl: '/geoweld-poster.jpg',
      imageUrl: '/geoweld-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '02:56',
    status: 'AWARDED',
    feedback: 'ผ่านการพิจารณาทั้งรอบประกวดออนไลน์และรอบตัดสิน ได้รับรางวัลชมเชย ประจำปี 2569'
  },
  'KMUTNB-2569-0006': {
    id: 'sub-2026-06',
    trackingCode: 'KMUTNB-2569-0006',
    submittedAt: '15 เมษายน 2569',
    awardTier: 'honorable_mention',
    awardNameTh: 'รางวัลชมเชย',
    awardNameEn: 'Honorable Mention',
    awardBadgeText: 'รางวัลชมเชย',
    prizeDetails: 'ได้รับเกียรติบัตร และเงินรางวัล 5,000 บาท',
    teamName: 'CLARA',
    category: 'medical_device',
    categoryNameTh: CATEGORY_LABELS_TH.medical_device,
    educationLevel: 'below_higher',
    educationLevelNameTh: 'ระดับต่ำกว่าอุดมศึกษา',
    affiliation: 'โรงเรียนปรินส์รอยแยลส์วิทยาลัย',
    advisorName: 'โรงเรียนปรินส์รอยแยลส์วิทยาลัย',
    titleTh: 'ระบบการตรวจคัดกรองโรคมะเร็งตับผ่านการวิเคราะห์สารประกอบอินทรีย์ระเหยง่ายในลมหายใจด้วยระบบปัญญาประดิษฐ์',
    titleEn: 'AI-Powered Non-Invasive Liver Cancer Screening System via Breath Volatile Organic Compounds (VOCs) Analysis',
    abstractTh: 'เครื่องตรวจคัดกรองความเสี่ยงโรคมะเร็งตับเบื้องต้นแบบไม่เจ็บตัว (Non-invasive) โดยการตรวจจับและวิเคราะห์รูปแบบของสารประกอบอินทรีย์ระเหยง่าย (VOCs) ในลมหายใจด้วยเซนเซอร์และอัลกอริทึม AI ที่แม่นยำสูง',
    memberDetails: [
      { orderIndex: 1, fullName: 'ทีม CLARA', role: 'หัวหน้าทีม', idCard: '1-5002-XXXXX-XX-X' }
    ],
    primaryCoordinator: {
      name: 'ผู้ประสานงานทีม CLARA',
      idCard: '1-5002-XXXXX-XX-X',
      phone: '053-XXX-200',
      email: 'c***@prc.ac.th'
    },
    secondaryCoordinator: { name: '', idCard: '', phone: '', email: '' },
    rounds: {
      round1: { label: 'รอบคัดเลือกเอกสาร', status: 'PASSED' },
      round2: { label: 'รอบการประกวดออนไลน์', status: 'PASSED' },
      round3: { label: 'รอบตัดสิน', status: 'PASSED', result: 'รางวัลชมเชย' }
    },
    artifacts: {
      proposalPdfUrl: '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf',
      videoUrl: '/clara.mp4',
      posterUrl: '/clara-poster.jpg',
      imageUrl: '/clara-poster.jpg',
      presentationUrl: '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf'
    },
    videoDuration: '02:59',
    status: 'AWARDED',
    feedback: 'ผ่านการพิจารณาทั้งรอบประกวดออนไลน์และรอบตัดสิน ได้รับรางวัลชมเชย ประจำปี 2569'
  }
};

export const FALLBACK_WINNERS_2569 = Object.freeze(
  Object.values(FALLBACK_DOSSIERS).map((d) =>
    Object.freeze({
      id: d.id,
      trackingCode: d.trackingCode,
      year: 2569,
      awardTier: d.awardTier,
      awardNameTh: d.awardNameTh,
      awardNameEn: d.awardNameEn,
      awardBadgeText: d.awardBadgeText,
      prizeDetails: d.prizeDetails,
      titleTh: d.titleTh,
      titleEn: d.titleEn,
      category: d.category,
      educationLevel: d.educationLevel,
      teamName: d.teamName,
      institution: d.affiliation,
      advisorName: d.advisorName,
      abstractTh: d.abstractTh,
      coverImage: d.artifacts.imageUrl,
      videoUrl: d.artifacts.videoUrl,
      videoDuration: d.videoDuration
    })
  )
);

export const MAX_PROJECTS_PER_ACCOUNT = 2;
export const MAX_TEAM_MEMBERS = 5;

export const MEMBER_STATUS_OPTIONS = [
  { value: 'FACULTY', label: 'อาจารย์' },
  { value: 'STUDENT', label: 'นักเรียน/นักศึกษา' },
  { value: 'GENERAL', label: 'บุคคลทั่วไป' }
];

export const MEMBER_STATUS_LABELS_TH = Object.fromEntries(
  MEMBER_STATUS_OPTIONS.map((o) => [o.value, o.label])
);

const MEMBER_STATUS_THAI_TO_CODE = {
  อาจารย์: 'FACULTY',
  'นักเรียน/นักศึกษา': 'STUDENT',
  นักศึกษา: 'STUDENT',
  นักเรียน: 'STUDENT',
  บุคคลทั่วไป: 'GENERAL'
};

export const DEVELOPMENT_STATUS_OPTIONS = [
  { value: 'NEW', label: 'เป็นผลงานที่สร้างขึ้นใหม่' },
  { value: 'EXTENDED', label: 'พัฒนาต่อยอดจากผลงานเดิม' }
];

export const PRIOR_AWARD_OPTIONS = [
  { value: 'NONE', label: 'ไม่เคยได้รับรางวัลมาก่อน' },
  { value: 'AWARDED', label: 'เคยได้รับรางวัล' }
];

export const PROTOTYPE_STAGE_OPTIONS = [
  {
    value: 'LAB_SIMULATED',
    label: 'ชิ้นงานต้นแบบที่ผ่านการทดสอบในห้องปฏิบัติการ / สภาพแวดล้อมจำลอง',
    shortLabel: 'ห้องปฏิบัติการ / จำลอง'
  },
  {
    value: 'FIELD_TESTED',
    label: 'ชิ้นงานต้นแบบที่ผ่านการทดสอบใช้งานในสภาพแวดล้อมจริงแล้ว',
    shortLabel: 'ทดสอบใช้งานจริง'
  },
  {
    value: 'READY_COMMERCIAL',
    label: 'ผลิตภัณฑ์หรือระบบต้นแบบที่พร้อมใช้งานจริง / พร้อมต่อยอดเชิงพาณิชย์',
    shortLabel: 'พร้อมใช้งาน / เชิงพาณิชย์'
  }
];

export const TARGET_USER_OPTIONS = [
  { value: 'GOVERNMENT', label: 'หน่วยงานภาครัฐ', shortLabel: 'ภาครัฐ' },
  { value: 'PRIVATE_INDUSTRY', label: 'ภาคเอกชน / อุตสาหกรรม', shortLabel: 'เอกชน/อุตสาหกรรม' },
  { value: 'COMMUNITY_SOCIAL', label: 'ชุมชน / สังคม', shortLabel: 'ชุมชน/สังคม' },
  { value: 'EDUCATION_OTHER', label: 'การศึกษา / อื่นๆ', shortLabel: 'การศึกษา/อื่นๆ' }
];

export const IP_STATUS_OPTIONS = [
  { value: 'NONE', label: 'ยังไม่ได้ยื่นจดทะเบียน' },
  { value: 'PENDING', label: 'อยู่ระหว่างยื่นจดทะเบียน' },
  { value: 'REGISTERED', label: 'ได้รับการจดทะเบียนแล้ว' }
];

export const IP_TYPE_OPTIONS = [
  { value: 'PATENT', label: 'สิทธิบัตรการประดิษฐ์' },
  { value: 'PETTY_PATENT', label: 'อนุสิทธิบัตร' },
  { value: 'DESIGN_PATENT', label: 'สิทธิบัตรการออกแบบผลิตภัณฑ์' },
  { value: 'COPYRIGHT_OTHER', label: 'ลิขสิทธิ์ / อื่นๆ' }
];

const DEVELOPMENT_STATUS_CODES = new Set(DEVELOPMENT_STATUS_OPTIONS.map((o) => o.value));
const PRIOR_AWARD_CODES = new Set(PRIOR_AWARD_OPTIONS.map((o) => o.value));
const PROTOTYPE_STAGE_CODES = new Set(PROTOTYPE_STAGE_OPTIONS.map((o) => o.value));
const TARGET_USER_CODES = new Set(TARGET_USER_OPTIONS.map((o) => o.value));
const IP_STATUS_CODES = new Set(IP_STATUS_OPTIONS.map((o) => o.value));
const IP_TYPE_CODES = new Set(IP_TYPE_OPTIONS.map((o) => o.value));

export function normalizeMemberStatusCode(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (MEMBER_STATUS_LABELS_TH[str]) return str;
  if (MEMBER_STATUS_THAI_TO_CODE[str]) return MEMBER_STATUS_THAI_TO_CODE[str];
  return '';
}

function normalizeTargetUsersList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const code = String(item || '').trim();
    if (TARGET_USER_CODES.has(code) && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

function normalizeEnumCode(raw, allowedSet) {
  const str = String(raw || '').trim();
  return allowedSet.has(str) ? str : '';
}

const KNOWN_CATEGORY_PATTERNS = [
  { code: 'agri_food', keywords: ['agri_food', 'อุตสาหกรรมอาหาร', 'ด้านการเกษตร', 'agriculture & food'] },
  { code: 'health_medtech', keywords: ['health_medtech', 'เทคโนโลยีทางการแพทย์', 'ด้านการสาธารณสุข', 'medtech', 'healthtech'] },
  { code: 'engineering_ai', keywords: ['engineering_ai', 'ปัญญาประดิษฐ์', 'อุปกรณ์อัจฉริยะ', 'ด้านวิศวกรรมศาสตร์', 'smart devices'] },
  { code: 'energy_env_material_bcg', keywords: ['energy_env_material_bcg', 'bcg economy', 'เทคโนโลยีวัสดุ', 'ด้านพลังงาน'] },
  { code: 'quality_of_life_soft_power', keywords: ['quality_of_life_soft_power', 'soft power', 'ด้านคุณภาพชีวิต'] },
  { code: 'energy_environment', keywords: ['energy_environment', 'energy & environment', 'พลังงานและสิ่งแวดล้อม'] },
  { code: 'food_agriculture', keywords: ['food_agriculture', 'food & agriculture', 'เกษตรและอาหารแปรรูป'] },
  { code: 'social_economy', keywords: ['social_economy', 'social & economy', 'เศรษฐกิจและสังคมดิจิทัล'] },
  { code: 'medical_device', keywords: ['medical_device', 'medical device', 'เครื่องมือแพทย์และสาธารณสุข'] },
  { code: 'material', keywords: ['material', 'วัสดุศาสตร์และเทคโนโลยีก้าวหน้า'] },
  { code: 'others', keywords: ['others', 'อื่นๆ'] },
];

export function normalizeCategoryCode(rawCategory) {
  if (!rawCategory) return 'agri_food';
  if (typeof rawCategory === 'object') {
    return normalizeCategoryCode(rawCategory.code || rawCategory.id || rawCategory.nameTh || rawCategory.nameEn || '');
  }
  const str = String(rawCategory).trim();
  if (!str) return 'agri_food';
  const lower = str.toLowerCase();
  for (const item of KNOWN_CATEGORY_PATTERNS) {
    if (lower === item.code) return item.code;
  }
  for (const item of KNOWN_CATEGORY_PATTERNS) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return item.code;
    }
  }
  return str;
}

export function createInitialSubmissionForm() {
  return {
    id: '',
    trackingCode: '',
    status: 'DRAFT',
    round1Status: 'PENDING',
    titleTh: '',
    titleEn: '',
    category: 'agri_food',
    educationLevel: 'general_public',
    hasPrototypeConfirmed: false,
    ipOriginalityConfirmed: false,
    publicationConsentConfirmed: false,
    declarationsConfirmedAt: null,
    teamName: '',
    affiliation: '',
    advisorName: '',
    advisorAffiliation: '',
    advisorPhone: '',
    advisorEmail: '',
    abstractTh: '',
    developmentStatus: '',
    developmentNote: '',
    priorAwardStatus: '',
    priorAwardDetail: '',
    prototypeStage: '',
    targetUsers: [],
    targetUsersOther: '',
    ipStatus: '',
    ipType: '',
    ipApplicationNo: '',
    ipFilingDate: '',
    members: [
      { fullName: '', role: 'หัวหน้าทีม', memberStatus: '', idCard: '' }
    ],
    primaryCoordinator: {
      name: '',
      idCard: '',
      phone: '',
      email: ''
    },
    secondaryCoordinator: {
      name: '',
      idCard: '',
      phone: '',
      email: ''
    },
    proposalPdfUrl: '',
    videoUrl: '',
    posterUrl: '',
    coverImage: '',
    presentationUrl: '',
    documentUrl: ''
  };
}

export function normalizeDraftSubmission(raw) {
  const base = createInitialSubmissionForm();
  if (!raw || typeof raw !== 'object') return base;

  const rawMembers = Array.isArray(raw.members) && raw.members.length > 0 ? raw.members : base.members;
  const members = rawMembers.map((m, idx) => {
    if (typeof m === 'string') {
      return {
        fullName: m,
        role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก',
        memberStatus: '',
        idCard: ''
      };
    }
    return {
      fullName: String(m?.fullName || ''),
      role: String(m?.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')),
      memberStatus: normalizeMemberStatusCode(m?.memberStatus),
      idCard: formatCitizenIdInput(m?.idCard || '')
    };
  });

  const pc = raw.primaryCoordinator && typeof raw.primaryCoordinator === 'object' ? raw.primaryCoordinator : {};
  const sc = raw.secondaryCoordinator && typeof raw.secondaryCoordinator === 'object' ? raw.secondaryCoordinator : {};

  const proposalPdfUrl = String(raw.proposalPdfUrl || raw.documentUrl || '');

  return {
    ...base,
    id: String(raw.id || ''),
    trackingCode: String(raw.trackingCode || ''),
    status: String(raw.status || base.status),
    round1Status: String(raw.round1Status || base.round1Status),
    titleTh: String(raw.titleTh || ''),
    titleEn: String(raw.titleEn || ''),
    category: raw.category ? normalizeCategoryCode(raw.category) : base.category,
    educationLevel:
      typeof raw.educationLevel === 'object' && raw.educationLevel !== null
        ? raw.educationLevel.code || base.educationLevel
        : String(raw.educationLevel || '').trim() || base.educationLevel,
    hasPrototypeConfirmed: Boolean(raw.hasPrototypeConfirmed),
    ipOriginalityConfirmed: Boolean(raw.ipOriginalityConfirmed),
    publicationConsentConfirmed: Boolean(raw.publicationConsentConfirmed),
    declarationsConfirmedAt: raw.declarationsConfirmedAt || null,
    teamName: String(raw.teamName || ''),
    affiliation: String(raw.affiliation || ''),
    advisorName: String(raw.advisorName || ''),
    advisorAffiliation: String(raw.advisorAffiliation || ''),
    advisorPhone: String(raw.advisorPhone || ''),
    advisorEmail: String(raw.advisorEmail || ''),
    abstractTh: String(raw.abstractTh || ''),
    developmentStatus: normalizeEnumCode(raw.developmentStatus, DEVELOPMENT_STATUS_CODES),
    developmentNote: String(raw.developmentNote || ''),
    priorAwardStatus: normalizeEnumCode(raw.priorAwardStatus, PRIOR_AWARD_CODES),
    priorAwardDetail: String(raw.priorAwardDetail || ''),
    prototypeStage: normalizeEnumCode(raw.prototypeStage, PROTOTYPE_STAGE_CODES),
    targetUsers: normalizeTargetUsersList(raw.targetUsers),
    targetUsersOther: String(raw.targetUsersOther || ''),
    ipStatus: normalizeEnumCode(raw.ipStatus, IP_STATUS_CODES),
    ipType: normalizeEnumCode(raw.ipType, IP_TYPE_CODES),
    ipApplicationNo: String(raw.ipApplicationNo || ''),
    ipFilingDate: String(raw.ipFilingDate || ''),
    members,
    primaryCoordinator: {
      name: String(pc.name || ''),
      idCard: formatCitizenIdInput(pc.idCard || ''),
      phone: String(pc.phone || ''),
      email: String(pc.email || '')
    },
    secondaryCoordinator: {
      name: String(sc.name || ''),
      idCard: formatCitizenIdInput(sc.idCard || ''),
      phone: String(sc.phone || ''),
      email: String(sc.email || '')
    },
    proposalPdfUrl,
    documentUrl: proposalPdfUrl,
    videoUrl: String(raw.videoUrl || ''),
    posterUrl: String(raw.posterUrl || ''),
    coverImage: String(raw.coverImage || ''),
    presentationUrl: String(raw.presentationUrl || '')
  };
}

export function formatCitizenIdInput(value) {
  const raw = String(value || '').trim();
  const digitsOnly = raw.replace(/\D/g, '');
  if (/^[\d-]+$/.test(raw) && digitsOnly.length === 13) {
    return `${digitsOnly[0]}-${digitsOnly.slice(1, 5)}-${digitsOnly.slice(5, 10)}-${digitsOnly.slice(10, 12)}-${digitsOnly[12]}`;
  }
  return raw;
}

const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailFormat(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) return false;
  return EMAIL_FORMAT_REGEX.test(trimmed);
}

export function isValidThaiPhone(phone) {
  const digits = String(phone || '').replace(/[-\s]/g, '');
  return /^\d{9,10}$/.test(digits);
}

export function validateSubmissionStep(form, step, isDraft = false, options = {}) {
  const requiresPrototype = options?.requiresPrototype !== false;

  if (isDraft) {
    if (!String(form?.titleTh || '').trim()) {
      return 'กรุณาระบุชื่อผลงานภาษาไทยอย่างน้อย 1 รายการ เพื่อบันทึกแบบร่าง';
    }
    return '';
  }

  if (!step || step === 1) {
    if (!String(form?.titleTh || '').trim()) {
      return 'กรุณาระบุชื่อผลงานสิ่งประดิษฐ์หรือนวัตกรรม (ภาษาไทย)';
    }
    if (!String(form?.teamName || '').trim()) {
      return 'กรุณาระบุชื่อทีม';
    }
    if (!String(form?.affiliation || '').trim()) {
      return 'กรุณาระบุสังกัด (คณะ โรงเรียน สถาบัน หรือหน่วยงาน)';
    }
    if (!String(form?.abstractTh || '').trim()) {
      return 'กรุณากรอกสรุปผลงานโดยย่อ (3–5 บรรทัด)';
    }
    const devStatus = normalizeEnumCode(form?.developmentStatus, DEVELOPMENT_STATUS_CODES);
    if (!devStatus) {
      return 'กรุณาระบุสถานะการพัฒนาผลงาน (ผลงานใหม่หรือต่อยอดจากผลงานเดิม)';
    }
    if (devStatus === 'EXTENDED' && !String(form?.developmentNote || '').trim()) {
      return 'กรุณาระบุส่วนที่ปรับปรุง / พัฒนาเพิ่มเติมสำหรับผลงานต่อยอด';
    }
    const awardStatus = normalizeEnumCode(form?.priorAwardStatus, PRIOR_AWARD_CODES);
    if (!awardStatus) {
      return 'กรุณาระบุประวัติการได้รับรางวัลของผลงาน';
    }
    if (awardStatus === 'AWARDED' && !String(form?.priorAwardDetail || '').trim()) {
      return 'กรุณาระบุชื่อรางวัล หน่วยงานผู้จัด และปี พ.ศ. ที่เคยได้รับ';
    }
    const stage = normalizeEnumCode(form?.prototypeStage, PROTOTYPE_STAGE_CODES);
    if (!stage) {
      return 'กรุณาเลือกระดับความพร้อมของชิ้นงานต้นแบบ (Prototype Stage)';
    }
    const targets = normalizeTargetUsersList(form?.targetUsers);
    if (targets.length === 0) {
      return 'กรุณาเลือกกลุ่มเป้าหมายผู้ใช้ประโยชน์อย่างน้อย 1 กลุ่ม';
    }
    const ipStatus = normalizeEnumCode(form?.ipStatus, IP_STATUS_CODES);
    if (!ipStatus) {
      return 'กรุณาระบุสถานภาพทรัพย์สินทางปัญญา (IP Status)';
    }
    if ((ipStatus === 'PENDING' || ipStatus === 'REGISTERED') && !normalizeEnumCode(form?.ipType, IP_TYPE_CODES)) {
      return 'กรุณาเลือกประเภททรัพย์สินทางปัญญา';
    }
  }

  if (!step || step === 2) {
    const validMembers = Array.isArray(form?.members)
      ? form.members
          .map((m, idx) =>
            typeof m === 'string'
              ? { fullName: m.trim(), role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก', memberStatus: '' }
              : {
                  fullName: String(m?.fullName || '').trim(),
                  role: String(m?.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')).trim(),
                  memberStatus: normalizeMemberStatusCode(m?.memberStatus)
                }
          )
          .filter((m) => m.fullName)
      : [];
    if (validMembers.length === 0) {
      return 'กรุณาระบุชื่อสมาชิกทีมอย่างน้อย 1 ท่าน (หัวหน้าทีม)';
    }
    if (validMembers.length > MAX_TEAM_MEMBERS) {
      return `จำนวนสมาชิกในทีมต้องไม่เกิน ${MAX_TEAM_MEMBERS} คน (ส่งเดี่ยวหรือทีม 3–5 คน)`;
    }
    if (validMembers.some((m) => !m.memberStatus)) {
      return 'กรุณาเลือกสถานภาพของสมาชิกทีมทุกคน (อาจารย์ / นักเรียน/นักศึกษา / บุคคลทั่วไป)';
    }
    if (form?.educationLevel === 'below_higher') {
      const hasAllAdvisor =
        String(form?.advisorName || '').trim() &&
        String(form?.advisorAffiliation || '').trim() &&
        String(form?.advisorPhone || '').trim() &&
        String(form?.advisorEmail || '').trim();
      if (!hasAllAdvisor) {
        return 'ประเภทต่ำกว่าอุดมศึกษา (มัธยมศึกษาหรืออาชีวศึกษา) กรุณากรอกข้อมูลอาจารย์ที่ปรึกษาให้ครบทั้ง 4 ช่อง (ชื่อ-สกุล สังกัด เบอร์โทร และอีเมล)';
      }
    }
    const advisorPhone = String(form?.advisorPhone || '').trim();
    if (advisorPhone && !isValidThaiPhone(advisorPhone)) {
      return 'เบอร์โทรศัพท์ของอาจารย์ที่ปรึกษาไม่ถูกต้อง (กรุณากรอกตัวเลข 9–10 หลัก)';
    }
    const advisorEmail = String(form?.advisorEmail || '').trim();
    if (advisorEmail && !isValidEmailFormat(advisorEmail)) {
      return 'รูปแบบอีเมลของอาจารย์ที่ปรึกษาไม่ถูกต้อง (ตัวอย่าง name@domain.com)';
    }
    const pc = form?.primaryCoordinator || {};
    if (!String(pc.name || '').trim()) {
      return 'กรุณาระบุชื่อผู้ประสานงานหลัก';
    }
    if (!String(pc.phone || '').trim()) {
      return 'กรุณาระบุเบอร์โทรศัพท์ของผู้ประสานงานหลัก';
    }
    if (!isValidThaiPhone(pc.phone)) {
      return 'เบอร์โทรศัพท์ของผู้ประสานงานหลักไม่ถูกต้อง (กรุณากรอกตัวเลข 9–10 หลัก)';
    }
    if (!String(pc.email || '').trim()) {
      return 'กรุณาระบุอีเมลของผู้ประสานงานหลัก';
    }
    if (!isValidEmailFormat(pc.email)) {
      return 'รูปแบบอีเมลของผู้ประสานงานหลักไม่ถูกต้อง (ตัวอย่าง name@domain.com)';
    }
    const sc = form?.secondaryCoordinator || {};
    const scPhone = String(sc.phone || '').trim();
    if (scPhone && !isValidThaiPhone(scPhone)) {
      return 'เบอร์โทรศัพท์ของผู้ประสานงานสำรองไม่ถูกต้อง (กรุณากรอกตัวเลข 9–10 หลัก)';
    }
    const scEmail = String(sc.email || '').trim();
    if (scEmail && !isValidEmailFormat(scEmail)) {
      return 'รูปแบบอีเมลของผู้ประสานงานสำรองไม่ถูกต้อง (ตัวอย่าง name@domain.com)';
    }
  }

  if (!step || step === 3) {
    const proposal = String(form?.proposalPdfUrl || form?.documentUrl || '').trim();
    if (!proposal) {
      return 'กรุณาอัปโหลดไฟล์ PDF แบบเสนอโครงการ';
    }
    const videoCheck = validateVideoUrl(form?.videoUrl, { required: true });
    if (!videoCheck.valid) {
      return videoCheck.error;
    }
    if (!String(form?.coverImage || '').trim()) {
      return 'กรุณาอัปโหลดรูปภาพผลงานหรือชิ้นงานต้นแบบ';
    }
    if (requiresPrototype && form?.hasPrototypeConfirmed !== true) {
      return 'กรุณายืนยันว่าผลงานมีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำตามกติกา ไม่รับพิจารณาผลงานที่เป็นเพียงแนวคิด';
    }
    if (form?.ipOriginalityConfirmed !== true) {
      return 'กรุณายืนยันคำรับรองด้านความเป็นเจ้าของผลงานและทรัพย์สินทางปัญญา';
    }
    if (form?.publicationConsentConfirmed !== true) {
      return 'กรุณายืนยันความยินยอมในการเผยแพร่ผลงานเพื่อประโยชน์ทางวิชาการและประชาสัมพันธ์';
    }
  }

  return '';
}

export function buildSubmissionApiPayload(form, isDraft = false, userId = 'guest-user') {
  const proposalPdfUrl = String(form?.proposalPdfUrl || form?.documentUrl || '').trim();
  const videoUrl = String(form?.videoUrl || '').trim();
  const posterUrl = String(form?.posterUrl || '').trim();
  const imageUrl = String(form?.coverImage || '').trim();
  const presentationUrl = String(form?.presentationUrl || '').trim();

  const members = (Array.isArray(form?.members) ? form.members : [])
    .map((m, idx) => {
      if (typeof m === 'string') {
        return { fullName: m.trim(), role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก', memberStatus: '', idCard: '' };
      }
      return {
        fullName: String(m?.fullName || '').trim(),
        role: String(m?.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')).trim(),
        memberStatus: normalizeMemberStatusCode(m?.memberStatus),
        idCard: formatCitizenIdInput(m?.idCard || '')
      };
    })
    .filter(m => m.fullName);

  const primaryCoordinator = {
    name: String(form?.primaryCoordinator?.name || '').trim(),
    idCard: formatCitizenIdInput(form?.primaryCoordinator?.idCard || ''),
    phone: String(form?.primaryCoordinator?.phone || '').trim(),
    email: String(form?.primaryCoordinator?.email || '').trim()
  };

  const secondaryCoordinator = {
    name: String(form?.secondaryCoordinator?.name || '').trim(),
    idCard: formatCitizenIdInput(form?.secondaryCoordinator?.idCard || ''),
    phone: String(form?.secondaryCoordinator?.phone || '').trim(),
    email: String(form?.secondaryCoordinator?.email || '').trim()
  };

  const developmentStatus = normalizeEnumCode(form?.developmentStatus, DEVELOPMENT_STATUS_CODES);
  const developmentNote = developmentStatus === 'EXTENDED' ? String(form?.developmentNote || '').trim() : '';

  const priorAwardStatus = normalizeEnumCode(form?.priorAwardStatus, PRIOR_AWARD_CODES);
  const priorAwardDetail = priorAwardStatus === 'AWARDED' ? String(form?.priorAwardDetail || '').trim() : '';

  const prototypeStage = normalizeEnumCode(form?.prototypeStage, PROTOTYPE_STAGE_CODES);
  const targetUsers = normalizeTargetUsersList(form?.targetUsers);
  const targetUsersOther = targetUsers.includes('EDUCATION_OTHER') ? String(form?.targetUsersOther || '').trim() : '';

  const ipStatus = normalizeEnumCode(form?.ipStatus, IP_STATUS_CODES);
  const hasIpFiling = ipStatus === 'PENDING' || ipStatus === 'REGISTERED';
  const ipType = hasIpFiling ? normalizeEnumCode(form?.ipType, IP_TYPE_CODES) : '';
  const ipApplicationNo = hasIpFiling ? String(form?.ipApplicationNo || '').trim() : '';
  const ipFilingDate = hasIpFiling ? String(form?.ipFilingDate || '').trim() : '';

  const trimmedId = String(form?.id || '').trim();

  return {
    ...(trimmedId ? { id: trimmedId } : {}),
    titleTh: String(form?.titleTh || '').trim(),
    titleEn: String(form?.titleEn || '').trim(),
    category: normalizeCategoryCode(form?.category),
    educationLevel: form?.educationLevel || 'general_public',
    hasPrototypeConfirmed: Boolean(form?.hasPrototypeConfirmed),
    ipOriginalityConfirmed: Boolean(form?.ipOriginalityConfirmed),
    publicationConsentConfirmed: Boolean(form?.publicationConsentConfirmed),
    teamName: String(form?.teamName || '').trim(),
    affiliation: String(form?.affiliation || '').trim(),
    advisorName: String(form?.advisorName || '').trim(),
    advisorAffiliation: String(form?.advisorAffiliation || '').trim(),
    advisorPhone: String(form?.advisorPhone || '').trim(),
    advisorEmail: String(form?.advisorEmail || '').trim(),
    abstractTh: String(form?.abstractTh || '').trim(),
    developmentStatus,
    developmentNote,
    priorAwardStatus,
    priorAwardDetail,
    prototypeStage,
    targetUsers,
    targetUsersOther,
    ipStatus,
    ipType,
    ipApplicationNo,
    ipFilingDate,
    members,
    primaryCoordinator,
    secondaryCoordinator,
    files: {
      proposalPdfUrl,
      videoUrl,
      posterUrl,
      imageUrl,
      presentationUrl
    },
    proposalPdfUrl,
    documentUrl: proposalPdfUrl,
    videoUrl,
    posterUrl,
    coverImage: imageUrl,
    presentationUrl,
    isDraft: Boolean(isDraft),
    userId: userId || 'guest-user'
  };
}

export function hydrateSubmissionFormFromServer(record) {
  const base = createInitialSubmissionForm();
  if (!record || typeof record !== 'object') return base;

  const categoryCode = normalizeCategoryCode(record.category);

  const levelCode =
    typeof record.educationLevel === 'object' && record.educationLevel !== null
      ? record.educationLevel.code || 'general_public'
      : record.educationLevel || 'general_public';

  const hasPrototypeConfirmed = Boolean(
    record.hasPrototypeConfirmed ??
      record.declarations?.hasPrototypeConfirmed ??
      (record.status && record.status !== 'DRAFT')
  );
  const ipOriginalityConfirmed = Boolean(
    record.ipOriginalityConfirmed ?? record.declarations?.ipOriginalityConfirmed ?? false
  );
  const publicationConsentConfirmed = Boolean(
    record.publicationConsentConfirmed ?? record.declarations?.publicationConsentConfirmed ?? false
  );
  const declarationsConfirmedAt =
    record.declarationsConfirmedAt ?? record.declarations?.confirmedAt ?? null;

  const rawMembers =
    Array.isArray(record.memberDetails) && record.memberDetails.length > 0
      ? record.memberDetails
      : Array.isArray(record.members)
      ? record.members
      : [];

  const members =
    rawMembers.length > 0
      ? rawMembers.map((m, idx) => {
          if (typeof m === 'string') {
            return { fullName: m, role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก', memberStatus: '', idCard: '' };
          }
          return {
            fullName: String(m?.fullName || '').trim(),
            role: String(m?.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก')).trim(),
            memberStatus: normalizeMemberStatusCode(m?.memberStatus),
            idCard: formatCitizenIdInput(m?.idCard || '')
          };
        })
      : base.members;

  const proposalPdfUrl =
    record.artifacts?.proposalPdfUrl || record.proposalPdfUrl || record.documentUrl || '';
  const videoUrl = record.artifacts?.videoUrl || record.videoUrl || '';
  const posterUrl = record.artifacts?.posterUrl || record.posterUrl || '';
  const coverImage =
    record.artifacts?.imageUrl || record.coverImage || record.image || '';
  const presentationUrl =
    record.artifacts?.presentationUrl || record.presentationUrl || '';

  const screening = record.screening && typeof record.screening === 'object' ? record.screening : {};
  const developmentStatus = normalizeEnumCode(
    screening.developmentStatus ?? record.developmentStatus,
    DEVELOPMENT_STATUS_CODES
  );
  const priorAwardStatus = normalizeEnumCode(
    screening.priorAwardStatus ?? record.priorAwardStatus,
    PRIOR_AWARD_CODES
  );
  const prototypeStage = normalizeEnumCode(
    screening.prototypeStage ?? record.prototypeStage,
    PROTOTYPE_STAGE_CODES
  );
  const targetUsers = normalizeTargetUsersList(screening.targetUsers ?? record.targetUsers);
  const ipStatus = normalizeEnumCode(screening.ipStatus ?? record.ipStatus, IP_STATUS_CODES);
  const ipType = normalizeEnumCode(screening.ipType ?? record.ipType, IP_TYPE_CODES);

  return {
    ...base,
    id: String(record.id || ''),
    trackingCode: String(record.trackingCode || ''),
    status: String(record.status || 'SUBMITTED'),
    round1Status: String(record.round1Status || record.rounds?.round1?.status || 'PENDING'),
    titleTh: String(record.titleTh || ''),
    titleEn: String(record.titleEn || ''),
    category: categoryCode,
    educationLevel: levelCode,
    hasPrototypeConfirmed,
    ipOriginalityConfirmed,
    publicationConsentConfirmed,
    declarationsConfirmedAt,
    teamName: String(record.teamName || ''),
    affiliation: String(record.affiliation || record.institution || ''),
    advisorName: String(record.advisorName || record.advisor?.name || ''),
    advisorAffiliation: String(record.advisorAffiliation || record.advisor?.affiliation || ''),
    advisorPhone: String(record.advisorPhone || record.advisor?.phone || ''),
    advisorEmail: String(record.advisorEmail || record.advisor?.email || ''),
    abstractTh: String(record.abstractTh || ''),
    developmentStatus,
    developmentNote: String(screening.developmentNote ?? record.developmentNote ?? ''),
    priorAwardStatus,
    priorAwardDetail: String(screening.priorAwardDetail ?? record.priorAwardDetail ?? ''),
    prototypeStage,
    targetUsers,
    targetUsersOther: String(screening.targetUsersOther ?? record.targetUsersOther ?? ''),
    ipStatus,
    ipType,
    ipApplicationNo: String(screening.ipApplicationNo ?? record.ipApplicationNo ?? ''),
    ipFilingDate: String(screening.ipFilingDate ?? record.ipFilingDate ?? ''),
    members,
    primaryCoordinator: {
      name: String(record.primaryCoordinator?.name || record.primaryCoordName || ''),
      idCard: formatCitizenIdInput(record.primaryCoordinator?.idCard || record.primaryCoordIdCard || ''),
      phone: String(record.primaryCoordinator?.phone || record.primaryCoordPhone || ''),
      email: String(record.primaryCoordinator?.email || record.primaryCoordEmail || '')
    },
    secondaryCoordinator: {
      name: String(record.secondaryCoordinator?.name || record.secondaryCoordName || ''),
      idCard: formatCitizenIdInput(record.secondaryCoordinator?.idCard || record.secondaryCoordIdCard || ''),
      phone: String(record.secondaryCoordinator?.phone || record.secondaryCoordPhone || ''),
      email: String(record.secondaryCoordinator?.email || record.secondaryCoordEmail || '')
    },
    proposalPdfUrl,
    documentUrl: proposalPdfUrl,
    videoUrl,
    posterUrl,
    coverImage,
    presentationUrl
  };
}

export function isSubmissionDeadlinePassed(deadlineIso, nowMs = Date.now()) {
  if (!deadlineIso) return false;
  const parsed = new Date(deadlineIso).getTime();
  if (Number.isNaN(parsed)) return false;
  return nowMs > parsed;
}

function pickNonEmptyString(...candidates) {
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return '';
}

export function normalizeStatusDossier(raw) {
  const code = String(raw?.trackingCode || '').toUpperCase().trim();
  const preset = FALLBACK_DOSSIERS[code] || {};
  const merged = { ...preset, ...(raw || {}) };

  const codeYearMatch = code.match(/^KMUTNB-(\d{4})-/);
  const resolvedYear =
    Number(merged.year) ||
    Number(merged.competitionYear?.year) ||
    (codeYearMatch ? Number(codeYearMatch[1]) : 0) ||
    2570;
  const isLegacy2569 = resolvedYear <= 2569 || code.includes('-2569-');

  const categoryCode = merged.category
    ? normalizeCategoryCode(merged.category)
    : isLegacy2569
    ? 'energy_environment'
    : 'agri_food';

  const rawLevelCode =
    typeof merged.educationLevel === 'object' && merged.educationLevel !== null
      ? merged.educationLevel.code || merged.educationLevel.id || ''
      : typeof merged.educationLevel === 'string'
      ? merged.educationLevel.trim()
      : '';
  const levelCode = rawLevelCode || (isLegacy2569 ? 'higher_and_above' : 'general_public');

  const isRoyalTrophy =
    typeof merged.isRoyalTrophy === 'boolean'
      ? merged.isRoyalTrophy
      : typeof merged.competitionYearLevel?.isRoyalTrophy === 'boolean'
      ? merged.competitionYearLevel.isRoyalTrophy
      : isLegacy2569 || levelCode === 'general_public' || levelCode === 'higher_and_above';

  const trophyShortTh =
    pickNonEmptyString(merged.trophyShortTh, merged.competitionYearLevel?.trophyShortTh) ||
    (isRoyalTrophy
      ? (isLegacy2569 ? ROYAL_TROPHY_SHORT_TH_2570 : HONORARY_TROPHY_SHORT_TH_2570)
      : KMUTNB_TROPHY_SHORT_TH_2570);

  const categoryNameTh =
    pickNonEmptyString(
      merged.categoryNameTh,
      merged.competitionYearCategory?.customNameTh,
      typeof merged.category === 'object' && merged.category !== null
        ? merged.category.nameTh
        : '',
      CATEGORY_LABELS_TH[categoryCode],
      categoryCode
    ) || 'General Innovation';

  const legacy2569LevelLabel =
    isLegacy2569 && levelCode === 'below_higher'
      ? 'ระดับต่ำกว่าอุดมศึกษา'
      : isLegacy2569 && levelCode === 'higher_and_above'
      ? 'ระดับอุดมศึกษาและบุคคลทั่วไป'
      : '';

  const educationLevelNameTh =
    pickNonEmptyString(
      merged.educationLevelNameTh,
      merged.competitionYearLevel?.customNameTh,
      typeof merged.educationLevel === 'object' && merged.educationLevel !== null
        ? merged.educationLevel.nameTh
        : '',
      legacy2569LevelLabel,
      LEVEL_LABELS_TH[levelCode],
      levelCode
    ) || 'บุคคลทั่วไป';

  let formattedDate = merged.submittedAt || '4 พฤศจิกายน 2569';
  if (formattedDate && typeof formattedDate === 'string' && formattedDate.includes('T')) {
    try {
      formattedDate = new Date(formattedDate).toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {}
  }

  let memberDetails = [];
  if (Array.isArray(merged.memberDetails) && merged.memberDetails.length > 0) {
    memberDetails = merged.memberDetails.map((m, idx) => ({
      orderIndex: m.orderIndex || idx + 1,
      fullName: m.fullName || '',
      role: m.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก'),
      memberStatus: normalizeMemberStatusCode(m.memberStatus),
      idCard: m.idCard || ''
    }));
  } else if (Array.isArray(merged.members) && merged.members.length > 0) {
    memberDetails = merged.members.map((m, idx) => {
      if (typeof m === 'string') {
        return { orderIndex: idx + 1, fullName: m, role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก', memberStatus: '', idCard: '' };
      }
      return {
        orderIndex: idx + 1,
        fullName: m.fullName || '',
        role: m.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก'),
        memberStatus: normalizeMemberStatusCode(m.memberStatus),
        idCard: m.idCard || ''
      };
    });
  } else if (preset.memberDetails) {
    memberDetails = preset.memberDetails.map((m, idx) => ({
      orderIndex: m.orderIndex || idx + 1,
      fullName: m.fullName || '',
      role: m.role || (idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก'),
      memberStatus: normalizeMemberStatusCode(m.memberStatus),
      idCard: m.idCard || ''
    }));
  } else {
    memberDetails = [
      { orderIndex: 1, fullName: merged.teamName || 'หัวหน้าทีม', role: 'หัวหน้าทีม', memberStatus: '', idCard: '' }
    ];
  }

  const rounds = merged.rounds || {
    round1: {
      label: 'รอบคัดเลือกเอกสาร',
      status: merged.round1Status || (merged.status === 'AWARDED' ? 'PASSED' : 'PENDING')
    },
    round2: {
      label: 'รอบนำเสนอผลงานออนไลน์',
      status: merged.round2Status || (merged.status === 'AWARDED' ? 'PASSED' : 'PENDING')
    },
    round3: {
      label: 'รอบตัดสิน',
      status: merged.round3Status || (merged.status === 'AWARDED' ? 'PASSED' : 'PENDING'),
      result: merged.round3Result || ''
    }
  };

  const artifacts = {
    proposalPdfUrl: merged.artifacts?.proposalPdfUrl || merged.proposalPdfUrl || merged.documentUrl || '',
    videoUrl: merged.artifacts?.videoUrl || merged.videoUrl || '',
    posterUrl: merged.artifacts?.posterUrl || merged.posterUrl || '',
    imageUrl: merged.artifacts?.imageUrl || merged.coverImage || merged.image || '',
    presentationUrl: merged.artifacts?.presentationUrl || merged.presentationUrl || ''
  };

  const screeningRaw = merged.screening && typeof merged.screening === 'object' ? merged.screening : {};
  const developmentStatus = normalizeEnumCode(
    screeningRaw.developmentStatus ?? merged.developmentStatus,
    DEVELOPMENT_STATUS_CODES
  );
  const developmentNote = String(screeningRaw.developmentNote ?? merged.developmentNote ?? '').trim();
  const priorAwardStatus = normalizeEnumCode(
    screeningRaw.priorAwardStatus ?? merged.priorAwardStatus,
    PRIOR_AWARD_CODES
  );
  const priorAwardDetail = String(screeningRaw.priorAwardDetail ?? merged.priorAwardDetail ?? '').trim();
  const prototypeStage = normalizeEnumCode(
    screeningRaw.prototypeStage ?? merged.prototypeStage,
    PROTOTYPE_STAGE_CODES
  );
  const targetUsers = normalizeTargetUsersList(screeningRaw.targetUsers ?? merged.targetUsers);
  const targetUsersOther = String(screeningRaw.targetUsersOther ?? merged.targetUsersOther ?? '').trim();
  const ipStatus = normalizeEnumCode(screeningRaw.ipStatus ?? merged.ipStatus, IP_STATUS_CODES);
  const ipType = normalizeEnumCode(screeningRaw.ipType ?? merged.ipType, IP_TYPE_CODES);
  const ipApplicationNo = String(screeningRaw.ipApplicationNo ?? merged.ipApplicationNo ?? '').trim();
  const ipFilingDate = String(screeningRaw.ipFilingDate ?? merged.ipFilingDate ?? '').trim();

  const advisor = {
    name: String(merged.advisor?.name ?? merged.advisorName ?? '').trim(),
    affiliation: String(merged.advisor?.affiliation ?? merged.advisorAffiliation ?? '').trim(),
    phone: String(merged.advisor?.phone ?? merged.advisorPhone ?? '').trim(),
    email: String(merged.advisor?.email ?? merged.advisorEmail ?? '').trim()
  };

  const hasPrototypeConfirmed = Boolean(
    merged.hasPrototypeConfirmed ??
      merged.declarations?.hasPrototypeConfirmed ??
      (merged.status !== 'DRAFT')
  );
  const ipOriginalityConfirmed = Boolean(
    merged.ipOriginalityConfirmed ?? merged.declarations?.ipOriginalityConfirmed ?? false
  );
  const publicationConsentConfirmed = Boolean(
    merged.publicationConsentConfirmed ?? merged.declarations?.publicationConsentConfirmed ?? false
  );
  const declarationsConfirmedAt =
    merged.declarationsConfirmedAt ?? merged.declarations?.confirmedAt ?? null;

  return {
    id: String(merged.id || ''),
    userId: String(merged.userId || ''),
    canEditArtifacts: Boolean(merged.canEditArtifacts),
    year: resolvedYear,
    trackingCode: code || 'KMUTNB-2570-0001',
    submittedAt: formattedDate,
    teamName: merged.teamName || 'ทีมสร้างสรรค์นวัตกรรม',
    category: categoryCode,
    categoryNameTh,
    educationLevel: levelCode,
    educationLevelNameTh,
    isRoyalTrophy,
    trophyShortTh,
    hasPrototypeConfirmed,
    ipOriginalityConfirmed,
    publicationConsentConfirmed,
    declarationsConfirmedAt,
    declarations: {
      hasPrototypeConfirmed,
      ipOriginalityConfirmed,
      publicationConsentConfirmed,
      confirmedAt: declarationsConfirmedAt
    },
    affiliation: merged.affiliation || merged.institution || 'ไม่ระบุสังกัด',
    advisorName: advisor.name,
    advisorAffiliation: advisor.affiliation,
    advisorPhone: advisor.phone,
    advisorEmail: advisor.email,
    advisor,
    titleTh: merged.titleTh || 'โครงงานสิ่งประดิษฐ์และนวัตกรรม',
    titleEn: merged.titleEn || '',
    abstractTh: merged.abstractTh || 'ไม่มีรายละเอียดเพิ่มเติม',
    developmentStatus,
    developmentNote,
    priorAwardStatus,
    priorAwardDetail,
    prototypeStage,
    targetUsers,
    targetUsersOther,
    ipStatus,
    ipType,
    ipApplicationNo,
    ipFilingDate,
    screening: {
      developmentStatus,
      developmentNote,
      priorAwardStatus,
      priorAwardDetail,
      prototypeStage,
      targetUsers,
      targetUsersOther,
      ipStatus,
      ipType,
      ipApplicationNo,
      ipFilingDate
    },
    teamSizeWarning: typeof merged.teamSizeWarning === 'boolean' ? merged.teamSizeWarning : memberDetails.length === 2,
    memberDetails,
    primaryCoordinator: {
      name: merged.primaryCoordinator?.name || preset.primaryCoordinator?.name || '',
      idCard: merged.primaryCoordinator?.idCard || preset.primaryCoordinator?.idCard || '',
      phone: merged.primaryCoordinator?.phone || preset.primaryCoordinator?.phone || '',
      email: merged.primaryCoordinator?.email || preset.primaryCoordinator?.email || ''
    },
    secondaryCoordinator: {
      name: merged.secondaryCoordinator?.name || preset.secondaryCoordinator?.name || '',
      idCard: merged.secondaryCoordinator?.idCard || preset.secondaryCoordinator?.idCard || '',
      phone: merged.secondaryCoordinator?.phone || preset.secondaryCoordinator?.phone || '',
      email: merged.secondaryCoordinator?.email || preset.secondaryCoordinator?.email || ''
    },
    rounds,
    artifacts,
    status: merged.status || 'SUBMITTED',
    feedback:
      merged.feedback !== undefined &&
      merged.feedback !== null &&
      (merged.feedback !== '' || merged.canEditArtifacts === false)
        ? merged.feedback
        : 'ระบบบันทึกข้อเสนอโครงการเรียบร้อยแล้ว อยู่ระหว่างรอคณะกรรมการพิจารณา'
  };
}

export function getScreeningSummaryBadges(record) {
  if (!record || typeof record !== 'object') return [];
  const badges = [];
  const screening = record.screening && typeof record.screening === 'object' ? record.screening : {};

  const prototypeStage = normalizeEnumCode(
    screening.prototypeStage ?? record.prototypeStage,
    PROTOTYPE_STAGE_CODES
  );
  if (prototypeStage) {
    const opt = PROTOTYPE_STAGE_OPTIONS.find((o) => o.value === prototypeStage);
    const tone =
      prototypeStage === 'READY_COMMERCIAL'
        ? 'success'
        : prototypeStage === 'FIELD_TESTED'
        ? 'info'
        : 'neutral';
    badges.push({ label: `ต้นแบบ: ${opt.shortLabel}`, tone, detail: opt.label });
  }

  const developmentStatus = normalizeEnumCode(
    screening.developmentStatus ?? record.developmentStatus,
    DEVELOPMENT_STATUS_CODES
  );
  const developmentNote = String(screening.developmentNote ?? record.developmentNote ?? '').trim();
  if (developmentStatus === 'NEW') {
    badges.push({ label: 'ผลงานใหม่', tone: 'neutral' });
  } else if (developmentStatus === 'EXTENDED') {
    badges.push({
      label: 'ต่อยอดจากผลงานเดิม',
      tone: 'info',
      ...(developmentNote ? { detail: developmentNote } : {})
    });
  }

  const priorAwardStatus = normalizeEnumCode(
    screening.priorAwardStatus ?? record.priorAwardStatus,
    PRIOR_AWARD_CODES
  );
  const priorAwardDetail = String(screening.priorAwardDetail ?? record.priorAwardDetail ?? '').trim();
  if (priorAwardStatus === 'NONE') {
    badges.push({ label: 'ไม่เคยได้รับรางวัล', tone: 'neutral' });
  } else if (priorAwardStatus === 'AWARDED') {
    badges.push({
      label: 'เคยได้รับรางวัล',
      tone: 'warning',
      ...(priorAwardDetail ? { detail: priorAwardDetail } : {})
    });
  }

  const ipStatus = normalizeEnumCode(screening.ipStatus ?? record.ipStatus, IP_STATUS_CODES);
  const ipType = normalizeEnumCode(screening.ipType ?? record.ipType, IP_TYPE_CODES);
  const ipApplicationNo = String(screening.ipApplicationNo ?? record.ipApplicationNo ?? '').trim();
  const ipFilingDate = String(screening.ipFilingDate ?? record.ipFilingDate ?? '').trim();
  if (ipStatus) {
    const ipTypeOpt = IP_TYPE_OPTIONS.find((o) => o.value === ipType);
    const ipDetailParts = [
      ipApplicationNo ? `เลขที่ ${ipApplicationNo}` : '',
      ipFilingDate ? `วันที่ ${ipFilingDate}` : ''
    ].filter(Boolean);
    const ipDetail = ipDetailParts.join(' • ');
    if (ipStatus === 'NONE') {
      badges.push({ label: 'IP: ยังไม่ได้ยื่นจดทะเบียน', tone: 'neutral' });
    } else if (ipStatus === 'PENDING') {
      badges.push({
        label: `IP: อยู่ระหว่างยื่น${ipTypeOpt ? ` (${ipTypeOpt.label})` : ''}`,
        tone: 'info',
        ...(ipDetail ? { detail: ipDetail } : {})
      });
    } else if (ipStatus === 'REGISTERED') {
      badges.push({
        label: `IP: จดทะเบียนแล้ว${ipTypeOpt ? ` (${ipTypeOpt.label})` : ''}`,
        tone: 'success',
        ...(ipDetail ? { detail: ipDetail } : {})
      });
    }
  }

  const targetUsers = normalizeTargetUsersList(screening.targetUsers ?? record.targetUsers);
  const targetUsersOther = String(screening.targetUsersOther ?? record.targetUsersOther ?? '').trim();
  if (targetUsers.length > 0) {
    const labels = targetUsers
      .map((code) => TARGET_USER_OPTIONS.find((o) => o.value === code)?.shortLabel)
      .filter(Boolean);
    if (labels.length > 0) {
      badges.push({
        label: `กลุ่มเป้าหมาย: ${labels.join(', ')}`,
        tone: 'neutral',
        ...(targetUsersOther ? { detail: targetUsersOther } : {})
      });
    }
  }

  const memberCount = Array.isArray(record.memberDetails)
    ? record.memberDetails.filter((m) => String(m?.fullName || '').trim()).length
    : Array.isArray(record.members)
    ? record.members.filter((m) => String(typeof m === 'string' ? m : m?.fullName || '').trim()).length
    : 0;
  if (memberCount > 0) {
    badges.push({ label: `สมาชิก ${memberCount} คน`, tone: 'neutral' });
  }
  if (memberCount === 2 || record.teamSizeWarning === true) {
    badges.push({
      label: 'ทีม 2 คน — โปรดตรวจเงื่อนไขกติกา',
      tone: 'warning',
      detail: 'กติการะบุส่งเดี่ยวหรือทีม 3–5 คน'
    });
  }

  return badges;
}

export const DEFAULT_RUBRIC_CRITERIA = [
  {
    id: 'creativity',
    titleTh: 'ความคิดสร้างสรรค์และความใหม่ของนวัตกรรม',
    titleEn: 'Creativity & Novelty',
    weight: 25
  },
  {
    id: 'prototype',
    titleTh: 'ความสมบูรณ์และประสิทธิภาพของชิ้นงานต้นแบบ',
    titleEn: 'Prototype Readiness & Performance',
    weight: 25
  },
  {
    id: 'impact',
    titleTh: 'การนำไปใช้งานจริงและผลลัพธ์ที่วัดผลได้',
    titleEn: 'Practical Application & Measurable Impact',
    weight: 20
  },
  {
    id: 'sustainability',
    titleTh: 'ศักยภาพเชิงพาณิชย์ สังคม และความยั่งยืน',
    titleEn: 'Commercial, Social & Sustainability Potential',
    weight: 15
  },
  {
    id: 'presentation',
    titleTh: 'ความชัดเจนของเอกสาร โปสเตอร์ และการนำเสนอ',
    titleEn: 'Clarity of Documentation, Poster & Presentation',
    weight: 15
  }
];

export const RUBRIC_SCORE_LEVELS = [
  { score: 5, label: 'ดีเยี่ยม' },
  { score: 4, label: 'ดีมาก' },
  { score: 3, label: 'ปานกลาง' },
  { score: 2, label: 'พอใช้' },
  { score: 1, label: 'ต้องปรับปรุง' }
];

export function calculateWeightedRubricScore(scores = {}, criteria = DEFAULT_RUBRIC_CRITERIA) {
  const list = Array.isArray(criteria) && criteria.length > 0 ? criteria : DEFAULT_RUBRIC_CRITERIA;
  let total = 0;
  for (const item of list) {
    const val = Number(scores?.[item.id]);
    const weight = Number(item.weight) || 0;
    if (Number.isFinite(val) && val >= 1 && val <= 5) {
      total += (val / 5) * weight;
    }
  }
  return Math.round(total * 100) / 100;
}

export function validateRubricWeights(criteria = []) {
  if (!Array.isArray(criteria) || criteria.length === 0) {
    return 'กรุณาระบุเกณฑ์การให้คะแนนอย่างน้อย 1 ข้อ';
  }
  let sum = 0;
  for (let i = 0; i < criteria.length; i++) {
    const item = criteria[i];
    if (!item || !String(item.titleTh || '').trim()) {
      return `กรุณาระบุชื่อเกณฑ์ข้อที่ ${i + 1}`;
    }
    const w = Number(item.weight);
    if (!Number.isFinite(w) || w <= 0) {
      return `ค่าน้ำหนักของ "${item.titleTh}" ต้องมากกว่า 0%`;
    }
    sum += w;
  }
  if (Math.round(sum * 100) / 100 !== 100) {
    return `ผลรวมค่าน้ำหนักทุกเกณฑ์ต้องเท่ากับ 100% พอดี (ปัจจุบันรวมได้ ${sum}%)`;
  }
  return '';
}

export function formatCategoryOptionLabel(cat = {}) {
  const nameTh = String(cat?.nameTh || '').trim();
  const nameEn = String(cat?.nameEn || '').trim();
  if (!nameTh && !nameEn) return String(cat?.code || '');
  if (!nameEn) return nameTh;
  if (!nameTh) return nameEn;
  if (
    nameTh.toLowerCase().includes(nameEn.toLowerCase()) ||
    nameTh.includes('(')
  ) {
    return nameTh;
  }
  return `${nameTh} (${nameEn})`;
}


