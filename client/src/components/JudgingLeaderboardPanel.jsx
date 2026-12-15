import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import { LaurelMedalMark, TrophyChaliceMark } from './EditorialMarks';
import EditorialSelect from './EditorialSelect';
import {
  CATEGORY_META_2570,
  EVAL_ROUNDS,
  ROUND_META,
  assignTiedRanks,
} from './criteriaTreeUtils';

const ROUND_ADVANCEMENT_BANNERS = Object.freeze({
  ROUND_1: {
    badge: 'ROUND 1 • คัดเลือกสูงสุด 60 ทีม',
    text: 'คัดเลือกผลงานผ่านเข้ารอบที่ 2 สูงสุด 60 ทีม จัดสรรโควตาตามสัดส่วนผลงานที่ผ่านเกณฑ์มาตรฐานของแต่ละประเภทการแข่งขัน',
  },
  ROUND_2: {
    badge: 'ROUND 2 • ประเภทละ 6 ทีม (รวม 18 ทีม)',
    text: 'ประเมินออนไลน์และโปสเตอร์ (เริ่มนับคะแนนรอบที่ 2 ใหม่) คัดเลือกผู้ผ่านเข้าสู่รอบชิงชนะเลิศประเภทละ 6 ทีม รวมทั้งสิ้น 18 ทีม',
  },
  ROUND_3: {
    badge: 'ROUND 3 • รอบชิงชนะเลิศ 100% คะแนนรอบ 3 ล้วนๆ',
    text: 'ตัดสิน 18 รางวัล (ประเภทละ 6 รางวัล) จากคะแนนรอบที่ 3 ล้วนๆ 100% ไม่นำคะแนนรอบ 1–2 มารวม เทียบผลคะแนนเต็ม 100 ข้ามหมวดภายในแต่ละประเภท',
  },
});

function formatMetric(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return num.toFixed(2);
}

const getCompactTierLabel = (entry) => {
  const code = entry?.educationLevelCode || entry?.educationLevel || '';
  if (code === 'general_public') return 'บุคคลทั่วไป';
  if (code === 'higher_education') return 'อุดมศึกษา';
  if (code === 'below_higher') return 'ต่ำกว่าอุดมศึกษา';
  const raw = String(entry?.educationLevelNameTh || code || '—');
  return raw.replace(/^ระดับ/, '').trim();
};

/**
 * Judging Leaderboard & Tie-Aware Ranking Panel for Rounds 1, 2, and 3.
 * Displays tied competition ranks (1, 1, 3), Mean, Sample SD, Trimmed Mean (when >= 3 judges),
 * and Judge Count, filtered by round, education level, and category.
 */
export default function JudgingLeaderboardPanel({
  year = 2570,
  categories = [],
  educationLevels = [],
  entries: controlledEntries,
  round: controlledRound,
  onRoundChange,
  educationLevel: controlledEducationLevel,
  onEducationLevelChange,
  category: controlledCategory,
  onCategoryChange,
  apiBase = '',
  authToken = '',
  refreshKey = 0,
  onSelectSubmission,
}) {
  const [internalRound, setInternalRound] = useState('ROUND_1');
  const [internalLevel, setInternalLevel] = useState('all');
  const [internalCategory, setInternalCategory] = useState('all');
  const [fetchedEntries, setFetchedEntries] = useState([]);
  const [roundRuleTh, setRoundRuleTh] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeRound = controlledRound || internalRound;
  const activeLevel = controlledEducationLevel ?? internalLevel;
  const activeCategory = controlledCategory ?? internalCategory;

  const setRound = (nextRound) => {
    if (typeof onRoundChange === 'function') onRoundChange(nextRound);
    else setInternalRound(nextRound);
  };

  const setLevel = (nextLevel) => {
    if (typeof onEducationLevelChange === 'function') onEducationLevelChange(nextLevel);
    else setInternalLevel(nextLevel);
  };

  const setCategory = (nextCat) => {
    if (typeof onCategoryChange === 'function') onCategoryChange(nextCat);
    else setInternalCategory(nextCat);
  };

  const fetchLeaderboard = useCallback(async () => {
    if (Array.isArray(controlledEntries) || !apiBase) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        year: String(year),
        round: activeRound,
        educationLevel: activeLevel || 'all',
        category: activeCategory || 'all',
      });
      const headers = { 'X-Requested-With': 'XMLHttpRequest' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`${apiBase}/judging/leaderboard?${params.toString()}`, {
        credentials: 'include',
        headers,
      });
      const data = await res.json();
      if (data.success) {
        setFetchedEntries(Array.isArray(data.entries) ? data.entries : []);
        setRoundRuleTh(typeof data.roundRuleTh === 'string' ? data.roundRuleTh : '');
      } else {
        setError(data.message || 'ไม่สามารถดึงข้อมูลกระดานจัดอันดับคะแนนได้');
      }
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อดึงข้อมูลจัดอันดับได้');
    } finally {
      setLoading(false);
    }
  }, [controlledEntries, apiBase, authToken, year, activeRound, activeLevel, activeCategory]);

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard, refreshKey]);

  const categoryOptions = useMemo(() => {
    const source =
      Array.isArray(categories) && categories.length > 0
        ? categories
        : CATEGORY_META_2570;
    return [
      { value: 'all', label: 'ทุกกลุ่มนวัตกรรม (All Categories)' },
      ...source
        .filter((c) => c && c.isActive !== false)
        .map((c) => ({
          value: c.code || c.id,
          label: c.nameTh || c.titleTh || c.code,
          searchText: c.nameEn || '',
        })),
    ];
  }, [categories]);

  const levelOptions = useMemo(() => {
    const base =
      Array.isArray(educationLevels) && educationLevels.length > 0
        ? educationLevels
        : [
            { code: 'general_public', nameTh: 'บุคคลทั่วไป' },
            { code: 'higher_education', nameTh: 'อุดมศึกษา' },
            { code: 'below_higher', nameTh: 'ต่ำกว่าอุดมศึกษา (มัธยมศึกษา/อาชีวศึกษา)' },
          ];
    return [
      { value: 'all', label: 'ทุกประเภทการแข่งขัน (All Tiers)' },
      ...base.map((lvl) => ({
        value: lvl.code || lvl.id,
        label: lvl.nameTh || lvl.code,
      })),
    ];
  }, [educationLevels]);

  const displayEntries = useMemo(() => {
    const rawList = Array.isArray(controlledEntries) ? controlledEntries : fetchedEntries;
    const filtered = rawList.filter((item) => {
      const catCode = item.categoryCode || item.category;
      const lvlCode = item.educationLevelCode || item.educationLevel;
      if (activeCategory && activeCategory !== 'all' && catCode !== activeCategory) return false;
      if (activeLevel && activeLevel !== 'all' && lvlCode !== activeLevel) return false;
      return true;
    });

    // Preserve backend rank if present and matching filter, otherwise compute tied rank cleanly
    if (filtered.length > 0 && filtered.every((e) => e.rank !== undefined)) {
      return filtered;
    }
    return assignTiedRanks(filtered, 'avgScore');
  }, [controlledEntries, fetchedEntries, activeCategory, activeLevel]);

  const banner = ROUND_ADVANCEMENT_BANNERS[activeRound] || ROUND_ADVANCEMENT_BANNERS.ROUND_1;
  const scoredCount = displayEntries.filter((e) => e.avgScore !== null && e.avgScore !== undefined).length;
  const cutoffRank = activeRound === 'ROUND_1' ? 60 : 6;
  const isPerTierAllView =
    (activeRound === 'ROUND_2' || activeRound === 'ROUND_3') && activeLevel === 'all';
  const cutoffSummaryLabel =
    activeRound === 'ROUND_1'
      ? 'เส้นตัดรอบที่ 1: อันดับ 1–60 (จัดสรรโควตาตามสัดส่วนผลงานที่ผ่านเกณฑ์ของแต่ละประเภท)'
      : isPerTierAllView
        ? 'เกณฑ์รอบนี้: อันดับ 1–6 ของแต่ละประเภท (รวม 18 ทีม) — เลือกกรองประเภทเพื่อดูเส้นตัดรายระดับ'
        : activeRound === 'ROUND_2'
          ? 'เส้นตัดรอบที่ 2: อันดับ 1–6 ต่อประเภท (ผ่านเข้ารอบชิงชนะเลิศ รวม 18 ทีม)'
          : 'เส้นตัดรอบชิงชนะเลิศ: อันดับ 1–6 ต่อประเภท (18 รางวัลจากคะแนนรอบ 3 ล้วนๆ 100%)';

  const perTierRankMap = useMemo(() => {
    const map = new Map();
    if (!isPerTierAllView) return map;
    const byTier = new Map();
    for (const item of displayEntries) {
      const tierKey = item.educationLevelCode || item.educationLevel || '__unknown__';
      const bucket = byTier.get(tierKey) || [];
      bucket.push(item);
      byTier.set(tierKey, bucket);
    }
    for (const bucket of byTier.values()) {
      for (const ranked of assignTiedRanks(bucket, 'avgScore')) {
        const key = ranked.submissionId || ranked.id || ranked.trackingCode;
        if (key && ranked.rank !== null && ranked.rank !== undefined) {
          map.set(key, ranked.rank);
        }
      }
    }
    return map;
  }, [displayEntries, isPerTierAllView]);

  const entryRows = useMemo(() => {
    return displayEntries.map((entry, idx) => {
      const judgeCount = Number(entry.judgeCount) || 0;
      const key = entry.submissionId || entry.id || entry.trackingCode;
      const hasRank = entry.rank !== null && entry.rank !== undefined;
      const effectiveRank = isPerTierAllView ? perTierRankMap.get(key) : entry.rank;
      const isWithinCutoff =
        hasRank &&
        effectiveRank !== null &&
        effectiveRank !== undefined &&
        effectiveRank <= cutoffRank;

      const prevEntry = idx > 0 ? displayEntries[idx - 1] : null;
      const prevWithinCutoff =
        prevEntry &&
        prevEntry.rank !== null &&
        prevEntry.rank !== undefined &&
        prevEntry.rank <= cutoffRank;
      const showCutoffDivider =
        !isPerTierAllView && idx > 0 && prevWithinCutoff && hasRank && !isWithinCutoff;

      const trimmedDisplay =
        judgeCount >= 3 && entry.trimmedMean !== null && entry.trimmedMean !== undefined
          ? formatMetric(entry.trimmedMean)
          : '—';

      return {
        entry,
        key,
        judgeCount,
        hasRank,
        isWithinCutoff,
        showCutoffDivider,
        trimmedDisplay,
      };
    });
  }, [cutoffRank, displayEntries, isPerTierAllView, perTierRankMap]);

  return (
    <div className="eas-leaderboard-panel">
      {/* Round Selector Bar */}
      <div className="eas-leaderboard-topbar">
        <div className="eas-round-toggle-group" role="group" aria-label="เลือกรอบจัดอันดับคะแนน">
          {EVAL_ROUNDS.map((r) => (
            <button
              key={r}
              type="button"
              className={activeRound === r ? 'btn-solid-primary' : 'btn-outline-editorial'}
              style={{ minHeight: '44px', padding: '7px 14px', fontSize: '0.82rem' }}
              aria-pressed={activeRound === r}
              onClick={() => setRound(r)}
            >
              <span>{ROUND_META[r].shortNameTh}</span>
            </button>
          ))}
        </div>

        {!Array.isArray(controlledEntries) && apiBase && (
          <button
            type="button"
            className="btn-outline-editorial"
            style={{ minHeight: '44px', padding: '7px 12px', fontSize: '0.8rem' }}
            disabled={loading}
            onClick={fetchLeaderboard}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'กำลังโหลด...' : 'รีเฟรชอันดับ'}</span>
          </button>
        )}
      </div>

      {/* Round Advancement Rule Banner */}
      <div className="eas-advancement-banner" role="region" aria-label="กติกาการคัดเลือกประจำรอบ">
        <div className="eas-advancement-badge">
          <TrophyChaliceMark className="w-4 h-4" />
          <span>{banner.badge}</span>
        </div>
        <p className="eas-advancement-text">
          {roundRuleTh || banner.text}
        </p>
      </div>

      {/* Education Level & Category Filters */}
      <div className="form-grid-filter" style={{ marginBottom: '14px' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="lb-level-filter" className="form-label" style={{ fontSize: '0.8rem' }}>
            ประเภทการแข่งขัน (เทียบคะแนนข้ามหมวดภายในประเภท)
          </label>
          <EditorialSelect
            id="lb-level-filter"
            ariaLabel="กรองตามประเภทการแข่งขัน"
            value={activeLevel}
            onChange={(val) => setLevel(val || 'all')}
            options={levelOptions}
          />
        </div>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="lb-cat-filter" className="form-label" style={{ fontSize: '0.8rem' }}>
            กลุ่มนวัตกรรม (5 หมวด)
          </label>
          <EditorialSelect
            id="lb-cat-filter"
            searchable
            ariaLabel="กรองตามกลุ่มนวัตกรรม"
            value={activeCategory}
            onChange={(val) => setCategory(val || 'all')}
            options={categoryOptions}
          />
        </div>
      </div>

      {/* Summary Strip & Tie-Break / Cutoff Explanation */}
      <div className="eas-leaderboard-meta-strip">
        <span>
          ปี พ.ศ. <strong className="eas-num rubric-weight-val">{year}</strong> • แสดง{' '}
          <strong className="eas-num rubric-weight-val">{displayEntries.length}</strong> ผลงาน (มีผลประเมินแล้ว{' '}
          <strong className="eas-num rubric-weight-val">{scoredCount}</strong> ผลงาน)
        </span>
        <span className="eas-leaderboard-formula-hint">
          Mean = คะแนนเฉลี่ยหลัก | SD = ส่วนเบี่ยงเบนมาตรฐาน (N-1) | Trimmed Mean = ตัดสูงสุด-ต่ำสุดเมื่อ ≥ 3 กรรมการ
        </span>
      </div>
      <div
        role="note"
        style={{
          padding: '8px 12px',
          borderRadius: '8px',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border-hairline)',
          fontSize: '0.78rem',
          lineHeight: 1.55,
          color: 'var(--ink-secondary)',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px',
        }}
      >
        <div>
          <strong>{cutoffSummaryLabel}</strong>
        </div>
        <div>
          <strong>กติกา Tie-Break (กรณีคะแนน Mean เท่ากัน):</strong> แสดงอันดับร่วมแบบมาตรฐาน (เช่น 1, 1, 3) และใช้ค่า Trimmed Mean (เมื่อมีกรรมการ ≥ 3 ท่าน) และ SD ประกอบการพิจารณาตัดสินชี้ขาดของคณะกรรมการ
        </div>
      </div>

      {error && (
        <div className="editorial-alert-error" role="alert" style={{ marginBottom: '12px' }}>
          {error}
        </div>
      )}

      {/* Leaderboard Table (Desktop/Tablet) */}
      <div className="eas-table-scroll eas-lb-desktop-only">
        <table className="eas-leaderboard-table">
          <caption className="sr-only">
            ตารางจัดอันดับคะแนน {ROUND_META[activeRound]?.shortNameTh || activeRound} ประจำปี พ.ศ. {year}
          </caption>
          <thead>
            <tr>
              <th scope="col" style={{ width: '62px', textAlign: 'center' }}>อันดับ</th>
              <th scope="col" style={{ width: '124px' }}>รหัสผลงาน</th>
              <th scope="col" style={{ minWidth: '170px' }}>ชื่อผลงาน / ทีม</th>
              <th scope="col" style={{ minWidth: '125px' }}>กลุ่มนวัตกรรม</th>
              <th scope="col" style={{ width: '115px' }}>ประเภท</th>
              <th scope="col" style={{ width: '68px', textAlign: 'right' }}>Mean</th>
              <th scope="col" style={{ width: '60px', textAlign: 'right' }}>SD</th>
              <th scope="col" style={{ width: '84px', textAlign: 'right' }}>Trimmed</th>
              <th scope="col" style={{ width: '68px', textAlign: 'center' }}>กรรมการ</th>
            </tr>
          </thead>
          <tbody>
            {loading && displayEntries.length === 0 ? (
              <tr>
                <td colSpan={9} className="eas-table-empty">
                  กำลังโหลดตารางจัดอันดับคะแนน...
                </td>
              </tr>
            ) : entryRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="eas-table-empty">
                  ยังไม่มีผลงานที่ตรงกับตัวกรองใน{ROUND_META[activeRound]?.shortNameTh || activeRound}
                </td>
              </tr>
            ) : (
              entryRows.map(({ entry, key, judgeCount, hasRank, isWithinCutoff, showCutoffDivider, trimmedDisplay }) => {
                return (
                  <React.Fragment key={key}>
                    {showCutoffDivider && (
                      <tr className="eas-cutoff-divider-row">
                        <td
                          colSpan={9}
                          style={{
                            padding: '8px 12px',
                            background: 'var(--status-warn-bg)',
                            borderTop: '1px solid var(--kmutnb-vermilion)',
                            borderBottom: '1px solid var(--status-warn-border)',
                            color: 'var(--status-warn-ink)',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            textAlign: 'center',
                          }}
                        >
                          ▲ {cutoffSummaryLabel} ▲
                        </td>
                      </tr>
                    )}
                    <tr
                      className={`${isWithinCutoff ? 'is-top-tier' : ''} ${entry.isTied ? 'is-tied-row' : ''}`}
                    >
                      <td style={{ textAlign: 'center' }}>
                        {hasRank ? (
                          <div className="eas-rank-cell">
                            <span className={`eas-rank-badge eas-num rubric-weight-val ${isWithinCutoff ? 'is-top' : ''}`}>
                              {entry.rank}
                            </span>
                            {entry.isTied && (
                              <span className="eas-tied-tag" title="คะแนนเฉลี่ยเท่ากัน (Tied Rank)">
                                ร่วม
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="eas-rank-pending">—</span>
                        )}
                      </td>
                      <td>
                        <span className="badge-category eas-num rubric-weight-val">{entry.trackingCode}</span>
                      </td>
                      <td>
                        <div className="eas-lb-title">
                          {typeof onSelectSubmission === 'function' ? (
                            <button
                              type="button"
                              className="eas-lb-title-link"
                              onClick={() => onSelectSubmission(entry)}
                            >
                              {entry.titleTh}
                            </button>
                          ) : (
                            entry.titleTh
                          )}
                        </div>
                        <div className="eas-lb-sub">
                          {entry.teamName}
                          {entry.affiliation ? ` • ${entry.affiliation}` : ''}
                        </div>
                      </td>
                      <td>
                        <span className="eas-lb-cat-text">
                          {entry.categoryNameTh || entry.categoryCode || '—'}
                        </span>
                      </td>
                      <td>
                        <span className="eas-lb-tier-pill" title={entry.educationLevelNameTh || entry.educationLevelCode || ''}>
                          <LaurelMedalMark className="w-3.5 h-3.5" />
                          <span>{getCompactTierLabel(entry)}</span>
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className="eas-lb-mean eas-num rubric-weight-val">
                          {formatMetric(entry.avgScore)}
                        </strong>
                      </td>
                      <td style={{ textAlign: 'right' }} className="eas-num rubric-weight-val">
                        {formatMetric(entry.sd)}
                      </td>
                      <td style={{ textAlign: 'right' }} className="eas-num rubric-weight-val">
                        <span
                          title={
                            judgeCount < 3
                              ? 'ต้องมีกรรมการประเมินอย่างน้อย 3 ท่านเพื่อคำนวณ Trimmed Mean'
                              : 'ค่าเฉลี่ยตัดคะแนนสูงสุดและต่ำสุดออก'
                          }
                        >
                          {trimmedDisplay}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="eas-judge-count-pill eas-num rubric-weight-val">
                          <Users className="w-3.5 h-3.5" />
                          <span>{judgeCount}</span>
                        </span>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Leaderboard Cards (< 640px) */}
      <div className="eas-lb-mobile-cards">
        {loading && displayEntries.length === 0 ? (
          <div className="eas-table-empty">กำลังโหลดตารางจัดอันดับคะแนน...</div>
        ) : entryRows.length === 0 ? (
          <div className="eas-table-empty">
            ยังไม่มีผลงานที่ตรงกับตัวกรองใน{ROUND_META[activeRound]?.shortNameTh || activeRound}
          </div>
        ) : (
          entryRows.map(({ entry, key, judgeCount, hasRank, isWithinCutoff, showCutoffDivider, trimmedDisplay }) => {
            return (
              <React.Fragment key={`mob-${key}`}>
                {showCutoffDivider && (
                  <div className="eas-lb-mobile-cutoff">▲ {cutoffSummaryLabel} ▲</div>
                )}
                <div className={`eas-lb-mobile-card ${isWithinCutoff ? 'is-top-tier' : ''}`}>
                  <div className="eas-lb-mobile-card-top">
                    <div className="eas-rank-cell">
                      {hasRank ? (
                        <>
                          <span className={`eas-rank-badge eas-num rubric-weight-val ${isWithinCutoff ? 'is-top' : ''}`}>
                            #{entry.rank}
                          </span>
                          {entry.isTied && <span className="eas-tied-tag">ร่วม</span>}
                        </>
                      ) : (
                        <span className="eas-rank-pending">—</span>
                      )}
                      <span className="badge-category eas-num rubric-weight-val">{entry.trackingCode}</span>
                    </div>
                    <span className="eas-lb-tier-pill">
                      <LaurelMedalMark className="w-3.5 h-3.5" />
                      <span>{getCompactTierLabel(entry)}</span>
                    </span>
                  </div>

                  <div className="eas-lb-title">
                    {typeof onSelectSubmission === 'function' ? (
                      <button
                        type="button"
                        className="eas-lb-title-link"
                        onClick={() => onSelectSubmission(entry)}
                      >
                        {entry.titleTh}
                      </button>
                    ) : (
                      entry.titleTh
                    )}
                  </div>
                  <div className="eas-lb-sub">
                    {entry.teamName}
                    {entry.affiliation ? ` • ${entry.affiliation}` : ''}
                  </div>
                  <div className="eas-lb-cat-text" style={{ marginTop: '4px' }}>
                    {entry.categoryNameTh || entry.categoryCode || '—'}
                  </div>

                  <div className="eas-lb-mobile-metrics">
                    <div>
                      <span>Mean</span>
                      <strong className="eas-lb-mean eas-num rubric-weight-val">{formatMetric(entry.avgScore)}</strong>
                    </div>
                    <div>
                      <span>SD</span>
                      <strong className="eas-num rubric-weight-val">{formatMetric(entry.sd)}</strong>
                    </div>
                    <div>
                      <span>Trimmed</span>
                      <strong className="eas-num rubric-weight-val">{trimmedDisplay}</strong>
                    </div>
                    <div>
                      <span>กรรมการ</span>
                      <strong className="eas-num rubric-weight-val">{judgeCount}</strong>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>
  );
}
