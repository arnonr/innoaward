export const DEFAULT_COUNTDOWN_DEADLINE_ISO = '2027-02-28T23:59:59+07:00';

/**
 * Compute remaining days/hours/minutes/seconds until deadlineIso.
 * Pure helper so both HeroCountdown and unit tests share exact behavior.
 */
export function calculateCountdownTimeLeft(
  deadlineIso = DEFAULT_COUNTDOWN_DEADLINE_ISO,
  nowMs = Date.now()
) {
  const fallbackMs = new Date(DEFAULT_COUNTDOWN_DEADLINE_ISO).getTime();
  const parsedMs = new Date(deadlineIso || DEFAULT_COUNTDOWN_DEADLINE_ISO).getTime();
  const targetMs = Number.isFinite(parsedMs) ? parsedMs : fallbackMs;
  const diff = targetMs - nowMs;

  if (diff > 0) {
    return {
      days: String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, '0'),
      hours: String(Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, '0'),
      minutes: String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0'),
      seconds: String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0'),
      expired: false,
    };
  }

  return {
    days: '00',
    hours: '00',
    minutes: '00',
    seconds: '00',
    expired: true,
  };
}
