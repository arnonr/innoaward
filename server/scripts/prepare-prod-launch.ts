import { PrismaClient } from '@prisma/client';

const STUB_2570_ANNOUNCEMENT = '/docs/KMUTNB_Innovation_Awards_2027_Announcement.pdf';
const REAL_2570_GUIDELINES = '/docs/KMUTNB_Innovation_Awards_2027_Guidelines.pdf';
const STUB_2569_WINNERS = '/docs/KMUTNB_Innovation_Awards_2026_Winners.pdf';

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient();

  try {
    console.log(`=== KMUTNB Innovation Awards 2027 Launch Audit (${apply ? 'APPLY' : 'DRY-RUN'}) ===`);

    const stub2570Anns = await prisma.announcement.findMany({
      where: { pdfUrl: STUB_2570_ANNOUNCEMENT },
      select: { id: true, title: true },
    });
    const stub2569Anns = await prisma.announcement.findMany({
      where: { pdfUrl: STUB_2569_WINNERS },
      select: { id: true, title: true },
    });

    const stubProposals = await prisma.submission.count({
      where: { proposalPdfUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
    });
    const stubDocuments = await prisma.submission.count({
      where: { documentUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
    });
    const stubPresentations = await prisma.submission.count({
      where: { presentationUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
    });

    console.log('Stub PDF References Found:');
    console.log(`  - Announcement (2570 Announcement.pdf -> Guidelines.pdf): ${stub2570Anns.length}`);
    console.log(`  - Announcement (2569 Winners.pdf -> ""): ${stub2569Anns.length}`);
    console.log(`  - Submission.proposalPdfUrl (stub -> ""): ${stubProposals}`);
    console.log(`  - Submission.documentUrl (stub -> ""): ${stubDocuments}`);
    console.log(`  - Submission.presentationUrl (stub -> ""): ${stubPresentations}`);

    if (apply) {
      const updated2570Anns = await prisma.announcement.updateMany({
        where: { pdfUrl: STUB_2570_ANNOUNCEMENT },
        data: { pdfUrl: REAL_2570_GUIDELINES },
      });
      const updated2569Anns = await prisma.announcement.updateMany({
        where: { pdfUrl: STUB_2569_WINNERS },
        data: { pdfUrl: '' },
      });
      const updatedProposals = await prisma.submission.updateMany({
        where: { proposalPdfUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
        data: { proposalPdfUrl: '' },
      });
      const updatedDocuments = await prisma.submission.updateMany({
        where: { documentUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
        data: { documentUrl: '' },
      });
      const updatedPresentations = await prisma.submission.updateMany({
        where: { presentationUrl: { in: [STUB_2570_ANNOUNCEMENT, STUB_2569_WINNERS] } },
        data: { presentationUrl: '' },
      });

      console.log('Applied Stub Link Updates:');
      console.log(`  - Updated 2570 Announcements: ${updated2570Anns.count}`);
      console.log(`  - Updated 2569 Announcements: ${updated2569Anns.count}`);
      console.log(
        `  - Cleared Submission stub URLs: proposal=${updatedProposals.count}, document=${updatedDocuments.count}, presentation=${updatedPresentations.count}`
      );
    }

    const year2570 = await prisma.competitionYear.findUnique({
      where: { year: 2570 },
      include: {
        categories: { where: { isActive: true }, select: { id: true } },
        levels: { where: { isActive: true }, select: { id: true } },
        _count: { select: { submissions: true } },
      },
    });

    const seededDemoEmails = ['admin@kmutnb.ac.th', 'judge@kmutnb.ac.th', 'contestant@kmutnb.ac.th'];
    const foundDemoUsers = await prisma.user.findMany({
      where: { email: { in: seededDemoEmails } },
      select: { email: true, role: true },
    });
    const testAccountCount = await prisma.user.count({
      where: {
        OR: [
          { email: { startsWith: 'test-' } },
          { email: { startsWith: 'qa-' } },
          { email: { endsWith: '@example.com' } },
        ],
      },
    });

    console.log('\nCompetition Year 2570 Status:');
    if (year2570) {
      console.log(`  - status=${year2570.status}, isCurrent=${year2570.isCurrent}, royalTrophyPublished=${year2570.royalTrophyPublished}`);
      console.log(`  - submissionStart=${year2570.submissionStart?.toISOString() ?? 'null'}`);
      console.log(`  - submissionEnd=${year2570.submissionEnd?.toISOString() ?? 'null'}`);
      console.log(`  - activeCategories=${year2570.categories.length}, activeLevels=${year2570.levels.length}, submissions2570=${year2570._count.submissions}`);
    } else {
      console.log('  - WARNING: CompetitionYear 2570 not found!');
    }

    console.log('\nAccount Hygiene Report (read-only):');
    console.log(`  - Default seeded accounts present: ${foundDemoUsers.map((u) => `${u.email}(${u.role})`).join(', ') || 'none'}`);
    console.log(`  - Synthetic test/qa/@example.com accounts: ${testAccountCount}`);

    if (!apply) {
      const pendingUpdates =
        stub2570Anns.length + stub2569Anns.length + stubProposals + stubDocuments + stubPresentations;
      console.log(
        pendingUpdates > 0
          ? `\nDry-run complete: ${pendingUpdates} stub link field(s) can be cleaned with "bun run launch:apply".`
          : '\nDry-run complete: 0 stub link fields need updating.'
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Launch audit failed:', err);
  process.exit(1);
});
