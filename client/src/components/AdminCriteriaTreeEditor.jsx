import React, { useEffect, useMemo, useState } from 'react';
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
    map[code] = resolveCategoryCriteriaTree({ ...cat, code }, year);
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

  const [selectedCode, setSelectedCode] = useState(
    () => categoryList[0]?.code || CATEGORY_META_2570[0].code
  );
  const [draftsByCode, setDraftsByCode] = useState(() =>
    buildInitialDraftsMap(categories, year)
  );
  const [dirtyCodes, setDirtyCodes] = useState(() => new Set());
  const [expandedLeaves, setExpandedLeaves] = useState(() => new Set());
  const [confirmResetCode, setConfirmResetCode] = useState('');
  const [internalSaving, setInternalSaving] = useState(false);
  const [localNotice, setLocalNotice] = useState('');
  const [localError, setLocalError] = useState('');

  // Re-sync non-dirty categories when year or server categories change
  useEffect(() => {
    setDraftsByCode((prev) => {
      const next = { ...prev };
      for (const cat of categoryList) {
        if (!dirtyCodes.has(cat.code) || !next[cat.code]) {
          next[cat.code] = resolveCategoryCriteriaTree(cat, year);
        }
      }
      return next;
    });
  }, [categoryList, year, dirtyCodes]);

  // Reset dirty flags when competition year changes
  useEffect(() => {
    setDirtyCodes(new Set());
    setDraftsByCode(buildInitialDraftsMap(categories, year));
    setConfirmResetCode('');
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
    setDraftsByCode((prev) => {
      const current = prev[activeCode] ? cloneCriteriaTree(prev[activeCode]) : null;
      const nextTree = updater(current);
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
    updateActiveTree(() => template);
  };

  const handleAddSection = () => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const newSec = createNewSectionTemplate(tree.sections);
      return {
        ...tree,
        sections: [...tree.sections, newSec],
      };
    });
  };

  const handleUpdateSection = (sectionIndex, field, value) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const targetSec = tree.sections[sectionIndex];
      if (!targetSec) return tree;
      const oldCode = targetSec.code;
      const nextSections = tree.sections.map((sec, idx) => {
        if (idx !== sectionIndex) return sec;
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

  const handleRemoveSection = (sectionCode) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const hasChildren = tree.leaves.some((l) => l.parentCode === sectionCode);
      if (hasChildren) {
        setLocalError(
          `ไม่สามารถลบด้านที่ "${sectionCode}" ได้เนื่องจากยังมีข้อประเมินย่อยอยู่ กรุณาลบหรือย้ายข้อประเมินย่อยออกก่อน`
        );
        return tree;
      }
      return {
        ...tree,
        sections: tree.sections.filter((s) => s.code !== sectionCode),
      };
    });
  };

  const handleAddLeaf = (parentCode) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      const newLeaf = createNewLeafTemplate(parentCode, tree.leaves);
      setExpandedLeaves((prev) => {
        const next = new Set(prev);
        next.add(newLeaf.code);
        return next;
      });
      return {
        ...tree,
        leaves: [...tree.leaves, newLeaf],
      };
    });
  };

  const handleUpdateLeaf = (leafCode, updater) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      return {
        ...tree,
        leaves: tree.leaves.map((leaf) =>
          leaf.code === leafCode ? updater(leaf) : leaf
        ),
      };
    });
  };

  const handleRemoveLeaf = (leafCode) => {
    updateActiveTree((tree) => {
      if (!tree) return tree;
      return {
        ...tree,
        leaves: tree.leaves.filter((leaf) => leaf.code !== leafCode),
      };
    });
  };

  const toggleLeafExpand = (leafCode) => {
    setExpandedLeaves((prev) => {
      const next = new Set(prev);
      if (next.has(leafCode)) next.delete(leafCode);
      else next.add(leafCode);
      return next;
    });
  };

  const handleSaveCategoryTree = async () => {
    if (!activeCode || !activeTree || !validation.valid || isBusy) return;
    const normalized = normalizeCriteriaTree(activeTree);
    setLocalNotice('');
    setLocalError('');

    if (typeof onSave === 'function') {
      try {
        const result = await onSave(activeCode, normalized);
        if (result !== false) {
          setDirtyCodes((prev) => {
            const next = new Set(prev);
            next.delete(activeCode);
            return next;
          });
          setLocalNotice(
            `บันทึกโครงสร้างเกณฑ์คะแนน "${activeCategory?.nameTh}" ปี พ.ศ. ${year} เรียบร้อยแล้ว`
          );
        }
      } catch (err) {
        setLocalError(err?.message || 'ไม่สามารถบันทึกเกณฑ์คะแนนได้');
      }
      return;
    }

    if (!apiBase || !authToken) return;
    setInternalSaving(true);
    try {
      const res = await fetch(
        `${apiBase}/config/categories/${encodeURIComponent(activeCode)}/criteria-tree`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ year, criteriaTree: normalized }),
        }
      );
      const data = await res.json();
      if (data.success) {
        const savedTree = normalizeCriteriaTree(data.criteriaTree || normalized);
        setDraftsByCode((prev) => ({ ...prev, [activeCode]: savedTree }));
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        const msg =
          data.message ||
          `บันทึกโครงสร้างเกณฑ์คะแนน "${activeCategory?.nameTh}" ปี พ.ศ. ${year} เรียบร้อยแล้ว`;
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

  const handleResetCategoryTree = async () => {
    if (!activeCode || isBusy) return;
    setLocalNotice('');
    setLocalError('');
    setConfirmResetCode('');

    if (typeof onReset === 'function') {
      try {
        const returnedTree = await onReset(activeCode);
        const resolved =
          normalizeCriteriaTree(returnedTree) ||
          getDefaultCriteriaTree2570(activeCode);
        if (resolved) {
          setDraftsByCode((prev) => ({ ...prev, [activeCode]: resolved }));
        }
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        setLocalNotice(
          `รีเซ็ตเกณฑ์คะแนน "${activeCategory?.nameTh}" กลับเป็นค่ามาตรฐานปี 2570 เรียบร้อยแล้ว`
        );
      } catch (err) {
        setLocalError(err?.message || 'ไม่สามารถรีเซ็ตเกณฑ์คะแนนได้');
      }
      return;
    }

    if (!apiBase || !authToken) {
      const fallback = getDefaultCriteriaTree2570(activeCode);
      if (fallback) {
        updateActiveTree(() => fallback);
      }
      return;
    }

    setInternalSaving(true);
    try {
      const res = await fetch(
        `${apiBase}/config/categories/${encodeURIComponent(activeCode)}/criteria-tree/reset`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ year }),
        }
      );
      const data = await res.json();
      if (data.success) {
        const resetTree =
          normalizeCriteriaTree(data.criteriaTree) ||
          getDefaultCriteriaTree2570(activeCode);
        setDraftsByCode((prev) => ({ ...prev, [activeCode]: resetTree }));
        setDirtyCodes((prev) => {
          const next = new Set(prev);
          next.delete(activeCode);
          return next;
        });
        const msg =
          data.message ||
          `รีเซ็ตเกณฑ์คะแนน "${activeCategory?.nameTh}" กลับเป็นค่ามาตรฐานปี 2570 เรียบร้อยแล้ว`;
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
            จัดการต้นไม้เกณฑ์คะแนนรายหมวด (EAS Leaf-Weighting Tree) ประจำปี {year}
          </h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            กำหนดหัวข้อหลัก (Section น้ำหนัก 0%) และข้อประเมินย่อย (Leaf) พร้อมน้ำหนักแยกตามรอบ ROUND_1, ROUND_2, ROUND_3 (ผลรวมแต่ละรอบต้องเท่ากับ 100% พอดี)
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
              onClick={() => {
                setSelectedCode(cat.code);
                setConfirmResetCode('');
                setLocalNotice('');
                setLocalError('');
              }}
            >
              <div className="eas-editor-cat-tab-title">
                <span>{cat.nameTh}</span>
                {isDirty && <span className="eas-dirty-dot" title="มีการแก้ไขที่ยังไม่บันทึก" />}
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
                  <span className="eas-mini-sum-badge is-legacy">Legacy Flat</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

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
                <span>เพิ่มด้านหลัก (Section)</span>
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
                    onClick={handleResetCategoryTree}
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
                onClick={handleSaveCategoryTree}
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
                ไม่สามารถบันทึกได้ — กรุณาแก้ไขข้อผิดพลาดต่อไปนี้ (ผลรวมทุก Round ต้องเท่ากับ 100%):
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
              const secIndex = activeTree.sections.findIndex(
                (s) => s.code === sec.code
              );
              return (
                <div key={sec.id || secIndex} className="eas-editor-section-card">
                  <div className="eas-editor-section-head">
                    <div className="eas-editor-section-fields">
                      <div className="eas-field-inline" style={{ width: '84px' }}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>
                          รหัส Section
                        </label>
                        <input
                          type="text"
                          className="form-input eas-num rubric-weight-val"
                          aria-label={`รหัส Section ${sec.code}`}
                          value={sec.code}
                          onChange={(e) =>
                            handleUpdateSection(secIndex, 'code', e.target.value)
                          }
                        />
                      </div>
                      <div className="eas-field-inline" style={{ flex: 1, minWidth: '220px' }}>
                        <label className="form-label" style={{ fontSize: '0.72rem' }}>
                          ชื่อหัวข้อหลัก (Section • น้ำหนัก 0%)
                        </label>
                        <input
                          type="text"
                          className="form-input"
                          aria-label={`ชื่อหัวข้อหลัก ${sec.code}`}
                          value={sec.title}
                          onChange={(e) =>
                            handleUpdateSection(secIndex, 'title', e.target.value)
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
                        <span>เพิ่มข้อย่อย</span>
                      </button>
                      <button
                        type="button"
                        className="admin-list-remove-btn"
                        aria-label={`ลบ Section ${sec.code}`}
                        title="ลบ Section (ต้องไม่มีข้อย่อยเหลืออยู่)"
                        onClick={() => handleRemoveSection(sec.code)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Leaves inside this Section */}
                  <div className="eas-editor-leaves-list">
                    {rollup.leaves.length === 0 ? (
                      <div className="eas-editor-empty-leaves">
                        ยังไม่มีข้อประเมินย่อยในด้านนี้ — กด &ldquo;เพิ่มข้อย่อย&rdquo; เพื่อสร้าง Leaf
                      </div>
                    ) : (
                      rollup.leaves.map((leaf) => {
                        const isExpanded = expandedLeaves.has(leaf.code);
                        return (
                          <div key={leaf.id || leaf.code} className="eas-editor-leaf-card">
                            <div className="eas-editor-leaf-row">
                              <div className="eas-editor-leaf-ident">
                                <input
                                  type="text"
                                  className="form-input eas-num rubric-weight-val"
                                  style={{ width: '76px', fontWeight: 700 }}
                                  aria-label={`รหัสข้อย่อย ${leaf.code}`}
                                  value={leaf.code}
                                  onChange={(e) => {
                                    const nextCode = e.target.value;
                                    handleUpdateLeaf(leaf.code, (l) => ({
                                      ...l,
                                      code: nextCode,
                                      id: nextCode,
                                    }));
                                  }}
                                />
                                <input
                                  type="text"
                                  className="form-input"
                                  style={{ flex: 1, minWidth: '200px' }}
                                  aria-label={`ชื่อข้อประเมิน ${leaf.code}`}
                                  value={leaf.title}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    handleUpdateLeaf(leaf.code, (l) => ({
                                      ...l,
                                      title: val,
                                    }));
                                  }}
                                />
                              </div>

                              <div className="eas-editor-leaf-weights">
                                {EVAL_ROUNDS.map((r) => (
                                  <label key={r} className="eas-weight-input-box">
                                    <span>{ROUND_META[r].shortLabel} (%)</span>
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.5"
                                      className="form-input eas-num rubric-weight-val"
                                      aria-label={`น้ำหนัก ${r} ของข้อ ${leaf.code}`}
                                      value={leaf.roundWeights?.[r] ?? 0}
                                      onChange={(e) => {
                                        const num = e.target.value === '' ? 0 : Number(e.target.value);
                                        handleUpdateLeaf(leaf.code, (l) => ({
                                          ...l,
                                          roundWeights: {
                                            ...l.roundWeights,
                                            [r]: Number.isFinite(num) ? num : 0,
                                          },
                                        }));
                                      }}
                                    />
                                  </label>
                                ))}
                              </div>

                              <div className="eas-editor-leaf-actions">
                                <button
                                  type="button"
                                  className="btn-outline-editorial"
                                  style={{ minHeight: '44px', padding: '5px 10px', fontSize: '0.78rem' }}
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleLeafExpand(leaf.code)}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="w-4 h-4" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4" />
                                  )}
                                  <span>หลักฐาน &amp; รูบริก 0–5</span>
                                </button>
                                <button
                                  type="button"
                                  className="admin-list-remove-btn"
                                  aria-label={`ลบข้อประเมิน ${leaf.code}`}
                                  onClick={() => handleRemoveLeaf(leaf.code)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Expanded Evidence Guide + 0..5 Rubric Guide Editor */}
                            {isExpanded && (
                              <div className="eas-editor-leaf-details">
                                <div className="eas-editor-detail-top">
                                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.76rem' }}>
                                      แนวทางหลักฐานประกอบการประเมิน (Evidence Guide)
                                    </label>
                                    <textarea
                                      rows={2}
                                      className="form-input"
                                      value={leaf.evidenceGuide || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        handleUpdateLeaf(leaf.code, (l) => ({
                                          ...l,
                                          evidenceGuide: val,
                                        }));
                                      }}
                                    />
                                  </div>
                                  <div className="form-group" style={{ width: '160px', marginBottom: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.76rem' }}>
                                      ย้ายไป Section
                                    </label>
                                    <select
                                      className="form-input"
                                      aria-label={`ย้ายข้อ ${leaf.code} ไป Section`}
                                      value={leaf.parentCode}
                                      onChange={(e) => {
                                        const nextParent = e.target.value;
                                        handleUpdateLeaf(leaf.code, (l) => ({
                                          ...l,
                                          parentCode: nextParent,
                                        }));
                                      }}
                                    >
                                      {activeTree.sections.map((s) => (
                                        <option key={s.code} value={s.code}>
                                          ด้านที่ {s.code}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div className="eas-editor-rubric-grid">
                                  {EAS_SCORE_LEVELS.map((lvl) => {
                                    const key = String(lvl.score);
                                    return (
                                      <div key={key} className="eas-editor-rubric-item">
                                        <label
                                          className="form-label"
                                          style={{ fontSize: '0.74rem', marginBottom: '4px' }}
                                        >
                                          ระดับ {lvl.score} — {lvl.labelTh}
                                        </label>
                                        <input
                                          type="text"
                                          className="form-input"
                                          value={leaf.rubricGuide?.[key] || ''}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            handleUpdateLeaf(leaf.code, (l) => ({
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
