/**
 * Bespoke architectural geometric vector marks for KMUTNB Innovation Awards 2027.
 * Unified 24x24 grid, 1.5px sharp stroke, miter corners, inheriting currentColor.
 */

const BASE_MARK_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.5',
  strokeLinecap: 'square',
  strokeLinejoin: 'miter',
  'aria-hidden': 'true',
};

const SIZE_CLASS_PX = [
  ['w-12', 48],
  ['w-7', 28],
  ['w-6', 24],
  ['w-5', 20],
  ['w-4', 16],
  ['w-3.5', 14],
  ['w-3', 12],
];

const resolveMarkSize = (className) => {
  const tokens = String(className || '').split(/\s+/);
  for (const [token, px] of SIZE_CLASS_PX) {
    if (tokens.includes(token)) return px;
  }
  return 16;
};

const getMarkProps = (className, style) => {
  const px = resolveMarkSize(className);
  return {
    ...BASE_MARK_PROPS,
    width: px,
    height: px,
    className: className ? `editorial-mark ${className}` : 'editorial-mark',
    style,
  };
};

export function HonorCrestMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="12 2 15.5 7 21.5 6 19 12.5 21 18 12 22 3 18 5 12.5 2.5 6 8.5 7" />
      <polygon points="12 6.5 15 12 12 17.5 9 12" />
      <line x1="12" y1="2" x2="12" y2="6.5" />
      <line x1="12" y1="17.5" x2="12" y2="22" />
      <line x1="5" y1="12.5" x2="9" y2="12" />
      <line x1="15" y1="12" x2="19" y2="12.5" />
    </svg>
  );
}

export function TrophyChaliceMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="6.5 4 17.5 4 16 11.5 12 14.5 8 11.5" />
      <polyline points="6.5 5.5 3.5 5.5 3.5 9 7.2 10.5" />
      <polyline points="17.5 5.5 20.5 5.5 20.5 9 16.8 10.5" />
      <line x1="12" y1="14.5" x2="12" y2="18.5" />
      <line x1="8.5" y1="18.5" x2="15.5" y2="18.5" />
      <line x1="6.5" y1="21" x2="17.5" y2="21" />
    </svg>
  );
}

export function LaurelMedalMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="9.2 3 14.8 3 18.5 6.7 18.5 12.3 14.8 16 9.2 16 5.5 12.3 5.5 6.7" />
      <polygon points="12 6.2 15.2 9.5 12 12.8 8.8 9.5" />
      <polyline points="9 16 7.5 21.5 12 19.2 16.5 21.5 15 16" />
    </svg>
  );
}

export function PrototypeCubeMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5" />
      <polyline points="4 7.5 12 12 20 7.5" />
      <line x1="12" y1="12" x2="12" y2="21" />
      <line x1="12" y1="1.5" x2="12" y2="3" />
      <line x1="2.5" y1="6.7" x2="4" y2="7.5" />
      <line x1="21.5" y1="6.7" x2="20" y2="7.5" />
    </svg>
  );
}

export function AcademyMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="12 3.5 20.5 8.5 3.5 8.5" />
      <line x1="3.5" y1="19.5" x2="20.5" y2="19.5" />
      <line x1="5" y1="17" x2="19" y2="17" />
      <line x1="6.5" y1="8.5" x2="6.5" y2="17" />
      <line x1="12" y1="8.5" x2="12" y2="17" />
      <line x1="17.5" y1="8.5" x2="17.5" y2="17" />
    </svg>
  );
}

export function EditorialArrowUpRight({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <line x1="6.5" y1="17.5" x2="17.5" y2="6.5" />
      <polyline points="9.5 6.5 17.5 6.5 17.5 14.5" />
    </svg>
  );
}

export function CompassMark({ className = 'w-4 h-4', style }) {
  return (
    <svg {...getMarkProps(className, style)}>
      <polygon points="12 2.5 14.6 9.4 21.5 12 14.6 14.6 12 21.5 9.4 14.6 2.5 12 9.4 9.4" />
      <line x1="5.5" y1="5.5" x2="7.2" y2="7.2" />
      <line x1="18.5" y1="5.5" x2="16.8" y2="7.2" />
      <line x1="5.5" y1="18.5" x2="7.2" y2="16.8" />
      <line x1="18.5" y1="18.5" x2="16.8" y2="16.8" />
    </svg>
  );
}
