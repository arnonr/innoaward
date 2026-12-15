import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  CategoryCriteriaTree,
  CriteriaLeafNode,
  CriteriaSectionNode,
  EvalRoundKey,
} from '../judging/criteria-tree-utils';

interface RawSeedSection {
  code: string;
  title: string;
  weight: number;
  isLeaf: boolean;
  sortOrder: number;
}

interface RawSeedLeaf {
  code: string;
  parentCode: string;
  title: string;
  evidenceGuide?: string;
  isLeaf: boolean;
  sortOrder: number;
  roundWeights: Record<EvalRoundKey, number>;
  rubricGuide: Record<'0' | '1' | '2' | '3' | '4' | '5', string>;
}

interface RawSeedCategory {
  code: string;
  nameTh: string;
  nameEn: string;
  sections: RawSeedSection[];
  leaves: RawSeedLeaf[];
}

export interface RoundMetadata2570 {
  nameTh: string;
  advancementRule: string;
  resetScore: boolean;
}

interface RawEasSeedFile {
  year: number;
  model: 'EAS_LEAF_WEIGHTING_V1';
  scale: {
    min: 0;
    max: 5;
    labels: Array<{ score: number; labelTh: string }>;
  };
  rounds: Record<EvalRoundKey, RoundMetadata2570>;
  categories: RawSeedCategory[];
}

const seedPath = resolve(import.meta.dir, '../../../../docs/criteria-2570-eas-seed.json');
const parsedSeed = JSON.parse(readFileSync(seedPath, 'utf8')) as RawEasSeedFile;

export const ROUNDS_2570_META: Record<EvalRoundKey, RoundMetadata2570> = parsedSeed.rounds;

export const SCALE_2570_LABELS: Array<{ score: number; labelTh: string }> =
  parsedSeed.scale.labels;

function buildCategoryTreeFromSeed(rawCat: RawSeedCategory): CategoryCriteriaTree {
  const sections: CriteriaSectionNode[] = rawCat.sections
    .map((sec) => ({
      id: `sec_${sec.code}`,
      code: sec.code,
      title: sec.title,
      isLeaf: false as const,
      weight: 0 as const,
      sortOrder: sec.sortOrder,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const leaves: CriteriaLeafNode[] = rawCat.leaves
    .map((leaf) => ({
      id: leaf.code,
      code: leaf.code,
      parentCode: leaf.parentCode,
      title: leaf.title,
      ...(leaf.evidenceGuide ? { evidenceGuide: leaf.evidenceGuide } : {}),
      isLeaf: true as const,
      sortOrder: leaf.sortOrder,
      roundWeights: {
        ROUND_1: leaf.roundWeights.ROUND_1,
        ROUND_2: leaf.roundWeights.ROUND_2,
        ROUND_3: leaf.roundWeights.ROUND_3,
      },
      rubricGuide: {
        '0': leaf.rubricGuide['0'],
        '1': leaf.rubricGuide['1'],
        '2': leaf.rubricGuide['2'],
        '3': leaf.rubricGuide['3'],
        '4': leaf.rubricGuide['4'],
        '5': leaf.rubricGuide['5'],
      },
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    version: 'EAS_LEAF_WEIGHTING_V1',
    scaleMin: 0,
    scaleMax: 5,
    sections,
    leaves,
  };
}

export const CRITERIA_2570_DEFAULT_TREES: Record<string, CategoryCriteriaTree> =
  Object.fromEntries(
    parsedSeed.categories.map((cat) => [cat.code, buildCategoryTreeFromSeed(cat)])
  );

export function getDefaultCriteriaTree2570(
  categoryCode: string
): CategoryCriteriaTree | undefined {
  const tree = CRITERIA_2570_DEFAULT_TREES[categoryCode];
  if (!tree) return undefined;
  return structuredClone(tree);
}

export function getRoundRuleTh(round: EvalRoundKey): string {
  const meta = ROUNDS_2570_META[round];
  if (!meta) return '';
  return `${meta.nameTh}: ${meta.advancementRule}`;
}
