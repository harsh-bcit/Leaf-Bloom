import React from 'react';
import Svg, { Path, Circle, Line } from 'react-native-svg';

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
