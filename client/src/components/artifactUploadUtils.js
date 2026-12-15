export const ARTIFACT_SLOT_CONFIG = {
  proposal: {
    slot: 'proposal',
    labelTh: 'ไฟล์ข้อเสนอโครงการ (PDF)',
    extensions: ['.pdf'],
    extensionsLabel: 'PDF (.pdf)',
    maxSizeBytes: 30 * 1024 * 1024,
    maxSizeLabel: '30 MB',
    hintTh: 'ลากไฟล์ PDF มาวาง หรือคลิกเลือกไฟล์ (ไม่เกิน 30 MB)',
    accept: {
      'application/pdf': ['.pdf'],
    },
  },
  video: {
    slot: 'video',
    labelTh: 'วิดีโอสาธิตผลงาน (2–3 นาที)',
    extensions: ['.mp4', '.webm', '.mov'],
    extensionsLabel: 'MP4, WebM, MOV (.mp4, .webm, .mov)',
    maxSizeBytes: 300 * 1024 * 1024,
    maxSizeLabel: '300 MB',
    hintTh: 'ลากไฟล์วิดีโอความยาว 2–3 นาทีมาวาง หรือคลิกเลือกไฟล์ (ไม่เกิน 300 MB)',
    accept: {
      'video/mp4': ['.mp4'],
      'video/webm': ['.webm'],
      'video/quicktime': ['.mov'],
    },
  },
  image: {
    slot: 'image',
    labelTh: 'รูปภาพผลงานหรือชิ้นงานต้นแบบ',
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    extensionsLabel: 'JPG, PNG, WebP (.jpg, .png, .webp)',
    maxSizeBytes: 15 * 1024 * 1024,
    maxSizeLabel: '15 MB',
    hintTh: 'ลากรูปภาพผลงานมาวาง หรือคลิกเลือกไฟล์ (ไม่เกิน 15 MB)',
    accept: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
  },
  poster: {
    slot: 'poster',
    labelTh: 'โปสเตอร์นำเสนอผลงาน',
    extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
    extensionsLabel: 'PDF, JPG, PNG, WebP (.pdf, .jpg, .png, .webp)',
    maxSizeBytes: 30 * 1024 * 1024,
    maxSizeLabel: '30 MB',
    hintTh: 'ลากไฟล์โปสเตอร์ (PDF หรือรูปภาพ) มาวาง หรือคลิกเลือกไฟล์ (ไม่เกิน 30 MB)',
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
    },
  },
  presentation: {
    slot: 'presentation',
    labelTh: 'สไลด์นำเสนอผลงาน',
    extensions: ['.pdf', '.ppt', '.pptx'],
    extensionsLabel: 'PDF, PowerPoint (.pdf, .ppt, .pptx)',
    maxSizeBytes: 50 * 1024 * 1024,
    maxSizeLabel: '50 MB',
    hintTh: 'ลากไฟล์สไลด์นำเสนอ (PDF หรือ PowerPoint) มาวาง หรือคลิกเลือกไฟล์ (ไม่เกิน 50 MB)',
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.ms-powerpoint': ['.ppt'],
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
    },
  },
};

export function validateArtifactFile(file, slot) {
  const config = ARTIFACT_SLOT_CONFIG[slot];
  if (!config) {
    return { valid: false, error: 'ประเภทช่องไฟล์ไม่ถูกต้อง' };
  }
  if (!file || !file.name) {
    return { valid: false, error: 'กรุณาเลือกไฟล์ที่ต้องการอัปโหลด' };
  }

  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
  if (!ext || !config.extensions.includes(ext)) {
    return {
      valid: false,
      error: `ชนิดไฟล์ไม่รองรับสำหรับ${config.labelTh} (รองรับเฉพาะ ${config.extensions.join(', ')})`,
    };
  }

  if (typeof file.size === 'number' && file.size <= 0) {
    return { valid: false, error: 'ไฟล์ที่เลือกไม่มีข้อมูล (0 ไบต์)' };
  }

  if (typeof file.size === 'number' && file.size > config.maxSizeBytes) {
    return {
      valid: false,
      error: `ไฟล์มีขนาดใหญ่เกินกำหนดสำหรับ${config.labelTh} (สูงสุด ${config.maxSizeLabel})`,
    };
  }

  return { valid: true, error: '' };
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

const DEFAULT_API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.PROD
    ? '/api'
    : 'http://localhost:3001/api';

function hasWhitespaceOrControlChar(str) {
  if (/\s/.test(str)) return true;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

export function sanitizeSafeUrl(rawUrl, { allowBlob = false } = {}) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  if (
    hasWhitespaceOrControlChar(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('..') ||
    trimmed.includes('\\')
  ) {
    return '';
  }

  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) {
    return '';
  }

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  if (trimmed.toLowerCase().startsWith('blob:')) {
    if (!allowBlob) return '';
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'blob:' ? trimmed : '';
    } catch {
      return '';
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname) {
      return trimmed;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function resolveServerUploadUrl(path, apiBase = DEFAULT_API_BASE, baseUrl = '/') {
  if (!path || typeof path !== 'string') return '';
  const trimmed = path.trim();
  if (!trimmed) return '';

  if (
    hasWhitespaceOrControlChar(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /^(?:javascript|data|vbscript|file):/i.test(trimmed)
  ) {
    return '';
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return sanitizeSafeUrl(trimmed, { allowBlob: true });
  }

  // Server-uploaded files live at /api/uploads/files/...
  if (trimmed.startsWith('/api/uploads/')) {
    const normalizedApi = String(apiBase || DEFAULT_API_BASE).replace(/\/+$/, '');
    const apiRoot = normalizedApi.endsWith('/api')
      ? normalizedApi.slice(0, -4)
      : normalizedApi;
    return sanitizeSafeUrl(`${apiRoot}${trimmed}`);
  }

  const rawBase = baseUrl || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  if (base !== '/' && trimmed.startsWith(base)) {
    return sanitizeSafeUrl(trimmed);
  }

  const baseNoSlash = base.replace(/^\/+|\/+$/g, '');
  const cleanPath = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
  if (baseNoSlash && cleanPath.startsWith(`${baseNoSlash}/`)) {
    return sanitizeSafeUrl(`/${cleanPath}`);
  }

  return sanitizeSafeUrl(`${base}${cleanPath}`);
}

export function detectArtifactPreviewKind(url) {
  if (!url || typeof url !== 'string') return 'none';
  const clean = url.split('?')[0].toLowerCase();
  if (/\.(jpg|jpeg|png|webp|gif|svg)$/.test(clean)) return 'image';
  if (/\.(mp4|webm|mov)$/.test(clean)) return 'video';
  if (/\.pdf$/.test(clean)) return 'pdf';
  if (/\.(ppt|pptx)$/.test(clean)) return 'slides';
  return 'none';
}

export function isServerUploadUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/uploads/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.pathname.startsWith('/api/uploads/') || parsed.pathname.startsWith('/uploads/');
  } catch {
    return false;
  }
}

export function isExternalArtifactUrl(url) {
  const trimmed = String(url || '').trim();
  return /^https:\/\//i.test(trimmed) && Boolean(sanitizeSafeUrl(trimmed)) && !isServerUploadUrl(trimmed);
}

export function extractArtifactDisplayName(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (isExternalArtifactUrl(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.replace(/^www\./i, '');
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      const segments = cleanPath.split('/').filter(Boolean);
      const last = segments[segments.length - 1] || '';
      if (/\.[a-z0-9]{2,5}$/i.test(last)) {
        return last;
      }
      if (host.includes('youtube.com') || host.includes('youtu.be')) {
        return 'ลิงก์วิดีโอ YouTube';
      }
      if (host.includes('drive.google.com')) {
        return 'ลิงก์ไฟล์ Google Drive';
      }
      return host || trimmed;
    } catch {
      return trimmed;
    }
  }

  const clean = trimmed.split('?')[0];
  const segments = clean.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || trimmed;
  // Strip timestamp-uuid prefix generated by server (<digits>-<8hex>-<name>)
  return last.replace(/^\d+-[a-f0-9]{8}-/i, '');
}

const VIDEO_URL_INVALID_TH =
  'ลิงก์วิดีโอไม่ถูกต้อง กรุณาใช้ลิงก์ https:// (เช่น YouTube หรือ Google Drive) หรืออัปโหลดไฟล์วิดีโอผ่านระบบ';

export function validateVideoUrl(rawUrl, { required = false } = {}) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) {
    if (required) {
      return {
        valid: false,
        normalized: '',
        error: 'กรุณาอัปโหลดวิดีโอหรือวางลิงก์วิดีโอสาธิตผลงาน (YouTube / Google Drive)',
      };
    }
    return { valid: true, normalized: '', error: '' };
  }

  if (
    hasWhitespaceOrControlChar(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('..') ||
    trimmed.includes('\\')
  ) {
    return { valid: false, normalized: trimmed, error: VIDEO_URL_INVALID_TH };
  }

  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, normalized: trimmed, error: VIDEO_URL_INVALID_TH };
  }

  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/uploads/')) {
    return { valid: true, normalized: trimmed, error: '' };
  }

  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' && parsed.hostname) {
        return { valid: true, normalized: trimmed, error: '' };
      }
    } catch {
      return { valid: false, normalized: trimmed, error: VIDEO_URL_INVALID_TH };
    }
  }

  return { valid: false, normalized: trimmed, error: VIDEO_URL_INVALID_TH };
}
