/** Simge seti: 24x24, kare uçlu 2px çizgi; karo köşeleri gibi keskin birleşimler. */
const PATHS = {
  board: 'M4 4H20V20H4ZM12 4V20M4 12H20',
  wall: 'M12 3L15 7H20V12L17 15M12 3L9 7H4V12L7 15M12 21L8 17V12L12 8L16 12V17Z',
  openings: 'M12 21V13M12 13L5 6M12 13L19 6M5 6V3M5 6H2M19 6V3M19 6H22M12 13V3',
  training: 'M4 12A8 8 0 1 0 12 4M12 4L8 1M12 4L8 7M12 8V12L15 14',
  settings: 'M4 7H14M18 7H20M4 17H6M10 17H20M14 4V10H18V4ZM6 14V20H10V14Z',
  first: 'M6 5V19M19 5L10 12L19 19',
  prev: 'M15 5L8 12L15 19',
  next: 'M9 5L16 12L9 19',
  last: 'M18 5V19M5 5L14 12L5 19',
  flip: 'M7 20V5M7 5L3 9M7 5L11 9M17 4V19M17 19L13 15M17 19L21 15',
  sync: 'M20 11A8 8 0 0 0 6 6L4 8M4 4V8H8M4 13A8 8 0 0 0 18 18L20 16M20 20V16H16',
  upload: 'M12 16V4M7 9L12 4L17 9M4 15V20H20V15',
  external: 'M13 4H20V11M20 4L11 13M17 14V20H4V7H10',
  close: 'M6 6L18 18M18 6L6 18',
  search: 'M15 15L21 21M17 10.5A6.5 6.5 0 1 1 4 10.5A6.5 6.5 0 0 1 17 10.5Z',
  book: 'M4 4H10L12 6L14 4H20V18H14L12 20L10 18H4ZM12 6V20',
  play: 'M7 4L19 12L7 20Z',
  hint: 'M12 3L20 11L12 19L4 11ZM12 8V12M12 14V15M9 22H15',
  plus: 'M12 5V19M5 12H19',
  check: 'M4 12.5L10 18.5L20 6.5',
  volume: 'M4 9H8L13 5V19L8 15H4ZM16.5 9V15M20 7V17',
  mute: 'M4 9H8L13 5V19L8 15H4ZM17 9.5L22 14.5M22 9.5L17 14.5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 19 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="square" strokeLinejoin="miter" aria-hidden style={{ flex: 'none' }}>
      <path d={PATHS[name]} />
    </svg>
  );
}
