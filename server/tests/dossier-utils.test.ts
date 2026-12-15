import { describe, expect, test } from 'bun:test';
import * as dossierUtils from '../src/modules/submissions/dossier-utils';

describe('dossier-utils (2570 screening & PDPA helpers)', () => {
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
    expect(members[1].idCard).toBe('1100100234567');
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

  test('formatDossierResponse masks advisorPhone and advisorEmail for public, exposes for owner/admin, sets teamSizeWarning iff 2 members', () => {
    const baseFound = {
      id: 'sub-1',
      userId: 'user-1',
      trackingCode: 'KMUTNB-2570-0001',
      titleTh: 'นวัตกรรมทดสอบ',
      titleEn: 'Test Innovation',
      teamName: 'ทีมทดสอบ',
      affiliation: 'คณะวิศวกรรมศาสตร์',
      advisorName: 'ผศ.ดร. ทดสอบ ที่ปรึกษา',
      advisorAffiliation: 'คณะวิศวกรรมศาสตร์ มจพ.',
      advisorPhone: '081-234-5678',
      advisorEmail: 'advisor@kmutnb.ac.th',
      abstractTh: 'สรุปผลงาน',
      status: 'SUBMITTED',
      developmentStatus: 'EXTENDED',
      developmentNote: 'พัฒนาต่อยอดจากรุ่นแรก',
      priorAwardStatus: 'NONE',
      priorAwardDetail: '',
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
      competitionYear: { year: 2570, royalTrophyPublished: false },
      members: [
        { orderIndex: 1, fullName: 'คนที่ 1', role: 'หัวหน้าทีม', memberStatus: 'STUDENT', idCard: '1100100234567' },
        { orderIndex: 2, fullName: 'คนที่ 2', role: 'สมาชิก', memberStatus: 'STUDENT', idCard: '' },
      ],
    };

    const publicRes: any = dossierUtils.formatDossierResponse(baseFound, false);
    expect(publicRes.advisorName).toBe('ผศ.ดร. ทดสอบ ที่ปรึกษา');
    expect(publicRes.advisorAffiliation).toBe('คณะวิศวกรรมศาสตร์ มจพ.');
    expect(publicRes.advisorPhone).toBe('081-XXX-5678');
    expect(publicRes.advisorEmail).toBe('a***@kmutnb.ac.th');
    expect(publicRes.advisor).toEqual({
      name: 'ผศ.ดร. ทดสอบ ที่ปรึกษา',
      affiliation: 'คณะวิศวกรรมศาสตร์ มจพ.',
      phone: '081-XXX-5678',
      email: 'a***@kmutnb.ac.th',
    });
    expect(publicRes.memberDetails[0].memberStatus).toBe('STUDENT');
    expect(publicRes.memberDetails[0].idCard).toBe('1-1001-XXXXX-XX-X');
    expect(publicRes.teamSizeWarning).toBe(true);
    expect(publicRes.screening).toEqual({
      developmentStatus: 'EXTENDED',
      developmentNote: 'พัฒนาต่อยอดจากรุ่นแรก',
      priorAwardStatus: 'NONE',
      priorAwardDetail: '',
      prototypeStage: 'READY_COMMERCIAL',
      targetUsers: ['PRIVATE_INDUSTRY', 'EDUCATION_OTHER'],
      targetUsersOther: 'วิทยาลัยเทคนิค',
      ipStatus: 'REGISTERED',
      ipType: 'PETTY_PATENT',
      ipApplicationNo: '2503000123',
      ipFilingDate: '12/05/2569',
    });
    expect(publicRes.developmentStatus).toBe('EXTENDED');
    expect(publicRes.ipType).toBe('PETTY_PATENT');
    expect(publicRes.declarations).toEqual({
      hasPrototypeConfirmed: true,
      ipOriginalityConfirmed: true,
      publicationConsentConfirmed: true,
      confirmedAt: baseFound.declarationsConfirmedAt,
    });
    expect(publicRes.ipOriginalityConfirmed).toBe(true);

    const ownerRes: any = dossierUtils.formatDossierResponse(baseFound, true);
    expect(ownerRes.advisorPhone).toBe('081-234-5678');
    expect(ownerRes.advisorEmail).toBe('advisor@kmutnb.ac.th');
    expect(ownerRes.advisor.phone).toBe('081-234-5678');
    expect(ownerRes.advisor.email).toBe('advisor@kmutnb.ac.th');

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
