import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Save, X } from 'lucide-react';
import ArtifactUploadField from './ArtifactUploadField';
import EditorialSelect from './EditorialSelect';

function isMaskedValue(val) {
  const s = String(val || '').trim();
  return !s || s.includes('***') || s.includes('•••') || s.includes('xxx');
}

function buildInitialForm(sub) {
  return {
    titleTh: sub?.titleTh || '',
    titleEn: sub?.titleEn || '',
    teamName: sub?.teamName || '',
    affiliation: sub?.affiliation || sub?.institution || '',
    abstractTh: sub?.abstractTh || '',
    category: sub?.categoryCode || sub?.category?.code || sub?.categoryId || '',
    educationLevel:
      sub?.educationLevelCode || sub?.educationLevel?.code || sub?.educationLevelId || '',
    advisorName: sub?.advisorName || '',
    advisorAffiliation: sub?.advisorAffiliation || '',
    advisorPhone: sub?.advisorPhone || '',
    advisorEmail: sub?.advisorEmail || '',
    primaryCoordName: sub?.primaryCoordinator?.name || sub?.primaryCoordName || '',
    primaryCoordPhone: sub?.primaryCoordinator?.phone || sub?.primaryCoordPhone || '',
    primaryCoordEmail: sub?.primaryCoordinator?.email || sub?.primaryCoordEmail || '',
  };
}

function buildInitialArtifacts(sub) {
  const files = sub?.files || {};
  return {
    proposalPdfUrl: files.proposalPdfUrl || sub?.proposalPdfUrl || sub?.documentUrl || '',
    videoUrl: files.videoUrl || sub?.videoUrl || '',
    imageUrl: files.imageUrl || sub?.coverImage || sub?.image || '',
    posterUrl: files.posterUrl || sub?.posterUrl || '',
    presentationUrl: files.presentationUrl || sub?.presentationUrl || '',
  };
}

function buildAuthHeaders(authToken, isJson = true) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (isJson) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  return headers;
}

/**
 * Admin modal for editing core submission metadata and replacing/attaching the 5 artifacts.
 */
export default function AdminSubmissionEditModal({
  submission,
  categories = [],
  educationLevels = [],
  year = 2570,
  apiBase = '',
  authToken = '',
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(() => buildInitialForm(submission));
  const [artifacts, setArtifacts] = useState(() => buildInitialArtifacts(submission));
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingArtifacts, setSavingArtifacts] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setForm(buildInitialForm(submission));
    setArtifacts(buildInitialArtifacts(submission));
    setError('');
    setNotice('');
  }, [submission]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !savingMeta && !savingArtifacts && typeof onClose === 'function') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, savingMeta, savingArtifacts]);

  const categoryOptions = useMemo(
    () =>
      (Array.isArray(categories) ? categories : [])
        .filter(Boolean)
        .map((c) => ({
          value: c.code || c.id,
          label: c.nameTh || c.titleTh || c.code,
          searchText: c.nameEn || '',
        })),
    [categories]
  );

  const levelOptions = useMemo(
    () =>
      (Array.isArray(educationLevels) ? educationLevels : [])
        .filter(Boolean)
        .map((lvl) => ({
          value: lvl.code || lvl.id,
          label: lvl.nameTh || lvl.titleTh || lvl.code,
        })),
    [educationLevels]
  );

  const baseApi = String(apiBase || '').replace(/\/+$/, '');
  const isBusy = savingMeta || savingArtifacts;

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSaveMetadata = async (e) => {
    e.preventDefault();
    if (!submission?.id || !baseApi || isBusy) return;
    if (form.titleTh.trim().length < 3) {
      setError('กรุณากรอกชื่อผลงาน (ภาษาไทย) อย่างน้อย 3 ตัวอักษร');
      return;
    }

    setSavingMeta(true);
    setError('');
    setNotice('');

    try {
      const existingMembers = Array.isArray(submission.memberDetails)
        ? submission.memberDetails
            .filter((m) => m && String(m.fullName || '').trim())
            .map((m) => {
              const entry = {
                fullName: String(m.fullName).trim(),
                role: m.role || 'สมาชิกในทีม',
                memberStatus: m.memberStatus || undefined,
              };
              if (m.idCard && !isMaskedValue(m.idCard)) {
                entry.idCard = m.idCard;
              }
              return entry;
            })
        : Array.isArray(submission.members) && submission.members.length > 0
          ? submission.members
          : undefined;

      const primaryCoordinator = {
        name: form.primaryCoordName.trim(),
        phone: form.primaryCoordPhone.trim(),
        email: form.primaryCoordEmail.trim(),
      };
      const existingPrimaryIdCard = submission.primaryCoordinator?.idCard;
      if (existingPrimaryIdCard && !isMaskedValue(existingPrimaryIdCard)) {
        primaryCoordinator.idCard = existingPrimaryIdCard;
      }

      const secondaryCoordinator = submission.secondaryCoordinator
        ? {
            name: submission.secondaryCoordinator.name || '',
            phone: submission.secondaryCoordinator.phone || '',
            email: submission.secondaryCoordinator.email || '',
            ...(!isMaskedValue(submission.secondaryCoordinator.idCard)
              ? { idCard: submission.secondaryCoordinator.idCard }
              : {}),
          }
        : undefined;

      const payload = {
        id: submission.id,
        year: Number(submission.year || year),
        titleTh: form.titleTh.trim(),
        titleEn: form.titleEn.trim(),
        teamName: form.teamName.trim(),
        affiliation: form.affiliation.trim(),
        abstractTh: form.abstractTh.trim(),
        abstractEn: submission.abstractEn || '',
        category: form.category,
        educationLevel: form.educationLevel,
        advisorName: form.advisorName.trim(),
        advisorAffiliation: form.advisorAffiliation.trim(),
        advisorPhone: form.advisorPhone.trim(),
        advisorEmail: form.advisorEmail.trim(),
        primaryCoordinator,
        ...(secondaryCoordinator ? { secondaryCoordinator } : {}),
        ...(existingMembers ? { members: existingMembers } : {}),
        files: {
          proposalPdfUrl: artifacts.proposalPdfUrl || '',
          videoUrl: artifacts.videoUrl || '',
          imageUrl: artifacts.imageUrl || '',
          posterUrl: artifacts.posterUrl || '',
          presentationUrl: artifacts.presentationUrl || '',
        },
        // Preserve screening & declaration fields
        developmentStatus: submission.developmentStatus || undefined,
        developmentNote: submission.developmentNote || undefined,
        priorAwardStatus: submission.priorAwardStatus || undefined,
        priorAwardDetail: submission.priorAwardDetail || undefined,
        prototypeStage: submission.prototypeStage || undefined,
        targetUsers: Array.isArray(submission.targetUsers) ? submission.targetUsers : undefined,
        targetUsersOther: submission.targetUsersOther || undefined,
        ipStatus: submission.ipStatus || undefined,
        ipType: submission.ipType || undefined,
        ipApplicationNo: submission.ipApplicationNo || undefined,
        ipFilingDate: submission.ipFilingDate || undefined,
        hasPrototypeConfirmed: submission.hasPrototypeConfirmed,
        ipOriginalityConfirmed: submission.ipOriginalityConfirmed,
        publicationConsentConfirmed: submission.publicationConsentConfirmed,
        isDraft: submission.status === 'DRAFT',
      };

      const res = await fetch(`${baseApi}/submissions`, {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(authToken, true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถบันทึกการแก้ไขข้อมูลผลงานได้');
        return;
      }
      const msg = data.message || `บันทึกข้อมูลผลงาน ${submission.trackingCode || ''} เรียบร้อยแล้ว`;
      if (typeof onSaved === 'function') onSaved(msg);
      if (typeof onClose === 'function') onClose();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข้อมูลผลงานได้');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveArtifacts = async () => {
    if (!submission?.trackingCode || !baseApi || isBusy) return;
    setSavingArtifacts(true);
    setError('');
    setNotice('');

    try {
      const res = await fetch(
        `${baseApi}/submissions/tracking/${encodeURIComponent(submission.trackingCode)}/artifacts`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(authToken, true),
          body: JSON.stringify({
            proposalPdfUrl: artifacts.proposalPdfUrl || '',
            videoUrl: artifacts.videoUrl || '',
            imageUrl: artifacts.imageUrl || '',
            coverImage: artifacts.imageUrl || '',
            posterUrl: artifacts.posterUrl || '',
            presentationUrl: artifacts.presentationUrl || '',
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถบันทึกไฟล์แนบและสื่อประกอบได้');
        return;
      }
      const msg = data.message || `อัปเดตเอกสารและสื่อประกอบของ ${submission.trackingCode} เรียบร้อยแล้ว`;
      setNotice(msg);
      if (typeof onSaved === 'function') onSaved(msg);
      if (typeof onClose === 'function') onClose();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่ออัปเดตไฟล์แนบได้');
    } finally {
      setSavingArtifacts(false);
    }
  };

  if (!submission) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-sub-edit-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1280,
        background: 'rgba(20, 18, 16, 0.58)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy && typeof onClose === 'function') {
          onClose();
        }
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '880px',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: '16px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-hairline)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.24)',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            borderBottom: '1px solid var(--border-hairline)',
            paddingBottom: '14px',
          }}
        >
          <div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginBottom: '4px' }}>
              จัดการข้อมูลผลงานโดยผู้ดูแลระบบ •{' '}
              <span className="eas-num rubric-weight-val" style={{ fontWeight: 700, color: 'var(--kmutnb-vermilion)' }}>
                {submission.trackingCode}
              </span>
            </div>
            <h2
              id="admin-sub-edit-title"
              style={{ margin: 0, fontSize: '1.2rem', color: 'var(--ink-primary)' }}
            >
              แก้ไขข้อมูลและเอกสารประกอบผลงาน
            </h2>
          </div>
          <button
            type="button"
            aria-label="ปิดหน้าต่างแก้ไขผลงาน"
            disabled={isBusy}
            className="btn-outline-editorial"
            style={{ minWidth: '44px', minHeight: '44px', padding: '8px' }}
            onClick={onClose}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="editorial-alert-error">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="editorial-alert-success">
            {notice}
          </div>
        )}

        {/* Section 1: Core Metadata */}
        <form
          onSubmit={handleSaveMetadata}
          style={{
            padding: '16px',
            borderRadius: '12px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText className="w-4 h-4" style={{ color: 'var(--kmutnb-vermilion)' }} />
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--ink-primary)' }}>
              1. ข้อมูลผลงานหลัก
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-title-th" className="form-label">ชื่อผลงาน (ภาษาไทย) *</label>
              <input
                id="adm-edit-title-th"
                type="text"
                className="form-input"
                required
                value={form.titleTh}
                onChange={(e) => updateField('titleTh', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-title-en" className="form-label">ชื่อผลงาน (ภาษาอังกฤษ)</label>
              <input
                id="adm-edit-title-en"
                type="text"
                className="form-input"
                value={form.titleEn}
                onChange={(e) => updateField('titleEn', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-team" className="form-label">ชื่อทีม</label>
              <input
                id="adm-edit-team"
                type="text"
                className="form-input"
                value={form.teamName}
                onChange={(e) => updateField('teamName', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-affil" className="form-label">หน่วยงาน / สถาบันการศึกษา</label>
              <input
                id="adm-edit-affil"
                type="text"
                className="form-input"
                value={form.affiliation}
                onChange={(e) => updateField('affiliation', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-category" className="form-label">กลุ่มนวัตกรรม</label>
              <EditorialSelect
                id="adm-edit-category"
                searchable
                ariaLabel="เลือกกลุ่มนวัตกรรม"
                value={form.category}
                options={categoryOptions}
                onChange={(val) => updateField('category', val)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-level" className="form-label">ประเภทการแข่งขัน / ระดับ</label>
              <EditorialSelect
                id="adm-edit-level"
                ariaLabel="เลือกประเภทการแข่งขัน"
                value={form.educationLevel}
                options={levelOptions}
                onChange={(val) => updateField('educationLevel', val)}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="adm-edit-abstract" className="form-label">บทคัดย่อ (ภาษาไทย)</label>
            <textarea
              id="adm-edit-abstract"
              rows={4}
              className="form-input"
              value={form.abstractTh}
              onChange={(e) => updateField('abstractTh', e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-adv-name" className="form-label">ชื่ออาจารย์ที่ปรึกษา</label>
              <input
                id="adm-edit-adv-name"
                type="text"
                className="form-input"
                value={form.advisorName}
                onChange={(e) => updateField('advisorName', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-adv-affil" className="form-label">สังกัดอาจารย์ที่ปรึกษา</label>
              <input
                id="adm-edit-adv-affil"
                type="text"
                className="form-input"
                value={form.advisorAffiliation}
                onChange={(e) => updateField('advisorAffiliation', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-adv-phone" className="form-label">เบอร์โทรอาจารย์</label>
              <input
                id="adm-edit-adv-phone"
                type="tel"
                className="form-input"
                value={form.advisorPhone}
                onChange={(e) => updateField('advisorPhone', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-adv-email" className="form-label">อีเมลอาจารย์</label>
              <input
                id="adm-edit-adv-email"
                type="email"
                className="form-input"
                value={form.advisorEmail}
                onChange={(e) => updateField('advisorEmail', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-coord-name" className="form-label">ผู้ประสานงานหลัก (ชื่อ-สกุล)</label>
              <input
                id="adm-edit-coord-name"
                type="text"
                className="form-input"
                value={form.primaryCoordName}
                onChange={(e) => updateField('primaryCoordName', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-coord-phone" className="form-label">เบอร์โทรผู้ประสานงาน</label>
              <input
                id="adm-edit-coord-phone"
                type="tel"
                className="form-input"
                value={form.primaryCoordPhone}
                onChange={(e) => updateField('primaryCoordPhone', e.target.value)}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="adm-edit-coord-email" className="form-label">อีเมลผู้ประสานงาน</label>
              <input
                id="adm-edit-coord-email"
                type="email"
                className="form-input"
                value={form.primaryCoordEmail}
                onChange={(e) => updateField('primaryCoordEmail', e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="submit"
              className="btn-solid-primary"
              disabled={isBusy}
              style={{ minHeight: '44px', padding: '10px 18px', fontSize: '0.88rem' }}
            >
              <Save className="w-4 h-4" />
              <span>{savingMeta ? 'กำลังบันทึกข้อมูล...' : 'บันทึกข้อมูลผลงาน'}</span>
            </button>
          </div>
        </form>

        {/* Section 2: 5 Artifact Slots */}
        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--ink-primary)' }}>
            2. จัดการเอกสารและสื่อประกอบ (5 รายการ)
          </h3>

          <ArtifactUploadField
            slot="proposal"
            label="ไฟล์ข้อเสนอโครงการ (PDF)"
            value={artifacts.proposalPdfUrl}
            onChange={(url) => setArtifacts((prev) => ({ ...prev, proposalPdfUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(submission.year || year)}
            disabled={isBusy}
          />
          <ArtifactUploadField
            slot="video"
            label="วิดีโอสาธิตผลงาน (2–3 นาที)"
            value={artifacts.videoUrl}
            onChange={(url) => setArtifacts((prev) => ({ ...prev, videoUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(submission.year || year)}
            disabled={isBusy}
          />
          <ArtifactUploadField
            slot="image"
            label="รูปภาพผลงานหรือชิ้นงานต้นแบบ"
            value={artifacts.imageUrl}
            onChange={(url) => setArtifacts((prev) => ({ ...prev, imageUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(submission.year || year)}
            disabled={isBusy}
          />
          <ArtifactUploadField
            slot="poster"
            label="โปสเตอร์นำเสนอผลงาน"
            value={artifacts.posterUrl}
            onChange={(url) => setArtifacts((prev) => ({ ...prev, posterUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(submission.year || year)}
            disabled={isBusy}
          />
          <ArtifactUploadField
            slot="presentation"
            label="สไลด์นำเสนอผลงาน"
            value={artifacts.presentationUrl}
            onChange={(url) => setArtifacts((prev) => ({ ...prev, presentationUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(submission.year || year)}
            disabled={isBusy}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-outline-editorial"
              disabled={isBusy}
              style={{ minHeight: '44px', padding: '10px 16px', fontSize: '0.88rem' }}
              onClick={onClose}
            >
              ปิดหน้าต่าง
            </button>
            <button
              type="button"
              className="btn-solid-primary"
              disabled={isBusy || !submission.trackingCode}
              style={{ minHeight: '44px', padding: '10px 18px', fontSize: '0.88rem' }}
              onClick={handleSaveArtifacts}
            >
              <Save className="w-4 h-4" />
              <span>{savingArtifacts ? 'กำลังบันทึกไฟล์...' : 'บันทึกไฟล์แนบทั้งหมด'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
