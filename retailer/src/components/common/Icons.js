import React from 'react';
import Svg, { Path, Circle, Line, Rect } from 'react-native-svg';

const base = (size, color, sw = 2) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
  stroke: color, strokeWidth: sw, strokeLinecap: 'round', strokeLinejoin: 'round',
});

export const SearchIcon = ({ size = 20, color = '#6C7A63' }) => (
  <Svg {...base(size, color)}>
    <Circle cx="11" cy="11" r="7.5" />
    <Line x1="21" y1="21" x2="16.7" y2="16.7" />
  </Svg>
);

export const MicIcon = ({ size = 20, color = '#fff' }) => (
  <Svg {...base(size, color)}>
    <Path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
    <Path d="M19 10v2a7 7 0 0 1-14 0v-2" />
    <Line x1="12" y1="19" x2="12" y2="22.5" />
  </Svg>
);

export const CloseIcon = ({ size = 18, color = '#6C7A63' }) => (
  <Svg {...base(size, color)}>
    <Line x1="18" y1="6" x2="6" y2="18" />
    <Line x1="6" y1="6" x2="18" y2="18" />
  </Svg>
);

export const ArrowLeftIcon = ({ size = 18, color = '#0C4C00' }) => (
  <Svg {...base(size, color)}>
    <Line x1="19" y1="12" x2="5" y2="12" />
    <Path d="M12 19l-7-7 7-7" />
  </Svg>
);

export const UserIcon = ({ size = 18, color = '#0C4C00' }) => (
  <Svg {...base(size, color)}>
    <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <Circle cx="12" cy="7" r="4" />
  </Svg>
);

// Decorative leaf, used in the hero background
export const LeafShape = ({ size = 220, color = '#fff', opacity = 0.06, style }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    <Path d="M6 94C6 44 34 8 94 6c0 52-30 88-88 88z" fill={color} opacity={opacity} />
    <Path d="M10 90C36 62 58 40 90 10" stroke={color} strokeWidth="1.2" opacity={opacity * 1.6} fill="none" />
  </Svg>
);

export const BloomShape = ({ size = 160, color = '#F0577B', opacity = 0.14, style }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
    {[0, 72, 144, 216, 288].map((a) => (
      <Path key={a} d="M50 50C34 38 34 12 50 4c16 8 16 34 0 46z" fill={color} opacity={opacity} transform={`rotate(${a} 50 50)`} />
    ))}
    <Circle cx="50" cy="50" r="5" fill="#F08A2C" opacity={Math.min(opacity * 3, 0.5)} />
  </Svg>
);

// ── Navigation icons ────────────────────────────────────────────────
export const HomeIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M3 11.5L12 4l9 7.5" />
    <Path d="M5.5 10v9.5a.5.5 0 0 0 .5.5h12a.5.5 0 0 0 .5-.5V10" />
    <Path d="M10 20v-5h4v5" />
  </Svg>
);

export const ChartIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Line x1="18" y1="20" x2="18" y2="10" />
    <Line x1="12" y1="20" x2="12" y2="4" />
    <Line x1="6" y1="20" x2="6" y2="14" />
  </Svg>
);

export const TableIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Rect x="3" y="4" width="18" height="16" rx="2.5" />
    <Line x1="3" y1="10" x2="21" y2="10" />
    <Line x1="3" y1="15" x2="21" y2="15" />
    <Line x1="9.5" y1="10" x2="9.5" y2="20" />
  </Svg>
);

export const GridIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
    <Rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
    <Rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
    <Rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
  </Svg>
);

export const OrdersIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M9 4.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.5a2 2 0 0 0-2-2h-2" />
    <Rect x="9" y="2.5" width="6" height="4" rx="1.2" />
    <Line x1="9" y1="12" x2="15" y2="12" />
    <Line x1="9" y1="16" x2="13" y2="16" />
  </Svg>
);

export const CalcIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Rect x="4.5" y="2.5" width="15" height="19" rx="2.5" />
    <Line x1="8" y1="7" x2="16" y2="7" />
    <Line x1="8.5" y1="12" x2="8.6" y2="12" />
    <Line x1="12" y1="12" x2="12.1" y2="12" />
    <Line x1="15.5" y1="12" x2="15.6" y2="12" />
    <Line x1="8.5" y1="16.5" x2="8.6" y2="16.5" />
    <Line x1="12" y1="16.5" x2="12.1" y2="16.5" />
    <Line x1="15.5" y1="16.5" x2="15.6" y2="16.5" />
  </Svg>
);

export const LogOutIcon = ({ size = 18, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <Path d="M16 17l5-5-5-5" />
    <Line x1="21" y1="12" x2="9" y2="12" />
  </Svg>
);

export const ChevronDownIcon = ({ size = 16, color = '#fff', sw = 2.2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M6 9l6 6 6-6" />
  </Svg>
);

export const ArrowUpIcon = ({ size = 18, color = '#fff', sw = 2.2 }) => (
  <Svg {...base(size, color, sw)}>
    <Line x1="12" y1="19" x2="12" y2="5" />
    <Path d="M5 12l7-7 7 7" />
  </Svg>
);

export const ArrowRightIcon = ({ size = 16, color = '#fff', sw = 2.2 }) => (
  <Svg {...base(size, color, sw)}>
    <Line x1="5" y1="12" x2="19" y2="12" />
    <Path d="M12 5l7 7-7 7" />
  </Svg>
);

export const ShieldIcon = ({ size = 16, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z" />
    <Path d="M9 12l2.2 2.2L15.5 10" />
  </Svg>
);

export const CartIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Circle cx="9" cy="20" r="1.4" />
    <Circle cx="18" cy="20" r="1.4" />
    <Path d="M2.5 3.5h3l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.2a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2" />
  </Svg>
);

export const CardIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Rect x="2.5" y="5" width="19" height="14" rx="2.5" />
    <Line x1="2.5" y1="10" x2="21.5" y2="10" />
    <Line x1="6.5" y1="15" x2="10" y2="15" />
  </Svg>
);

export const StoreIcon = ({ size = 20, color = '#fff', sw = 2 }) => (
  <Svg {...base(size, color, sw)}>
    <Path d="M4 9l1.6-5h12.8L20 9" />
    <Path d="M4 9a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0A2.67 2.67 0 0 0 20 9" />
    <Path d="M5 12.5V20h14v-7.5" />
    <Path d="M10 20v-4.5h4V20" />
  </Svg>
);
