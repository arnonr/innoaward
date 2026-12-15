import { randomInt } from 'node:crypto';

const TRACKING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TRACKING_CODE_LENGTH = 8;

/**
 * Generates an unpredictable 8-character uppercase tracking code
 * using CSPRNG (`crypto.randomInt`) and an unambiguous alphanumeric alphabet.
 */
export function generateTrackingCode(year: number = 2570): string {
  let code = '';
  for (let i = 0; i < TRACKING_CODE_LENGTH; i++) {
    code += TRACKING_ALPHABET[randomInt(0, TRACKING_ALPHABET.length)];
  }
  return `KMUTNB-${year}-${code}`;
}
