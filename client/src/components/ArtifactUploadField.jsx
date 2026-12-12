import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  FileText,
  Film,
  CheckCircle2,
  ExternalLink,
  Trash2,
  Plus,
  Layers,
  Link2,
  Upload,
} from 'lucide-react';
import {
  ARTIFACT_SLOT_CONFIG,
  validateArtifactFile,
  formatFileSize,
  detectArtifactPreviewKind,
  extractArtifactDisplayName,
  validateVideoUrl,
} from './artifactUploadUtils';

const isExternalHttpUrl = (val) => /^https?:\/\//i.test(String(val || '').trim());

export default function ArtifactUploadField({
  slot = 'proposal',
  id,
  label,
  badgeText,
  badgeColor = 'var(--kmutnb-vermilion)',
  value = '',
  onChange,
  apiBase = 'http://localhost:3001/api',
  authToken = '',
  year = '2570',
  disabled = false,
  resolveUrl,
  allowExternalLink,
  children,
}) {
  const config = ARTIFACT_SLOT_CONFIG[slot] || ARTIFACT_SLOT_CONFIG.proposal;
  const supportsLinkMode = allowExternalLink !== undefined ? Boolean(allowExternalLink) : slot === 'video';

  const [inputMode, setInputMode] = useState(() =>
    supportsLinkMode && isExternalHttpUrl(value) ? 'link' : 'upload'
  );
  const [linkDraft, setLinkDraft] = useState(() =>
    isExternalHttpUrl(value) ? String(value).trim() : ''
  );
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadedMeta, setUploadedMeta] = useState(null);

  useEffect(() => {
    const trimmed = String(value || '').trim();
    if (!supportsLinkMode) return;
    if (isExternalHttpUrl(trimmed)) {
      setInputMode('link');
      setLinkDraft((prev) => (prev === trimmed ? prev : trimmed));
    } else if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/uploads/')) {
      setInputMode('upload');
    }
  }, [supportsLinkMode, value]);

  const uploadFileToServer = useCallback(
    async (file) => {
      const check = validateArtifactFile(file, slot);
      if (!check.valid) {
        setUploadError(check.error);
        return;
      }

      setUploadError('');
      setUploading(true);
      setProgress(1);

      const endpoint = `${String(apiBase).replace(/\/+$/, '')}/uploads/artifact`;
      const CHUNK_SIZE_BYTES = 2 * 1024 * 1024;

      const sendFormDataWithXhr = (formData, onChunkProgress) =>
        new Promise((resolve) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', endpoint, true);

          if (authToken) {
            xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
          }

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0 && onChunkProgress) {
              onChunkProgress(event.loaded, event.total);
            }
          };

          xhr.onload = () => {
            let parsed = null;
            try {
              parsed = JSON.parse(xhr.responseText || '{}');
            } catch {
              parsed = null;
            }
            resolve({ status: xhr.status, parsed, networkError: false });
          };

          xhr.onerror = () => {
            resolve({ status: 0, parsed: null, networkError: true });
          };

          xhr.send(formData);
        });

      const handleSuccessResponse = (parsed) => {
        setUploading(false);
        setProgress(100);
        setUploadedMeta({
          originalName: parsed.data.originalName || file.name,
          size: parsed.data.size || file.size,
          mimeType: parsed.data.mimeType || file.type,
        });
        if (onChange) {
          onChange(parsed.data.url);
        }
      };

      const handleFailureResponse = (status, parsed, networkError) => {
        setUploading(false);
        setProgress(0);
        if (networkError) {
          setUploadError('เชื่อมต่อระบบอัปโหลดไม่ได้ กรุณาลองใหม่อีกครั้ง');
        } else if (status === 413) {
          setUploadError(
            'ไฟล์มีขนาดใหญ่เกินกว่าที่ระบบรับได้ในครั้งเดียว กรุณาลดขนาดไฟล์หรือเปลี่ยนไปใช้วิธีวางลิงก์ YouTube / Google Drive แทน'
          );
        } else if (status === 502 || status === 504) {
          setUploadError(
            'ระบบอัปโหลดขัดข้องชั่วคราวระหว่างส่งไฟล์ขนาดใหญ่ กรุณาลองใหม่อีกครั้ง หรือวางลิงก์ YouTube / Google Drive แทน'
          );
        } else {
          setUploadError(
            parsed?.message || `อัปโหลดไฟล์ไม่สำเร็จ (รหัสสถานะ ${status || 'Network Error'})`
          );
        }
      };

      if (file.size > CHUNK_SIZE_BYTES) {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE_BYTES);
        const uploadId = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
          const start = chunkIndex * CHUNK_SIZE_BYTES;
          const end = Math.min(file.size, start + CHUNK_SIZE_BYTES);
          const blobSlice = file.slice(start, end);
          const chunkFile = new File([blobSlice], file.name, {
            type: file.type || 'application/octet-stream',
          });

          const formData = new FormData();
          formData.append('slot', slot);
          formData.append('year', String(year || '2570'));
          formData.append('uploadId', uploadId);
          formData.append('chunkIndex', String(chunkIndex));
          formData.append('totalChunks', String(totalChunks));
          formData.append('originalName', file.name);
          formData.append('totalSize', String(file.size));
          formData.append('file', chunkFile);

          let result = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            result = await sendFormDataWithXhr(formData, (loaded) => {
              const overallLoaded = start + loaded;
              const pct = Math.min(99, Math.max(1, Math.round((overallLoaded / file.size) * 100)));
              setProgress(pct);
            });
            if (
              !result.networkError &&
              result.status !== 502 &&
              result.status !== 503 &&
              result.status !== 504
            ) {
              break;
            }
          }

          const { status, parsed, networkError } = result;
          const isLastChunk = chunkIndex + 1 === totalChunks;

          if (status >= 200 && status < 300 && parsed?.success) {
            if (isLastChunk && parsed?.data?.url) {
              handleSuccessResponse(parsed);
              return;
            }
          } else {
            handleFailureResponse(status, parsed, networkError);
            return;
          }
        }
        return;
      }

      const formData = new FormData();
      formData.append('slot', slot);
      formData.append('year', String(year || '2570'));
      formData.append('file', file);

      const { status, parsed, networkError } = await sendFormDataWithXhr(
        formData,
        (loaded, total) => {
          const pct = Math.min(99, Math.max(1, Math.round((loaded / total) * 100)));
          setProgress(pct);
        }
      );

      if (status >= 200 && status < 300 && parsed?.success && parsed?.data?.url) {
        handleSuccessResponse(parsed);
      } else {
        handleFailureResponse(status, parsed, networkError);
      }
    },
    [apiBase, authToken, onChange, slot, year]
  );

  const onDrop = useCallback(
    (acceptedFiles, fileRejections) => {
      if (disabled || uploading) return;
      if (acceptedFiles && acceptedFiles.length > 0) {
        uploadFileToServer(acceptedFiles[0]);
        return;
      }
      if (fileRejections && fileRejections.length > 0) {
        const firstRejected = fileRejections[0]?.file;
        if (firstRejected) {
          const check = validateArtifactFile(firstRejected, slot);
          setUploadError(
            check.error ||
              `ชนิดหรือขนาดไฟล์ไม่ถูกต้อง (รองรับ ${config.extensionsLabel} สูงสุด ${config.maxSizeLabel})`
          );
        }
      }
    },
    [config.extensionsLabel, config.maxSizeLabel, disabled, slot, uploadFileToServer, uploading]
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: config.accept,
    maxSize: config.maxSizeBytes,
    multiple: false,
    disabled: disabled || uploading,
    noClick: Boolean(value),
  });

  const handleLinkInputChange = (e) => {
    const nextRaw = e.target.value;
    setLinkDraft(nextRaw);
    const check = validateVideoUrl(nextRaw);
    if (!check.valid) {
      setUploadError(check.error);
      if (onChange && value) {
        onChange('');
      }
      return;
    }
    setUploadError('');
    if (onChange) {
      onChange(check.normalized);
    }
  };

  const resolvedUrl = value ? (resolveUrl ? resolveUrl(value) : value) : '';
  const previewKind = detectArtifactPreviewKind(value);
  const displayName =
    uploadedMeta?.originalName || extractArtifactDisplayName(value) || config.labelTh;

  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          {label}{' '}
          {badgeText && (
            <span style={{ color: badgeColor, fontSize: '0.78rem', fontWeight: 600 }}>
              {badgeText}
            </span>
          )}
        </label>
      )}

      {supportsLinkMode && (
        <div className="artifact-mode-tabs" role="group" aria-label="รูปแบบการส่งวิดีโอ">
          <button
            type="button"
            disabled={disabled || uploading}
            aria-pressed={inputMode === 'upload'}
            onClick={() => {
              setInputMode('upload');
              setUploadError('');
            }}
            className={`artifact-mode-tab ${inputMode === 'upload' ? 'active' : ''}`}
          >
            <Upload className="w-4 h-4" />
            <span>อัปโหลดไฟล์วิดีโอ (.mp4 / .mov)</span>
          </button>
          <button
            type="button"
            disabled={disabled || uploading}
            aria-pressed={inputMode === 'link'}
            onClick={() => {
              setInputMode('link');
              setUploadError('');
              if (isExternalHttpUrl(value)) {
                setLinkDraft(String(value).trim());
              }
            }}
            className={`artifact-mode-tab ${inputMode === 'link' ? 'active' : ''}`}
          >
            <Link2 className="w-4 h-4" />
            <span>วางลิงก์วิดีโอ (YouTube / Google Drive)</span>
          </button>
        </div>
      )}

      {supportsLinkMode && inputMode === 'link' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              id={id}
              type="url"
              className="form-input"
              disabled={disabled}
              value={linkDraft}
              onChange={handleLinkInputChange}
              placeholder="วางลิงก์ https://www.youtube.com/watch?v=... หรือ https://drive.google.com/..."
              style={{ flex: '1 1 260px' }}
            />
            {isExternalHttpUrl(value) && (
              <a
                href={value}
                target="_blank"
                rel="noreferrer"
                className="btn-outline-editorial"
                style={{ minHeight: '44px', textDecoration: 'none', flexShrink: 0 }}
              >
                <ExternalLink className="w-4 h-4" />
                <span>เปิดดูลิงก์</span>
              </a>
            )}
            {(linkDraft || value) && (
              <button
                type="button"
                disabled={disabled}
                aria-label="ล้างลิงก์วิดีโอ"
                onClick={() => {
                  setLinkDraft('');
                  setUploadError('');
                  if (onChange) onChange('');
                }}
                className="member-remove-btn"
                style={{ minWidth: '44px', minHeight: '44px', flexShrink: 0 }}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {isExternalHttpUrl(value) && !uploadError && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.84rem', lineHeight: 1.65, color: '#15803D', fontWeight: 600 }}>
              <CheckCircle2 className="w-4 h-4" style={{ flexShrink: 0 }} />
              <span>แนบลิงก์วิดีโอเรียบร้อยแล้ว โปรดตั้งค่าสิทธิ์การเข้าถึงเป็นสาธารณะหรือผู้ที่มีลิงก์</span>
            </div>
          )}
        </div>
      ) : (
        <div
          {...getRootProps()}
          className={`artifact-dropzone ${isDragActive ? 'drag-active' : ''} ${
            value ? 'has-file' : ''
          } ${disabled ? 'is-disabled' : ''}`}
        >
          <input {...getInputProps({ id })} />

          {!value && !uploading && (
            <div className="artifact-dropzone-empty">
              <div className="artifact-dropzone-icon-badge">
                {slot === 'video' ? (
                  <Film className="w-5 h-5" />
                ) : slot === 'presentation' ? (
                  <Layers className="w-5 h-5" />
                ) : (
                  <FileText className="w-5 h-5" />
                )}
              </div>
              <div className="artifact-dropzone-copy" style={{ lineHeight: 1.65 }}>
                <div className="artifact-dropzone-title" style={{ lineHeight: 1.65 }}>
                  {isDragActive ? 'ปล่อยไฟล์เพื่ออัปโหลดได้ทันที' : config.hintTh}
                </div>
                <div className="artifact-dropzone-meta" style={{ lineHeight: 1.65 }}>
                  รองรับไฟล์ <strong>{config.extensionsLabel}</strong> ขนาดไม่เกิน{' '}
                  <strong>{config.maxSizeLabel}</strong>
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  open();
                }}
                className="btn-outline-editorial"
                style={{ padding: '10px 16px', fontSize: '0.84rem', minHeight: '44px', flexShrink: 0 }}
              >
                <Plus className="w-4 h-4" />
                <span>เลือกไฟล์จากเครื่อง</span>
              </button>
            </div>
          )}

          {uploading && (
            <div className="artifact-upload-progress-box" role="status" aria-live="polite">
              <div className="artifact-upload-progress-header">
                <span>กำลังอัปโหลด{config.labelTh}...</span>
                <strong>{progress}%</strong>
              </div>
              <div className="artifact-upload-progress-track">
                <div
                  className="artifact-upload-progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {value && !uploading && (
            <div className="artifact-uploaded-card" onClick={(e) => e.stopPropagation()}>
              <div className="artifact-uploaded-main">
                {previewKind === 'image' && (
                  <img
                    src={resolvedUrl}
                    alt={displayName}
                    className="artifact-uploaded-thumb"
                  />
                )}

                {previewKind === 'video' && (
                  <video
                    src={resolvedUrl}
                    controls
                    preload="metadata"
                    className="artifact-uploaded-video"
                  />
                )}

                {previewKind !== 'image' && previewKind !== 'video' && (
                  <div className="artifact-uploaded-doc-badge">
                    <FileText className="w-5 h-5" />
                  </div>
                )}

                <div className="artifact-uploaded-info">
                  <div className="artifact-uploaded-filename">
                    <CheckCircle2
                      className="w-4 h-4"
                      style={{ color: '#15803D', flexShrink: 0 }}
                    />
                    <span>{displayName}</span>
                  </div>
                  <div className="artifact-uploaded-submeta" style={{ lineHeight: 1.65 }}>
                    {uploadedMeta?.size ? `${formatFileSize(uploadedMeta.size)} • ` : ''}
                    <span>อัปโหลดไฟล์เรียบร้อยแล้ว</span>
                  </div>
                </div>
              </div>

              <div className="artifact-uploaded-actions">
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-outline-editorial"
                  style={{ padding: '8px 12px', fontSize: '0.8rem', minHeight: '44px', textDecoration: 'none' }}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>เปิดดูไฟล์</span>
                </a>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={open}
                  className="btn-outline-editorial"
                  style={{ padding: '8px 12px', fontSize: '0.8rem', minHeight: '44px' }}
                >
                  <span>เปลี่ยนไฟล์</span>
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`ลบไฟล์ ${config.labelTh}`}
                  onClick={() => {
                    setUploadedMeta(null);
                    setUploadError('');
                    if (onChange) onChange('');
                  }}
                  className="member-remove-btn"
                  style={{ minWidth: '44px', minHeight: '44px' }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <div role="alert" className="artifact-upload-error">
          {uploadError}
        </div>
      )}

      {children}
    </div>
  );
}
