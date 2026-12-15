import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  Layers,
  Scale,
  Table2,
} from 'lucide-react';
import {
  CATEGORY_META_2570,
  EAS_SCORE_LEVELS,
  GUIDELINES_SUMMARY_2570,
  ROUND_META,
  getActiveLeavesForRound,
  getRoundWeightSums,
  getSectionRollups,
  resolveCategoryCriteriaTree,
} from './criteriaTreeUtils';

/**
 * Public per-category EAS criteria explorer for the #criteria section.
 * Displays 5-category selector tabs, R1-2 vs R3 toggle, 5-section summary bars,
 * expandable leaf table with evidenceGuide and 0-5 rubric guides, and a 5-category comparison matrix.
 */
export default function PublicCriteriaExplorer({
  categories = [],
  year = 2570,
  royalTrophyPublished = false,
  royalTrophyLabel = '',
  guidelinesPdfUrl = GUIDELINES_SUMMARY_2570.pdfUrl,
  criteriaOverviewPdfUrl = '/docs/KMUTNB_Innovation_Awards_2027_Criteria_Overview.pdf',
  criteriaDraftPdfUrl = '/docs/KMUTNB_Innovation_Awards_2027_Criteria_Draft_5Categories.pdf',
  criteriaDraftDocxUrl = '/docs/KMUTNB_Innovation_Awards_2027_Criteria_Draft_5Categories.docx',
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
  const [roundMode, setRoundMode] = useState('ROUND_1'); // 'ROUND_1' (R1-2) | 'ROUND_3'
  const [expandedLeaves, setExpandedLeaves] = useState(() => new Set());

  const activeCategory = useMemo(() => {
    return (
      categoriesWithTrees.find((c) => c.code === selectedCategoryCode) ||
      categoriesWithTrees[0] ||
      null
    );
  }, [categoriesWithTrees, selectedCategoryCode]);

  const activeTree = activeCategory?.criteriaTree || null;
  const activeRollups = useMemo(
    () => (activeTree ? getSectionRollups(activeTree, roundMode) : []),
    [activeTree, roundMode]
  );
  const activeWeightSums = useMemo(
    () => (activeTree ? getRoundWeightSums(activeTree) : { ROUND_1: 0, ROUND_2: 0, ROUND_3: 0 }),
    [activeTree]
  );
  const activeLeavesCount = useMemo(
    () => (activeTree ? getActiveLeavesForRound(activeTree, roundMode).length : 0),
    [activeTree, roundMode]
  );

  const toggleLeaf = (code) => {
    setExpandedLeaves((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const expandAllLeaves = () => {
    if (!activeTree) return;
    setExpandedLeaves(new Set(activeTree.leaves.map((l) => l.code)));
  };

  const collapseAllLeaves = () => {
    setExpandedLeaves(new Set());
  };

  const trophyDisplay =
    royalTrophyPublished && royalTrophyLabel
      ? royalTrophyLabel
      : 'ถ้วยรางวัลเกียรติยศ';

  // Matrix rows: normalize sections 1..5 across categories (must precede early return)
  const matrixSectionCodes = useMemo(() => {
    const firstTree = categoriesWithTrees[0]?.criteriaTree;
    if (!firstTree) return [];
    return firstTree.sections.map((s) => ({
      code: s.code,
      title: s.title,
    }));
  }, [categoriesWithTrees]);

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
      </div>
    );
  }

  return (
    <div className="eas-explorer">
      {/* Executive Guidelines & 3-Round Rule Banner */}
      <div className="eas-guidelines-banner">
        <div className="eas-guidelines-banner-main">
          <div className="eas-guidelines-kicker">
            <Scale className="w-4 h-4" />
            <span>
              เกณฑ์การให้คะแนนมาตรฐาน EAS (สเกล 0–5 คะแนน • เต็ม 100 คะแนนทุกหมวด) • ปี พ.ศ. {year}
            </span>
          </div>
          <div className="eas-guidelines-pills">
            <span className="eas-stat-pill">
              เงินรางวัลรวม {GUIDELINES_SUMMARY_2570.totalPrizePool.toLocaleString()} บาท (18 รางวัล • {trophyDisplay} และถ้วยรางวัล มจพ.)
            </span>
            <span className="eas-stat-pill">
              รอบที่ 1: คัดเลือกสูงสุด {GUIDELINES_SUMMARY_2570.round1MaxTeams} ทีม (ตามสัดส่วนประเภท)
            </span>
            <span className="eas-stat-pill">
              รอบที่ 2: คัดเหลือประเภทละ {GUIDELINES_SUMMARY_2570.round2PerTierTeams} ทีม (รวม {GUIDELINES_SUMMARY_2570.round2TotalTeams} ทีม)
            </span>
            <span className="eas-stat-pill is-accent">
              รอบที่ 3: ตัดสินจากคะแนนรอบ 3 ล้วนๆ {GUIDELINES_SUMMARY_2570.round3PureScorePercent}%
            </span>
          </div>
        </div>
        <div className="eas-guidelines-banner-actions">
          <a
            href={criteriaOverviewPdfUrl}
            download="เกณฑ์การตัดสินภาพรวม_5หมวด_KMUTNB_2570.pdf"
            className="btn-solid-primary"
            style={{ whiteSpace: 'nowrap', minHeight: '42px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <Download className="w-4 h-4" />
            <span>เกณฑ์ภาพรวม 5 หมวด (.pdf)</span>
          </a>
          <a
            href={criteriaDraftPdfUrl}
            download="ร่างเกณฑ์การตัดสิน_พร้อมหัวข้อย่อย_5หมวด_KMUTNB_2570.pdf"
            className="btn-outline-editorial"
            style={{ whiteSpace: 'nowrap', minHeight: '42px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <FileText className="w-4 h-4" />
            <span>ร่างเกณฑ์ฯ พร้อมหัวข้อย่อย (.pdf)</span>
          </a>
          <a
            href={criteriaDraftDocxUrl}
            download="ร่างเกณฑ์การตัดสิน_พร้อมหัวข้อย่อย_5หมวด_KMUTNB_2570.docx"
            className="btn-outline-editorial"
            style={{ whiteSpace: 'nowrap', minHeight: '42px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <Download className="w-4 h-4" />
            <span>ร่างเกณฑ์ฯ (.docx)</span>
          </a>
          <a
            href={proposalTemplateDocxUrl}
            download="Proposal_Template_2570.docx"
            className="btn-outline-editorial"
            style={{ whiteSpace: 'nowrap', minHeight: '42px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <Download className="w-4 h-4" />
            <span>แบบฟอร์มส่งผลงาน (.docx)</span>
          </a>
          <a
            href={guidelinesPdfUrl}
            download="KMUTNB_Innovation_Awards_2027_Guidelines.pdf"
            className="btn-outline-editorial"
            style={{ whiteSpace: 'nowrap', minHeight: '42px', fontSize: '0.84rem', padding: '8px 13px' }}
          >
            <FileText className="w-4 h-4" />
            <span>เกณฑ์ฉบับเต็ม (.pdf)</span>
          </a>
        </div>
      </div>

      {/* Controls Bar: Round Toggle + View Mode Switch */}
      <div className="eas-controls-bar">
        <div className="eas-round-toggle-group" role="group" aria-label="เลือกรอบการพิจารณาคะแนน">
          <button
            type="button"
            className={roundMode === 'ROUND_1' ? 'btn-solid-primary' : 'btn-outline-editorial'}
            style={{ minHeight: '44px', fontSize: '0.84rem', padding: '8px 14px' }}
            onClick={() => setRoundMode('ROUND_1')}
            aria-pressed={roundMode === 'ROUND_1'}
          >
            <FileText className="w-4 h-4" />
            <span>รอบที่ 1–2 (เอกสาร + วิดีโอ + โปสเตอร์)</span>
          </button>
          <button
            type="button"
            className={roundMode === 'ROUND_3' ? 'btn-solid-primary' : 'btn-outline-editorial'}
            style={{ minHeight: '44px', fontSize: '0.84rem', padding: '8px 14px' }}
            onClick={() => setRoundMode('ROUND_3')}
            aria-pressed={roundMode === 'ROUND_3'}
          >
            <Layers className="w-4 h-4" />
            <span>รอบที่ 3 (รอบชิงชนะเลิศ • สาธิตต้นแบบ + Pitching)</span>
          </button>
        </div>

        <div className="eas-view-toggle-group" role="group" aria-label="รูปแบบการแสดงผลเกณฑ์">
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
            <span>ตารางเปรียบเทียบ 5 หมวด</span>
          </button>
        </div>
      </div>

      {/* Active Round Explanation Strip */}
      <div className="eas-round-info-strip">
        <strong>{ROUND_META[roundMode]?.nameTh}:</strong>{' '}
        <span>{ROUND_META[roundMode]?.advancementRule}</span>
        {roundMode === 'ROUND_1' && (
          <span className="eas-round-note">
            {' '}• ข้อ 5.2 (Pitching และสาธิตชิ้นงานจริง) จะเปิดประเมินเฉพาะรอบที่ 3 (น้ำหนัก 15%)
          </span>
        )}
      </div>

      {/* VIEW A: 5-CATEGORY COMPARISON MATRIX */}
      {viewMode === 'matrix' ? (
        <div className="eas-matrix-card">
          <div className="eas-matrix-header">
            <div>
              <h3>
                ตารางเปรียบเทียบน้ำหนัก 5 ด้านหลักข้ามทั้ง {categoriesWithTrees.length} หมวดนวัตกรรม (
                {roundMode === 'ROUND_3' ? 'รอบที่ 3: รอบชิงชนะเลิศ' : 'รอบที่ 1–2'})
              </h3>
              <p>
                ทุกหมวดมีคะแนนเต็มรวม 100% เท่ากัน แต่ปรับสัดส่วนตามธรรมชาติของศาสตร์ (คลิกชื่อหมวดเพื่อดูข้อย่อยและรูบริก 0–5)
              </p>
            </div>
          </div>

          <div className="eas-table-scroll">
            <table className="eas-matrix-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '220px' }}>ด้านหลัก (Section 1–5)</th>
                  {categoriesWithTrees.map((cat, idx) => (
                    <th key={cat.code} style={{ minWidth: '150px', textAlign: 'center' }}>
                      <button
                        type="button"
                        className="eas-matrix-cat-btn"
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
                      const rollups = getSectionRollups(cat.criteriaTree, roundMode);
                      const matched = rollups.find((r) => r.section.code === secMeta.code);
                      const w = matched ? matched.weight : 0;
                      const leafCount = matched ? matched.activeLeaves.length : 0;
                      return (
                        <td key={cat.code} style={{ textAlign: 'center' }}>
                          <div className="eas-matrix-weight eas-num rubric-weight-val">{w}%</div>
                          <div className="eas-matrix-leaf-count">({leafCount} ข้อประเมิน)</div>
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
                    const total = sums[roundMode] || 0;
                    const count = getActiveLeavesForRound(cat.criteriaTree, roundMode).length;
                    return (
                      <td key={cat.code} style={{ textAlign: 'center' }}>
                        <strong className="eas-num rubric-weight-val" style={{ color: 'var(--kmutnb-vermilion)' }}>
                          {total}%
                        </strong>
                        <div className="eas-matrix-leaf-count">รวม {count} ข้อย่อย</div>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW B: PER-CATEGORY SELECTOR TABS + 5-SECTION SUMMARY BARS + EXPANDABLE LEAF TABLE */
        <div className="eas-detail-view">
          {/* 5 Category Tabs */}
          <div className="eas-cat-tabs" role="tablist" aria-label="เลือกหมวดนวัตกรรมเพื่อดูเกณฑ์คะแนน">
            {categoriesWithTrees.map((cat, idx) => {
              const isSelected = activeCategory?.code === cat.code;
              const activeCount = getActiveLeavesForRound(cat.criteriaTree, roundMode).length;
              return (
                <button
                  key={cat.code}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`eas-cat-tab ${isSelected ? 'is-active' : ''}`}
                  onClick={() => setSelectedCategoryCode(cat.code)}
                >
                  <span className="eas-cat-tab-index">0{idx + 1}</span>
                  <span className="eas-cat-tab-name">{cat.nameTh}</span>
                  <span className="eas-cat-tab-meta">{activeCount} ข้อ • 100%</span>
                </button>
              );
            })}
          </div>

          {activeCategory && activeTree && (
            <div className="eas-category-panel">
              <div className="eas-category-panel-header">
                <div>
                  <h3>{activeCategory.nameTh}</h3>
                  {activeCategory.nameEn && (
                    <p className="eas-category-en">{activeCategory.nameEn}</p>
                  )}
                </div>
                <div className="eas-category-summary-badges">
                  <span className="criteria-score-badge">
                    {roundMode === 'ROUND_3' ? 'รอบ 3' : 'รอบ 1–2'}: {activeLeavesCount} ข้อประเมิน • รวม {activeWeightSums[roundMode]}%
                  </span>
                </div>
              </div>

              {/* 5-Section Summary Progress Bars */}
              <div className="eas-section-bars-grid">
                {activeRollups.map((rollup) => (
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
                    <div className="eas-section-bar-meta">
                      <span>
                        รอบ 1–2: {rollup.roundWeights.ROUND_1}% • รอบ 3: {rollup.roundWeights.ROUND_3}%
                      </span>
                      <span>
                        ใช้งาน {rollup.activeLeaves.length}/{rollup.leaves.length} ข้อ
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Expandable Leaf Criteria Table */}
              <div className="eas-leaf-section-header">
                <div>
                  <h4>รายละเอียดข้อประเมินย่อย (Leaf Criteria) และเกณฑ์ระดับคะแนน 0–5</h4>
                  <p>คลิกที่แต่ละข้อเพื่อดูแนวทางหลักฐานและคำอธิบายเกณฑ์ระดับ 0–5 คะแนน</p>
                </div>
                <div className="eas-leaf-expand-actions">
                  <button
                    type="button"
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px', fontSize: '0.8rem', padding: '6px 12px' }}
                    onClick={expandAllLeaves}
                  >
                    ขยายดูเกณฑ์ 0–5 ทั้งหมด
                  </button>
                  <button
                    type="button"
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px', fontSize: '0.8rem', padding: '6px 12px' }}
                    onClick={collapseAllLeaves}
                  >
                    ย่อทั้งหมด
                  </button>
                </div>
              </div>

              <div className="eas-leaf-sections-list">
                {activeRollups.map((rollup) => (
                  <div key={rollup.section.code} className="eas-leaf-section-group">
                    <div className="eas-leaf-section-group-head">
                      <div>
                        <span className="eas-sec-badge">ด้านที่ {rollup.section.code}</span>
                        <strong>{rollup.section.title}</strong>
                      </div>
                      <span className="criteria-score-badge">
                        รวมด้านนี้: {rollup.weight}%
                      </span>
                    </div>

                    <div className="eas-table-scroll">
                      <table className="eas-leaf-table">
                        <thead>
                          <tr>
                            <th style={{ width: '76px' }}>รหัส</th>
                            <th>เกณฑ์ประเมินย่อย &amp; แนวทางหลักฐาน (Evidence Guide)</th>
                            <th style={{ width: '96px', textAlign: 'center' }}>รอบ 1–2</th>
                            <th style={{ width: '96px', textAlign: 'center' }}>รอบ 3</th>
                            <th style={{ width: '132px', textAlign: 'right' }}>รูบริก 0–5</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rollup.leaves.map((leaf) => {
                            const isExpanded = expandedLeaves.has(leaf.code);
                            const activeWeight = Number(leaf.roundWeights?.[roundMode]) || 0;
                            const isR3Only =
                              Number(leaf.roundWeights?.ROUND_1) === 0 &&
                              Number(leaf.roundWeights?.ROUND_2) === 0 &&
                              Number(leaf.roundWeights?.ROUND_3) > 0;
                            const isInactiveInRound = activeWeight <= 0;

                            return (
                              <React.Fragment key={leaf.code}>
                                <tr className={isInactiveInRound ? 'is-inactive-round' : ''}>
                                  <td className="eas-num rubric-weight-val" style={{ fontWeight: 800 }}>
                                    {leaf.code}
                                  </td>
                                  <td>
                                    <div className="eas-leaf-title">
                                      {leaf.title}
                                      {isR3Only && (
                                        <span className="eas-r3-only-badge">
                                          เฉพาะรอบ 3 (Pitching / สาธิตจริง)
                                        </span>
                                      )}
                                    </div>
                                    {leaf.evidenceGuide && (
                                      <div className="eas-leaf-evidence">
                                        <strong>หลักฐานที่พิจารณา:</strong> {leaf.evidenceGuide}
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ textAlign: 'center' }} className="eas-num rubric-weight-val">
                                    <span className={roundMode === 'ROUND_1' ? 'eas-weight-highlight' : ''}>
                                      {leaf.roundWeights?.ROUND_1 ?? 0}%
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'center' }} className="eas-num rubric-weight-val">
                                    <span className={roundMode === 'ROUND_3' ? 'eas-weight-highlight' : ''}>
                                      {leaf.roundWeights?.ROUND_3 ?? 0}%
                                    </span>
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <button
                                      type="button"
                                      className="eas-rubric-toggle-btn"
                                      aria-expanded={isExpanded}
                                      onClick={() => toggleLeaf(leaf.code)}
                                    >
                                      {isExpanded ? (
                                        <ChevronDown className="w-4 h-4" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4" />
                                      )}
                                      <span>{isExpanded ? 'ซ่อนรูบริก' : 'ดูรูบริก 0–5'}</span>
                                    </button>
                                  </td>
                                </tr>
                                {isExpanded && (
                                  <tr className="eas-rubric-drawer-row">
                                    <td colSpan={5}>
                                      <div className="eas-rubric-grid">
                                        {EAS_SCORE_LEVELS.map((lvl) => (
                                          <div key={lvl.score} className="eas-rubric-level-card">
                                            <div className="eas-rubric-level-head">
                                              <span className="eas-rubric-score-num eas-num rubric-weight-val">
                                                {lvl.score}
                                              </span>
                                              <span className="eas-rubric-score-label">
                                                {lvl.labelTh}
                                              </span>
                                            </div>
                                            <p className="eas-rubric-level-desc">
                                              {leaf.rubricGuide?.[String(lvl.score)] || '—'}
                                            </p>
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
