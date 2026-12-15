import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_COUNTDOWN_DEADLINE_ISO,
  calculateCountdownTimeLeft,
} from './heroCountdownUtils';

export function HeroCountdown({
  deadlineIso = DEFAULT_COUNTDOWN_DEADLINE_ISO,
  expiredLabel = 'ปิดรับสมัครแล้ว',
  onExpiredChange,
  noteText = 'เปิดรับข้อเสนอโครงการถึง 28 ก.พ. 2570 • สมัครฟรีไม่มีค่าใช้จ่าย',
}) {
  const [timeLeft, setTimeLeft] = useState(() =>
    calculateCountdownTimeLeft(deadlineIso)
  );
  const onExpiredChangeRef = useRef(onExpiredChange);
  onExpiredChangeRef.current = onExpiredChange;
  const prevExpiredRef = useRef(null);

  useEffect(() => {
    const syncAndNotify = () => {
      const next = calculateCountdownTimeLeft(deadlineIso);
      setTimeLeft(next);
      const nextExpired = Boolean(next.expired);
      if (prevExpiredRef.current !== nextExpired) {
        prevExpiredRef.current = nextExpired;
        if (typeof onExpiredChangeRef.current === 'function') {
          onExpiredChangeRef.current(nextExpired);
        }
      }
      return nextExpired;
    };

    const alreadyExpired = syncAndNotify();
    if (alreadyExpired) {
      return undefined;
    }

    const interval = setInterval(() => {
      const expiredNow = syncAndNotify();
      if (expiredNow) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [deadlineIso]);

  return (
    <div className="hero-countdown-bar">
      {timeLeft.expired ? (
        <div className="deadline-expired-message" role="status" aria-live="polite">
          {expiredLabel}
        </div>
      ) : (
        <div className="hero-countdown-digits">
          <div className="countdown-cell">
            <span className="tabular-num">{timeLeft.days}</span>
            <span className="countdown-unit">วัน</span>
          </div>
          <span className="countdown-sep" aria-hidden="true">:</span>
          <div className="countdown-cell">
            <span className="tabular-num">{timeLeft.hours}</span>
            <span className="countdown-unit">ชม.</span>
          </div>
          <span className="countdown-sep" aria-hidden="true">:</span>
          <div className="countdown-cell">
            <span className="tabular-num">{timeLeft.minutes}</span>
            <span className="countdown-unit">นาที</span>
          </div>
          <span className="countdown-sep" aria-hidden="true">:</span>
          <div className="countdown-cell accent">
            <span className="tabular-num">{timeLeft.seconds}</span>
            <span className="countdown-unit">วิ</span>
          </div>
        </div>
      )}

      {noteText && (
        <div className="hero-deadline-note">
          <span className="live-status-dot" aria-hidden="true" />
          <span>{noteText}</span>
        </div>
      )}
    </div>
  );
}

export default HeroCountdown;
