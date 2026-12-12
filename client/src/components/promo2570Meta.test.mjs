import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EVENT_PROMO_2570_ID,
  getPublicPromo2570Item,
  getPromo2570Chapters,
  getPromo2570ChapterByTime,
  isPromo2570Item,
} from './promo2570Meta.js';

test('getPublicPromo2570Item respects royalTrophyPublished=false', () => {
  const item = getPublicPromo2570Item(false);
  assert.equal(item.id, EVENT_PROMO_2570_ID);
  assert.equal(item.videoUrl, '/promo-2570.mp4');
  assert.equal(item.coverImage, '/promo-2570-poster.jpg');
  assert.equal(item.videoDuration, '00:42');
  assert.match(item.prizeDetails, /255,000/);
  assert.match(item.prizeDetails, /18 รางวัล/);
  assert.match(item.deadlineLabelTh, /28 กุมภาพันธ์ 2570/);
  assert.equal(JSON.stringify(item).includes('ถ้วยพระราชทาน'), false);
});

test('getPublicPromo2570Item upgrades trophy copy when royalTrophyPublished=true', () => {
  const item = getPublicPromo2570Item(true);
  assert.match(item.prizeDetails, /ถ้วยพระราชทาน/);
  assert.match(item.titleTh, /ถ้วยพระราชทาน/);
});

test('getPromo2570Chapters returns 5 ascending chapters starting at 0', () => {
  const chapters = getPromo2570Chapters();
  assert.equal(chapters.length, 5);
  assert.equal(chapters[0].time, 0);
  for (let i = 1; i < chapters.length; i += 1) {
    assert.ok(chapters[i].time > chapters[i - 1].time);
  }
});

test('getPromo2570ChapterByTime maps playback time to chapter id', () => {
  assert.equal(getPromo2570ChapterByTime(0), 'promo_hook');
  assert.equal(getPromo2570ChapterByTime(9.5), 'promo_stage');
  assert.equal(getPromo2570ChapterByTime(21.5), 'promo_glory');
  assert.equal(getPromo2570ChapterByTime(28.0), 'promo_stakes');
  assert.equal(getPromo2570ChapterByTime(36.0), 'promo_cta');
});

test('isPromo2570Item isolates promo items from 2569 highlights and null', () => {
  assert.equal(isPromo2570Item(getPublicPromo2570Item(false)), true);
  assert.equal(isPromo2570Item({ id: 'event-highlight-hype-2569' }), false);
  assert.equal(isPromo2570Item(null), false);
});
