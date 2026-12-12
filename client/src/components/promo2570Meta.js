export const EVENT_PROMO_2570_ID = 'event-promo-2570';

export const EVENT_PROMO_2570 = {
  id: EVENT_PROMO_2570_ID,
  trackingCode: 'PROMO-2570-OFFICIAL',
  year: 2570,
  awardTier: 'grand_winner',
  awardNameTh: 'วิดีโอประชาสัมพันธ์โครงการ ประจำปี 2570',
  awardNameEn: 'KMUTNB Innovation Awards 2027 • Official Promo',
  awardBadgeText: 'วิดีโอประชาสัมพันธ์ • 2570',
  prizeDetails:
    'ชิงถ้วยรางวัลเกียรติยศ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท (18 รางวัล) ครบทั้ง 3 ประเภทการแข่งขัน',
  titleTh:
    'เตรียมตัวให้พร้อม • เวที KMUTNB Innovation Awards ประจำปี 2570 กำลังกลับมา',
  titleEn: 'KMUTNB INNOVATION AWARDS 2027 • OFFICIAL CALL FOR ENTRIES',
  category: '3 ประเภท • 5 หมวดนวัตกรรม',
  educationLevel: 'all_tiers',
  teamName: 'อุทยานเทคโนโลยี มจพ. (KMUTNB Techno Park)',
  institution: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ',
  advisorName: 'อุทยานเทคโนโลยี มจพ.',
  organizerTh: 'อุทยานเทคโนโลยี มจพ. (KMUTNB Techno Park)',
  deadlineLabelTh: 'วันนี้ – 28 กุมภาพันธ์ 2570 • สมัครฟรีไม่มีค่าใช้จ่าย',
  abstractTh:
    'เปิดรับสมัครผลงานสิ่งประดิษฐ์และนวัตกรรมระดับประเทศ ประจำปี 2570 สำหรับบุคคลทั่วไป นิสิตนักศึกษา และนักเรียนมัธยมศึกษา/อาชีวศึกษา ที่มีชิ้นงานต้นแบบ (Prototype) ขั้นต่ำ ครอบคลุม 5 หมวดนวัตกรรม ชิงเงินรางวัลรวม 255,000 บาท (18 รางวัล) เปิดรับข้อเสนอโครงการถึง 28 กุมภาพันธ์ 2570',
  coverImage: '/promo-2570-poster.jpg',
  videoUrl: '/promo-2570.mp4',
  videoDuration: '00:42',
};

const PROMO_CHAPTERS = [
  { id: 'promo_hook', time: 0, timeLabel: '00:00', label: 'เปิดฉากปี 2570' },
  { id: 'promo_stage', time: 9, timeLabel: '00:09', label: 'เวทีและชิ้นงานต้นแบบจริง' },
  { id: 'promo_glory', time: 21, timeLabel: '00:21', label: 'พื้นที่ของนวัตกรทุกรุ่น' },
  { id: 'promo_stakes', time: 27, timeLabel: '00:27', label: 'เงินรางวัลรวม 255,000 บาท' },
  { id: 'promo_cta', time: 35, timeLabel: '00:35', label: 'เปิดรับสมัครถึง 28 ก.พ. 2570' },
];

export const isPromo2570Item = (item) =>
  Boolean(item && (item.id === EVENT_PROMO_2570_ID || item.trackingCode === 'PROMO-2570-OFFICIAL'));

export const getPublicPromo2570Item = (isRoyalPublished = false) => {
  if (!isRoyalPublished) {
    return { ...EVENT_PROMO_2570 };
  }
  return {
    ...EVENT_PROMO_2570,
    titleTh:
      'เตรียมตัวให้พร้อม • เวที KMUTNB Innovation Awards ประจำปี 2570 ชิงถ้วยพระราชทานฯ กำลังกลับมา',
    prizeDetails:
      'ชิงถ้วยพระราชทานฯ ถ้วยรางวัล มจพ. และเงินรางวัลรวม 255,000 บาท (18 รางวัล) ครบทั้ง 3 ประเภทการแข่งขัน',
  };
};

export const getPromo2570Chapters = () => PROMO_CHAPTERS.map((ch) => ({ ...ch }));

export const getPromo2570ChapterByTime = (seconds) => {
  const s = Number(seconds) || 0;
  if (s >= 35) return 'promo_cta';
  if (s >= 27) return 'promo_stakes';
  if (s >= 21) return 'promo_glory';
  if (s >= 9) return 'promo_stage';
  return 'promo_hook';
};
