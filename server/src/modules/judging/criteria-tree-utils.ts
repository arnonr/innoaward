export type EvalRoundKey = 'ROUND_1' | 'ROUND_2' | 'ROUND_3';

export const EVAL_ROUNDS: EvalRoundKey[] = ['ROUND_1', 'ROUND_2', 'ROUND_3'];

export interface CriteriaSectionNode {
  id: string;
  code: string;
  title: string;
  isLeaf: false;
  weight: 0;
  sortOrder: number;
}

export interface CriteriaLeafNode {
  id: string;
  code: string;
  parentCode: string;
  title: string;
  evidenceGuide?: string;
  isLeaf: true;
  sortOrder: number;
  roundWeights: Record<EvalRoundKey, number>;
  rubricGuide: Record<'0' | '1' | '2' | '3' | '4' | '5', string>;
}

export interface CategoryCriteriaTree {
  version: 'EAS_LEAF_WEIGHTING_V1';
  scaleMin: 0;
  scaleMax: 5;
  sections: CriteriaSectionNode[];
  leaves: CriteriaLeafNode[];
}

export interface AggregateMetrics {
  mean: number | null;
  sd: number | null;
  trimmedMean: number | null;
  minScore: number | null;
  maxScore: number | null;
  count: number;
}

const RUBRIC_SCORE_KEYS = ['0', '1', '2', '3', '4', '5'] as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function validateCriteriaTreeInput(raw: unknown): {
  valid: boolean;
  message?: string;
  tree?: CategoryCriteriaTree;
} {
  if (!isPlainObject(raw)) {
    return { valid: false, message: 'ข้อมูลโครงสร้างเกณฑ์การให้คะแนนไม่ถูกต้อง' };
  }

  if (raw.version !== undefined && raw.version !== 'EAS_LEAF_WEIGHTING_V1') {
    return {
      valid: false,
      message: 'เวอร์ชันของโครงสร้างเกณฑ์ต้องเป็น EAS_LEAF_WEIGHTING_V1',
    };
  }

  if (raw.scaleMin !== undefined && raw.scaleMin !== 0) {
    return { valid: false, message: 'ระดับคะแนนต่ำสุด (scaleMin) ต้องเท่ากับ 0' };
  }

  if (raw.scaleMax !== undefined && raw.scaleMax !== 5) {
    return { valid: false, message: 'ระดับคะแนนสูงสุด (scaleMax) ต้องเท่ากับ 5' };
  }

  if (!Array.isArray(raw.sections) || raw.sections.length === 0) {
    return { valid: false, message: 'กรุณาระบุหัวข้อหลัก (sections) อย่างน้อย 1 หัวข้อ' };
  }

  if (!Array.isArray(raw.leaves) || raw.leaves.length === 0) {
    return { valid: false, message: 'กรุณาระบุเกณฑ์ย่อย (leaves) อย่างน้อย 1 ข้อ' };
  }

  const sections: CriteriaSectionNode[] = [];
  const sectionCodes = new Set<string>();

  for (let i = 0; i < raw.sections.length; i++) {
    const item = raw.sections[i];
    if (!isPlainObject(item)) {
      return { valid: false, message: `ข้อมูลหัวข้อหลักลำดับที่ ${i + 1} ไม่ถูกต้อง` };
    }

    if (item.isLeaf !== false) {
      return {
        valid: false,
        message: `หัวข้อหลักลำดับที่ ${i + 1} ต้องมีค่า isLeaf เป็น false`,
      };
    }

    const weightNum = Number(item.weight ?? 0);
    if (!Number.isFinite(weightNum) || weightNum !== 0) {
      return {
        valid: false,
        message: `หัวข้อหลักลำดับที่ ${i + 1} ต้องมีค่าน้ำหนัก (weight) เป็น 0 (น้ำหนักอยู่ที่เกณฑ์ย่อยเท่านั้น)`,
      };
    }

    const code = String(item.code ?? '').trim();
    const title = String(item.title ?? '').trim();
    if (!code) {
      return { valid: false, message: `กรุณาระบุรหัสหัวข้อหลักลำดับที่ ${i + 1}` };
    }
    if (!title) {
      return { valid: false, message: `กรุณาระบุชื่อหัวข้อหลัก "${code}"` };
    }
    if (sectionCodes.has(code)) {
      return { valid: false, message: `รหัสหัวข้อหลัก "${code}" ซ้ำกัน` };
    }
    sectionCodes.add(code);

    const sortOrder =
      item.sortOrder !== undefined ? Number(item.sortOrder) : i + 1;
    if (!Number.isFinite(sortOrder)) {
      return { valid: false, message: `ลำดับการแสดงผลของหัวข้อ "${code}" ไม่ถูกต้อง` };
    }

    const id =
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : `sec_${code}`;

    sections.push({
      id,
      code,
      title,
      isLeaf: false,
      weight: 0,
      sortOrder,
    });
  }

  const leaves: CriteriaLeafNode[] = [];
  const leafCodes = new Set<string>();
  const roundSums: Record<EvalRoundKey, number> = {
    ROUND_1: 0,
    ROUND_2: 0,
    ROUND_3: 0,
  };

  for (let i = 0; i < raw.leaves.length; i++) {
    const item = raw.leaves[i];
    if (!isPlainObject(item)) {
      return { valid: false, message: `ข้อมูลเกณฑ์ย่อยลำดับที่ ${i + 1} ไม่ถูกต้อง` };
    }

    if (item.isLeaf !== true) {
      return {
        valid: false,
        message: `เกณฑ์ย่อยลำดับที่ ${i + 1} ต้องมีค่า isLeaf เป็น true`,
      };
    }

    const code = String(item.code ?? '').trim();
    const parentCode = String(item.parentCode ?? '').trim();
    const title = String(item.title ?? '').trim();

    if (!code) {
      return { valid: false, message: `กรุณาระบุรหัสเกณฑ์ย่อยลำดับที่ ${i + 1}` };
    }
    if (leafCodes.has(code)) {
      return { valid: false, message: `รหัสเกณฑ์ย่อย "${code}" ซ้ำกัน` };
    }
    leafCodes.add(code);

    if (!parentCode || !sectionCodes.has(parentCode)) {
      return {
        valid: false,
        message: `เกณฑ์ย่อย "${code}" อ้างอิง parentCode "${parentCode}" ที่ไม่พบในหัวข้อหลัก`,
      };
    }
    if (!title) {
      return { valid: false, message: `กรุณาระบุชื่อเกณฑ์ย่อย "${code}"` };
    }

    const sortOrder =
      item.sortOrder !== undefined ? Number(item.sortOrder) : i + 1;
    if (!Number.isFinite(sortOrder)) {
      return { valid: false, message: `ลำดับการแสดงผลของเกณฑ์ย่อย "${code}" ไม่ถูกต้อง` };
    }

    if (!isPlainObject(item.roundWeights)) {
      return {
        valid: false,
        message: `เกณฑ์ย่อย "${code}" ขาดข้อมูลน้ำหนักคะแนนรายรอบ (roundWeights)`,
      };
    }

    const roundWeights: Record<EvalRoundKey, number> = {
      ROUND_1: 0,
      ROUND_2: 0,
      ROUND_3: 0,
    };

    for (const round of EVAL_ROUNDS) {
      const rawWeight = item.roundWeights[round];
      const weight = Number(rawWeight);
      if (rawWeight === undefined || rawWeight === null || !Number.isFinite(weight) || weight < 0) {
        return {
          valid: false,
          message: `ค่าน้ำหนักของเกณฑ์ "${code}" ในรอบ ${round} ต้องเป็นตัวเลขที่ไม่ติดลบ (>= 0)`,
        };
      }
      const roundedWeight = round2(weight);
      roundWeights[round] = roundedWeight;
      roundSums[round] += roundedWeight;
    }

    if (!isPlainObject(item.rubricGuide)) {
      return {
        valid: false,
        message: `เกณฑ์ย่อย "${code}" ขาดคำอธิบายระดับคะแนน 0–5 (rubricGuide)`,
      };
    }

    const rubricGuide = {} as Record<'0' | '1' | '2' | '3' | '4' | '5', string>;
    for (const scoreKey of RUBRIC_SCORE_KEYS) {
      const desc = String(item.rubricGuide[scoreKey] ?? '').trim();
      if (!desc) {
        return {
          valid: false,
          message: `กรุณาระบุคำอธิบายระดับคะแนน "${scoreKey}" สำหรับเกณฑ์ย่อย "${code}"`,
        };
      }
      rubricGuide[scoreKey] = desc;
    }

    const evidenceGuide =
      typeof item.evidenceGuide === 'string' && item.evidenceGuide.trim().length > 0
        ? item.evidenceGuide.trim()
        : undefined;

    leaves.push({
      id: code,
      code,
      parentCode,
      title,
      ...(evidenceGuide ? { evidenceGuide } : {}),
      isLeaf: true,
      sortOrder,
      roundWeights,
      rubricGuide,
    });
  }

  for (const round of EVAL_ROUNDS) {
    const roundedSum = round2(roundSums[round]);
    if (Math.abs(roundedSum - 100) >= 0.01) {
      return {
        valid: false,
        message: `ผลรวมน้ำหนักเกณฑ์ย่อยในรอบ ${round} ต้องเท่ากับ 100% พอดี (ปัจจุบันรวมได้ ${roundedSum}%)`,
      };
    }
  }

  sections.sort((a, b) => a.sortOrder - b.sortOrder);
  leaves.sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    valid: true,
    tree: {
      version: 'EAS_LEAF_WEIGHTING_V1',
      scaleMin: 0,
      scaleMax: 5,
      sections,
      leaves,
    },
  };
}

export function normalizeCriteriaTree(raw: unknown): CategoryCriteriaTree | null {
  if (!raw) return null;
  const validated = validateCriteriaTreeInput(raw);
  return validated.valid && validated.tree ? validated.tree : null;
}

export function getActiveLeavesForRound(
  tree: CategoryCriteriaTree,
  round: EvalRoundKey
): CriteriaLeafNode[] {
  return tree.leaves
    .filter((leaf) => (leaf.roundWeights[round] ?? 0) > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function computeCriteriaTreeScore(
  scores: Record<string, unknown> | null | undefined,
  tree: CategoryCriteriaTree,
  round: EvalRoundKey
): {
  valid: boolean;
  message?: string;
  weightedTotal?: number;
  normalizedScores?: Record<string, number>;
} {
  if (!isPlainObject(scores)) {
    return { valid: false, message: 'กรุณาระบุคะแนนประเมินให้ครบทุกหัวข้อที่เปิดใช้งานในรอบนี้' };
  }

  const activeLeaves = getActiveLeavesForRound(tree, round);
  if (activeLeaves.length === 0) {
    return { valid: false, message: `ไม่พบเกณฑ์ที่เปิดใช้งานสำหรับรอบ ${round}` };
  }

  const normalizedScores: Record<string, number> = {};
  let total = 0;

  for (const leaf of activeLeaves) {
    const rawCandidate =
      scores[leaf.code] !== undefined ? scores[leaf.code] : scores[leaf.id];
    if (rawCandidate === undefined || rawCandidate === null || rawCandidate === '') {
      return {
        valid: false,
        message: `กรุณาให้คะแนนเกณฑ์ "${leaf.code} ${leaf.title}" (จำนวนเต็ม 0 ถึง 5)`,
      };
    }

    const val = Number(rawCandidate);
    if (!Number.isInteger(val) || val < 0 || val > 5) {
      return {
        valid: false,
        message: `คะแนนของเกณฑ์ "${leaf.code} ${leaf.title}" ต้องเป็นจำนวนเต็มตั้งแต่ 0 ถึง 5`,
      };
    }

    normalizedScores[leaf.code] = val;
    total += (val / 5) * leaf.roundWeights[round];
  }

  return {
    valid: true,
    weightedTotal: round2(total),
    normalizedScores,
  };
}

export function calculateAggregateMetrics(scores: number[]): AggregateMetrics {
  const count = scores.length;
  if (count === 0) {
    return {
      mean: null,
      sd: null,
      trimmedMean: null,
      minScore: null,
      maxScore: null,
      count: 0,
    };
  }

  const sum = scores.reduce((a, b) => a + b, 0);
  const unroundedMean = sum / count;
  const mean = round2(unroundedMean);

  let sd = 0;
  if (count > 1) {
    const squaredDiffs = scores.reduce(
      (acc, val) => acc + Math.pow(val - unroundedMean, 2),
      0
    );
    sd = round2(Math.sqrt(squaredDiffs / (count - 1)));
  }

  let trimmedMean: number | null = null;
  if (count >= 3) {
    const sorted = [...scores].sort((a, b) => a - b);
    sorted.shift();
    sorted.pop();
    const trimmedSum = sorted.reduce((a, b) => a + b, 0);
    trimmedMean = round2(trimmedSum / sorted.length);
  }

  const minScore = round2(Math.min(...scores));
  const maxScore = round2(Math.max(...scores));

  return {
    mean,
    sd,
    trimmedMean,
    minScore,
    maxScore,
    count,
  };
}

export function calculateCompetitionRankings<T extends { score: number }>(
  items: T[]
): (T & { rank: number; isTied: boolean })[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => b.score - a.score);
  const result: (T & { rank: number; isTied: boolean })[] = [];

  let currentRank = 1;
  let previousScore = sorted[0]!.score;

  for (let i = 0; i < sorted.length; i++) {
    const item = sorted[i]!;
    if (item.score < previousScore) {
      currentRank = i + 1;
      previousScore = item.score;
    }
    result.push({
      ...item,
      rank: currentRank,
      isTied: false,
    });
  }

  const rankCounts = new Map<number, number>();
  for (const item of result) {
    rankCounts.set(item.rank, (rankCounts.get(item.rank) || 0) + 1);
  }

  for (const item of result) {
    if ((rankCounts.get(item.rank) || 0) > 1) {
      item.isTied = true;
    }
  }

  return result;
}
