import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MARKS_PATH = path.join(__dirname, 'EditorialMarks.jsx');
const APP_PATH = path.join(__dirname, '../App.jsx');
const INDEX_CSS_PATH = path.join(__dirname, '../index.css');

const REQUIRED_MARKS = [
  'HonorCrestMark',
  'TrophyChaliceMark',
  'LaurelMedalMark',
  'PrototypeCubeMark',
  'AcademyMark',
  'EditorialArrowUpRight',
  'CompassMark',
];

const BANNED_LUCIDE_ICONS = [
  'Rocket',
  'Crown',
  'Sparkles',
  'Megaphone',
  'Zap',
  'ClipboardList',
  'Trophy',
  'Medal',
  'Award',
  'GraduationCap',
  'Box',
];

test('EditorialMarks.jsx exports all 7 geometric architectural SVG marks with shared 1.5px stroke grid', () => {
  const src = fs.readFileSync(MARKS_PATH, 'utf8');

  assert.match(src, /viewBox:\s*'0 0 24 24'/);
  assert.match(src, /fill:\s*'none'/);
  assert.match(src, /stroke:\s*'currentColor'/);
  assert.match(src, /strokeWidth:\s*'1\.5'/);
  assert.match(src, /strokeLinecap:\s*'square'/);
  assert.match(src, /strokeLinejoin:\s*'miter'/);
  assert.match(src, /'aria-hidden':\s*'true'/);

  for (const name of REQUIRED_MARKS) {
    assert.match(
      src,
      new RegExp(`export\\s+function\\s+${name}\\s*\\(\\{\\s*className\\s*=\\s*'w-4 h-4',\\s*style\\s*\\}\\)`),
      `Missing or malformed architectural mark component: ${name}`
    );
  }
});

test('App.jsx does not import or render banned AI-cliché Lucide icons', () => {
  const appSrc = fs.readFileSync(APP_PATH, 'utf8');
  const codeOnly = appSrc
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

  const lucideImportMatch = codeOnly.match(/import\s*\{([\s\S]*?)\}\s*from\s*'lucide-react';/);
  assert.ok(lucideImportMatch, 'Expected lucide-react import block in App.jsx');

  const importedSymbols = lucideImportMatch[1]
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const banned of BANNED_LUCIDE_ICONS) {
    assert.equal(
      importedSymbols.includes(banned),
      false,
      `Banned Lucide icon still imported in App.jsx: ${banned}`
    );
    assert.equal(
      new RegExp(`<${banned}[\\s/>]`).test(codeOnly),
      false,
      `Banned Lucide icon JSX usage still present in App.jsx: <${banned}>`
    );
    assert.equal(
      new RegExp(`(?::|\\|\\||=|\\?)\\s*${banned}\\b`).test(codeOnly),
      false,
      `Banned Lucide icon mapping/reference still present in App.jsx: ${banned}`
    );
  }

  for (const mark of REQUIRED_MARKS) {
    assert.match(appSrc, new RegExp(`\\b${mark}\\b`), `Expected App.jsx to use ${mark}`);
  }
});

test('index.css enforces global 1.5px stroke system for Lucide icons and architectural Hero Honor Seal', () => {
  const css = fs.readFileSync(INDEX_CSS_PATH, 'utf8');
  assert.match(css, /svg\.lucide\s*\{[\s\S]*?stroke-width:\s*1\.5;/);
  assert.match(css, /stroke-linecap:\s*square;/);
  assert.match(css, /stroke-linejoin:\s*miter;/);
  assert.match(css, /\.hero-trophy-pill\s*\{[\s\S]*?border-radius:\s*4px;/);
  assert.match(css, /\.hero-seal-divider\s*\{/);
  assert.match(css, /\.announcement-diamond\s*\{/);
});

test('Modals and forms prevent duplicate + icons, close-button overlap, and cramped inputs', () => {
  const appSrc = fs.readFileSync(APP_PATH, 'utf8');
  const css = fs.readFileSync(INDEX_CSS_PATH, 'utf8');

  assert.equal(
    /<Plus\b[^>]*\/>\s*<span>\s*\+/.test(appSrc),
    false,
    'App.jsx must not duplicate "+" text next to a <Plus /> icon inside a button'
  );

  const modalBoxMatches = appSrc.match(/className="modal-box[^"]*"/g) || [];
  assert.equal(modalBoxMatches.length, 5, 'Expected 5 .modal-box dialogs in App.jsx');

  const modalTabIndexMatches = appSrc.match(/className="modal-box[^"]*"[^>]*tabIndex=\{-1\}/g) || [];
  assert.equal(
    modalTabIndexMatches.length,
    modalBoxMatches.length,
    'Every .modal-box dialog must set tabIndex={-1} for clean programmatic focus without close-button focus outline'
  );

  const modalHeaderBarCount = (appSrc.match(/className="modal-header-bar"/g) || []).length;
  assert.equal(
    modalHeaderBarCount,
    5,
    'Every .modal-box dialog must place its close button inside .modal-header-bar'
  );

  assert.match(css, /\.modal-header-bar\s*\{/);
  assert.match(css, /select\.form-input,\s*select\.filter-select\s*\{/);
  assert.match(css, /\.form-grid-weighted\s*\{/);
  assert.match(css, /\.form-grid-code-name\s*\{/);
});

test('Modal overlays do not dismiss on backdrop click', () => {
  const appSrc = fs.readFileSync(APP_PATH, 'utf8');
  const overlayMatches = [...appSrc.matchAll(/className=(?:"modal-overlay[^"]*"|\{`modal-overlay[^`]*`\})/g)];
  assert.equal(overlayMatches.length, 5, 'Expected 5 .modal-overlay wrappers in App.jsx');

  for (const match of overlayMatches) {
    const start = appSrc.lastIndexOf('<div', match.index);
    const end = appSrc.indexOf('className="modal-box', match.index);
    assert.ok(start !== -1 && end > start, 'Expected .modal-overlay wrapper followed by .modal-box');
    const wrapperOpening = appSrc.slice(start, end);
    assert.equal(
      /\bonClick\s*=/.test(wrapperOpening),
      false,
      'Modal overlay must not have an onClick handler so clicking outside the modal does not close it'
    );
  }
});

test('Modals separate clipped rounded .modal-box from inner .modal-scroll-body', () => {
  const appSrc = fs.readFileSync(APP_PATH, 'utf8');
  const css = fs.readFileSync(INDEX_CSS_PATH, 'utf8');

  const scrollBodyMatches = appSrc.match(/className="modal-scroll-body"/g) || [];
  assert.equal(scrollBodyMatches.length, 5, 'Expected 5 .modal-scroll-body containers in App.jsx');

  const modalBoxOpenTags = [...appSrc.matchAll(/<div[\s\S]*?className="modal-box[^"]*"[\s\S]*?>/g)];
  assert.equal(modalBoxOpenTags.length, 5, 'Expected 5 .modal-box opening tags in App.jsx');
  for (const tag of modalBoxOpenTags) {
    assert.equal(
      /\boverflowY\b/.test(tag[0]),
      false,
      '.modal-box must not set inline overflowY so rounded corners clip cleanly'
    );
  }

  assert.match(css, /\.modal-box\s*\{[\s\S]*?overflow:\s*hidden;/);
  assert.match(css, /\.modal-scroll-body\s*\{[\s\S]*?overflow-y:\s*auto;/);
  assert.match(css, /\.modal-scroll-body::-webkit-scrollbar-track\s*\{[\s\S]*?background:\s*transparent;/);
});
