import { describe, expect, test } from 'bun:test';
import * as dossierUtils from '../src/modules/submissions/dossier-utils';
import { validateArtifactUrl } from '../src/lib/url-validator';

describe('dossier-utils (2570 screening, PII encryption & PDPA helpers)', () => {
  test('exports MAX_TEAM_MEMBERS = 5', () => {
    expect((dossierUtils as any).MAX_TEAM_MEMBERS).toBe(5);
  });

  test('normalizeMemberStatus accepts canonical codes, Thai labels, empty string, and rejects invalid values', () => {
    const normalizeMemberStatus = (dossierUtils as any).normalizeMemberStatus;
    expect(typeof normalizeMemberStatus).toBe('function');

    expect(normalizeMemberStatus('FACULTY')).toEqual({ valid: true, value: 'FACULTY' });
    expect(normalizeMemberStatus('STUDENT')).toEqual({ valid: true, value: 'STUDENT' });
    expect(normalizeMemberStatus('GENERAL')).toEqual({ valid: true, value: 'GENERAL' });
    expect(normalizeMemberStatus('อาจารย์')).toEqual({ valid: true, value: 'FACULTY' });
    expect(normalizeMemberStatus('นักเรียน/นักศึกษา')).toEqual({ valid: true, value: 'STUDENT' });
    expect(normalizeMemberStatus('บุคคลทั่วไป')).toEqual({ valid: true, value: 'GENERAL' });
    expect(normalizeMemberStatus('')).toEqual({ valid: true, value: '' });
    expect(normalizeMemberStatus(undefined)).toEqual({ valid: true, value: '' });

    const invalid = normalizeMemberStatus('ALIEN');
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toBeTruthy();
  });

  test('normalizeMembersInput preserves memberStatus and normalizes Thai labels', () => {
    const members = dossierUtils.normalizeMembersInput(
      [
        { fullName: 'นาย ก', role: 'หัวหน้าทีม', memberStatus: 'นักเรียน/นักศึกษา' },
        { fullName: 'อ. ข', role: 'สมาชิก', memberStatus: 'FACULTY', idCard: '1100100234567' },
      ],
      'Fallback'
    );
    expect(members.length).toBe(2);
    expect((members[0] as any).memberStatus).toBe('STUDENT');
    expect((members[1] as any).memberStatus).toBe('FACULTY');
    expect(members[1]?.idCard).toBe('1100100234567');
  });

  test('validateAndNormalizeScreeningInput rejects invalid enum values', () => {
    const validate = (dossierUtils as any).validateAndNormalizeScreeningInput;
    expect(typeof validate).toBe('function');

    expect(validate({ developmentStatus: 'UNKNOWN' }, false).valid).toBe(false);
    expect(validate({ priorAwardStatus: 'MAYBE' }, false).valid).toBe(false);
    expect(validate({ prototypeStage: 'BAD' }, false).valid).toBe(false);
    expect(validate({ targetUsers: ['BAD'] }, false).valid).toBe(false);
    expect(validate({ targetUsers: 'NOT_AN_ARRAY' }, false).valid).toBe(false);
    expect(validate({ ipStatus: 'BAD' }, false).valid).toBe(false);
    expect(validate({ ipStatus: 'PENDING', ipType: 'BAD' }, false).valid).toBe(false);
  });

  test('validateAndNormalizeScreeningInput enforces conditional required details when !isDraft and allows incomplete on draft', () => {
    const validate = (dossierUtils as any).validateAndNormalizeScreeningInput;

    expect(validate({ developmentStatus: 'EXTENDED', developmentNote: '   ' }, false).valid).toBe(false);
    expect(validate({ developmentStatus: 'EXTENDED', developmentNote: '   ' }, true).valid).toBe(true);
    expect(
      validate({ developmentStatus: 'EXTENDED', developmentNote: 'เพิ่มระบบแจ้งเตือน' }, false).valid
    ).toBe(true);

    expect(validate({ priorAwardStatus: 'AWARDED', priorAwardDetail: '' }, false).valid).toBe(false);
    expect(validate({ priorAwardStatus: 'AWARDED', priorAwardDetail: '' }, true).valid).toBe(true);
    expect(
      validate({ priorAwardStatus: 'AWARDED', priorAwardDetail: 'รางวัลชมเชย มจพ. 2568' }, false).valid
    ).toBe(true);

    expect(validate({ ipStatus: 'PENDING', ipType: '' }, false).valid).toBe(false);
    expect(validate({ ipStatus: 'REGISTERED', ipType: '' }, false).valid).toBe(false);
    expect(validate({ ipStatus: 'PENDING', ipType: '' }, true).valid).toBe(true);
    expect(validate({ ipStatus: 'PENDING', ipType: 'PETTY_PATENT' }, false).valid).toBe(true);
  });

  test('validateAndNormalizeScreeningInput clears stale dependent fields and deduplicates targetUsers', () => {
    const validate = (dossierUtils as any).validateAndNormalizeScreeningInput;

    const result = validate(
      {
        developmentStatus: 'NEW',
        developmentNote: 'ค้างจากตอนเลือก EXTENDED',
        priorAwardStatus: 'NONE',
        priorAwardDetail: 'รางวัลเก่าที่ต้องถูกล้าง',
        prototypeStage: 'FIELD_TESTED',
        targetUsers: ['GOVERNMENT', 'GOVERNMENT', 'COMMUNITY_SOCIAL'],
        targetUsersOther: 'ต้องถูกล้างเพราะไม่ได้เลือก EDUCATION_OTHER',
        ipStatus: 'NONE',
        ipType: 'PATENT',
        ipApplicationNo: '123456',
        ipFilingDate: '2569-01-15',
      },
      false
    );

    expect(result.valid).toBe(true);
    expect(result.data).toEqual({
      developmentStatus: 'NEW',
      developmentNote: '',
      priorAwardStatus: 'NONE',
      priorAwardDetail: '',
      prototypeStage: 'FIELD_TESTED',
      targetUsers: ['GOVERNMENT', 'COMMUNITY_SOCIAL'],
      targetUsersOther: '',
      ipStatus: 'NONE',
      ipType: '',
      ipApplicationNo: '',
      ipFilingDate: '',
    });

    const withOther = validate(
      {
        targetUsers: ['EDUCATION_OTHER', 'GOVERNMENT', 'EDUCATION_OTHER'],
        targetUsersOther: 'สถาบันอาชีวศึกษา',
      },
      false
    );
    expect(withOther.valid).toBe(true);
    expect(withOther.data.targetUsers).toEqual(['EDUCATION_OTHER', 'GOVERNMENT']);
    expect(withOther.data.targetUsersOther).toBe('สถาบันอาชีวศึกษา');
  });

  test('encryptPii and decryptPii encrypt at rest with AES-256-GCM and support legacy plaintext fallback', () => {
    expect(dossierUtils.encryptPii('')).toBe('');
    expect(dossierUtils.decryptPii('')).toBe('');
    expect(dossierUtils.decryptPii('1-1001-00234-56-7')).toBe('1-1001-00234-56-7');

    const enc1 = dossierUtils.encryptPii('1100100234567');
    const enc2 = dossierUtils.encryptPii('1100100234567');
    expect(enc1).toStartWith('enc:v1:');
    expect(enc2).toStartWith('enc:v1:');
    expect(enc1).not.toBe(enc2); // unique random IV per call
    expect(dossierUtils.encryptPii(enc1)).toBe(enc1); // idempotent
    expect(dossierUtils.decryptPii(enc1)).toBe('1100100234567');
    expect(dossierUtils.decryptPii('enc:v1:invalid:tag:ct')).toBe('');
  });

  test('validateArtifactUrl enforces https or safe single-slash paths and blocks dangerous schemes (F-11)', () => {
    expect(validateArtifactUrl('')).toEqual({ valid: true, normalized: '' });
    expect(validateArtifactUrl('/api/uploads/files/2570/proposal/doc.pdf').valid).toBe(true);
    expect(validateArtifactUrl('/photo_candidates/robotics_engineer.jpg').valid).toBe(true);
    expect(validateArtifactUrl('https://drive.google.com/file/d/123/view').valid).toBe(true);

    for (const bad of [
      'http://example.com/video.mp4',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      '//evil.example.com/payload.js',
      '/api/uploads/../secret.txt',
      '/api/uploads//double.pdf',
      'https://example.com/has\ncontrol',
      'https://example.com/has space',
    ]) {
      expect(validateArtifactUrl(bad).valid).toBe(false);
    }
  });

  test('formatDossierResponse redacts PII, abstracts, IP details, and private artifacts for public while exposing for owner/admin (F-03, F-12)', () => {
    const encryptedId = dossierUtils.encryptPii('1100100234567');
    const baseFound = {
      id: 'sub-1',
      userId: 'user-1',
      trackingCode: 'KMUTNB-2570-ABCD2345',
      titleTh: 'นวัตกรรมทดสอบ',
      titleEn: 'Test Innovation',
      teamName: 'ทีมทดสอบ',
      affiliation: 'คณะวิศวกรรมศาสตร์',
      advisorName: 'ผศ.ดร. ทดสอบ ที่ปรึกษา',
      advisorAffiliation: 'คณะวิศวกรรมศาสตร์ มจพ.',
      advisorPhone: '081-234-5678',
      advisorEmail: 'advisor@kmutnb.ac.th',
      abstractTh: 'สรุปผลงานลับ',
      abstractEn: 'Secret abstract',
      proposalPdfUrl: '/api/uploads/files/2570/proposal/secret.pdf',
      posterUrl: '/api/uploads/files/2570/poster/poster.pdf',
      presentationUrl: '/api/uploads/files/2570/presentation/slides.pdf',
      coverImage: '/api/uploads/files/2570/image/cover.jpg',
      videoUrl: 'https://youtu.be/abc123',
      status: 'SUBMITTED',
      feedback: 'ความเห็นภายในกรรมการ',
      developmentStatus: 'EXTENDED',
      developmentNote: 'พัฒนาต่อยอดจากรุ่นแรก',
      priorAwardStatus: 'NONE',
      priorAwardDetail: 'รายละเอียดรางวัลเดิม',
      prototypeStage: 'READY_COMMERCIAL',
      targetUsers: ['PRIVATE_INDUSTRY', 'EDUCATION_OTHER'],
      targetUsersOther: 'วิทยาลัยเทคนิค',
      ipStatus: 'REGISTERED',
      ipType: 'PETTY_PATENT',
      ipApplicationNo: '2503000123',
      ipFilingDate: '12/05/2569',
      hasPrototypeConfirmed: true,
      ipOriginalityConfirmed: true,
      publicationConsentConfirmed: true,
      declarationsConfirmedAt: new Date('2026-12-15T03:00:00.000Z'),
      category: { code: 'engineering_ai', nameTh: 'วิศวกรรม', nameEn: 'Engineering' },
      educationLevel: { code: 'below_higher', nameTh: 'ต่ำกว่าอุดมศึกษา' },
      competitionYear: { year: 2570, status: 'OPEN_FOR_SUBMISSION', royalTrophyPublished: false },
      primaryCoordName: 'หัวหน้าทีม ทดสอบ',
      primaryCoordIdCard: encryptedId,
      primaryCoordPhone: '089-000-1111',
      primaryCoordEmail: 'coord@kmutnb.ac.th',
      members: [
        { orderIndex: 1, fullName: 'คนที่ 1', role: 'หัวหน้าทีม', memberStatus: 'STUDENT', idCard: encryptedId },
        { orderIndex: 2, fullName: 'คนที่ 2', role: 'สมาชิก', memberStatus: 'STUDENT', idCard: '' },
      ],
    };

    const publicRes: any = dossierUtils.formatDossierResponse(baseFound, false);
    expect(publicRes.advisorName).toBe('');
    expect(publicRes.advisorAffiliation).toBe('');
    expect(publicRes.advisorPhone).toBe('');
    expect(publicRes.advisorEmail).toBe('');
    expect(publicRes.advisor).toEqual({ name: '', affiliation: '', phone: '', email: '' });
    expect(publicRes.members).toEqual([]);
    expect(publicRes.memberDetails).toEqual([]);
    expect(publicRes.teamSizeWarning).toBe(false);
    expect(publicRes.abstractTh).toBe('');
    expect(publicRes.abstractEn).toBe('');
    expect(publicRes.feedback).toBe('');
    expect(publicRes.primaryCoordinator).toEqual({ name: '', idCard: '', phone: '', email: '' });
    expect(publicRes.secondaryCoordinator).toEqual({ name: '', idCard: '', phone: '', email: '' });
    expect(publicRes.screening).toEqual({
      developmentStatus: 'EXTENDED',
      developmentNote: '',
      priorAwardStatus: 'NONE',
      priorAwardDetail: '',
      prototypeStage: 'READY_COMMERCIAL',
      targetUsers: ['PRIVATE_INDUSTRY', 'EDUCATION_OTHER'],
      targetUsersOther: '',
      ipStatus: '',
      ipType: '',
      ipApplicationNo: '',
      ipFilingDate: '',
    });
    expect(publicRes.artifacts).toEqual({
      proposalPdfUrl: '',
      videoUrl: '',
      posterUrl: '',
      imageUrl: '',
      presentationUrl: '',
    });

    // Public showcase for AWARDED + COMPLETED exposes coverImage and videoUrl only
    const awardedPublicRes: any = dossierUtils.formatDossierResponse(
      {
        ...baseFound,
        status: 'AWARDED',
        competitionYear: { year: 2569, status: 'COMPLETED', royalTrophyPublished: true },
      },
      false
    );
    expect(awardedPublicRes.artifacts.imageUrl).toBe('/api/uploads/files/2570/image/cover.jpg');
    expect(awardedPublicRes.artifacts.videoUrl).toBe('https://youtu.be/abc123');
    expect(awardedPublicRes.artifacts.proposalPdfUrl).toBe('');
    expect(awardedPublicRes.artifacts.posterUrl).toBe('');
    expect(awardedPublicRes.artifacts.presentationUrl).toBe('');
    expect(awardedPublicRes.members).toEqual([]);

    const ownerRes: any = dossierUtils.formatDossierResponse(baseFound, true);
    expect(ownerRes.advisorPhone).toBe('081-234-5678');
    expect(ownerRes.advisorEmail).toBe('advisor@kmutnb.ac.th');
    expect(ownerRes.primaryCoordinator.idCard).toBe('1100100234567');
    expect(ownerRes.memberDetails[0].idCard).toBe('1100100234567');
    expect(ownerRes.teamSizeWarning).toBe(true);
    expect(ownerRes.artifacts.proposalPdfUrl).toBe('/api/uploads/files/2570/proposal/secret.pdf');

    // teamSizeWarning false for 1, 3, 4, 5 members
    for (const count of [1, 3, 4, 5]) {
      const members = Array.from({ length: count }, (_, idx) => ({
        orderIndex: idx + 1,
        fullName: `สมาชิก ${idx + 1}`,
        role: idx === 0 ? 'หัวหน้าทีม' : 'สมาชิก',
        memberStatus: 'STUDENT',
        idCard: '',
      }));
      const res: any = dossierUtils.formatDossierResponse({ ...baseFound, members }, true);
      expect(res.teamSizeWarning).toBe(false);
    }
  });
});
