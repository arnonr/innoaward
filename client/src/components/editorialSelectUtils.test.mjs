import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normalizeSelectOption,
  filterSelectOptions,
  matchesMultiDomainFilter,
  matchesMultiValueFilter,
  findOptionByValue,
} from './editorialSelectUtils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_PATH = path.join(__dirname, '../App.jsx');
const EDITORIAL_SELECT_PATH = path.join(__dirname, 'EditorialSelect.jsx');

test('normalizeSelectOption normalizes primitive and object options consistently', () => {
  assert.deepEqual(normalizeSelectOption('หัวหน้าทีม'), {
    value: 'หัวหน้าทีม',
    key: 'หัวหน้าทีม',
    label: 'หัวหน้าทีม',
    description: '',
    badge: '',
    searchText: '',
    disabled: false,
  });

  assert.deepEqual(
    normalizeSelectOption({
      value: 2570,
      label: 'พ.ศ. 2570',
      description: 'ปีปัจจุบัน',
      badge: 'ปีปัจจุบัน',
      searchText: '2570 2027 current',
      disabled: true,
    }),
    {
      value: 2570,
      key: '2570',
      label: 'พ.ศ. 2570',
      description: 'ปีปัจจุบัน',
      badge: 'ปีปัจจุบัน',
      searchText: '2570 2027 current',
      disabled: true,
    }
  );
});

test('filterSelectOptions matches Thai and English substrings across label, description, badge, searchText, and key', () => {
  const options = [
    normalizeSelectOption({
      value: 'agri_food',
      label: 'เกษตรและอาหาร (Agri & Food)',
      description: 'นวัตกรรมแปรรูปและเกษตรอัจฉริยะ',
      searchText: 'Agriculture Food Smart Farm',
    }),
    normalizeSelectOption({
      value: 'engineering_ai',
      label: 'วิศวกรรมและ AI',
      description: 'หุ่นยนต์ ระบบอัตโนมัติ และซอฟต์แวร์',
      badge: 'ยอดนิยม',
      searchText: 'Engineering Robotics Artificial Intelligence',
    }),
  ];

  assert.equal(filterSelectOptions(options, '').length, 2);
  assert.equal(filterSelectOptions(options, '   ').length, 2);
  assert.equal(filterSelectOptions(options, null).length, 2);

  assert.deepEqual(
    filterSelectOptions(options, 'เกษตร').map((o) => o.value),
    ['agri_food']
  );
  assert.deepEqual(
    filterSelectOptions(options, 'ROBOTICS').map((o) => o.value),
    ['engineering_ai']
  );
  assert.deepEqual(
    filterSelectOptions(options, 'ยอดนิยม').map((o) => o.value),
    ['engineering_ai']
  );
  assert.deepEqual(
    filterSelectOptions(options, 'หุ่นยนต์').map((o) => o.value),
    ['engineering_ai']
  );
  assert.deepEqual(filterSelectOptions(options, 'ไม่พบแน่ๆ'), []);
});

test('matchesMultiDomainFilter handles empty arrays, direct matches, and legacy 2569 relatedCategoryIds', () => {
  const activeDomains = [
    {
      id: 'agri_food',
      code: 'agri_food',
      relatedCategoryIds: ['agri_bio'],
    },
    {
      id: 'engineering_ai',
      code: 'engineering_ai',
      relatedCategoryIds: ['iot_ai', 'industrial'],
    },
  ];

  assert.equal(matchesMultiDomainFilter('agri_bio', [], activeDomains), true);
  assert.equal(matchesMultiDomainFilter('agri_bio', null, activeDomains), true);
  assert.equal(matchesMultiDomainFilter('agri_bio', undefined, activeDomains), true);

  assert.equal(
    matchesMultiDomainFilter('agri_food', ['agri_food'], activeDomains),
    true
  );
  assert.equal(
    matchesMultiDomainFilter('agri_bio', ['agri_food'], activeDomains),
    true
  );
  assert.equal(
    matchesMultiDomainFilter('iot_ai', ['agri_food', 'engineering_ai'], activeDomains),
    true
  );
  assert.equal(
    matchesMultiDomainFilter('health_medtech', ['agri_food', 'engineering_ai'], activeDomains),
    false
  );
});

test('matchesMultiValueFilter matches when selectedValues is empty or includes itemValue regardless of string/number type', () => {
  assert.equal(matchesMultiValueFilter('below_higher', []), true);
  assert.equal(matchesMultiValueFilter('below_higher', null), true);
  assert.equal(
    matchesMultiValueFilter('higher_education', ['below_higher', 'higher_education']),
    true
  );
  assert.equal(
    matchesMultiValueFilter(2570, ['2570', '2569']),
    true
  );
  assert.equal(
    matchesMultiValueFilter('general_public', ['below_higher']),
    false
  );
});

test('findOptionByValue resolves matching option across string and number representations and handles empty values safely', () => {
  const options = [
    normalizeSelectOption({ value: 2570, label: 'พ.ศ. 2570', badge: 'ปีปัจจุบัน' }),
    normalizeSelectOption({ value: 2569, label: 'พ.ศ. 2569' }),
    normalizeSelectOption({ value: 'ROUND_1', label: 'รอบที่ 1' }),
  ];

  assert.equal(findOptionByValue(options, 2570)?.value, 2570);
  assert.equal(findOptionByValue(options, '2570')?.value, 2570);
  assert.equal(findOptionByValue(options, 'ROUND_1')?.label, 'รอบที่ 1');
  assert.equal(findOptionByValue(options, null), null);
  assert.equal(findOptionByValue(options, undefined), null);
  assert.equal(findOptionByValue(options, ''), null);
  assert.equal(findOptionByValue(options, 'missing'), null);
});

test('App.jsx replaces all native <select> tags with EditorialSelect and guards Escape for open select popups', () => {
  const appSrc = fs.readFileSync(APP_PATH, 'utf8');
  assert.doesNotMatch(appSrc, /<select\b/);
  assert.match(appSrc, /import EditorialSelect from '\.\/components\/EditorialSelect';/);
  assert.match(appSrc, /querySelector\('\[data-editorial-select-popup\]'\)/);
});

test('EditorialSelect.jsx uses @base-ui/react Select and Combobox with non-overlapping bottom positioning', () => {
  const selectSrc = fs.readFileSync(EDITORIAL_SELECT_PATH, 'utf8');
  assert.match(selectSrc, /from '@base-ui\/react\/select'/);
  assert.match(selectSrc, /from '@base-ui\/react\/combobox'/);
  assert.match(selectSrc, /alignItemWithTrigger=\{false\}/);
  assert.match(selectSrc, /data-editorial-select-popup/);
});
