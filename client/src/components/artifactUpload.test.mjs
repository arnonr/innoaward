import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ARTIFACT_SLOT_CONFIG,
  validateArtifactFile,
  formatFileSize,
  resolveServerUploadUrl,
  detectArtifactPreviewKind,
  extractArtifactDisplayName,
  validateVideoUrl,
  isServerUploadUrl,
  isExternalArtifactUrl,
  sanitizeSafeUrl,
} from './artifactUploadUtils.js';

test('ARTIFACT_SLOT_CONFIG defines all 5 competition artifact slots with extensions and maxSizeBytes', () => {
  const slots = ['proposal', 'video', 'image', 'poster', 'presentation'];
  for (const slot of slots) {
    assert.ok(ARTIFACT_SLOT_CONFIG[slot], `Missing slot config for ${slot}`);
    assert.ok(Array.isArray(ARTIFACT_SLOT_CONFIG[slot].extensions));
    assert.ok(ARTIFACT_SLOT_CONFIG[slot].maxSizeBytes > 0);
    assert.ok(typeof ARTIFACT_SLOT_CONFIG[slot].accept === 'object');
  }
});

test('validateArtifactFile validates allowed extensions and max file sizes per slot', () => {
  assert.deepEqual(
    validateArtifactFile({ name: 'proposal.pdf', size: 5 * 1024 * 1024 }, 'proposal'),
    { valid: true, error: '' }
  );

  const badExt = validateArtifactFile({ name: 'script.exe', size: 1024 }, 'proposal');
  assert.equal(badExt.valid, false);
  assert.match(badExt.error, /รองรับเฉพาะ/);

  const tooBig = validateArtifactFile(
    { name: 'huge_proposal.pdf', size: 35 * 1024 * 1024 },
    'proposal'
  );
  assert.equal(tooBig.valid, false);
  assert.match(tooBig.error, /30 MB/);

  const validVideo = validateArtifactFile(
    { name: 'pitch.mp4', size: 120 * 1024 * 1024 },
    'video'
  );
  assert.equal(validVideo.valid, true);
});

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(5 * 1024 * 1024), '5.00 MB');
});

test('resolveServerUploadUrl resolves /api/uploads/ paths against apiBase origin and static paths against baseUrl', () => {
  assert.equal(
    resolveServerUploadUrl(
      '/api/uploads/files/2569/proposal/123-doc.pdf',
      'http://localhost:3001/api',
      '/innoawards/'
    ),
    'http://localhost:3001/api/uploads/files/2569/proposal/123-doc.pdf'
  );

  assert.equal(
    resolveServerUploadUrl(
      '/api/uploads/files/2569/video/123-vid.mp4',
      '/innoawards/api',
      '/innoawards/'
    ),
    '/innoawards/api/uploads/files/2569/video/123-vid.mp4'
  );

  assert.equal(
    resolveServerUploadUrl('/osbi-poster.jpg', 'http://localhost:3001/api', '/innoawards/'),
    '/innoawards/osbi-poster.jpg'
  );

  for (const unsafe of [
    'data:text/html,<script>alert(1)</script>',
    'javascript:alert(1)',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.com/payload.pdf',
    '/api/uploads/../secret.pdf',
  ]) {
    assert.equal(
      resolveServerUploadUrl(unsafe, 'http://localhost:3001/api', '/innoawards/'),
      '',
      `Expected resolveServerUploadUrl to reject ${unsafe}`
    );
  }
});

test('sanitizeSafeUrl enforces safe schemes, blocks traversal/protocol-relative URLs, and gates blob: behind allowBlob', () => {
  assert.equal(sanitizeSafeUrl('https://www.youtube.com/watch?v=abc'), 'https://www.youtube.com/watch?v=abc');
  assert.equal(sanitizeSafeUrl('/api/uploads/files/2570/proposal/doc.pdf'), '/api/uploads/files/2570/proposal/doc.pdf');
  assert.equal(sanitizeSafeUrl('http://localhost:3001/api/uploads/files/2570/video/demo.mp4'), 'http://localhost:3001/api/uploads/files/2570/video/demo.mp4');
  assert.equal(sanitizeSafeUrl('blob:https://technopark.kmutnb.ac.th/123'), '');
  assert.equal(sanitizeSafeUrl('blob:https://technopark.kmutnb.ac.th/123', { allowBlob: true }), 'blob:https://technopark.kmutnb.ac.th/123');

  for (const unsafe of [
    '',
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,hi',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.com/path',
    '/api/uploads/../../etc/passwd',
    '/\\evil.com',
    'http://example.com/file.pdf',
  ]) {
    assert.equal(sanitizeSafeUrl(unsafe), '', `Expected empty string for ${unsafe}`);
  }
});

test('detectArtifactPreviewKind and extractArtifactDisplayName identify file types and readable names', () => {
  assert.equal(detectArtifactPreviewKind('/api/uploads/files/2569/image/111-robot.jpg'), 'image');
  assert.equal(detectArtifactPreviewKind('/api/uploads/files/2569/video/111-pitch.mp4'), 'video');
  assert.equal(detectArtifactPreviewKind('/api/uploads/files/2569/proposal/111-doc.pdf'), 'pdf');
  assert.equal(
    detectArtifactPreviewKind('/api/uploads/files/2569/presentation/111-deck.pptx'),
    'slides'
  );
  assert.equal(
    extractArtifactDisplayName('/api/uploads/files/2569/proposal/179389-a1b2c3d4-kmutnb_proposal.pdf'),
    'kmutnb_proposal.pdf'
  );
  assert.equal(
    extractArtifactDisplayName('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'ลิงก์วิดีโอ YouTube'
  );
  assert.equal(
    extractArtifactDisplayName('https://drive.google.com/file/d/123/view?usp=sharing'),
    'ลิงก์ไฟล์ Google Drive'
  );
  assert.equal(
    extractArtifactDisplayName('https://cdn.example.org/videos/prototype-demo.mp4'),
    'prototype-demo.mp4'
  );
  assert.equal(isServerUploadUrl('/api/uploads/files/2570/video/123-demo.mp4'), true);
  assert.equal(isExternalArtifactUrl('/api/uploads/files/2570/video/123-demo.mp4'), false);
  assert.equal(isExternalArtifactUrl('https://www.youtube.com/watch?v=abc'), true);
  assert.equal(isServerUploadUrl('https://www.youtube.com/watch?v=abc'), false);
});

test('ArtifactUploadField.jsx uses useDropzone from react-dropzone, XMLHttpRequest upload progress, 2-mode video input, and student-friendly Editorial copy', () => {
  const compPath = path.resolve(import.meta.dirname, './ArtifactUploadField.jsx');
  const code = fs.readFileSync(compPath, 'utf8');
  assert.match(code, /useDropzone/);
  assert.match(code, /XMLHttpRequest/);
  assert.match(code, /AbortController/);
  assert.match(code, /handleCancelUpload/);
  assert.match(code, /handleLinkInputBlur/);
  assert.match(code, /noClick:\s*true/);
  assert.match(code, /noKeyboard:\s*true/);
  assert.match(code, /--status-success-text/);
  assert.doesNotMatch(code, /#15803D/i);
  assert.match(code, /\/uploads\/artifact/);
  assert.match(code, /อัปโหลดไฟล์วิดีโอ/);
  assert.match(code, /วางลิงก์/);
  assert.match(code, /validateVideoUrl/);
  assert.match(code, /artifact-mode-tabs/);
  assert.match(code, /artifact-mode-tab/);
  assert.match(code, /btn-outline-editorial/);
  assert.match(code, /artifact-upload-error/);
  assert.doesNotMatch(code, /Nginx|413 Payload Too Large|รีสตาร์ทเซิร์ฟเวอร์ Backend|btn-outline-cyan|--emerald-|#FDA4AF/);
});

test('validateVideoUrl accepts empty (unless required), safe upload paths, and https URLs while rejecting dangerous schemes and external http://', () => {
  assert.deepEqual(validateVideoUrl(''), { valid: true, normalized: '', error: '' });
  assert.deepEqual(validateVideoUrl('   '), { valid: true, normalized: '', error: '' });

  const reqEmpty = validateVideoUrl('', { required: true });
  assert.equal(reqEmpty.valid, false);
  assert.ok(reqEmpty.error.length > 0);

  assert.deepEqual(validateVideoUrl('/api/uploads/files/2570/video/demo.mp4'), {
    valid: true,
    normalized: '/api/uploads/files/2570/video/demo.mp4',
    error: '',
  });
  assert.deepEqual(validateVideoUrl('/uploads/demo.mp4'), {
    valid: true,
    normalized: '/uploads/demo.mp4',
    error: '',
  });
  assert.deepEqual(validateVideoUrl('https://youtube.com/watch?v=abc'), {
    valid: true,
    normalized: 'https://youtube.com/watch?v=abc',
    error: '',
  });

  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,hi',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.com/video.mp4',
    '/api/uploads/../secret.mp4',
    'http://example.com/demo.mp4',
    'http://youtube.com/watch?v=abc',
    'not-a-url',
  ]) {
    const res = validateVideoUrl(bad);
    assert.equal(res.valid, false, `Expected invalid for ${bad}`);
    assert.match(res.error, /ลิงก์วิดีโอไม่ถูกต้อง/);
  }
});
