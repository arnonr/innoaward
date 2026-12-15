import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Info } from 'lucide-react';
import {
  EAS_SCORE_LEVELS,
  ROUND_META,
  calculateCriteriaTreeScore,
  getInactiveLeavesForRound,
  getSectionRollups,
  validateLeafScores,
} from './criteriaTreeUtils';
import {
  DEFAULT_RUBRIC_CRITERIA,
  RUBRIC_SCORE_LEVELS,
  calculateWeightedRubricScore,
} from './submissionDossierUtils';

/**
 * Category-specific EAS 0-5 leaf scoring panel grouped under Sections 1..5,
 * with seamless legacy flat rubricCriteria (1-5) fallback when criteriaTree is null.
 */
export default function JudgeScoringPanel({
  criteriaTree = null,
  round = 'ROUND_1',
  scores = {},
  onChange,
  rubricCriteria = DEFAULT_RUBRIC_CRITERIA,
  categoryNameTh = '',
  showLivePreview = true,
  disabled = false,
}) {
  const [expandedGuides, setExpandedGuides] = useState(() => new Set());

  const rollups = useMemo(
    () => (criteriaTree ? getSectionRollups(criteriaTree, round) : []),
    [criteriaTree, round]
  );

  const inactiveLeaves = useMemo(
    () => (criteriaTree ? getInactiveLeavesForRound(criteriaTree, round) : []),
    [criteriaTree, round]
  );

  const scoreValidation = useMemo(
    () =>
      criteriaTree
        ? validateLeafScores(scores, criteriaTree, round)
        : { valid: true, missingCodes: [], invalidCodes: [], answeredCount: 0, totalActiveCount: 0 },
    [criteriaTree, scores, round]
  );

  const liveTotal = useMemo(() => {
    if (criteriaTree) {
      return calculateCriteriaTreeScore(scores, criteriaTree, round);
    }
    return calculateWeightedRubricScore(scores, rubricCriteria);
  }, [criteriaTree, scores, round, rubricCriteria]);

  const toggleGuide = (code) => {
    setExpandedGuides((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleScoreSelect = (key, value) => {
    if (disabled || typeof onChange !== 'function') return;
    onChange({
      ...scores,
      [key]: value,
    });
  };

  // Legacy flat 1..5 rubric fallback when criteriaTree == null (e.g. year < 2570)
  if (!criteriaTree) {
    const legacyList =
      Array.isArray(rubricCriteria) && rubricCriteria.length > 0
        ? rubricCriteria
        : DEFAULT_RUBRIC_CRITERIA;

    return (
      <div className="eas-scoring-panel is-legacy">
        {showLivePreview && (
          <div className="eas-scoring-summary-bar">
            <span className="eas-scoring-meta">
              เกณฑ์รูบริกแบบเดิม (สเกล 1–5 คะแนน • {legacyList.length} ด้าน)
            </span>
            <span className="eas-live-score-pill eas-num rubric-weight-val">
              คะแนนรวมถ่วงน้ำหนัก: {liveTotal.toFixed(2)} / 100
            </span>
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {legacyList.map((crit) => (
            <div key={crit.id} className="eas-scoring-leaf-card">
              <div className="eas-scoring-leaf-top">
                <div>
                  <div className="eas-scoring-leaf-title">
                    {crit.titleTh}{' '}
                    <span className="eas-weight-pill eas-num rubric-weight-val">
                      (น้ำหนัก {crit.weight}%)
                    </span>
                  </div>
                  {crit.description && (
                    <div className="eas-scoring-evidence">{crit.description}</div>
                  )}
                </div>
              </div>
              <div className="eas-score-btn-group">
                {RUBRIC_SCORE_LEVELS.map((lvl) => {
                  const selected = Number(scores?.[crit.id]) === lvl.score;
                  return (
                    <button
                      key={lvl.score}
                      type="button"
                      disabled={disabled}
                      aria-pressed={selected}
                      onClick={() => handleScoreSelect(crit.id, lvl.score)}
                      className={`eas-score-btn ${selected ? 'is-selected' : ''}`}
                    >
                      <span className="eas-num rubric-weight-val">{lvl.score}</span>
                      <span>({lvl.label || lvl.labelTh})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // EAS Leaf-Weighting 0..5 mode
  const isR1OrR2 = round === 'ROUND_1' || round === 'ROUND_2';
  const hasR3OnlyLeaf = inactiveLeaves.some((l) => l.code === '5.2' || Number(l.roundWeights?.ROUND_3) > 0);

  return (
    <div className="eas-scoring-panel">
      {showLivePreview && (
        <div className="eas-scoring-summary-bar">
          <div className="eas-scoring-meta">
            <strong>{categoryNameTh || 'เกณฑ์เฉพาะหมวด (EAS 0–5)'}</strong>
            <span>
              {' '}• {ROUND_META[round]?.shortNameTh || round} • ประเมินแล้ว{' '}
              <span className="eas-num rubric-weight-val">
                {scoreValidation.answeredCount}/{scoreValidation.totalActiveCount}
              </span>{' '}
              ข้อ
            </span>
          </div>
          <span className="eas-live-score-pill eas-num rubric-weight-val">
            คะแนนรวมถ่วงน้ำหนัก: {liveTotal.toFixed(2)} / 100
          </span>
        </div>
      )}

      {isR1OrR2 && hasR3OnlyLeaf && (
        <div className="eas-r3-notice" role="note">
          <Info className="w-4 h-4" />
          <span>
            <strong>หมายเหตุรอบที่ 1–2:</strong> ข้อ{' '}
            {inactiveLeaves.map((l) => `${l.code} (${l.title})`).join(', ')}{' '}
            ถูกปิดไว้ในรอบนี้ (น้ำหนัก 0%) และจะเปิดให้คะแนนเฉพาะใน <strong>รอบที่ 3 (รอบชิงชนะเลิศ — สาธิตต้นแบบจริง &amp; Pitching)</strong>
          </span>
        </div>
      )}

      <div className="eas-scoring-sections">
        {rollups
          .filter((rollup) => rollup.activeLeaves.length > 0)
          .map((rollup) => (
            <div key={rollup.section.code} className="eas-scoring-section-group">
              <div className="eas-scoring-section-header">
                <div>
                  <span className="eas-sec-badge">ด้านที่ {rollup.section.code}</span>
                  <strong>{rollup.section.title}</strong>
                </div>
                <span className="criteria-score-badge eas-num rubric-weight-val">
                  รวมด้านนี้ {rollup.weight}%
                </span>
              </div>

              <div className="eas-scoring-leaves-stack">
                {rollup.activeLeaves.map((leaf) => {
                  const rawScore = scores?.[leaf.code] ?? scores?.[leaf.id];
                  const hasScore =
                    rawScore !== null &&
                    rawScore !== undefined &&
                    rawScore !== '' &&
                    Number.isInteger(Number(rawScore));
                  const selectedScore = hasScore ? Number(rawScore) : null;
                  const activeWeight = Number(leaf.roundWeights?.[round]) || 0;
                  const weightedPoints =
                    selectedScore !== null
                      ? Math.round(((selectedScore / 5) * activeWeight) * 100) / 100
                      : 0;
                  const isGuideExpanded = expandedGuides.has(leaf.code);

                  return (
                    <div key={leaf.code} className="eas-scoring-leaf-card">
                      <div className="eas-scoring-leaf-top">
                        <div className="eas-scoring-leaf-info">
                          <div className="eas-scoring-leaf-title">
                            <span className="eas-leaf-code-chip eas-num rubric-weight-val">{leaf.code}</span>
                            <span>{leaf.title}</span>
                          </div>
                          {leaf.evidenceGuide && (
                            <div className="eas-scoring-evidence">
                              <strong>หลักฐาน:</strong> {leaf.evidenceGuide}
                            </div>
                          )}
                        </div>

                        <div className="eas-scoring-leaf-weight-col">
                          <span className="eas-weight-pill eas-num rubric-weight-val">
                            น้ำหนัก {activeWeight}%
                          </span>
                          <span className="eas-leaf-earned-pts eas-num rubric-weight-val">
                            {selectedScore !== null
                              ? `${weightedPoints.toFixed(2)} / ${activeWeight}`
                              : `— / ${activeWeight}`}
                          </span>
                        </div>
                      </div>

                      {/* 0..5 Integer Score Selector */}
                      <div
                        className="eas-score-btn-group"
                        role="group"
                        aria-label={`ให้คะแนนข้อ ${leaf.code} ${leaf.title}`}
                      >
                        {EAS_SCORE_LEVELS.map((lvl) => {
                          const isSelected = selectedScore === lvl.score;
                          return (
                            <button
                              key={lvl.score}
                              type="button"
                              disabled={disabled}
                              aria-pressed={isSelected}
                              className={`eas-score-btn ${isSelected ? 'is-selected' : ''}`}
                              onClick={() => handleScoreSelect(leaf.code, lvl.score)}
                              title={leaf.rubricGuide?.[String(lvl.score)] || lvl.labelTh}
                            >
                              <span className="eas-score-btn-num eas-num rubric-weight-val">{lvl.score}</span>
                              <span className="eas-score-btn-label">{lvl.labelTh}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Level Rubric Guide + Expand All 0..5 Toggle */}
                      <div className="eas-scoring-guide-footer">
                        <div className="eas-selected-rubric-box">
                          {selectedScore !== null ? (
                            <>
                              <strong className="eas-num rubric-weight-val">
                                เกณฑ์ระดับ {selectedScore} ({EAS_SCORE_LEVELS[selectedScore]?.labelTh}):
                              </strong>{' '}
                              <span>
                                {leaf.rubricGuide?.[String(selectedScore)] || '—'}
                              </span>
                            </>
                          ) : (
                            <span style={{ color: 'var(--ink-muted)' }}>
                              กรุณาเลือกคะแนนระดับ 0–5 เพื่อดูคำอธิบายเกณฑ์ระดับคะแนน
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="eas-rubric-toggle-btn"
                          aria-expanded={isGuideExpanded}
                          onClick={() => toggleGuide(leaf.code)}
                        >
                          {isGuideExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                          <span>{isGuideExpanded ? 'ซ่อนเกณฑ์ 0–5' : 'เทียบเกณฑ์ 0–5'}</span>
                        </button>
                      </div>

                      {isGuideExpanded && (
                        <div className="eas-rubric-grid" style={{ marginTop: '8px' }}>
                          {EAS_SCORE_LEVELS.map((lvl) => {
                            const isSelected = selectedScore === lvl.score;
                            return (
                              <div
                                key={lvl.score}
                                className={`eas-rubric-level-card ${isSelected ? 'is-selected' : ''}`}
                              >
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
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
