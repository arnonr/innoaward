import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import EditorialSelect from './EditorialSelect';
import {
  CATEGORY_META_2570,
  EAS_SCORE_LEVELS,
  EVAL_ROUNDS,
  ROUND_META,
  cloneCriteriaTree,
  createNewLeafTemplate,
  createNewSectionTemplate,
  getDefaultCriteriaTree2570,
  getRoundWeightSums,
  getSectionRollups,
  normalizeCriteriaTree,
  resolveCategoryCriteriaTree,
  validateCriteriaTree,
} from './criteriaTreeUtils';

let uidSequence = 0;
function createStableUid(prefix) {
  uidSequence += 1;
  return `${prefix}_${uidSequence}`;
}

function attachStableUids(tree) {
  if (!tree || typeof tree !== 'object') return null;
  return {
    ...tree,
    sections: Array.isArray(tree.sections)
      ? tree.sections.map((s) => ({
          ...s,
          _uid: s?._uid || createStableUid('sec'),
        }))
      : [],
    leaves: Array.isArray(tree.leaves)
      ? tree.leaves.map((l) => ({
          ...l,
          _uid: l?._uid || createStableUid('leaf'),
        }))
      : [],
  };
}

function cloneTreePreservingUids(tree) {
  const cloned = cloneCriteriaTree(tree);
  if (!cloned) return null;
  return {
    ...cloned,
    sections: cloned.sections.map((s, idx) => ({
      ...s,
      _uid: tree?.sections?.[idx]?._uid || createStableUid('sec'),
    })),
    leaves: cloned.leaves.map((l, idx) => ({
      ...l,
      _uid: tree?.leaves?.[idx]?._uid || createStableUid('leaf'),
    })),
  };
}

function buildInitialDraftsMap(categories, year) {
  const source =
    Array.isArray(categories) && categories.length > 0
      ? categories
      : CATEGORY_META_2570;
  const map = {};
  for (const cat of source) {
    if (!cat) continue;
    const code = cat.code || cat.id;
    if (!code) continue;
    map[code] = attachStableUids(resolveCategoryCriteriaTree({ ...cat, code }, year));
  }
  return map;
}

/**
 * Admin EAS Criteria Tree Editor for configuring per-category sections, leaves,
 * round weights (ROUND_1, ROUND_2, ROUND_3), evidence guides, and 0-5 rubric guides.
 */
export default function AdminCriteriaTreeEditor({
  categories = [],
  year = 2570,
  onSave,
  onReset,
  saving = false,
  apiBase = '',
  authToken = '',
  onNotice,
  onError,
}) {
  const categoryList = useMemo(() => {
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
          criteriaTree: cat.criteriaTree || null,
        };
      });
  }, [categories]);

  const baseId = useId();
  const prevYearRef = useRef(year);
  const [selectedCode, setSelectedCode] = useState(
    () => categoryList[0]?.code || CATEGORY_META_2570[0].code
  );
  const [draftsByCode, setDraftsByCode] = useState(() =>
    buildInitialDraftsMap(categories, year)
  );
  const [dirtyCodes, setDirtyCodes] = useState(() => new Set());
  const [expandedLeaves, setExpandedLeaves] = useState(() => new Set());
  const [confirmResetCode, setConfirmResetCode] = useState('');
  const [pendingSwitchCode, setPendingSwitchCode] = useState('');
  const [pendingYearDiscard, setPendingYearDiscard] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState(null);
  const [forceConfirmState, setForceConfirmState] = useState(null);
  const [internalSaving, setInternalSaving] = useState(false);
  const [localNotice, setLocalNotice] = useState('');
  const [localError, setLocalError] = useState('');

  // Re-sync non-dirty categories when year or server categories change
  useEffect(() => {
    setDraftsByCode((prev) => {
      const next = { ...prev };
      for (const cat of categoryList) {
        if (!dirtyCodes.has(cat.code) || !next[cat.code]) {
          next[cat.code] = attachStableUids(resolveCategoryCriteriaTree(cat, year));
        }
      }
      return next;
    });
  }, [categoryList, year, dirtyCodes]);

  // Guard unsaved edits when competition year changes
  useEffect(() => {
    if (prevYearRef.current === year) return;
    prevYearRef.current = year;
    setConfirmResetCode('');
    setConfirmDeleteTarget(null);
    setForceConfirmState(null);
    setPendingSwitchCode('');
    if (dirtyCodes.size > 0) {
      setPendingYearDiscard(true);
      setLocalNotice('');
      return;
    }
    setDirtyCodes(new Set());
    setDraftsByCode(buildInitialDraftsMap(categories, year));
    setPendingYearDiscard(false);
    setLocalNotice('');
    setLocalError('');
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeCategory =
    categoryList.find((c) => c.code === selectedCode) || categoryList[0] || null;
  const activeCode = activeCategory?.code || '';
  const activeTree = activeCode ? draftsByCode[activeCode] || null : null;

  const validation = useMemo(
    () => validateCriteriaTree(activeTree),
    [activeTree]
  );

  const rollups = useMemo(
    () => (activeTree ? getSectionRollups(activeTree, 'ROUND_1') : []),
    [activeTree]
  );

  const isBusy = saving || internalSaving;

  const updateActiveTree = (updater) => {
    if (!activeCode) return;
    setLocalNotice('');
    setLocalError('');
    setConfirmDeleteTarget(null);
    setForceConfirmState(null);
    setDraftsByCode((prev) => {
      const current = prev[activeCode] ? cloneTreePreservingUids(prev[activeCode]) : null;
      const nextTree = attachStableUids(updater(current));
      return { ...prev, [activeCode]: nextTree };
    });
    setDirtyCodes((prev) => {
      const next = new Set(prev);
      next.add(activeCode);
      return next;
    });
  };

  const handleInitFromTemplate = () => {
    const template =
      getDefaultCriteriaTree2570(activeCode) ||
      getDefaultCriteriaTree2570(CATEGORY_META_2570[0].code);
    if (!template) return;
    updateActiveTree(() => attachStableUids(template));
  };

  const handleAddSection = () => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const newSec = {
        ...createNewSectionTemplate(tree.sections),
        _uid: createStableUid('sec'),
      };
      return {
        ...tree,
        sections: [...tree.sections, newSec],
      };
    });
  };

  const handleUpdateSection = (secUid, field, value) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const targetSec = tree.sections.find((s) => s._uid === secUid);
      if (!targetSec) return tree;
      const oldCode = targetSec.code;
      const nextSections = tree.sections.map((sec) => {
        if (sec._uid !== secUid) return sec;
        if (field === 'code') {
          return { ...sec, code: value, id: `sec_${value}` };
        }
        return { ...sec, [field]: value };
      });
      const nextLeaves =
        field === 'code'
          ? tree.leaves.map((leaf) =>
              leaf.parentCode === oldCode ? { ...leaf, parentCode: value } : leaf
            )
          : tree.leaves;
      return { ...tree, sections: nextSections, leaves: nextLeaves };
    });
  };

  const handleRequestRemoveSection = (sec) => {
    if (!activeTree) return;
    const hasChildren = activeTree.leaves.some((l) => l.parentCode === sec.code);
    if (hasChildren) {
      setLocalError(
        `ไม่สามารถลบหัวข้อหลักที่ "${sec.code}" ได้เนื่องจากยังมีเกณฑ์ย่อยอยู่ กรุณาลบหรือย้ายเกณฑ์ย่อยออกก่อน`
      );
      setConfirmDeleteTarget(null);
      return;
    }
    setLocalError('');
    setConfirmDeleteTarget({
      type: 'section',
      uid: sec._uid,
      code: sec.code,
      title: sec.title,
    });
  };

  const handleRemoveSection = (secUid) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const target = tree.sections.find((s) => s._uid === secUid);
      if (!target) return tree;
      const hasChildren = tree.leaves.some((l) => l.parentCode === target.code);
      if (hasChildren) {
        setLocalError(
          `ไม่สามารถลบหัวข้อหลักที่ "${target.code}" ได้เนื่องจากยังมีเกณฑ์ย่อยอยู่ กรุณาลบหรือย้ายเกณฑ์ย่อยออกก่อน`
        );
        return tree;
      }
      return {
        ...tree,
        sections: tree.sections.filter((s) => s._uid !== secUid),
      };
    });
  };

  const handleAddLeaf = (parentCode) => {
    const newUid = createStableUid('leaf');
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const newLeaf = {
        ...createNewLeafTemplate(parentCode, tree.leaves),
        _uid: newUid,
      };
      setExpandedLeaves((prev) => {
        const next = new Set(prev);
        next.add(newUid);
        return next;
      });
      return {
        ...tree,
        leaves: [...tree.leaves, newLeaf],
      };
    });
  };

  const handleUpdateLeaf = (leafUid, updater) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      return {
        ...tree,
        leaves: tree.leaves.map((leaf) =>
          leaf._uid === leafUid ? updater(leaf) : leaf
        ),
      };
    });
  };

  const handleRemoveLeaf = (leafUid) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      return {
        ...tree,
        leaves: tree.leaves.filter((leaf) => leaf._uid !== leafUid),
      };
    });
  };

  const toggleLeafExpand = (leafUid) => {
    setExpandedLeaves((prev) => {
      const next = new Set(prev);
      if (next.has(leafUid)) next.delete(leafUid);
      else next.add(leafUid);
      return next;
    });
  };

  const applyCategorySwitch = (targetCode) => {
    setSelectedCode(targetCode);
    setPendingSwitchCode('');
    setConfirmResetCode('');
    setConfirmDeleteTarget(null);
    setForceConfirmState(null);
    setLocalNotice('');
    setLocalError('');
  };

  const handleCategoryTabClick = (targetCode) => {
    if (targetCode === activeCode) return;
    if (dirtyCodes.has(activeCode)) {
      setPendingSwitchCode(targetCode);
      return;
    }
    applyCategorySwitch(targetCode);
  };

  const appendRecalcNote = (baseMsg, count) => {
    const num = Number(count) || 0;
    if (num <= 0) return baseMsg;
    return `${baseMsg} (คำนวณคะแนนใหม่ให้อัตโนมัติ ${num} รายการ)`;
  };

  const handleSaveCategoryTree = async ({ force = false } = {}) => {
    if (!activeCode || !activeTree || !validation.valid || isBusy) return;
    const normalized = normalizeCriteriaTree(activeTree);
    setLocalNotice('');
    setLocalError('');
    if (force) setForceConfirmState(null);

    if (typeof onSave === 'function') {
      try {
        const result = await onSave(activeCode, normalized, { force: Boolean(force) });
        if (result && typeof result === 'object' && result.requiresConfirmation) {
          setForceConfirmState({
            action: 'save',
            categoryCode: activeCode,
            message:
              result.message ||
              'การแก้ไขโครงสร้างเกณฑ์นี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะบันทึกต่อหรือไม่?',
            affectedEvaluationsCount: result.affectedEvaluationsCount || 0,
            incompatibleCount: result.incompatibleCount || 0,
          });
          return;
        }
        if (result !== false) {
          setForceConfirmState(null);
          setDirtyCodes((prev) => {
            const next = new Set(prev);
            next.delete(activeCode);
            return next;
          });
          const recalcCount =
            result && typeof result === 'object' ? result.recalculatedEvaluationsCount : 0;
          setLocalNotice(
            appendRecalcNote(
              `บันทึกโครงสร้างเกณฑ์คะแนน "${activeCategory?.nameTh}" ปี พ.ศ. ${year} เรียบร้อยแล้ว`,
              recalcCount
            )
          );
        }
      } catch (err) {
        if (err && err.requiresConfirmation) {
          setForceConfirmState({
            action: 'save',
            categoryCode: activeCode,
            message:
              err.message ||
              'การแก้ไขโครงสร้างเกณฑ์นี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะบันทึกต่อหรือไม่?',
            affectedEvaluationsCount: err.affectedEvaluationsCount || 0,
            incompatibleCount: err.incompatibleCount || 0,
          });
          return;
        }
        setLocalError(err?.message || 'ไม่สามารถบันทึกเกณฑ์คะแนนได้');
      }
      return;
    }

    if (!apiBase) return;
    setInternalSaving(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(
        `${apiBase}/config/categories/${encodeURIComponent(activeCode)}/criteria-tree`,
        {
          method: 'PUT',
          credentials: 'include',
          headers,
          body: JSON.stringify({ year, criteriaTree: normalized, force: Boolean(force) }),
        }
      );
      const data = await res.json();
      if (res.status === 409 && data?.requiresConfirmation) {
        setForceConfirmState({
          action: 'save',
          categoryCode: activeCode,
          message:
            data.message ||
            'การแก้ไขโครงสร้างเกณฑ์นี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะบันทึกต่อหรือไม่?',
          affectedEvaluationsCount: data.affectedEvaluationsCount || 0,
          incompatibleCount: data.incompatibleCount || 0,
        });
        return;
      }
      if (data.success) {
        const savedTree = attachStableUids(normalizeCriteriaTree(data.criteriaTree || normalized));
        setForceConfirmState(null);
        setDraftsByCode((prev) => ({ ...prev, [activeCode]: savedTree }));
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        const msg = appendRecalcNote(
          data.message ||
            `บันทึกโครงสร้างเกณฑ์คะแนน "${activeCategory?.nameTh}" ปี พ.ศ. ${year} เรียบร้อยแล้ว`,
          data.recalculatedEvaluationsCount
        );
        setLocalNotice(msg);
        if (typeof onNotice === 'function') onNotice(msg);
      } else {
        const errMsg = data.message || 'ไม่สามารถบันทึกเกณฑ์คะแนนได้';
        setLocalError(errMsg);
        if (typeof onError === 'function') onError(errMsg);
      }
    } catch {
      const errMsg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกเกณฑ์คะแนนได้';
      setLocalError(errMsg);
      if (typeof onError === 'function') onError(errMsg);
    } finally {
      setInternalSaving(false);
    }
  };

  const handleResetCategoryTree = async ({ force = false } = {}) => {
    if (!activeCode || isBusy) return;
    setLocalNotice('');
    setLocalError('');
    setConfirmResetCode('');
    if (force) setForceConfirmState(null);

    if (typeof onReset === 'function') {
      try {
        const result = await onReset(activeCode, { force: Boolean(force) });
        if (result && typeof result === 'object' && result.requiresConfirmation) {
          setForceConfirmState({
            action: 'reset',
            categoryCode: activeCode,
            message:
              result.message ||
              'การรีเซ็ตเกณฑ์คะแนนนี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะรีเซ็ตต่อหรือไม่?',
            affectedEvaluationsCount: result.affectedEvaluationsCount || 0,
            incompatibleCount: result.incompatibleCount || 0,
          });
          return;
        }
        if (result === false) return;
        const returnedTree =
          result && typeof result === 'object' && result.criteriaTree
            ? result.criteriaTree
            : result && typeof result === 'object' && Array.isArray(result.leaves)
              ? result
              : null;
        const recalcCount =
          result && typeof result === 'object' ? result.recalculatedEvaluationsCount : 0;
        const resolved = attachStableUids(
          normalizeCriteriaTree(returnedTree) ||
          getDefaultCriteriaTree2570(activeCode)
        );
        if (resolved) {
          setDraftsByCode((prev) => ({ ...prev, [activeCode]: resolved }));
        }
        setForceConfirmState(null);
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        setLocalNotice(
          appendRecalcNote(
            `รีเซ็ตเกณฑ์คะแนน "${activeCategory?.nameTh}" กลับเป็นค่ามาตรฐานปี 2570 เรียบร้อยแล้ว`,
            recalcCount
          )
        );
      } catch (err) {
        if (err && err.requiresConfirmation) {
          setForceConfirmState({
            action: 'reset',
            categoryCode: activeCode,
            message:
              err.message ||
              'การรีเซ็ตเกณฑ์คะแนนนี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะรีเซ็ตต่อหรือไม่?',
            affectedEvaluationsCount: err.affectedEvaluationsCount || 0,
            incompatibleCount: err.incompatibleCount || 0,
          });
          return;
        }
        setLocalError(err?.message || 'ไม่สามารถรีเซ็ตเกณฑ์คะแนนได้');
      }
      return;
    }

    if (!apiBase) {
      const fallback = getDefaultCriteriaTree2570(activeCode);
      if (fallback) {
        updateActiveTree(() => fallback);
      }
      return;
    }

    setInternalSaving(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(
        `${apiBase}/config/categories/${encodeURIComponent(activeCode)}/criteria-tree/reset`,
        {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ year, force: Boolean(force) }),
        }
      );
      const data = await res.json();
      if (res.status === 409 && data?.requiresConfirmation) {
        setForceConfirmState({
          action: 'reset',
          categoryCode: activeCode,
          message:
            data.message ||
            'การรีเซ็ตเกณฑ์คะแนนนี้กระทบกับผลประเมินที่มีอยู่แล้ว ยืนยันที่จะรีเซ็ตต่อหรือไม่?',
          affectedEvaluationsCount: data.affectedEvaluationsCount || 0,
          incompatibleCount: data.incompatibleCount || 0,
        });
        return;
      }
      if (data.success) {
        const resetTree = attachStableUids(
          normalizeCriteriaTree(data.criteriaTree) ||
          getDefaultCriteriaTree2570(activeCode)
        );
        setForceConfirmState(null);
        setDraftsByCode((prev) => ({ ...prev, [activeCode]: resetTree }));
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        const msg = appendRecalcNote(
          data.message ||
            `รีเซ็ตเกณฑ์คะแนน "${activeCategory?.nameTh}" กลับเป็นค่ามาตรฐานปี 2570 เรียบร้อยแล้ว`,
          data.recalculatedEvaluationsCount
        );
        setLocalNotice(msg);
        if (typeof onNotice === 'function') onNotice(msg);
      } else {
        const errMsg = data.message || 'ไม่สามารถรีเซ็ตเกณฑ์คะแนนได้';
        setLocalError(errMsg);
        if (typeof onError === 'function') onError(errMsg);
      }
    } catch {
      const errMsg = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อรีเซ็ตเกณฑ์คะแนนได้';
      setLocalError(errMsg);
      if (typeof onError === 'function') onError(errMsg);
    } finally {
      setInternalSaving(false);
    }
  };

  return (
    <div className="admin-panel-section eas-tree-editor">
      <div className="eas-editor-header">
        <div>
          <h3 style={{ margin: 0, color: 'var(--ink-primary)', fontSize: '1rem' }}>
            จัดการโครงสร้างเกณฑ์คะแนนรายหมวด ประจำปี {year}
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            กำหนดหัวข้อหลัก (น้ำหนัก 0%) และเกณฑ์ย่อย พร้อมน้ำหนักคะแนนแยกตามรอบการแข่งขัน (ผลรวมแต่ละรอบต้องเท่ากับ 100% พอดี)
          </p>
        </div>
      </div>

      {/* Category Tabs with live R1/R2/R3 100% status badges */}
      <div className="eas-editor-cat-tabs" role="tablist" aria-label="เลือกหมวดนวัตกรรมเพื่อแก้ไขเกณฑ์คะแนน">
        {categoryList.map((cat) => {
          const isSelected = cat.code === activeCode;
          const catTree = draftsByCode[cat.code];
          const sums = catTree ? getRoundWeightSums(catTree) : null;
          const isDirty = dirtyCodes.has(cat.code);

          return (
            <button
              key={cat.code}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`eas-editor-cat-tab ${isSelected ? 'is-active' : ''}`}
              onClick={() => handleCategoryTabClick(cat.code)}
            >
              <div className="eas-editor-cat-tab-title">
                <span>{cat.nameTh}</span>
                {isDirty && (
                  <span
                    className="eas-dirty-badge"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--kmutnb-vermilion)',
                    }}
                  >
                    <span className="eas-dirty-dot" aria-hidden="true" />
                    <span>ยังไม่ได้บันทึก</span>
                  </span>
                )}
              </div>
              {sums ? (
                <div className="eas-editor-round-badges">
                  {EVAL_ROUNDS.map((r) => {
                    const ok = Math.abs(sums[r] - 100) < 0.01;
                    return (
                      <span
                        key={r}
                        className={`eas-mini-sum-badge ${ok ? 'is-valid' : 'is-invalid'}`}
                      >
                        {ROUND_META[r].shortLabel}: {sums[r]}%
                      </span>
                    );
                  })}
                </div>
              ) : (
                <div className="eas-editor-round-badges">
                  <span className="eas-mini-sum-badge is-legacy">เกณฑ์รวมแบบเดิม</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {pendingSwitchCode && (
        <div
          role="alertdialog"
          aria-label="ยืนยันการสลับหมวดเมื่อมีการแก้ไขค้างอยู่"
          className="editorial-alert-warn"
          style={{
            marginBottom: '12px',
            padding: '12px 14px',
            borderRadius: '10px',
            background: 'var(--status-warn-bg)',
            border: '1px solid var(--status-warn-border)',
            color: 'var(--status-warn-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            หมวด &ldquo;{activeCategory?.nameTh}&rdquo; มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการสลับหมวดหรือไม่? (แบบร่างในหมวดนี้จะถูกพักไว้จนกว่าคุณจะกดบันทึกหรือรีเฟรช)
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-solid-primary"
              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => applyCategorySwitch(pendingSwitchCode)}
            >
              สลับหมวด
            </button>
            <button
              type="button"
              className="btn-outline-editorial"
              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => setPendingSwitchCode('')}
            >
              อยู่หน้าเดิมเพื่อบันทึก
            </button>
          </div>
        </div>
      )}

      {pendingYearDiscard && (
        <div
          role="alert"
          style={{
            marginBottom: '12px',
            padding: '12px 14px',
            borderRadius: '10px',
            background: 'var(--status-warn-bg)',
            border: '1px solid var(--status-warn-border)',
            color: 'var(--status-warn-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            เปลี่ยนปีการศึกษาเป็น {year} แล้ว แต่ยังมีแบบร่างที่ยังไม่ได้บันทึกจากปีก่อนหน้า
          </span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-solid-primary"
              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => {
                setDirtyCodes(new Set());
                setDraftsByCode(buildInitialDraftsMap(categories, year));
                setPendingYearDiscard(false);
                setLocalNotice(`โหลดโครงสร้างเกณฑ์คะแนนของปี พ.ศ. ${year} แล้ว`);
              }}
            >
              โหลดเกณฑ์ปี {year} (ล้างการแก้ไขเดิม)
            </button>
            <button
              type="button"
              className="btn-outline-editorial"
              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => setPendingYearDiscard(false)}
            >
              เก็บการแก้ไขเดิมไว้ต่อ
            </button>
          </div>
        </div>
      )}

      {forceConfirmState && forceConfirmState.categoryCode === activeCode && (
        <div
          role="alertdialog"
          aria-label="ยืนยันการแก้ไขโครงสร้างเกณฑ์ที่มีผลต่อคะแนนเดิม"
          style={{
            marginBottom: '12px',
            padding: '12px 14px',
            borderRadius: '10px',
            background: 'var(--status-warn-bg)',
            border: '1px solid var(--status-warn-border)',
            color: 'var(--status-warn-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: '1 1 280px' }}>
            <AlertTriangle className="w-4 h-4" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ fontSize: '0.84rem', lineHeight: 1.55 }}>
              <div style={{ fontWeight: 700 }}>{forceConfirmState.message}</div>
              {(forceConfirmState.affectedEvaluationsCount > 0 || forceConfirmState.incompatibleCount > 0) && (
                <div style={{ fontSize: '0.78rem', marginTop: '2px' }}>
                  ผลประเมินที่ได้รับผลกระทบ: {forceConfirmState.affectedEvaluationsCount} รายการ
                  {forceConfirmState.incompatibleCount > 0
                    ? ` (ไม่สามารถคำนวณใหม่อัตโนมัติได้ ${forceConfirmState.incompatibleCount} รายการ)`
                    : ''}
                </div>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-solid-primary"
              disabled={isBusy}
              style={{
                minHeight: '44px',
                padding: '6px 14px',
                fontSize: '0.8rem',
                background: 'var(--status-error-ink)',
              }}
              onClick={() => {
                const action = forceConfirmState.action;
                if (action === 'reset') handleResetCategoryTree({ force: true });
                else handleSaveCategoryTree({ force: true });
              }}
            >
              {forceConfirmState.action === 'reset'
                ? 'ยืนยันรีเซ็ตทับเกณฑ์เดิม'
                : 'ยืนยันบันทึกทับเกณฑ์เดิม'}
            </button>
            <button
              type="button"
              className="btn-outline-editorial"
              disabled={isBusy}
              style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
              onClick={() => setForceConfirmState(null)}
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {localNotice && (
        <div role="status" className="editorial-alert-success" style={{ marginBottom: '12px' }}>
          {localNotice}
        </div>
      )}
      {localError && (
        <div role="alert" className="editorial-alert-error" style={{ marginBottom: '12px' }}>
          {localError}
        </div>
      )}

      {/* When no tree exists for this category (e.g. < 2570 or new custom category) */}
      {!activeTree ? (
        <div className="eas-empty-tree-box">
          <p style={{ margin: '0 0 12px 0', color: 'var(--ink-secondary)', fontSize: '0.88rem' }}>
            หมวด <strong>{activeCategory?.nameTh}</strong> ยังไม่มีโครงสร้างเกณฑ์คะแนนรายหมวด (กำลังใช้เกณฑ์รวมแบบเดิมหรือยังไม่ได้ตั้งค่า)
          </p>
          <button
            type="button"
            className="btn-solid-primary"
            style={{ minHeight: '44px', fontSize: '0.84rem' }}
            onClick={handleInitFromTemplate}
          >
            <Plus className="w-4 h-4" />
            <span>สร้างโครงสร้างเกณฑ์ EAS จากแม่แบบปี 2570</span>
          </button>
        </div>
      ) : (
        <div>
          {/* Live Validation & Action Bar */}
          <div className="eas-editor-toolbar">
            <div className="eas-round-totals-row">
              {EVAL_ROUNDS.map((r) => {
                const sum = validation.roundSums[r];
                const ok = Math.abs(sum - 100) < 0.01;
                return (
                  <div
                    key={r}
                    className={`eas-round-total-pill ${ok ? 'is-valid' : 'is-invalid'}`}
                  >
                    {ok ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                    <span className="eas-num rubric-weight-val">
                      {ROUND_META[r].shortLabel} ({r}): {sum}% / 100%
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="eas-editor-toolbar-actions">
              <button
                type="button"
                className="btn-outline-editorial"
                style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
                onClick={handleAddSection}
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มหัวข้อหลัก</span>
              </button>

              {confirmResetCode === activeCode ? (
                <div className="eas-confirm-reset-inline">
                  <button
                    type="button"
                    className="btn-solid-primary"
                    style={{
                      minHeight: '44px',
                      padding: '6px 12px',
                      fontSize: '0.8rem',
                      background: 'var(--status-error-ink)',
                    }}
                    disabled={isBusy}
                    onClick={() => handleResetCategoryTree()}
                  >
                    <span>ยืนยันรีเซ็ตเป็นค่าเริ่มต้น 2570</span>
                  </button>
                  <button
                    type="button"
                    className="btn-outline-editorial"
                    style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.8rem' }}
                    onClick={() => setConfirmResetCode('')}
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-outline-editorial"
                  style={{ minHeight: '44px', padding: '6px 12px', fontSize: '0.8rem' }}
                  disabled={isBusy}
                  onClick={() => setConfirmResetCode(activeCode)}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>รีเซ็ตค่าเริ่มต้น 2570</span>
                </button>
              )}

              <button
                type="button"
                className="btn-solid-primary"
                style={{ minHeight: '44px', padding: '8px 16px', fontSize: '0.84rem' }}
                disabled={!validation.valid || isBusy}
                onClick={() => handleSaveCategoryTree()}
              >
                <Save className="w-4 h-4" />
                <span>
                  {isBusy
                    ? 'กำลังบันทึก...'
                    : `บันทึกเกณฑ์หมวด (${activeCode})`}
                </span>
              </button>
            </div>
          </div>

          {!validation.valid && (
            <div className="editorial-alert-error" role="alert" style={{ marginBottom: '14px' }}>
              <div style={{ fontWeight: 700, marginBottom: '4px' }}>
                ไม่สามารถบันทึกได้ — กรุณาแก้ไขข้อผิดพลาดต่อไปนี้ (ผลรวมแต่ละรอบต้องเท่ากับ 100%):
              </div>
              <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '0.8rem' }}>
                {validation.errors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Sections & Nested Leaves */}
          <div className="eas-editor-sections-list">
            {rollups.map((rollup) => {
              const sec = rollup.section;
              const secUid = sec._uid || sec.id || sec.code;
              const secCodeId = `${baseId}-sec-code-${secUid}`;
              const secTitleId = `${baseId}-sec-title-${secUid}`;
              const isConfirmingSectionDelete =
                confirmDeleteTarget?.type === 'section' && confirmDeleteTarget.uid === secUid;

              return (
                <div key={secUid} className="eas-editor-section-card">
                  <div className="eas-editor-section-head">
                    <div className="eas-editor-section-fields">
                      <div className="eas-field-inline" style={{ width: '84px', flexShrink: 0 }}>
                        <label htmlFor={secCodeId} className="form-label" style={{ fontSize: '0.75rem' }}>
                          รหัสหัวข้อหลัก
                        </label>
                        <input
                          id={secCodeId}
                          type="text"
                          className="form-input eas-num rubric-weight-val"
                          aria-label={`รหัสหัวข้อหลัก ${sec.code}`}
                          value={sec.code}
                          onChange={(e) =>
                            handleUpdateSection(sec._uid, 'code', e.target.value)
                          }
                        />
                      </div>
                      <div className="eas-field-inline" style={{ flex: '1 1 180px', minWidth: 0 }}>
                        <label htmlFor={secTitleId} className="form-label" style={{ fontSize: '0.75rem' }}>
                          ชื่อหัวข้อหลัก (น้ำหนัก 0%)
                        </label>
                        <input
                          id={secTitleId}
                          type="text"
                          className="form-input"
                          aria-label={`ชื่อหัวข้อหลัก ${sec.code}`}
                          value={sec.title}
                          onChange={(e) =>
                            handleUpdateSection(sec._uid, 'title', e.target.value)
                          }
                        />
                      </div>
                    </div>

                    <div className="eas-editor-section-meta">
                      <div className="eas-sec-rollup-pills">
                        <span className="eas-sec-rollup-pill eas-num rubric-weight-val">
                          R1: {rollup.roundWeights.ROUND_1}%
                        </span>
                        <span className="eas-sec-rollup-pill eas-num rubric-weight-val">
                          R2: {rollup.roundWeights.ROUND_2}%
                        </span>
                        <span className="eas-sec-rollup-pill eas-num rubric-weight-val">
                          R3: {rollup.roundWeights.ROUND_3}%
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        style={{ minHeight: '44px', padding: '5px 10px', fontSize: '0.78rem' }}
                        onClick={() => handleAddLeaf(sec.code)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>เพิ่มเกณฑ์ย่อย</span>
                      </button>
                      {isConfirmingSectionDelete ? (
                        <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn-solid-primary"
                            style={{
                              minHeight: '44px',
                              padding: '5px 10px',
                              fontSize: '0.78rem',
                              background: 'var(--status-error-ink)',
                            }}
                            onClick={() => handleRemoveSection(sec._uid)}
                          >
                            ยืนยันลบหัวข้อหลัก
                          </button>
                          <button
                            type="button"
                            className="btn-outline-editorial"
                            style={{ minHeight: '44px', padding: '5px 10px', fontSize: '0.78rem' }}
                            onClick={() => setConfirmDeleteTarget(null)}
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="admin-list-remove-btn"
                          style={{ minWidth: '44px', minHeight: '44px' }}
                          aria-label={`ลบหัวข้อหลัก ${sec.code}`}
                          title="ลบหัวข้อหลัก (ต้องไม่มีเกณฑ์ย่อยเหลืออยู่)"
                          onClick={() => handleRequestRemoveSection(sec)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Leaves inside this Section */}
                  <div className="eas-editor-leaves-list">
                    {rollup.leaves.length === 0 ? (
                      <div className="eas-editor-empty-leaves">
                        ยังไม่มีเกณฑ์ย่อยในหัวข้อนี้ — กด &ldquo;เพิ่มเกณฑ์ย่อย&rdquo; เพื่อสร้างรายการใหม่
                      </div>
                    ) : (
                      rollup.leaves.map((leaf) => {
                        const leafUid = leaf._uid || leaf.id || leaf.code;
                        const isExpanded = expandedLeaves.has(leafUid);
                        const leafCodeId = `${baseId}-leaf-code-${leafUid}`;
                        const leafTitleId = `${baseId}-leaf-title-${leafUid}`;
                        const leafEvidenceId = `${baseId}-leaf-ev-${leafUid}`;
                        const leafParentId = `${baseId}-leaf-parent-${leafUid}`;
                        const isConfirmingLeafDelete =
                          confirmDeleteTarget?.type === 'leaf' && confirmDeleteTarget.uid === leafUid;

                        return (
                          <div key={leafUid} className="eas-editor-leaf-card">
                            <div className="eas-editor-leaf-row">
                              <div className="eas-editor-leaf-ident">
                                <label htmlFor={leafCodeId} className="sr-only">
                                  รหัสเกณฑ์ย่อย {leaf.code}
                                </label>
                                <input
                                  id={leafCodeId}
                                  type="text"
                                  className="form-input eas-num rubric-weight-val"
                                  style={{ width: '76px', flexShrink: 0, fontWeight: 700 }}
                                  aria-label={`รหัสเกณฑ์ย่อย ${leaf.code}`}
                                  value={leaf.code}
                                  onChange={(e) => {
                                    const nextCode = e.target.value;
                                    handleUpdateLeaf(leaf._uid, (l) => ({
                                      ...l,
                                      code: nextCode,
                                      id: nextCode,
                                    }));
                                  }}
                                />
                                <label htmlFor={leafTitleId} className="sr-only">
                                  ชื่อเกณฑ์ย่อย {leaf.code}
                                </label>
                                <input
                                  id={leafTitleId}
                                  type="text"
                                  className="form-input"
                                  style={{ flex: '1 1 180px', minWidth: 0 }}
                                  aria-label={`ชื่อเกณฑ์ย่อย ${leaf.code}`}
                                  value={leaf.title}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    handleUpdateLeaf(leaf._uid, (l) => ({
                                      ...l,
                                      title: val,
                                    }));
                                  }}
                                />
                              </div>

                              <div className="eas-editor-leaf-weights">
                                {EVAL_ROUNDS.map((r) => {
                                  const weightId = `${baseId}-leaf-w-${leafUid}-${r}`;
                                  return (
                                    <div key={r} className="eas-weight-input-box">
                                      <label htmlFor={weightId}>
                                        {ROUND_META[r].shortLabel} (%)
                                      </label>
                                      <input
                                        id={weightId}
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="0.5"
                                        className="form-input eas-num rubric-weight-val"
                                        aria-label={`น้ำหนัก ${ROUND_META[r].shortLabel} ของเกณฑ์ย่อย ${leaf.code}`}
                                        value={leaf.roundWeights?.[r] ?? 0}
                                        onChange={(e) => {
                                          const num = e.target.value === '' ? 0 : Number(e.target.value);
                                          handleUpdateLeaf(leaf._uid, (l) => ({
                                            ...l,
                                            roundWeights: {
                                              ...l.roundWeights,
                                              [r]: Number.isFinite(num) ? num : 0,
                                            },
                                          }));
                                        }}
                                      />
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="eas-editor-leaf-actions">
                                <button
                                  type="button"
                                  className="btn-outline-editorial"
                                  style={{ minHeight: '44px', padding: '5px 10px', fontSize: '0.78rem' }}
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleLeafExpand(leafUid)}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                  <span>หลักฐาน &amp; รูบริก 0–5</span>
                                </button>
                                {isConfirmingLeafDelete ? (
                                  <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      className="btn-solid-primary"
                                      style={{
                                        minHeight: '44px',
                                        padding: '5px 10px',
                                        fontSize: '0.78rem',
                                        background: 'var(--status-error-ink)',
                                      }}
                                      onClick={() => handleRemoveLeaf(leaf._uid)}
                                    >
                                      ยืนยันลบ
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-outline-editorial"
                                      style={{ minHeight: '44px', padding: '5px 10px', fontSize: '0.78rem' }}
                                      onClick={() => setConfirmDeleteTarget(null)}
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="admin-list-remove-btn"
                                    style={{ minWidth: '44px', minHeight: '44px' }}
                                    aria-label={`ลบเกณฑ์ย่อย ${leaf.code}`}
                                    onClick={() =>
                                      setConfirmDeleteTarget({
                                        type: 'leaf',
                                        uid: leafUid,
                                        code: leaf.code,
                                        title: leaf.title,
                                      })
                                    }
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Expanded Evidence Guide + 0..5 Rubric Guide Editor */}
                            {isExpanded && (
                              <div className="eas-editor-leaf-details">
                                <div className="eas-editor-detail-top">
                                  <div className="form-group" style={{ flex: '1 1 220px', minWidth: 0, marginBottom: 0 }}>
                                    <label
                                      htmlFor={leafEvidenceId}
                                      className="form-label"
                                      style={{ fontSize: '0.76rem' }}
                                    >
                                      แนวทางหลักฐานประกอบการประเมิน
                                    </label>
                                    <textarea
                                      id={leafEvidenceId}
                                      rows={2}
                                      className="form-input"
                                      aria-label={`แนวทางหลักฐานประกอบการประเมินของเกณฑ์ย่อย ${leaf.code}`}
                                      value={leaf.evidenceGuide || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        handleUpdateLeaf(leaf._uid, (l) => ({
                                          ...l,
                                          evidenceGuide: val,
                                        }));
                                      }}
                                    />
                                  </div>
                                  <div
                                    className="form-group"
                                    style={{
                                      flex: '0 1 200px',
                                      minWidth: '140px',
                                      maxWidth: '100%',
                                      marginBottom: 0,
                                    }}
                                  >
                                    <label
                                      htmlFor={leafParentId}
                                      className="form-label"
                                      style={{ fontSize: '0.76rem' }}
                                    >
                                      ย้ายไปหัวข้อหลัก
                                    </label>
                                    <EditorialSelect
                                      id={leafParentId}
                                      size="compact"
                                      ariaLabel={`ย้ายเกณฑ์ย่อย ${leaf.code} ไปหัวข้อหลัก`}
                                      value={leaf.parentCode}
                                      options={activeTree.sections.map((s) => ({
                                        value: s.code,
                                        label: `ด้านที่ ${s.code}`,
                                        description: s.title || undefined,
                                      }))}
                                      onChange={(nextParent) => {
                                        handleUpdateLeaf(leaf._uid, (l) => ({
                                          ...l,
                                          parentCode: nextParent,
                                        }));
                                      }}
                                    />
                                  </div>
                                </div>

                                <div className="eas-editor-rubric-grid">
                                  {EAS_SCORE_LEVELS.map((lvl) => {
                                    const key = String(lvl.score);
                                    const rubricId = `${baseId}-leaf-rubric-${leafUid}-${key}`;
                                    return (
                                      <div key={key} className="eas-editor-rubric-item">
                                        <label
                                          htmlFor={rubricId}
                                          className="form-label"
                                          style={{ fontSize: '0.75rem', marginBottom: '4px' }}
                                        >
                                          ระดับ {lvl.score} — {lvl.labelTh}
                                        </label>
                                        <input
                                          id={rubricId}
                                          type="text"
                                          className="form-input"
                                          aria-label={`คำอธิบายเกณฑ์ระดับ ${lvl.score} (${lvl.labelTh}) ของเกณฑ์ย่อย ${leaf.code}`}
                                          value={leaf.rubricGuide?.[key] || ''}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            handleUpdateLeaf(leaf._uid, (l) => ({
                                              ...l,
                                              rubricGuide: {
                                                ...l.rubricGuide,
                                                [key]: val,
                                              },
                                            }));
                                          }}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
