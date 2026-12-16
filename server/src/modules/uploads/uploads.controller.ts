import { Elysia } from 'elysia';
import {
  appendFile,
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { CompetitionStatus, Role, SubmissionStatus } from '@prisma/client';
import { authPlugin } from '../../middlewares/auth.middleware';
import { prisma } from '../../lib/prisma';

export type ArtifactSlot = 'proposal' | 'video' | 'image' | 'poster' | 'presentation';

interface SlotRule {
  extensions: string[];
  maxSizeBytes: number;
  labelTh: string;
}

export const SLOT_RULES: Record<ArtifactSlot, SlotRule> = {
  proposal: {
    extensions: ['.pdf'],
    maxSizeBytes: 30 * 1024 * 1024, // 30 MB
    labelTh: 'ไฟล์ข้อเสนอโครงการ (PDF)',
  },
  video: {
    extensions: ['.mp4', '.webm', '.mov'],
    maxSizeBytes: 300 * 1024 * 1024, // 300 MB
    labelTh: 'คลิปวิดีโอนำเสนอผลงาน',
  },
  image: {
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    maxSizeBytes: 15 * 1024 * 1024, // 15 MB
    labelTh: 'รูปภาพผลงาน / ชิ้นงานต้นแบบ',
  },
  poster: {
    extensions: ['.pdf', '.jpg', '.jpeg', '.png', '.webp'],
    maxSizeBytes: 30 * 1024 * 1024, // 30 MB
    labelTh: 'โปสเตอร์นำเสนอผลงาน',
  },
  presentation: {
    extensions: ['.pdf', '.ppt', '.pptx'],
    maxSizeBytes: 50 * 1024 * 1024, // 50 MB
    labelTh: 'ไฟล์สไลด์นำเสนอ (PDF/PPT/PPTX)',
  },
};

const MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;
const SANDBOX_ATTACHMENT_EXTS = new Set(['.pdf', '.ppt', '.pptx']);
const STALE_CHUNK_MAX_AGE_MS = 2 * 60 * 60 * 1000; // 2 hours
const CHUNK_SWEEP_INTERVAL_MS = 10 * 60 * 1000; // sweep at most every 10 minutes

const UPLOADS_ROOT = path.resolve(import.meta.dir, '../../../uploads');
const CHUNKS_ROOT = path.join(UPLOADS_ROOT, '.chunks');
const META_ROOT = path.join(UPLOADS_ROOT, '.meta');

let lastChunkSweepAt = 0;

function hasPrefix(bytes: Uint8Array, expected: number[], offset = 0): boolean {
  if (bytes.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) return false;
  }
  return true;
}

export function matchesMagicBytes(ext: string, bytes: Uint8Array): boolean {
  switch (ext.toLowerCase()) {
    case '.pdf':
      // %PDF-
      return hasPrefix(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case '.jpg':
    case '.jpeg':
      return hasPrefix(bytes, [0xff, 0xd8, 0xff]);
    case '.png':
      return hasPrefix(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case '.webp':
      // RIFF....WEBP
      return (
        hasPrefix(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
        hasPrefix(bytes, [0x57, 0x45, 0x42, 0x50], 8)
      );
    case '.mp4':
    case '.mov':
      // ftyp at offset 4..7
      return hasPrefix(bytes, [0x66, 0x74, 0x79, 0x70], 4);
    case '.webm':
      return hasPrefix(bytes, [0x1a, 0x45, 0xdf, 0xa3]);
    case '.pptx':
      // ZIP PK\x03\x04
      return hasPrefix(bytes, [0x50, 0x4b, 0x03, 0x04]);
    case '.ppt':
      // OLE2 D0 CF 11 E0 A1 B1 1A E1
      return hasPrefix(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    default:
      return false;
  }
}

function sanitizeBaseName(rawName: string): string {
  const base = path.basename(rawName, path.extname(rawName));
  const cleaned = base
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return cleaned || 'artifact';
}

function sanitizeUserId(rawUserId: string): string {
  const cleaned = String(rawUserId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 80);
  return cleaned || 'user';
}

export async function sweepStaleChunks(maxAgeMs: number = STALE_CHUNK_MAX_AGE_MS): Promise<number> {
  let removed = 0;
  const cutoff = Date.now() - maxAgeMs;
  try {
    const entries = await readdir(CHUNKS_ROOT, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(CHUNKS_ROOT, entry.name);
      if (entry.isDirectory()) {
        const subEntries = await readdir(entryPath, { withFileTypes: true }).catch(() => []);
        for (const sub of subEntries) {
          if (!sub.isFile()) continue;
          const filePath = path.join(entryPath, sub.name);
          const info = await stat(filePath).catch(() => null);
          if (info && info.mtimeMs < cutoff) {
            await unlink(filePath).catch(() => {});
            removed++;
          }
        }
      } else if (entry.isFile()) {
        const info = await stat(entryPath).catch(() => null);
        if (info && info.mtimeMs < cutoff) {
          await unlink(entryPath).catch(() => {});
          removed++;
        }
      }
    }
  } catch {
    // .chunks directory may not exist yet
  }
  return removed;
}

function maybeSweepStaleChunks(): void {
  const now = Date.now();
  if (now - lastChunkSweepAt < CHUNK_SWEEP_INTERVAL_MS) return;
  lastChunkSweepAt = now;
  void sweepStaleChunks().catch(() => {});
}

async function writeUploadMetadata(
  year: string,
  slot: string,
  storedFilename: string,
  ownerId: string
): Promise<void> {
  await mkdir(META_ROOT, { recursive: true });
  const metaPath = path.join(META_ROOT, `${year}_${slot}_${storedFilename}.json`);
  await writeFile(
    metaPath,
    JSON.stringify({
      ownerId,
      createdAt: new Date().toISOString(),
    }),
    'utf8'
  );
}

async function readUploadMetadata(
  year: string,
  slot: string,
  storedFilename: string
): Promise<{ ownerId?: string; createdAt?: string } | null> {
  try {
    const metaPath = path.join(META_ROOT, `${year}_${slot}_${storedFilename}.json`);
    const raw = await readFile(metaPath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function readBlobHeader(blob: Blob, byteCount = 16): Promise<Uint8Array> {
  const sliceFn = (blob as unknown as { slice?: (start?: number, end?: number) => Blob }).slice;
  if (typeof sliceFn === 'function') {
    return new Uint8Array(await sliceFn.call(blob, 0, byteCount).arrayBuffer());
  }
  return new Uint8Array(await blob.arrayBuffer()).subarray(0, byteCount);
}

async function extractUploadFields(
  body: unknown,
  request: Request
): Promise<Record<string, unknown> | null> {
  if (body && typeof body === 'object' && !(body instanceof ReadableStream)) {
    const record = body as Record<string, unknown>;
    if ('slot' in record || 'file' in record) {
      return record;
    }
  }
  try {
    const formData = await request.formData();
    const out: Record<string, unknown> = {};
    formData.forEach((value, key) => {
      out[key] = value;
    });
    return out;
  } catch {
    return null;
  }
}

export const uploadsController = new Elysia({ prefix: '/api/uploads' })
  .use(authPlugin)

  // POST /api/uploads/artifact — Authenticated multipart file upload (single-shot & chunked)
  .post('/artifact', async ({ body, request, currentUser, set }) => {
    if (!currentUser || !currentUser.id) {
      set.status = 401;
      return {
        success: false,
        message: 'กรุณาเข้าสู่ระบบก่อนอัปโหลดไฟล์ประกอบผลงาน',
      };
    }

    maybeSweepStaleChunks();

    const fields = await extractUploadFields(body, request);
    if (!fields) {
      set.status = 400;
      return {
        success: false,
        message: 'รูปแบบข้อมูลการอัปโหลดไม่ถูกต้อง (ต้องเป็น multipart/form-data)',
      };
    }

    const rawSlot = String(fields.slot || '').trim() as ArtifactSlot;
    const rule = SLOT_RULES[rawSlot];
    if (!rule) {
      set.status = 400;
      return {
        success: false,
        message: 'ประเภทช่องไฟล์อัปโหลดไม่ถูกต้อง (ต้องเป็น proposal, video, image, poster หรือ presentation)',
      };
    }

    const fileEntry = fields.file;
    if (!fileEntry || !(fileEntry instanceof Blob)) {
      set.status = 400;
      return {
        success: false,
        message: `กรุณาเลือกไฟล์สำหรับ ${rule.labelTh}`,
      };
    }

    const entryName = 'name' in fileEntry && typeof fileEntry.name === 'string' ? fileEntry.name : '';
    const originalName = String(fields.originalName || entryName || 'uploaded-file');
    const ext = path.extname(originalName).toLowerCase();
    if (!ext || !rule.extensions.includes(ext)) {
      set.status = 400;
      return {
        success: false,
        message: `ชนิดไฟล์ไม่รองรับสำหรับ${rule.labelTh} (รองรับเฉพาะ ${rule.extensions.join(', ')})`,
      };
    }

    if (fileEntry.size <= 0) {
      set.status = 400;
      return {
        success: false,
        message: 'ไฟล์ที่เลือกไม่มีข้อมูล (0 ไบต์)',
      };
    }

    const maxMb = Math.round(rule.maxSizeBytes / (1024 * 1024));
    if (fileEntry.size > rule.maxSizeBytes) {
      set.status = 400;
      return {
        success: false,
        message: `ไฟล์มีขนาดใหญ่เกินกำหนดสำหรับ${rule.labelTh} (สูงสุด ${maxMb} MB)`,
      };
    }

    const rawYear = String(fields.year || '2570').trim();
    const safeYear = /^\d{4}$/.test(rawYear) ? rawYear : '2570';

    const targetDir = path.join(UPLOADS_ROOT, safeYear, rawSlot);
    await mkdir(targetDir, { recursive: true });

    // Chunked Upload Mode (used automatically for large video/PDF files to prevent 502/OOM/proxy timeouts)
    if (fields.chunkIndex !== undefined && fields.totalChunks !== undefined) {
      const chunkIndex = Number.parseInt(String(fields.chunkIndex), 10);
      const totalChunks = Number.parseInt(String(fields.totalChunks), 10);
      const rawUploadId = String(fields.uploadId || '').trim();
      const declaredTotalSize = Number(fields.totalSize || fileEntry.size || 0);

      if (
        !Number.isInteger(chunkIndex) ||
        chunkIndex < 0 ||
        !Number.isInteger(totalChunks) ||
        totalChunks < 1 ||
        chunkIndex >= totalChunks ||
        !/^[a-zA-Z0-9_-]{6,64}$/.test(rawUploadId)
      ) {
        set.status = 400;
        return {
          success: false,
          message: 'พารามิเตอร์การอัปโหลดแบบแบ่งส่วน (Chunk) ไม่ถูกต้อง',
        };
      }

      if (declaredTotalSize > rule.maxSizeBytes) {
        set.status = 400;
        return {
          success: false,
          message: `ไฟล์มีขนาดใหญ่เกินกำหนดสำหรับ${rule.labelTh} (สูงสุด ${maxMb} MB)`,
        };
      }

      const safeUserId = sanitizeUserId(currentUser.id);
      const userChunkDir = path.join(CHUNKS_ROOT, safeUserId);
      await mkdir(userChunkDir, { recursive: true });

      const tempPartPath = path.join(userChunkDir, `${safeYear}_${rawSlot}_${rawUploadId}${ext}`);
      const chunkStatePath = `${tempPartPath}.state.json`;

      if (chunkIndex === 0) {
        const headerBytes = await readBlobHeader(fileEntry, 16);
        if (!matchesMagicBytes(ext, headerBytes)) {
          await unlink(tempPartPath).catch(() => {});
          await unlink(chunkStatePath).catch(() => {});
          set.status = 400;
          return {
            success: false,
            message: `เนื้อหาไฟล์ไม่ตรงกับชนิดไฟล์ที่ระบุ (${ext})`,
          };
        }

        await Bun.write(tempPartPath, fileEntry);
        await writeFile(
          chunkStatePath,
          JSON.stringify({ nextChunkIndex: 1, totalChunks, updatedAt: Date.now() }),
          'utf8'
        );
      } else {
        const existingStat = await stat(tempPartPath).catch(() => null);
        let state: { nextChunkIndex?: number; totalChunks?: number } | null = null;
        try {
          state = JSON.parse(await readFile(chunkStatePath, 'utf8'));
        } catch {
          state = null;
        }

        if (
          !existingStat ||
          !state ||
          state.totalChunks !== totalChunks ||
          state.nextChunkIndex !== chunkIndex
        ) {
          set.status = 400;
          return {
            success: false,
            message: 'ลำดับส่วนไฟล์ (Chunk) ไม่ถูกต้อง กรุณาอัปโหลดเรียงตามลำดับหรือเริ่มใหม่',
          };
        }

        if (existingStat.size + fileEntry.size > rule.maxSizeBytes) {
          await unlink(tempPartPath).catch(() => {});
          await unlink(chunkStatePath).catch(() => {});
          set.status = 400;
          return {
            success: false,
            message: `ไฟล์มีขนาดใหญ่เกินกำหนดสำหรับ${rule.labelTh} (สูงสุด ${maxMb} MB)`,
          };
        }

        const chunkBytes = new Uint8Array(await fileEntry.arrayBuffer());
        await appendFile(tempPartPath, chunkBytes);
        await writeFile(
          chunkStatePath,
          JSON.stringify({ nextChunkIndex: chunkIndex + 1, totalChunks, updatedAt: Date.now() }),
          'utf8'
        );
      }

      const partStat = await stat(tempPartPath);
      if (partStat.size > rule.maxSizeBytes) {
        await unlink(tempPartPath).catch(() => {});
        await unlink(chunkStatePath).catch(() => {});
        set.status = 400;
        return {
          success: false,
          message: `ไฟล์มีขนาดใหญ่เกินกำหนดสำหรับ${rule.labelTh} (สูงสุด ${maxMb} MB)`,
        };
      }

      if (chunkIndex + 1 < totalChunks) {
        return {
          success: true,
          partial: true,
          message: `อัปโหลดส่วนที่ ${chunkIndex + 1}/${totalChunks} สำเร็จ`,
          data: {
            chunkIndex,
            totalChunks,
            receivedBytes: partStat.size,
          },
        };
      }

      // Validate magic bytes of final reassembled file before publishing
      const finalHeaderBytes = new Uint8Array(
        await Bun.file(tempPartPath).slice(0, 16).arrayBuffer()
      );
      if (!matchesMagicBytes(ext, finalHeaderBytes)) {
        await unlink(tempPartPath).catch(() => {});
        await unlink(chunkStatePath).catch(() => {});
        set.status = 400;
        return {
          success: false,
          message: `เนื้อหาไฟล์ที่รวมแล้วไม่ตรงกับชนิดไฟล์ที่ระบุ (${ext})`,
        };
      }

      const safeStem = sanitizeBaseName(originalName);
      const uniqueSuffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      const storedFilename = `${uniqueSuffix}-${safeStem}${ext}`;
      const fullDiskPath = path.join(targetDir, storedFilename);

      await rename(tempPartPath, fullDiskPath);
      await unlink(chunkStatePath).catch(() => {});
      await writeUploadMetadata(safeYear, rawSlot, storedFilename, currentUser.id);

      const publicUrl = `/api/uploads/files/${safeYear}/${rawSlot}/${storedFilename}`;
      const mimeType = MIME_BY_EXTENSION[ext] || fileEntry.type || 'application/octet-stream';

      return {
        success: true,
        message: `อัปโหลด${rule.labelTh}สำเร็จ`,
        data: {
          url: publicUrl,
          slot: rawSlot,
          year: safeYear,
          originalName,
          storedFilename,
          size: partStat.size,
          mimeType,
        },
      };
    }

    // Single-shot upload: validate magic bytes before writing to disk
    const headerBytes = await readBlobHeader(fileEntry, 16);
    if (!matchesMagicBytes(ext, headerBytes)) {
      set.status = 400;
      return {
        success: false,
        message: `เนื้อหาไฟล์ไม่ตรงกับชนิดไฟล์ที่ระบุ (${ext})`,
      };
    }

    const safeStem = sanitizeBaseName(originalName);
    const uniqueSuffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const storedFilename = `${uniqueSuffix}-${safeStem}${ext}`;
    const fullDiskPath = path.join(targetDir, storedFilename);

    await Bun.write(fullDiskPath, fileEntry);
    await writeUploadMetadata(safeYear, rawSlot, storedFilename, currentUser.id);

    const publicUrl = `/api/uploads/files/${safeYear}/${rawSlot}/${storedFilename}`;
    const mimeType = MIME_BY_EXTENSION[ext] || fileEntry.type || 'application/octet-stream';

    return {
      success: true,
      message: `อัปโหลด${rule.labelTh}สำเร็จ`,
      data: {
        url: publicUrl,
        slot: rawSlot,
        year: safeYear,
        originalName,
        storedFilename,
        size: fileEntry.size,
        mimeType,
      },
    };
  })

  // GET /api/uploads/files/:year/:slot/:filename — Serve uploaded artifact with AuthZ & HTTP Range streaming
  .get('/files/:year/:slot/:filename', async ({ params, request, currentUser, set }) => {
    const { year, slot, filename } = params;

    if (
      !year ||
      !slot ||
      !filename ||
      year.startsWith('.') ||
      slot.startsWith('.') ||
      filename.startsWith('.') ||
      !SAFE_SEGMENT_REGEX.test(year) ||
      !SAFE_SEGMENT_REGEX.test(slot) ||
      !SAFE_SEGMENT_REGEX.test(filename) ||
      year.includes('..') ||
      slot.includes('..') ||
      filename.includes('..')
    ) {
      set.status = 400;
      return {
        success: false,
        message: 'พารามิเตอร์ชื่อไฟล์ไม่ถูกต้อง',
      };
    }

    const resolvedPath = path.resolve(UPLOADS_ROOT, year, slot, filename);
    if (!resolvedPath.startsWith(UPLOADS_ROOT + path.sep)) {
      set.status = 400;
      return {
        success: false,
        message: 'ไม่อนุญาตให้เข้าถึงพาธนอกโฟลเดอร์อัปโหลด',
      };
    }

    const bunFile = Bun.file(resolvedPath);
    const exists = await bunFile.exists();
    if (!exists) {
      set.status = 404;
      return {
        success: false,
        message: 'ไม่พบไฟล์ที่ร้องขอ',
      };
    }

    const fileUrl = `/api/uploads/files/${year}/${slot}/${filename}`;
    const matchingSubmissions = await prisma.submission.findMany({
      where: {
        OR: [
          { proposalPdfUrl: fileUrl },
          { documentUrl: fileUrl },
          { videoUrl: fileUrl },
          { posterUrl: fileUrl },
          { coverImage: fileUrl },
          { image: fileUrl },
          { presentationUrl: fileUrl },
        ],
      },
      select: {
        id: true,
        userId: true,
        status: true,
        categoryId: true,
        competitionYearId: true,
        coverImage: true,
        image: true,
        videoUrl: true,
        competitionYear: {
          select: { status: true },
        },
      },
    });

    const isPublicShowcase = matchingSubmissions.some(
      (sub) =>
        sub.status === SubmissionStatus.AWARDED &&
        sub.competitionYear?.status === CompetitionStatus.COMPLETED &&
        (sub.coverImage === fileUrl || sub.image === fileUrl || sub.videoUrl === fileUrl)
    );

    if (!isPublicShowcase) {
      if (!currentUser || !currentUser.id) {
        set.status = 401;
        return {
          success: false,
          message: 'กรุณาเข้าสู่ระบบก่อนเข้าถึงไฟล์นี้',
        };
      }

      let authorized = currentUser.role === Role.ADMIN;

      if (!authorized && matchingSubmissions.length > 0) {
        authorized = matchingSubmissions.some((sub) => sub.userId === currentUser.id);

        if (!authorized && currentUser.role === Role.JUDGE) {
          const assignment = await prisma.judgeCategoryAssignment.findFirst({
            where: {
              judgeId: currentUser.id,
              OR: matchingSubmissions.map((sub) => ({
                competitionYearId: sub.competitionYearId,
                categoryId: sub.categoryId,
              })),
            },
            select: { id: true },
          });
          authorized = Boolean(assignment);
        }
      } else if (!authorized && matchingSubmissions.length === 0) {
        const meta = await readUploadMetadata(year, slot, filename);
        authorized = Boolean(meta && meta.ownerId === currentUser.id);
      }

      if (!authorized) {
        set.status = 403;
        return {
          success: false,
          message: 'คุณไม่มีสิทธิ์เข้าถึงไฟล์นี้',
        };
      }
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType = MIME_BY_EXTENSION[ext] || bunFile.type || 'application/octet-stream';
    const totalSize = bunFile.size;
    const rangeHeader = request.headers.get('range');

    const baseHeaders: Record<string, string> = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': isPublicShowcase ? 'public, max-age=3600' : 'private, no-store',
    };

    if (SANDBOX_ATTACHMENT_EXTS.has(ext)) {
      baseHeaders['Content-Security-Policy'] = 'sandbox';
      baseHeaders['Content-Disposition'] = `attachment; filename="${filename}"`;
    }

    if (rangeHeader) {
      const rangeMatch = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!rangeMatch || totalSize <= 0) {
        return new Response(null, {
          status: 416,
          headers: {
            'Content-Range': `bytes */${totalSize}`,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      const [, startStr, endStr] = rangeMatch;
      if (!startStr && !endStr) {
        return new Response(null, {
          status: 416,
          headers: {
            'Content-Range': `bytes */${totalSize}`,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      let start: number;
      let end: number;
      if (!startStr && endStr) {
        const suffixLen = Number.parseInt(endStr, 10);
        if (!Number.isInteger(suffixLen) || suffixLen <= 0) {
          return new Response(null, {
            status: 416,
            headers: {
              'Content-Range': `bytes */${totalSize}`,
              'X-Content-Type-Options': 'nosniff',
            },
          });
        }
        start = Math.max(0, totalSize - suffixLen);
        end = totalSize - 1;
      } else {
        start = Number.parseInt(startStr!, 10);
        end = endStr ? Number.parseInt(endStr, 10) : totalSize - 1;
      }

      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end >= totalSize ||
        start > end
      ) {
        return new Response(null, {
          status: 416,
          headers: {
            'Content-Range': `bytes */${totalSize}`,
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }

      const chunkSize = end - start + 1;
      const sliced = bunFile.slice(start, end + 1);
      return new Response(sliced, {
        status: 206,
        headers: {
          ...baseHeaders,
          'Content-Length': String(chunkSize),
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        },
      });
    }

    return new Response(bunFile, {
      status: 200,
      headers: {
        ...baseHeaders,
        'Content-Length': String(totalSize),
      },
    });
  });
