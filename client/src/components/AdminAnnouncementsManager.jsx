import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  EyeOff,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ArtifactUploadField from './ArtifactUploadField';
import EditorialSelect from './EditorialSelect';
import { sanitizeSafeUrl } from './artifactUploadUtils';

const ANNOUNCEMENT_TYPE_OPTIONS = [
  { value: 'GENERAL', label: 'ข่าวประชาสัมพันธ์ทั่วไป (GENERAL)' },
  { value: 'FINALISTS', label: 'ประกาศรายชื่อผู้เข้ารอบชิงชนะเลิศ (FINALISTS)' },
  { value: 'WINNERS', label: 'ประกาศผลรางวัลชนะเลิศ (WINNERS)' },
];

const TYPE_LABELS_TH = {
  GENERAL: 'ทั่วไป',
  FINALISTS: 'ผู้เข้ารอบชิง',
  WINNERS: 'ผลรางวัล',
};

const EMPTY_FORM = {
  title: '',
  type: 'GENERAL',
  badgeText: '',
  dateStr: '',
  abstract: '',
  content: '',
  pdfUrl: '',
  isPublished: true,
};

function buildHeaders(authToken, isJson = true) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (isJson) headers['Content-Type'] = 'application/json';
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  return headers;
}

/**
 * Admin CRUD manager for competition announcements (including hidden drafts, PDF attachments, and publish toggles).
 */
export default function AdminAnnouncementsManager({
  year = 2570,
  apiBase = '',
  authToken = '',
  refreshKey = 0,
  onChanged,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const baseApi = String(apiBase || '').replace(/\/+$/, '');

  const fetchAnnouncements = useCallback(async () => {
    if (!baseApi) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${baseApi}/announcements/admin?year=${encodeURIComponent(year)}`, {
        method: 'GET',
        credentials: 'include',
        headers: buildHeaders(authToken, false),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถโหลดรายการข่าวประกาศได้');
        return;
      }
      const list = Array.isArray(data.data)
        ? data.data
        : Array.isArray(data.announcements)
          ? data.announcements
          : [];
      setItems(list);
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อโหลดรายการข่าวประกาศได้');
    } finally {
      setLoading(false);
    }
  }, [authToken, baseApi, year]);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements, refreshKey]);

  const resetForm = () => {
    setEditingId('');
    setForm(EMPTY_FORM);
    setShowForm(false);
  };

  const openCreateForm = () => {
    setEditingId('');
    setForm(EMPTY_FORM);
    setNotice('');
    setError('');
    setShowForm(true);
  };

  const openEditForm = (item) => {
    const rawType = String(item?.type || item?.category || 'GENERAL').toUpperCase();
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      type: ['GENERAL', 'FINALISTS', 'WINNERS'].includes(rawType) ? rawType : 'GENERAL',
      badgeText: item.badgeText || '',
      dateStr: item.dateStr || item.date || '',
      abstract: item.abstract || '',
      content: item.content || '',
      pdfUrl: item.pdfUrl && item.pdfUrl !== '#' ? item.pdfUrl : '',
      isPublished: item.isPublished !== false,
    });
    setNotice('');
    setError('');
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!baseApi || saving) return;
    if (!form.title.trim() || !form.abstract.trim()) {
      setError('กรุณากรอกหัวข้อข่าวและบทสรุปย่อให้ครบถ้วน');
      return;
    }

    setSaving(true);
    setNotice('');
    setError('');

    const payload = {
      year: Number(year),
      type: form.type,
      title: form.title.trim(),
      abstract: form.abstract.trim(),
      content: form.content.trim(),
      badgeText: form.badgeText.trim() || undefined,
      dateStr: form.dateStr.trim() || undefined,
      pdfUrl: form.pdfUrl.trim(),
      isPublished: Boolean(form.isPublished),
    };

    try {
      const endpoint = editingId
        ? `${baseApi}/announcements/${encodeURIComponent(editingId)}`
        : `${baseApi}/announcements`;
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(endpoint, {
        method,
        credentials: 'include',
        headers: buildHeaders(authToken, true),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถบันทึกข่าวประกาศได้');
        return;
      }
      setNotice(
        data.message || (editingId ? 'แก้ไขข่าวประกาศเรียบร้อยแล้ว' : 'สร้างข่าวประกาศเรียบร้อยแล้ว')
      );
      resetForm();
      await fetchAnnouncements();
      if (typeof onChanged === 'function') onChanged();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อบันทึกข่าวประกาศได้');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item) => {
    if (!item?.id || !baseApi || busyId) return;
    setBusyId(item.id);
    setNotice('');
    setError('');
    const nextPublished = !(item.isPublished !== false);
    try {
      const res = await fetch(`${baseApi}/announcements/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: buildHeaders(authToken, true),
        body: JSON.stringify({ isPublished: nextPublished }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถเปลี่ยนสถานะการเผยแพร่ได้');
        return;
      }
      setNotice(nextPublished ? 'เผยแพร่ข่าวประกาศสู่หน้าเว็บแล้ว' : 'ซ่อนข่าวประกาศจากหน้าเว็บแล้ว');
      await fetchAnnouncements();
      if (typeof onChanged === 'function') onChanged();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อเปลี่ยนสถานะการเผยแพร่ได้');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (item) => {
    if (!item?.id || !baseApi || busyId) return;
    setBusyId(item.id);
    setConfirmDeleteId('');
    setNotice('');
    setError('');
    try {
      const res = await fetch(`${baseApi}/announcements/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: buildHeaders(authToken, false),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data?.message || 'ไม่สามารถลบข่าวประกาศได้');
        return;
      }
      if (editingId === item.id) resetForm();
      setNotice(data.message || 'ลบข่าวประกาศเรียบร้อยแล้ว');
      await fetchAnnouncements();
      if (typeof onChanged === 'function') onChanged();
    } catch {
      setError('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เพื่อลบข่าวประกาศได้');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div
      className="admin-panel-section"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '18px',
        borderRadius: '14px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-hairline)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Megaphone className="w-5 h-5" style={{ color: 'var(--kmutnb-vermilion)' }} />
          <div>
            <h3 style={{ margin: 0, fontSize: '1.02rem', color: 'var(--ink-primary)' }}>
              จัดการข่าวประกาศและเอกสารทางการ (ปี พ.ศ. {year})
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              สร้าง แก้ไข ซ่อน/เผยแพร่ และแนบไฟล์ PDF ประกาศอย่างเป็นทางการ
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-outline-editorial"
            disabled={loading}
            style={{ minHeight: '44px', padding: '8px 12px', fontSize: '0.82rem' }}
            onClick={fetchAnnouncements}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
          <button
            type="button"
            className="btn-solid-primary"
            style={{ minHeight: '44px', padding: '8px 14px', fontSize: '0.82rem' }}
            onClick={openCreateForm}
          >
            <Plus className="w-4 h-4" />
            <span>สร้างข่าวประกาศใหม่</span>
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="editorial-alert-success">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="editorial-alert-error">
          {error}
        </div>
      )}

      {/* Create / Edit Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          style={{
            padding: '16px',
            borderRadius: '12px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <strong style={{ fontSize: '0.94rem', color: 'var(--ink-primary)' }}>
              {editingId ? 'แก้ไขข่าวประกาศ' : 'สร้างข่าวประกาศใหม่'}
            </strong>
            <button
              type="button"
              aria-label="ปิดแบบฟอร์มข่าวประกาศ"
              className="btn-outline-editorial"
              style={{ minWidth: '44px', minHeight: '44px', padding: '6px' }}
              onClick={resetForm}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ann-title" className="form-label">หัวข้อข่าวประกาศ *</label>
              <input
                id="ann-title"
                type="text"
                className="form-input"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ann-type" className="form-label">ประเภทประกาศ</label>
              <EditorialSelect
                id="ann-type"
                ariaLabel="เลือกประเภทประกาศ"
                value={form.type}
                options={ANNOUNCEMENT_TYPE_OPTIONS}
                onChange={(val) => setForm((prev) => ({ ...prev, type: val || 'GENERAL' }))}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ann-badge" className="form-label">ป้ายกำกับ (Badge, ไม่บังคับ)</label>
              <input
                id="ann-badge"
                type="text"
                className="form-input"
                placeholder="เช่น ประกาศสำคัญ"
                value={form.badgeText}
                onChange={(e) => setForm((prev) => ({ ...prev, badgeText: e.target.value }))}
              />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="ann-date" className="form-label">วันที่แสดงผล (ไม่บังคับ)</label>
              <input
                id="ann-date"
                type="text"
                className="form-input"
                placeholder="เช่น 19 ธ.ค. 2569"
                value={form.dateStr}
                onChange={(e) => setForm((prev) => ({ ...prev, dateStr: e.target.value }))}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="ann-abstract" className="form-label">บทสรุปย่อ *</label>
            <textarea
              id="ann-abstract"
              rows={2}
              className="form-input"
              required
              value={form.abstract}
              onChange={(e) => setForm((prev) => ({ ...prev, abstract: e.target.value }))}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="ann-content" className="form-label">เนื้อหาฉบับเต็ม (ไม่บังคับ)</label>
            <textarea
              id="ann-content"
              rows={4}
              className="form-input"
              value={form.content}
              onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="ann-pdf-url" className="form-label">ลิงก์เอกสาร PDF ทางการ (กรอก URL หรืออัปโหลดด้านล่าง)</label>
            <input
              id="ann-pdf-url"
              type="text"
              className="form-input"
              placeholder="https://... หรือ /api/uploads/..."
              value={form.pdfUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, pdfUrl: e.target.value }))}
            />
          </div>

          <ArtifactUploadField
            slot="proposal"
            label="อัปโหลดไฟล์ PDF ประกาศอย่างเป็นทางการ"
            value={form.pdfUrl}
            onChange={(url) => setForm((prev) => ({ ...prev, pdfUrl: url }))}
            apiBase={baseApi}
            authToken={authToken}
            year={String(year)}
            disabled={saving}
          />

          <label
            htmlFor="ann-published"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              minHeight: '44px',
              cursor: 'pointer',
              fontSize: '0.88rem',
              color: 'var(--ink-primary)',
              fontWeight: 600,
            }}
          >
            <input
              id="ann-published"
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm((prev) => ({ ...prev, isPublished: e.target.checked }))}
              style={{ width: '18px', height: '18px', accentColor: 'var(--kmutnb-vermilion)' }}
            />
            <span>เผยแพร่ให้ผู้เข้าชมทั่วไปมองเห็นได้ทันที</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-outline-editorial"
              disabled={saving}
              style={{ minHeight: '44px', padding: '8px 14px', fontSize: '0.84rem' }}
              onClick={resetForm}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="btn-solid-primary"
              disabled={saving}
              style={{ minHeight: '44px', padding: '8px 16px', fontSize: '0.84rem' }}
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'บันทึกข่าวประกาศ'}</span>
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {loading && items.length === 0 ? (
        <div style={{ padding: '20px', textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
          กำลังโหลดข่าวประกาศ...
        </div>
      ) : items.length === 0 ? (
        <div
          style={{
            padding: '24px 16px',
            textAlign: 'center',
            borderRadius: '10px',
            border: '1px dashed var(--border-hairline)',
            color: 'var(--ink-muted)',
            fontSize: '0.86rem',
          }}
        >
          ยังไม่มีข่าวประกาศสำหรับปี พ.ศ. {year}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {items.map((item) => {
            const isPublished = item.isPublished !== false;
            const rawType = String(item.type || item.category || 'GENERAL').toUpperCase();
            const rosterCount =
              typeof item.rosterCount === 'number'
                ? item.rosterCount
                : Array.isArray(item.roster)
                  ? item.roster.length
                  : 0;
            const hasPdf = Boolean(item.pdfUrl && item.pdfUrl !== '#');
            const safePdfUrl = hasPdf ? sanitizeSafeUrl(item.pdfUrl) : '';
            const isBusy = busyId === item.id;
            const isConfirming = confirmDeleteId === item.id;

            return (
              <div
                key={item.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  background: isPublished ? 'var(--bg-surface)' : 'var(--bg-card)',
                  border: `1px solid ${isPublished ? 'var(--border-hairline)' : 'var(--status-warn-border)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: isPublished ? 'var(--status-success-bg)' : 'var(--status-warn-bg)',
                          color: isPublished ? 'var(--status-success-ink)' : 'var(--status-warn-ink)',
                          border: `1px solid ${isPublished ? 'var(--status-success-border)' : 'var(--status-warn-border)'}`,
                        }}
                      >
                        {isPublished ? 'เผยแพร่แล้ว' : 'ซ่อนไว้'}
                      </span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          background: 'var(--bg-card)',
                          color: 'var(--ink-secondary)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        {TYPE_LABELS_TH[rawType] || rawType}
                      </span>
                      {item.badgeText && (
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '0.72rem',
                            color: 'var(--honor-gold)',
                            border: '1px solid var(--border-hairline)',
                            background: 'var(--bg-card)',
                          }}
                        >
                          {item.badgeText}
                        </span>
                      )}
                      {rosterCount > 0 && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '0.74rem',
                            color: 'var(--ink-muted)',
                          }}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>รายชื่อ {rosterCount} ทีม</span>
                        </span>
                      )}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--ink-primary)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
                      {item.dateStr || item.date || ''}
                    </div>
                    {item.abstract && (
                      <p style={{ margin: '6px 0 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                        {item.abstract}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {safePdfUrl && (
                      <a
                        href={safePdfUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-outline-editorial"
                        style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.8rem', textDecoration: 'none' }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>เปิด PDF</span>
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn-outline-editorial"
                      disabled={isBusy}
                      style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.8rem' }}
                      onClick={() => openEditForm(item)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>
                    <button
                      type="button"
                      className="btn-outline-editorial"
                      disabled={isBusy}
                      style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.8rem' }}
                      onClick={() => handleTogglePublish(item)}
                    >
                      {isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isPublished ? 'ซ่อน' : 'เผยแพร่'}</span>
                    </button>
                    {isConfirming ? (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          flexWrap: 'wrap',
                          padding: '4px 8px',
                          borderRadius: '8px',
                          background: 'var(--status-error-bg)',
                          border: '1px solid var(--status-error-border)',
                        }}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" style={{ color: 'var(--status-error-ink)' }} />
                        <button
                          type="button"
                          className="btn-solid-primary"
                          disabled={isBusy}
                          style={{
                            minHeight: '44px',
                            padding: '6px 10px',
                            fontSize: '0.78rem',
                            background: 'var(--status-error-ink)',
                          }}
                          onClick={() => handleDelete(item)}
                        >
                          ยืนยันลบ
                        </button>
                        <button
                          type="button"
                          className="btn-outline-editorial"
                          style={{ minHeight: '44px', padding: '6px 10px', fontSize: '0.78rem' }}
                          onClick={() => setConfirmDeleteId('')}
                        >
                          ยกเลิก
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-outline-editorial"
                        disabled={isBusy}
                        style={{
                          minHeight: '44px',
                          padding: '6px 10px',
                          fontSize: '0.8rem',
                          color: 'var(--status-error-ink)',
                          borderColor: 'var(--status-error-border)',
                        }}
                        onClick={() => setConfirmDeleteId(item.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
