import React, { useId, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  Info,
  Scale,
  Table2,
} from 'lucide-react';
import {
  CATEGORY_META_2570,
  GUIDELINES_SUMMARY_2570,
  getRoundWeightSums,
  getSectionRollups,
  resolveCategoryCriteriaTree,
} from './criteriaTreeUtils';

const DISPLAY_ROUND = 'ROUND_1';

const CRITERIA_CHANGE_DISCLAIMER_TH =
  'หมายเหตุ: เกณฑ์การพิจารณาตัดสินและสัดส่วนคะแนนดังกล่าวอาจมีการเปลี่ยนแปลงได้ตามความเหมาะสมของคณะกรรมการจัดการประกวด โดยจะประกาศแจ้งให้ทราบผ่านเว็บไซต์โครงการ';

const SECTION_OVERVIEW_BY_CATEGORY = {
  agriculture_food: {
    1: 'ความสำคัญของปัญหาภาคเกษตร/อาหาร ความแปลกใหม่ และความต่างจากผลงานเดิม (Prior Art / IP)',
    2: 'ต้นแบบเครื่องจักร/ผลิตภัณฑ์อาหารทำงานและผลิตได้จริง ถูกต้องตามหลักวิชาการ มีผลทดสอบและสุขลักษณะ/ความปลอดภัยผู้บริโภค',
    3: 'ผลลัพธ์เชิงประจักษ์ (เพิ่มผลผลิต ลดต้นทุน ยืดอายุ เพิ่มมูลค่าวัสดุเหลือทิ้ง) คุ้มค่าและใช้งานจริงสะดวก',
    4: 'โอกาสขยายผลเชิงพาณิชย์/อุตสาหกรรม ยกระดับรายได้ชุมชนเกษตร ความมั่นคงทางอาหาร และเป็นมิตรต่อระบบนิเวศ',
    5: 'ความครบถ้วนของข้อเสนอโครงการ คลิปวิดีโอ 2–3 นาที โปสเตอร์ และการนำเสนอพร้อมสาธิตชิ้นงานและตอบข้อซักถาม',
  },
  health_medical: {
    1: 'ความจำเป็นเร่งด่วนของปัญหาสาธารณสุข/ผู้ป่วย ความแปลกใหม่ และข้อได้เปรียบเทียบกับเทคโนโลยีการแพทย์เดิม',
    2: 'ต้นแบบถูกต้องตามหลักการแพทย์/ชีวการแพทย์ มีผลทดสอบความแม่นยำและความเสถียร (Lab/Pilot) คำนึงถึงความปลอดภัย มาตรฐาน (อย./ISO) และจริยธรรมวิจัย',
    3: 'ช่วยป้องกัน วินิจฉัย รักษา ฟื้นฟู หรือลดภาระบุคลากร ใช้งานง่าย (Usability) คุ้มค่า และประชาชน/สถานพยาบาลเข้าถึงได้',
    4: 'แผนต่อยอดสู่การรับรองมาตรฐาน การผลิตเชิงพาณิชย์ หรือการขยายผลในระบบสาธารณสุข',
    5: 'ความครบถ้วนของข้อเสนอโครงการ คลิปวิดีโอ โปสเตอร์ และการนำเสนอพร้อมสาธิตต้นแบบและตอบข้อซักถามเชิงวิชาการ',
  },
  engineering_ai: {
    1: 'ความชัดเจนของปัญหาและจุดคอขวดในอุตสาหกรรม/บริการ/ดิจิทัล ความแปลกใหม่ของเทคโนโลยีหรืออัลกอริทึมเหนือโซลูชันเดิม',
    2: 'คุณภาพการออกแบบฮาร์ดแวร์/ซอฟต์แวร์/AI/IoT ความเสถียรและความปลอดภัย พร้อมผลทดสอบสมรรถนะเชิงปริมาณ (Benchmark / Accuracy / Speed)',
    3: 'ผลกระทบเชิงประจักษ์ด้านการเพิ่มประสิทธิภาพ ลดต้นทุน/เวลา/ความผิดพลาด ความพร้อมบูรณาการเข้ากับระบบจริง และคุ้มค่าการลงทุน',
    4: 'รองรับการขยายขนาดการผลิต/ผู้ใช้ แนวทางบำรุงรักษา แผนต่อยอดเชิงพาณิชย์/อุตสาหกรรม และคุ้มครองทรัพย์สินทางปัญญา',
    5: 'แผนภาพสถาปัตยกรรม ข้อเสนอโครงการ คลิปวิดีโอ โปสเตอร์ และการสาธิตระบบจริงพร้อมตอบข้อซักถามเชิงเทคนิค',
  },
  energy_bcg: {
    1: 'ความสำคัญของปัญหามลพิษ พลังงาน ขยะ หรือข้อจำกัดวัสดุเดิม ความแปลกใหม่ของสูตรวัสดุหรือเทคโนโลยีสะอาด',
    2: 'ต้นแบบระบบพลังงาน/บำบัดหรือตัวอย่างวัสดุถูกต้องตามหลักวิทยาศาสตร์-วิศวกรรม พร้อมผลทดสอบสมบัติวัสดุ/ประสิทธิภาพพลังงาน/ความปลอดภัย',
    3: 'ตัวชี้วัดประหยัดพลังงาน ลดของเสีย/มลพิษ/คาร์บอน หรือหมุนเวียนทรัพยากร (BCG) ต้นทุนแข่งขันได้ และไม่ก่อมลพิษทุติยภูมิ',
    4: 'แผนขยายกำลังการผลิต ห่วงโซ่วัตถุดิบยั่งยืน การลดการพึ่งพาวัสดุนำเข้า และโมเดลธุรกิจสีเขียวระยะยาว',
    5: 'ความครบถ้วนของข้อเสนอโครงการ คลิปวิดีโอสาธิต โปสเตอร์ผลทดสอบ/BCG และการนำเสนอชิ้นงานจริงพร้อมตอบข้อซักถาม',
  },
  quality_life_soft_power: {
    1: 'ความเข้าใจโจทย์ผู้ใช้/ชุมชน/อุตสาหกรรมสร้างสรรค์ 11 สาขา ความโดดเด่นของงานออกแบบ อัตลักษณ์วัฒนธรรม และภูมิปัญญา',
    2: 'ความประณีตและคุณภาพของชิ้นงานต้นแบบ/สื่อ/บริการที่ทดลองใช้ได้จริง พร้อมผลทดลองใช้และความพึงพอใจจากกลุ่มเป้าหมาย',
    3: 'คุณค่าที่วัดผลได้ต่อคุณภาพชีวิต ชุมชน การเรียนรู้ หรือท่องเที่ยว/บริการ ต้นทุนเหมาะสม และกลุ่มเป้าหมายเข้าถึงได้จริง',
    4: 'ศักยภาพสร้างแบรนด์/รายได้ ขยายสู่ตลาดประเทศหรือสากล การมีส่วนร่วมของชุมชน และการสืบสานทุนวัฒนธรรมอย่างยั่งยืน',
    5: 'ความครบถ้วนของข้อเสนอโครงการ คลิปวิดีโอ โปสเตอร์ และการนำเสนอ (Storytelling) พร้อมสาธิตชิ้นงาน/บริการจริง',
  },
};

const CATEGORY_OVERVIEW_ALIAS = Object.freeze({
  agri_food: 'agriculture_food',
  food_agriculture: 'agriculture_food',
  health_medtech: 'health_medical',
  medical_device: 'health_medical',
  energy_env_material_bcg: 'energy_bcg',
  energy_environment: 'energy_bcg',
  material: 'energy_bcg',
  quality_of_life_soft_power: 'quality_life_soft_power',
});

function resolveSectionOverviewText(categoryCode, sectionNum) {
  const aliasedCode = CATEGORY_OVERVIEW_ALIAS[categoryCode] || categoryCode;
  return (
    SECTION_OVERVIEW_BY_CATEGORY[categoryCode]?.[sectionNum] ||
    SECTION_OVERVIEW_BY_CATEGORY[aliasedCode]?.[sectionNum] ||
    null
  );
}

const DEFAULT_SECTION_OVERVIEW = {
  1: 'ความสำคัญของโจทย์ปัญหา ความคิดริเริ่มสร้างสรรค์ และความแปลกใหม่เหนือผลงานหรือแนวทางเดิม',
  2: 'ความสมบูรณ์ของชิ้นงานต้นแบบ ความถูกต้องตามหลักวิชาการ ผลทดสอบเชิงประจักษ์ และความปลอดภัย',
  3: 'ผลกระทบที่วัดผลได้จริงเมื่อนำไปใช้งานกับกลุ่มเป้าหมายและความคุ้มค่าเชิงปฏิบัติ',
  4: 'ศักยภาพการต่อยอดเชิงพาณิชย์ สังคม ความยั่งยืน และการขยายผลในวงกว้าง',
  5: 'ความครบถ้วนและชัดเจนของข้อเสนอโครงการ คลิปวิดีโอสาธิต โปสเตอร์ และการนำเสนอผลงาน',
};

/**
 * Public 5-dimension criteria overview explorer for the #criteria section.
 * Displays 5-category selector tabs, 5-section summary overview bars with weights,
 * and a clean 5-category comparison matrix (no round breakdowns, no sub-items, no rubric).
 */
export default function PublicCriteriaExplorer({
  categories = [],
  year = 2570,
  royalTrophyPublished = false,
  royalTrophyLabel = '',
  criteriaOverviewPdfUrl = '/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf',
  proposalTemplateDocxUrl = '/docs/Proposal_Template_2570.docx',
  rubricCriteria = [],
}) {
  const normalizedCategories = useMemo(() => {
    const source =
      Array.isArray(categories) && categories.length > 0
        ? categories
        : CATEGORY_META_2570;

    return source
      .filter((cat) => cat && cat.isActive !== false)
      .map((cat, idx) => {
        const code = cat.code || cat.id || `cat_${idx + 1}`;
        const meta = CATEGORY_META_2570.find((m) => m.code === code);
        return {
          code,
          nameTh: cat.nameTh || cat.titleTh || meta?.nameTh || code,
          nameEn: cat.nameEn || cat.titleEn || meta?.nameEn || '',
          criteriaTree: resolveCategoryCriteriaTree({ ...cat, code }, year),
        };
      });
  }, [categories, year]);

  const categoriesWithTrees = useMemo(
    () => normalizedCategories.filter((cat) => Boolean(cat.criteriaTree)),
    [normalizedCategories]
  );

  const [selectedCategoryCode, setSelectedCategoryCode] = useState(
    () => normalizedCategories[0]?.code || CATEGORY_META_2570[0].code
  );
  const [viewMode, setViewMode] = useState('detail'); // 'detail' | 'matrix'
  const baseId = useId();
  const tabRefs = useRef({});

  const activeCategory = useMemo(() => {
    return (
      categoriesWithTrees.find((c) => c.code === selectedCategoryCode) ||
      categoriesWithTrees[0] ||
      null
    );
  }, [categoriesWithTrees, selectedCategoryCode]);

  const activeTree = activeCategory?.criteriaTree || null;
  const activeRollups = useMemo(
    () => (activeTree ? getSectionRollups(activeTree, DISPLAY_ROUND) : []),
    [activeTree]
  );
  const activeTotalWeight = useMemo(
    () => (activeTree ? getRoundWeightSums(activeTree)[DISPLAY_ROUND] || 100 : 100),
    [activeTree]
  );

  const trophyDisplay =
    royalTrophyPublished && royalTrophyLabel
      ? royalTrophyLabel
      : 'ถ้วยรางวัลเกียรติยศ';

  // Matrix rows: normalize sections 1..5 across categories with domain-neutral labels
  const matrixSectionCodes = useMemo(() => {
    const NEUTRAL_TITLES = {
      '1': 'ความคิดสร้างสรรค์ ความใหม่ และโจทย์ปัญหา',
      '2': 'ความสมบูรณ์ของต้นแบบ หลักวิชาการ ความปลอดภัย และผลทดสอบ',
      '3': 'การนำไปใช้จริงและผลกระทบที่วัดผลได้',
      '4': 'ศักยภาพการต่อยอดเชิงพาณิชย์ สังคม และความยั่งยืน',
      '5': 'เอกสาร สื่อประกอบ และการนำเสนอ',
    };
    const firstTree = categoriesWithTrees[0]?.criteriaTree;
    if (!firstTree) return [];
    return firstTree.sections.map((s) => ({
      code: s.code,
      title: NEUTRAL_TITLES[String(s.code)] || s.title,
    }));
  }, [categoriesWithTrees]);

  const handleTabKeyDown = (event, currentIndex) => {
    const count = categoriesWithTrees.length;
    if (count === 0) return;
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextCat = categoriesWithTrees[nextIndex];
    if (nextCat) {
      setSelectedCategoryCode(nextCat.code);
      tabRefs.current[nextCat.code]?.focus();
    }
  };

  // Legacy < 2570 fallback when no category criteriaTree exists
  if (!activeTree && Array.isArray(rubricCriteria) && rubricCriteria.length > 0) {
    return (
      <div className="eas-explorer">
        <div className="criteria-grid">
          {rubricCriteria.map((crit, idx) => {
            const weight = Number(crit.weight) || 0;
            return (
              <div key={crit.id || idx} className="criteria-card">
                <div className="criteria-header">
                  <h3>{crit.titleTh}</h3>
                  <span className="criteria-score-badge">{weight}% ({weight} คะแนน)</span>
                </div>
                <div
                  className="criteria-progress-bg"
                  role="progressbar"
                  aria-valuenow={weight}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${crit.titleTh} ${weight} เปอร์เซ็นต์`}
                >
                  <div
                    className="criteria-progress-fill"
                    style={{ width: `${Math.min(100, Math.max(0, weight))}%` }}
                  />
                </div>
                <p>
                  {crit.description ||
                    'พิจารณาตามระดับคุณภาพของนวัตกรรม หลักฐานผลการทดสอบ และศักยภาพการนำไปใช้จริง'}
                </p>
              </div>
            );
          })}
        </div>
        <div className="eas-criteria-disclaimer" role="note">
          <Info className="w-4 h-4 eas-criteria-disclaimer-icon" aria-hidden="true" />
          <span>{CRITERIA_CHANGE_DISCLAIMER_TH}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="eas-explorer">
      {/* Executive Guidelines Overview Banner */}
      <div className="eas-guidelines-banner">
        <div className="eas-guidelines-banner-main">
          <h3
            className="eas-guidelines-heading"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              margin: '0 0 8px 0',
              fontSize: '1.05rem',
              fontWeight: 700,
              color: 'var(--ink-primary)',
            }}
          >
            <Scale className="w-4 h-4" />
            <span>
              เกณฑ์การพิจารณาตัดสิน 5 ด้านหลัก (คะแนนเต็ม 100 คะแนนเท่ากันทุกหมวด) • ปี พ.ศ. {year}
            </span>
          </h3>
          <div className="eas-guidelines-pills">
            <span className="eas-stat-pill">
              คะแนนเต็ม 100 คะแนนเท่ากันทุกหมวด (แยกสัดส่วนตามลักษณะเฉพาะ {categoriesWithTrees.length} หมวด)
            </span>
            <span className="eas-stat-pill is-accent">
              เงินรางวัลรวม {GUIDELINES_SUMMARY_2570.totalPrizePool.toLocaleString()} บาท (18 รางวัล • {trophyDisplay} และถ้วยรางวัล มจพ.)
            </span>
          </div>
        </div>
        <div className="eas-guidelines-banner-actions">
          <a
            href={criteriaOverviewPdfUrl}
            download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
            className="btn-solid-primary"
            style={{ whiteSpace: 'nowrap', minHeight: '44px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <Download className="w-4 h-4" />
            <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
          </a>
          <a
            href={proposalTemplateDocxUrl}
            download="Proposal_Template_2570.docx"
            className="btn-outline-editorial"
            style={{ whiteSpace: 'nowrap', minHeight: '44px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <Download className="w-4 h-4" />
            <span>แบบฟอร์มส่งผลงาน (.docx)</span>
          </a>
        </div>
      </div>

      {/* Controls Bar: View Mode Switch */}
      <div className="eas-controls-bar">
        <div className="eas-view-toggle-group" role="group" aria-label="เลือกรูปแบบการแสดงผล">
          <button
            type="button"
            className={viewMode === 'detail' ? 'btn-solid-primary' : 'btn-outline-editorial'}
            style={{ minHeight: '44px', fontSize: '0.84rem', padding: '8px 14px' }}
            onClick={() => setViewMode('detail')}
            aria-pressed={viewMode === 'detail'}
          >
            <BarChart3 className="w-4 h-4" />
            <span>เจาะลึกรายหมวด</span>
          </button>
          <button
            type="button"
            className={viewMode === 'matrix' ? 'btn-solid-primary' : 'btn-outline-editorial'}
            style={{ minHeight: '44px', fontSize: '0.84rem', padding: '8px 14px' }}
            onClick={() => setViewMode('matrix')}
            aria-pressed={viewMode === 'matrix'}
          >
            <Table2 className="w-4 h-4" />
            <span>ตารางเปรียบเทียบ {categoriesWithTrees.length} หมวด</span>
          </button>
        </div>
      </div>

      {/* VIEW A: 5-CATEGORY COMPARISON MATRIX */}
      {viewMode === 'matrix' ? (
        <div className="eas-matrix-card">
          <div className="eas-matrix-header">
            <div>
              <h3>
                ตารางเปรียบเทียบสัดส่วนคะแนน 5 ด้านหลัก ของทั้ง {categoriesWithTrees.length} หมวดนวัตกรรม
              </h3>
              <p>
                ทุกหมวดมีคะแนนเต็มรวม 100% เท่ากัน โดยปรับสัดส่วนน้ำหนักตามลักษณะเฉพาะของแต่ละหมวด (คลิกชื่อหมวดเพื่อดูรายละเอียดรายหมวด)
              </p>
            </div>
          </div>

          <div className="eas-matrix-scroll-hint" aria-hidden="true">
            ← เลื่อนตารางซ้าย-ขวาเพื่อดูครบทั้ง {categoriesWithTrees.length} หมวด →
          </div>
          <div className="eas-table-scroll">
            <table className="eas-matrix-table">
              <caption className="sr-only">
                ตารางเปรียบเทียบสัดส่วนคะแนน 5 ด้านหลัก ของทั้ง {categoriesWithTrees.length} หมวดนวัตกรรม (คะแนนเต็มรวม 100%)
              </caption>
              <thead>
                <tr>
                  <th scope="col" style={{ minWidth: '180px' }}>ด้านที่ / หัวข้อเกณฑ์หลัก</th>
                  {categoriesWithTrees.map((cat, idx) => (
                    <th key={cat.code} scope="col" style={{ minWidth: '125px', textAlign: 'center' }}>
                      <button
                        type="button"
                        className="eas-matrix-cat-btn"
                        aria-label={`ดูรายละเอียดเกณฑ์หมวด ${idx + 1}: ${cat.nameTh}`}
                        onClick={() => {
                          setSelectedCategoryCode(cat.code);
                          setViewMode('detail');
                        }}
                      >
                        <span className="eas-matrix-cat-num">หมวด {idx + 1}</span>
                        <span>{cat.nameTh}</span>
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixSectionCodes.map((secMeta) => (
                  <tr key={secMeta.code}>
                    <td>
                      <div className="eas-matrix-sec-cell">
                        <span className="eas-sec-badge">ด้านที่ {secMeta.code}</span>
                        <span>{secMeta.title}</span>
                      </div>
                    </td>
                    {categoriesWithTrees.map((cat) => {
                      const rollups = getSectionRollups(cat.criteriaTree, DISPLAY_ROUND);
                      const matched = rollups.find((r) => r.section.code === secMeta.code);
                      const w = matched ? matched.weight : 0;
                      return (
                        <td key={cat.code} style={{ textAlign: 'center' }}>
                          <div className="eas-matrix-weight eas-num rubric-weight-val">{w}%</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>
                    <strong>รวมทั้งหมด (คะแนนเต็ม)</strong>
                  </td>
                  {categoriesWithTrees.map((cat) => {
                    const sums = getRoundWeightSums(cat.criteriaTree);
                    const total = sums[DISPLAY_ROUND] || 0;
                    return (
                      <td key={cat.code} style={{ textAlign: 'center' }}>
                        <strong className="eas-num rubric-weight-val" style={{ color: 'var(--kmutnb-vermilion)' }}>
                          {total}%
                        </strong>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW B: PER-CATEGORY SELECTOR TABS + 5-SECTION OVERVIEW BARS */
        <div className="eas-detail-view">
          {/* 5 Category Tabs */}
          <div className="eas-cat-tabs" role="tablist" aria-label="เลือกหมวดนวัตกรรมเพื่อดูเกณฑ์คะแนน">
            {categoriesWithTrees.map((cat, idx) => {
              const isSelected = activeCategory?.code === cat.code;
              const tabId = `${baseId}-tab-${cat.code}`;
              const panelId = `${baseId}-panel-${cat.code}`;
              return (
                <button
                  key={cat.code}
                  ref={(el) => {
                    tabRefs.current[cat.code] = el;
                  }}
                  id={tabId}
                  type="button"
                  role="tab"
                  tabIndex={isSelected ? 0 : -1}
                  aria-selected={isSelected}
                  aria-controls={panelId}
                  className={`eas-cat-tab ${isSelected ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategoryCode(cat.code)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  <span className="eas-cat-tab-index">0{idx + 1}</span>
                  <span className="eas-cat-tab-name">{cat.nameTh}</span>
                  {cat.nameEn && <span className="eas-cat-tab-meta">{cat.nameEn}</span>}
                </button>
              );
            })}
          </div>

          {activeCategory && activeTree && (
            <div
              className="eas-category-panel"
              id={`${baseId}-panel-${activeCategory.code}`}
              role="tabpanel"
              aria-labelledby={`${baseId}-tab-${activeCategory.code}`}
              tabIndex={0}
            >
              <div className="eas-category-panel-header">
                <div>
                  <h3>{activeCategory.nameTh}</h3>
                  {activeCategory.nameEn && (
                    <p className="eas-category-en">{activeCategory.nameEn}</p>
                  )}
                </div>
                <div className="eas-category-summary-badges">
                  <span className="criteria-score-badge">
                    เกณฑ์ภาพรวม {activeRollups.length} ด้านหลัก • รวม {activeTotalWeight}%
                  </span>
                </div>
              </div>

              {/* 5-Section Overview Summary Cards */}
              <div className="eas-section-bars-grid">
                {activeRollups.map((rollup) => {
                  const secNum = Number(rollup.section.code);
                  const overviewText =
                    resolveSectionOverviewText(activeCategory.code, secNum) ||
                    rollup.section.description ||
                    DEFAULT_SECTION_OVERVIEW[secNum] ||
                    'พิจารณาตามความเหมาะสม คุณภาพผลงานต้นแบบ และหลักฐานผลทดสอบเชิงประจักษ์';

                  return (
                    <div key={rollup.section.code} className="eas-section-bar-card">
                      <div className="eas-section-bar-top">
                        <span className="eas-section-bar-title">
                          ด้านที่ {rollup.section.code}: {rollup.section.title}
                        </span>
                        <span className="eas-section-bar-weight eas-num rubric-weight-val">
                          {rollup.weight}%
                        </span>
                      </div>
                      <div
                        className="criteria-progress-bg"
                        role="progressbar"
                        aria-valuenow={rollup.weight}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`ด้านที่ ${rollup.section.code} ${rollup.weight} เปอร์เซ็นต์`}
                      >
                        <div
                          className="criteria-progress-fill"
                          style={{ width: `${Math.min(100, Math.max(0, rollup.weight))}%` }}
                        />
                      </div>
                      <p
                        style={{
                          margin: '8px 0 0',
                          fontSize: '0.84rem',
                          lineHeight: 1.5,
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        {overviewText}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="eas-criteria-disclaimer" role="note">
        <Info className="w-4 h-4 eas-criteria-disclaimer-icon" aria-hidden="true" />
        <span>{CRITERIA_CHANGE_DISCLAIMER_TH}</span>
      </div>
    </div>
  );
}
