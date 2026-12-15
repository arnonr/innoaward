import { afterAll, describe, expect, test } from 'bun:test';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { CompetitionStatus, Role, SubmissionStatus } from '@prisma/client';
import { app } from '../src/index';
import { prisma } from '../src/lib/prisma';

const UPLOADS_ROOT = path.resolve(import.meta.dir, '../uploads');

function makeMp4Bytes(totalLength: number, fillOffset = 0): Uint8Array {
  const bytes = new Uint8Array(totalLength);
  for (let i = 0; i < totalLength; i++) {
    bytes[i] = (i + fillOffset) % 256;
  }
  // ISO BMFF MP4 header: size + 'ftyp' + 'mp42'
  bytes[0] = 0x00;
  bytes[1] = 0x00;
  bytes[2] = 0x00;
  bytes[3] = 0x18;
  bytes[4] = 0x66; // f
  bytes[5] = 0x74; // t
  bytes[6] = 0x79; // y
  bytes[7] = 0x70; // p
  bytes[8] = 0x6d; // m
  bytes[9] = 0x70; // p
  bytes[10] = 0x34; // 4
  bytes[11] = 0x32; // 2
  return bytes;
}

describe('Artifact Uploads Controller (/api/uploads)', () => {
  const ts = Date.now();
  const email = `uploader-${ts}@kmutnb.ac.th`;
  const otherEmail = `uploader-other-${ts}@kmutnb.ac.th`;
  const judgeEmail = `uploader-judge-${ts}@kmutnb.ac.th`;
  let token = '';
  let otherToken = '';
  let judgeToken = '';
  let userId = '';
  let uploadedVideoUrl = '';
  const uploadedUrls: string[] = [];
  const createdSubIds: string[] = [];

  afterAll(async () => {
    if (createdSubIds.length > 0) {
      await prisma.submission.deleteMany({ where: { id: { in: createdSubIds } } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [email, otherEmail, judgeEmail] } },
    });
    for (const url of uploadedUrls) {
      const rel = url.replace(/^\/api\/uploads\/files\//, '');
      if (rel && rel !== url) {
        await unlink(path.join(UPLOADS_ROOT, rel)).catch(() => {});
        const parts = rel.split('/');
        if (parts.length === 3) {
          await unlink(
            path.join(UPLOADS_ROOT, '.meta', `${parts[0]}_${parts[1]}_${parts[2]}.json`)
          ).catch(() => {});
        }
      }
    }
  });

  test('setup test contestant, peer, and judge users', async () => {
    const reg = await app.handle(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: 'UploadPassword2027!',
          fullName: 'Uploader Contestant',
          educationLevel: 'general_public',
        }),
      })
    );
    const json: any = await reg.json();
    expect(reg.status).toBe(200);
    token = json.token;
    userId = json.user.id;
    expect(typeof token).toBe('string');

    const regOther = await app.handle(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: otherEmail,
          password: 'UploadPassword2027!',
          fullName: 'Other Contestant',
          educationLevel: 'general_public',
        }),
      })
    );
    expect(regOther.status).toBe(200);
    otherToken = ((await regOther.json()) as any).token;

    const regJudge = await app.handle(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: judgeEmail,
          password: 'UploadPassword2027!',
          fullName: 'Assigned Judge',
          educationLevel: 'general_public',
        }),
      })
    );
    expect(regJudge.status).toBe(200);
    const judgeJson: any = await regJudge.json();
    await prisma.user.update({
      where: { id: judgeJson.user.id },
      data: { role: Role.JUDGE },
    });
    judgeToken = judgeJson.token;
  });

  test('rejects unauthenticated upload with 401', async () => {
    const form = new FormData();
    form.append('slot', 'proposal');
    form.append(
      'file',
      new File([new TextEncoder().encode('%PDF-1.7')], 'proposal.pdf', {
        type: 'application/pdf',
      })
    );
    const res = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        body: form,
      })
    );
    expect(res.status).toBe(401);
  });

  test('rejects invalid slot, disallowed extension, and spoofed magic bytes with 400 (F-09)', async () => {
    const badExtForm = new FormData();
    badExtForm.append('slot', 'proposal');
    badExtForm.append(
      'file',
      new File([new Uint8Array([1, 2, 3, 4])], 'malware.exe', {
        type: 'application/octet-stream',
      })
    );
    const res = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: badExtForm,
      })
    );
    expect(res.status).toBe(400);

    // Spoofed PDF (HTML payload pretending to be .pdf)
    const spoofPdfForm = new FormData();
    spoofPdfForm.append('slot', 'proposal');
    spoofPdfForm.append(
      'file',
      new File([new TextEncoder().encode('<html><script>alert(1)</script></html>')], 'evil.pdf', {
        type: 'application/pdf',
      })
    );
    const spoofPdfRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: spoofPdfForm,
      })
    );
    expect(spoofPdfRes.status).toBe(400);

    // Spoofed MP4 (without ftyp signature)
    const spoofMp4Form = new FormData();
    spoofMp4Form.append('slot', 'video');
    spoofMp4Form.append(
      'file',
      new File([new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])], 'fake.mp4', {
        type: 'video/mp4',
      })
    );
    const spoofMp4Res = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: spoofMp4Form,
      })
    );
    expect(spoofMp4Res.status).toBe(400);

    // Spoofed PNG (JPEG magic bytes with .png extension)
    const spoofPngForm = new FormData();
    spoofPngForm.append('slot', 'image');
    spoofPngForm.append(
      'file',
      new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46])], 'fake.png', {
        type: 'image/png',
      })
    );
    const spoofPngRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: spoofPngForm,
      })
    );
    expect(spoofPngRes.status).toBe(400);
  });

  test('uploads valid PDF & MP4, enforces authZ and security headers on GET, and supports strict streaming Range 206 (F-03, F-10)', async () => {
    const pdfBytes = new TextEncoder().encode('%PDF-1.7 sample innovation proposal content');
    const pdfForm = new FormData();
    pdfForm.append('slot', 'proposal');
    pdfForm.append('year', '2570');
    pdfForm.append(
      'file',
      new File([pdfBytes], 'kmutnb_proposal.pdf', { type: 'application/pdf' })
    );

    const pdfRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: pdfForm,
      })
    );
    expect(pdfRes.status).toBe(200);
    const pdfJson: any = await pdfRes.json();
    expect(pdfJson.success).toBe(true);
    expect(pdfJson.data.url).toStartWith('/api/uploads/files/2570/proposal/');
    expect(pdfJson.data.url.endsWith('.pdf')).toBe(true);
    uploadedUrls.push(pdfJson.data.url);

    // Unauthenticated download is rejected with 401
    const unauthPdfRes = await app.handle(
      new Request(`http://localhost${pdfJson.data.url}`, { method: 'GET' })
    );
    expect(unauthPdfRes.status).toBe(401);

    // Unrelated contestant download is rejected with 403
    const otherPdfRes = await app.handle(
      new Request(`http://localhost${pdfJson.data.url}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${otherToken}` },
      })
    );
    expect(otherPdfRes.status).toBe(403);

    // Owner fetches full PDF file with security headers
    const getPdfRes = await app.handle(
      new Request(`http://localhost${pdfJson.data.url}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(getPdfRes.status).toBe(200);
    expect(getPdfRes.headers.get('accept-ranges')).toBe('bytes');
    expect(getPdfRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(getPdfRes.headers.get('cache-control')).toBe('private, no-store');
    expect(getPdfRes.headers.get('content-security-policy')).toBe('sandbox');
    expect(getPdfRes.headers.get('content-disposition')).toContain('attachment; filename=');
    const fetchedPdfText = await getPdfRes.text();
    expect(fetchedPdfText).toBe('%PDF-1.7 sample innovation proposal content');

    // Upload MP4 video with valid ftyp header and test Range 206 Partial Content
    const videoBytes = makeMp4Bytes(2048);
    const videoForm = new FormData();
    videoForm.append('slot', 'video');
    videoForm.append('year', '2570');
    videoForm.append(
      'file',
      new File([videoBytes], 'demo_pitch.mp4', { type: 'video/mp4' })
    );

    const vidRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: videoForm,
      })
    );
    expect(vidRes.status).toBe(200);
    const vidJson: any = await vidRes.json();
    expect(vidJson.success).toBe(true);
    uploadedVideoUrl = vidJson.data.url;
    uploadedUrls.push(uploadedVideoUrl);

    const rangeRes = await app.handle(
      new Request(`http://localhost${uploadedVideoUrl}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Range: 'bytes=0-255',
        },
      })
    );
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers.get('content-range')).toBe('bytes 0-255/2048');
    expect(rangeRes.headers.get('x-content-type-options')).toBe('nosniff');
    const sliceBuf = new Uint8Array(await rangeRes.arrayBuffer());
    expect(sliceBuf.byteLength).toBe(256);
    expect(sliceBuf[4]).toBe(0x66); // 'f'
    expect(sliceBuf[7]).toBe(0x70); // 'p'
    expect(sliceBuf[255]).toBe(255);

    // Malformed / multi-range header rejected with 416
    const multiRangeRes = await app.handle(
      new Request(`http://localhost${uploadedVideoUrl}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          Range: 'bytes=0-10, 20-30',
        },
      })
    );
    expect(multiRangeRes.status).toBe(416);
  });

  test('public showcase media of AWARDED + COMPLETED submission is readable publicly while private proposal remains gated (F-03)', async () => {
    const imgBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const imgForm = new FormData();
    imgForm.append('slot', 'image');
    imgForm.append('year', '2569');
    imgForm.append('file', new File([imgBytes], 'winner.png', { type: 'image/png' }));

    const imgRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: imgForm,
      })
    );
    expect(imgRes.status).toBe(200);
    const imgUrl = ((await imgRes.json()) as any).data.url;
    uploadedUrls.push(imgUrl);

    const year2569 = await prisma.competitionYear.findUnique({ where: { year: 2569 } });
    const cat = await prisma.category.findFirst({ where: { code: 'medical_device' } });
    const lvl = await prisma.educationLevel.findFirst({ where: { code: 'general_public' } });
    if (year2569 && cat && lvl) {
      expect(year2569.status).toBe(CompetitionStatus.COMPLETED);
      const sub = await prisma.submission.create({
        data: {
          trackingCode: `KMUTNB-2569-SHOW${ts.toString().slice(-4)}`,
          userId,
          competitionYearId: year2569.id,
          categoryId: cat.id,
          educationLevelId: lvl.id,
          titleTh: 'Public Winner Media Test',
          teamName: 'WinnerTeam',
          abstractTh: 'Abstract',
          coverImage: imgUrl,
          image: imgUrl,
          proposalPdfUrl: uploadedUrls[0] || '',
          status: SubmissionStatus.AWARDED,
        },
      });
      createdSubIds.push(sub.id);

      // Cover image is publicly readable
      const pubImgRes = await app.handle(
        new Request(`http://localhost${imgUrl}`, { method: 'GET' })
      );
      expect(pubImgRes.status).toBe(200);
      expect(pubImgRes.headers.get('cache-control')).toBe('public, max-age=3600');
      expect(pubImgRes.headers.get('x-content-type-options')).toBe('nosniff');

      // Proposal PDF of the same awarded submission still requires auth
      if (uploadedUrls[0]) {
        const pubPdfRes = await app.handle(
          new Request(`http://localhost${uploadedUrls[0]}`, { method: 'GET' })
        );
        expect(pubPdfRes.status).toBe(401);

        // Unassigned judge gets 403
        const unassignedJudgeRes = await app.handle(
          new Request(`http://localhost${uploadedUrls[0]}`, {
            method: 'GET',
            headers: { Authorization: `Bearer ${judgeToken}` },
          })
        );
        expect(unassignedJudgeRes.status).toBe(403);
      }
    }
  });

  test('rejects path traversal and dotfile segments in GET /api/uploads/files/:year/:slot/:filename', async () => {
    const badRes = await app.handle(
      new Request('http://localhost/api/uploads/files/2570/proposal/..%2F..%2Fpackage.json', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect([400, 404]).toContain(badRes.status);

    const dotRes = await app.handle(
      new Request('http://localhost/api/uploads/files/.meta/test/secret.json', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(dotRes.status).toBe(400);
  });

  test('reassembles multi-chunk video upload sequentially, validates magic bytes, and rejects out-of-order or cross-user chunks (F-09, F-10)', async () => {
    const chunk0 = makeMp4Bytes(16);
    const chunk1 = new Uint8Array([60, 70, 80, 90, 100, 110, 120, 130]);
    const uploadId = `chunktest_${Date.now()}`;

    // Out-of-order chunk 1 before chunk 0 fails
    const earlyForm1 = new FormData();
    earlyForm1.append('slot', 'video');
    earlyForm1.append('year', '2570');
    earlyForm1.append('uploadId', uploadId);
    earlyForm1.append('chunkIndex', '1');
    earlyForm1.append('totalChunks', '2');
    earlyForm1.append('originalName', 'chunked_pitch.mp4');
    earlyForm1.append('totalSize', '24');
    earlyForm1.append('file', new File([chunk1], 'chunked_pitch.mp4', { type: 'video/mp4' }));

    const earlyRes1 = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: earlyForm1,
      })
    );
    expect(earlyRes1.status).toBe(400);

    // Invalid magic bytes on chunk 0 fails
    const badChunk0Form = new FormData();
    badChunk0Form.append('slot', 'video');
    badChunk0Form.append('year', '2570');
    badChunk0Form.append('uploadId', `${uploadId}_bad`);
    badChunk0Form.append('chunkIndex', '0');
    badChunk0Form.append('totalChunks', '2');
    badChunk0Form.append('originalName', 'bad_pitch.mp4');
    badChunk0Form.append('totalSize', '20');
    badChunk0Form.append('file', new File([new Uint8Array(12)], 'bad_pitch.mp4', { type: 'video/mp4' }));

    const badChunk0Res = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: badChunk0Form,
      })
    );
    expect(badChunk0Res.status).toBe(400);

    const form0 = new FormData();
    form0.append('slot', 'video');
    form0.append('year', '2570');
    form0.append('uploadId', uploadId);
    form0.append('chunkIndex', '0');
    form0.append('totalChunks', '2');
    form0.append('originalName', 'chunked_pitch.mp4');
    form0.append('totalSize', '24');
    form0.append('file', new File([chunk0], 'chunked_pitch.mp4', { type: 'video/mp4' }));

    const res0 = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form0,
      })
    );
    expect(res0.status).toBe(200);
    const json0: any = await res0.json();
    expect(json0.success).toBe(true);
    expect(json0.partial).toBe(true);

    // Different user trying to append chunk 1 to same uploadId cannot access user 1's .chunks dir
    const crossUserForm1 = new FormData();
    crossUserForm1.append('slot', 'video');
    crossUserForm1.append('year', '2570');
    crossUserForm1.append('uploadId', uploadId);
    crossUserForm1.append('chunkIndex', '1');
    crossUserForm1.append('totalChunks', '2');
    crossUserForm1.append('originalName', 'chunked_pitch.mp4');
    crossUserForm1.append('totalSize', '24');
    crossUserForm1.append('file', new File([chunk1], 'chunked_pitch.mp4', { type: 'video/mp4' }));

    const crossUserRes = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${otherToken}` },
        body: crossUserForm1,
      })
    );
    expect(crossUserRes.status).toBe(400);

    const form1 = new FormData();
    form1.append('slot', 'video');
    form1.append('year', '2570');
    form1.append('uploadId', uploadId);
    form1.append('chunkIndex', '1');
    form1.append('totalChunks', '2');
    form1.append('originalName', 'chunked_pitch.mp4');
    form1.append('totalSize', '24');
    form1.append('file', new File([chunk1], 'chunked_pitch.mp4', { type: 'video/mp4' }));

    const res1 = await app.handle(
      new Request('http://localhost/api/uploads/artifact', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form1,
      })
    );
    expect(res1.status).toBe(200);
    const json1: any = await res1.json();
    expect(json1.success).toBe(true);
    expect(json1.data.size).toBe(24);
    expect(json1.data.url).toStartWith('/api/uploads/files/2570/video/');
    uploadedUrls.push(json1.data.url);

    const getRes = await app.handle(
      new Request(`http://localhost${json1.data.url}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    expect(getRes.status).toBe(200);
    const fullBytes = new Uint8Array(await getRes.arrayBuffer());
    expect(Array.from(fullBytes)).toEqual([...Array.from(chunk0), ...Array.from(chunk1)]);
  });
});
