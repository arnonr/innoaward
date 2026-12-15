import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_COUNTDOWN_DEADLINE_ISO,
  calculateCountdownTimeLeft,
} from './heroCountdownUtils.js';

test('calculateCountdownTimeLeft computes padded remaining time and expired state accurately', () => {
  const target = '2027-02-28T23:59:59+07:00';
  const targetMs = new Date(target).getTime();

  // 2 days, 3 hours, 4 minutes, 5 seconds before deadline
  const offsetMs = ((2 * 24 + 3) * 60 * 60 + 4 * 60 + 5) * 1000;
  assert.deepEqual(calculateCountdownTimeLeft(target, targetMs - offsetMs), {
    days: '02',
    hours: '03',
    minutes: '04',
    seconds: '05',
    expired: false,
  });

  // Exact deadline and past deadline
  assert.deepEqual(calculateCountdownTimeLeft(target, targetMs), {
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    expired: true,
  });
  assert.deepEqual(calculateCountdownTimeLeft(target, targetMs + 60_000), {
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    expired: true,
  });

  // Invalid date falls back to DEFAULT_COUNTDOWN_DEADLINE_ISO
  const defaultMs = new Date(DEFAULT_COUNTDOWN_DEADLINE_ISO).getTime();
  assert.equal(calculateCountdownTimeLeft('not-a-date', defaultMs - 5000).expired, false);
});

test('HeroCountdown.jsx exports named & default, owns 1s interval, and uses editorial classes without ticking aria-live', () => {
  const src = fs.readFileSync(
    path.resolve(import.meta.dirname, './HeroCountdown.jsx'),
    'utf8'
  );
  assert.match(src, /export function HeroCountdown/);
  assert.match(src, /export default HeroCountdown/);
  assert.match(src, /setInterval\(/);
  assert.match(src, /onExpiredChange/);
  assert.match(src, /hero-countdown-bar/);
  assert.match(src, /countdown-cell/);
  assert.match(src, /countdown-cell accent/);
  assert.match(src, /tabular-num/);
  assert.match(src, /countdown-unit/);
  assert.match(src, /countdown-sep/);
  assert.match(src, /live-status-dot/);

  // Only the expired notice has aria-live="polite", not the 1s ticking bar
  assert.doesNotMatch(src, /hero-countdown-bar"[^>]*aria-live/);
  assert.match(src, /deadline-expired-message"[^>]*aria-live="polite"/);
});
