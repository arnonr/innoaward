export interface UrlValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

const SAFE_RELATIVE_PATH_REGEX = /^\/[a-zA-Z0-9._/-]+$/;
const CONTROL_OR_WHITESPACE_REGEX = /[\u0000-\u001F\u007F\s\\]/;
const DANGEROUS_SCHEME_REGEX = /^(?:javascript|data|vbscript|file):/i;

export const DEFAULT_INVALID_ARTIFACT_URL_MESSAGE =
  'URL ไฟล์หรือลิงก์ไม่ถูกต้อง กรุณาใช้ลิงก์ https:// หรือพาธไฟล์ที่อัปโหลดผ่านระบบเท่านั้น';

/**
 * Validates artifact/media URLs (proposalPdfUrl, documentUrl, videoUrl, posterUrl,
 * coverImage, image, presentationUrl).
 * Allows:
 * - empty string
 * - safe relative paths matching ^\/[a-zA-Z0-9._/-]+$ with no '..' and no '//'
 * - https:// URLs with a valid hostname
 */
export function validateArtifactUrl(
  rawUrl: string | null | undefined,
  errorMessage: string = DEFAULT_INVALID_ARTIFACT_URL_MESSAGE
): UrlValidationResult {
  if (rawUrl === undefined || rawUrl === null) {
    return { valid: true, normalized: '' };
  }

  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : String(rawUrl).trim();
  if (!trimmed) {
    return { valid: true, normalized: '' };
  }

  if (
    CONTROL_OR_WHITESPACE_REGEX.test(trimmed) ||
    trimmed.startsWith('//') ||
    trimmed.includes('..') ||
    DANGEROUS_SCHEME_REGEX.test(trimmed)
  ) {
    return { valid: false, normalized: '', error: errorMessage };
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.includes('//') || !SAFE_RELATIVE_PATH_REGEX.test(trimmed)) {
      return { valid: false, normalized: '', error: errorMessage };
    }
    return { valid: true, normalized: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && Boolean(parsed.hostname)) {
      return { valid: true, normalized: trimmed };
    }
  } catch {
    // Fall through to invalid result
  }

  return { valid: false, normalized: '', error: errorMessage };
}

/**
 * Sanitizes a stored URL on output, returning '' if unsafe.
 */
export function sanitizeStoredArtifactUrl(rawUrl: string | null | undefined): string {
  const res = validateArtifactUrl(rawUrl);
  return res.valid ? res.normalized : '';
}
