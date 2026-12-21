import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Lock,
  MessageSquare,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  EVAL_ROUNDS,
  ROUND_META,
  calculateAggregateStats,
  getActiveLeavesForRound,
  round2,
} from './criteriaTreeUtils';

function formatScore(val) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(2);
}

function formatDateTimeTh(iso) {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  try {
    return dt.toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dt.toISOString();
  }
}

function buildCriterionBreakdownRows(evaluation, criteriaTree, rubricCriteria, round) {
  const scoresObj =
    evaluation?.scores && typeof evaluation.scores === 'object' ? evaluation.scores : {};

  if (criteriaTree && Array.isArray(criteriaTree.leaves) && criteriaTree.leaves.length > 0) {
    const activeLeaves = getActiveLeavesForRound(criteriaTree, round);
    const scaleMax = Number(criteriaTree.scaleMax) > 0 ? Number(criteriaTree.scaleMax) : 5;
    return activeLeaves.map((leaf) => {
      const raw = scoresObj[leaf.code] ?? scoresObj[leaf.id];
      const hasScore = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
      const scoreNum = hasScore ? Number(raw) : null;
      const weight = Number(leaf?.roundWeights?.[round]) || 0;
      const weightedPoints = hasScore ? round2((scoreNum / scaleMax) * weight) : null;
      return {
        key: leaf.id || leaf.code,
        code: leaf.code || leaf.id || '—',
        title: leaf.title || leaf.nameTh || leaf.code || 'เกณฑ์ประเมิน',
        score: scoreNum,
        scaleMax,
        weight,
        weightedPoints,
      };
    });
  }

  if (Array.isArray(rubricCriteria) && rubricCriteria.length > 0) {
    return rubricCriteria.map((item, idx) => {
      const key = item.code || item.id || item.key || `c_${idx + 1}`;
      const raw =
        scoresObj[item.code] ??
        scoresObj[item.id] ??
        scoresObj[item.key] ??
        scoresObj[key];
      const hasScore = raw !== null && raw !== undefined && raw !== '' && Number.isFinite(Number(raw));
      const scoreNum = hasScore ? Number(raw) : null;
      const maxScore = Number(item.maxScore) > 0 ? Number(item.maxScore) : 10;
      const weight = Number(item.weight) || 0;
      const weightedPoints = hasScore ? round2((scoreNum / maxScore) * weight) : null;
      return {
        key,
        code: item.code || `C${idx + 1}`,
        title: item.title || item.nameTh || item.label || key,
        score: scoreNum,
        scaleMax: maxScore,
        weight,
        weightedPoints,
      };
    });
  }

  return Object.entries(scoresObj).map(([k, v]) => {
    const num = v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null;
    return {
      key: k,
      code: k,
      title: k,
      score: num,
      scaleMax: 5,
      weight: null,
      weightedPoints: null,
    };
  });
}

/**
 * Admin-only Inspector panel for reviewing individual judge evaluations,
 * leaf-level score breakdowns, comments, and deleting mistaken evaluations.
 */
export default function AdminEvaluationInspector({
  submission,
  criteriaTree = null,
  rubricCriteria = [],
  initialRound = 'ROUND_1',
  yearStatus = 'REVIEWING',
  onDeleteEvaluation,
  deletingId = '',
}) {
  const [activeRound, setActiveRound] = useState(
    EVAL_ROUNDS.includes(initialRound) ? initialRound : 'ROUND_1'
  );
  const [expandedEvalIds, setExpandedEvalIds] = useState(() => new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  useEffect(() => {
    if (EVAL_ROUNDS.includes(initialRound)) {
      setActiveRound(initialRound);
    }
  }, [initialRound, submission?.id]);

  useEffect(() => {
    setConfirmDeleteId('');
    setExpandedEvalIds(new Set());
  }, [submission?.id, activeRound]);

  const roundSummaries = submission?.roundSummaries;
  const currentRoundSummary = roundSummaries ? roundSummaries[activeRound] : null;
  const evaluations = useMemo(
    () => (Array.isArray(currentRoundSummary?.evaluations) ? currentRoundSummary.evaluations : []),
    [currentRoundSummary?.evaluations]
  );

  const summaryStats = useMemo(() => {
    const fallback = calculateAggregateStats(evaluations.map((e) => e?.weightedTotal));
    const count =
      typeof currentRoundSummary?.count === 'number'
        ? currentRoundSummary.count
        : fallback.count;
    return {
      count,
      mean: currentRoundSummary?.avgScore ?? fallback.mean,
      sd: currentRoundSummary?.sd ?? fallback.sd,
      trimmedMean: currentRoundSummary?.trimmedMean ?? fallback.trimmedMean,
      minScore: currentRoundSummary?.minScore ?? fallback.minScore,
      maxScore: currentRoundSummary?.maxScore ?? fallback.maxScore,
    };
  }, [
    currentRoundSummary?.avgScore,
    currentRoundSummary?.count,
    currentRoundSummary?.maxScore,
    currentRoundSummary?.minScore,
    currentRoundSummary?.sd,
    currentRoundSummary?.trimmedMean,
    evaluations,
  ]);

  const isYearCompleted = yearStatus === 'COMPLETED';

  const toggleExpand = (evalId) => {
    setExpandedEvalIds((prev) => {
      const next = new Set(prev);
      if (next.has(evalId)) next.delete(evalId);
      else next.add(evalId);
      return next;
    });
  };

  const handleConfirmDelete = async (ev) => {
    if (!ev?.id || isYearCompleted || typeof onDeleteEvaluation !== 'function') return;
    setConfirmDeleteId('');
    await onDeleteEvaluation(ev.id, ev);
  };

  return (
    <div
      className="admin-eval-inspector"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Round Tabs */}
      <div
        role="tablist"
        aria-label="เลือกรอบเพื่อตรวจสอบคะแนนรายกรรมการ"
        style={{
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        {EVAL_ROUNDS.map((r) => {
          const rs = roundSummaries ? roundSummaries[r] : null;
          const count = Array.isArray(rs?.evaluations)
            ? rs.evaluations.length
            : Number(rs?.count) || 0;
          const isActive = activeRound === r;
          return (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={isActive ? 'btn-solid-primary' : 'btn-outline-editorial'}
              style={{
                minHeight: '44px',
                padding: '8px 14px',
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
              onClick={() => setActiveRound(r)}
            >
              <span>{ROUND_META[r].shortNameTh}</span>
              <span
                className="eas-num rubric-weight-val"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '22px',
                  height: '22px',
                  padding: '0 6px',
                  borderRadius: '999px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  background: isActive ? 'rgba(255,255,255,0.22)' : 'var(--bg-surface)',
                  color: isActive ? '#ffffff' : 'var(--ink-secondary)',
                  border: isActive ? '1px solid rgba(255,255,255,0.35)' : '1px solid var(--border-hairline)',
                }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Year Completed Lock Notice */}
      {isYearCompleted && (
        <div
          role="note"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: 'var(--status-warn-bg)',
            border: '1px solid var(--status-warn-border)',
            color: 'var(--status-warn-ink)',
            fontSize: '0.84rem',
            lineHeight: 1.5,
          }}
        >
          <Lock className="w-4 h-4" style={{ flexShrink: 0 }} />
          <span>ปีการแข่งขันนี้เสร็จสิ้นแล้ว (COMPLETED) — ล็อกการลบคะแนนเพื่อรักษาความถูกต้องของประวัติการตัดสิน</span>
        </div>
      )}

      {/* Round Aggregate Summary Bar */}
      <div
        role="region"
        aria-label={`สรุปคะแนนรวม ${ROUND_META[activeRound].shortNameTh}`}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '10px',
          padding: '14px 16px',
          borderRadius: '12px',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-hairline)',
        }}
      >
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
            ค่าเฉลี่ย (Mean)
          </div>
          <div
            className="eas-num rubric-weight-val"
            style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--kmutnb-vermilion)' }}
          >
            {formatScore(summaryStats.mean)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
            ส่วนเบี่ยงเบน (SD)
          </div>
          <div
            className="eas-num rubric-weight-val"
            style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            {formatScore(summaryStats.sd)}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
            Trimmed Mean
          </div>
          <div
            className="eas-num rubric-weight-val"
            style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--ink-primary)' }}
            title={summaryStats.count >= 3 ? 'ตัดคะแนนสูงสุดและต่ำสุดออก' : 'ต้องมีกรรมการ ≥ 3 ท่าน'}
          >
            {summaryStats.count >= 3 ? formatScore(summaryStats.trimmedMean) : '—'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
            ต่ำสุด – สูงสุด
          </div>
          <div
            className="eas-num rubric-weight-val"
            style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--ink-primary)' }}
          >
            {summaryStats.count > 0
              ? `${formatScore(summaryStats.minScore)} – ${formatScore(summaryStats.maxScore)}`
              : '—'}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: '2px' }}>
            จำนวนกรรมการ
          </div>
          <div
            className="eas-num rubric-weight-val"
            style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--ink-primary)' }}
          >
            {summaryStats.count} ท่าน
          </div>
        </div>
      </div>

      {/* Individual Judge Evaluation Cards */}
      {evaluations.length === 0 ? (
        <div
          style={{
            padding: '28px 18px',
            textAlign: 'center',
            borderRadius: '12px',
            background: 'var(--bg-card)',
            border: '1px dashed var(--border-hairline)',
            color: 'var(--ink-muted)',
            fontSize: '0.88rem',
          }}
        >
          ยังไม่มีผลประเมินจากคณะกรรมการใน{ROUND_META[activeRound].shortNameTh}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {evaluations.map((ev, idx) => {
            const evalId = ev?.id || `eval_${idx}`;
            const isExpanded = expandedEvalIds.has(evalId);
            const isConfirming = confirmDeleteId === evalId;
            const isDeletingThis = Boolean(deletingId && deletingId === ev?.id);
            const rows = buildCriterionBreakdownRows(ev, criteriaTree, rubricCriteria, activeRound);
            const judgeName = ev?.judgeName || ev?.judge?.fullName || 'กรรมการผู้ทรงคุณวุฒิ';
            const judgeEmail = ev?.judgeEmail || ev?.judge?.email || '';

            return (
              <div
                key={evalId}
                style={{
                  borderRadius: '12px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-hairline)',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {/* Card Header */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '10px',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border-hairline)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--kmutnb-vermilion)',
                        flexShrink: 0,
                      }}
                    >
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: 'var(--ink-primary)', fontSize: '0.94rem' }}>
                        {judgeName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', wordBreak: 'break-all' }}>
                        {judgeEmail ? `${judgeEmail} • ` : ''}
                        บันทึกเมื่อ {formatDateTimeTh(ev?.updatedAt)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>คะแนนถ่วงน้ำหนัก</div>
                      <div
                        className="eas-num rubric-weight-val"
                        style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--kmutnb-vermilion)' }}
                      >
                        {formatScore(ev?.weightedTotal)}{' '}
                        <span style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--ink-muted)' }}>
                          / 100
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Comment Box */}
                {ev?.comment && String(ev.comment).trim() && (
                  <div
                    style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'flex-start',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: '0.84rem',
                      lineHeight: 1.6,
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <MessageSquare className="w-4 h-4" style={{ flexShrink: 0, marginTop: '3px', color: 'var(--ink-muted)' }} />
                    <div style={{ whiteSpace: 'pre-wrap' }}>{ev.comment}</div>
                  </div>
                )}

                {/* Action Row */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    type="button"
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.82rem' }}
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(evalId)}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    <span>
                      {isExpanded
                        ? 'ซ่อนรายละเอียดคะแนนรายข้อ'
                        : `ดูรายละเอียดคะแนนรายข้อ (${rows.length})`}
                    </span>
                  </button>

                  {typeof onDeleteEvaluation === 'function' && ev?.id && (
                    isConfirming ? (
                      <div
                        role="alertdialog"
                        aria-label={`ยืนยันการลบคะแนนของ ${judgeName}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          flexWrap: 'wrap',
                          padding: '6px 10px',
                          borderRadius: '10px',
                          background: 'var(--status-error-bg)',
                          border: '1px solid var(--status-error-border)',
                        }}
                      >
                        <AlertTriangle className="w-4 h-4" style={{ color: 'var(--status-error-ink)', flexShrink: 0 }} />
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--status-error-ink)' }}>
                          ยืนยันลบคะแนนนี้?
                        </span>
                        <button
                          type="button"
                          className="btn-solid-primary"
                          disabled={isYearCompleted || isDeletingThis}
                          style={{
                            minHeight: '44px',
                            padding: '6px 12px',
                            fontSize: '0.8rem',
                            background: 'var(--status-error-ink)',
                          }}
                          onClick={() => handleConfirmDelete(ev)}
                        >
                          {isDeletingThis ? 'กำลังลบ...' : 'ยืนยันลบ'}
                        </button>
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          disabled={isDeletingThis}
                          style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.8rem' }}
                          onClick={() => setConfirmDeleteId('')}
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        disabled={isYearCompleted || isDeletingThis}
                        title={
                          isYearCompleted
                            ? 'ไม่สามารถลบคะแนนได้เนื่องจากปีการแข่งขันเสร็จสิ้นแล้ว'
                            : 'ลบผลการประเมินรายการนี้'
                        }
                        style={{
                          minHeight: '44px',
                          padding: '6px 12px',
                          fontSize: '0.82rem',
                          color: isYearCompleted ? 'var(--ink-muted)' : 'var(--status-error-ink)',
                          borderColor: isYearCompleted ? 'var(--border-hairline)' : 'var(--status-error-border)',
                        }}
                        onClick={() => setConfirmDeleteId(evalId)}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{isDeletingThis ? 'กำลังลบ...' : 'ลบคะแนนนี้'}</span>
                      </button>
                    )
                  )}
                </div>

                {/* Expanded Per-Criterion Breakdown Table */}
                {isExpanded && (
                  <div style={{ overflowX: 'auto', marginTop: '4px' }}>
                    <table
                      style={{
                        width: '100%',
                        borderCollapse: 'collapse',
                        fontSize: '0.82rem',
                      }}
                    >
                      <thead>
                        <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-hairline)' }}>
                          <th scope="col" style={{ textAlign: 'left', padding: '8px 10px', width: '72px' }}>รหัส</th>
                          <th scope="col" style={{ textAlign: 'left', padding: '8px 10px' }}>หัวข้อเกณฑ์ประเมิน</th>
                          <th scope="col" style={{ textAlign: 'right', padding: '8px 10px', width: '88px' }}>คะแนนดิบ</th>
                          <th scope="col" style={{ textAlign: 'right', padding: '8px 10px', width: '84px' }}>น้ำหนัก (%)</th>
                          <th scope="col" style={{ textAlign: 'right', padding: '8px 10px', width: '96px' }}>คะแนนถ่วง</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: '12px', color: 'var(--ink-muted)' }}>
                              ไม่มีรายละเอียดคะแนนรายข้อ
                            </td>
                          </tr>
                        ) : (
                          rows.map((row) => (
                            <tr
                              key={row.key}
                              style={{ borderBottom: '1px solid var(--border-hairline)' }}
                            >
                              <td className="eas-num rubric-weight-val" style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--ink-primary)' }}>
                                {row.code}
                              </td>
                              <td style={{ padding: '8px 10px', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
                                {row.title}
                              </td>
                              <td className="eas-num rubric-weight-val" style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--ink-primary)', fontWeight: 600 }}>
                                {row.score !== null ? `${row.score} / ${row.scaleMax}` : '—'}
                              </td>
                              <td className="eas-num rubric-weight-val" style={{ padding: '8px 10px', textAlign: 'right', color: 'var(--ink-muted)' }}>
                                {row.weight !== null ? `${row.weight}%` : '—'}
                              </td>
                              <td className="eas-num rubric-weight-val" style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: 'var(--kmutnb-vermilion)' }}>
                                {row.weightedPoints !== null ? row.weightedPoints.toFixed(2) : '—'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
