import React, { useId, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Path, Circle } from 'react-native-svg';

// Tiny trend line for the price cards. `values` are real stored modal prices, oldest first.
export default function Sparkline({ values, color, height = 38 }) {
  const [w, setW] = useState(0);
  const gid = 'spark' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const pts = (values || []).filter(Number.isFinite);

  return (
    <View style={{ height, width: '100%' }} onLayout={(e) => setW(e.nativeEvent.layout.width)} pointerEvents="none">
      {w > 0 && pts.length > 1 && (() => {
        const padX = 3, padY = 5;
        const lo = Math.min(...pts), hi = Math.max(...pts), span = hi - lo || 1;
        const x = (i) => padX + (i / (pts.length - 1)) * (w - padX * 2);
        const y = (v) => padY + (1 - (v - lo) / span) * (height - padY * 2);
        const line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
        const area = `${line} L${x(pts.length - 1).toFixed(1)} ${height} L${x(0).toFixed(1)} ${height} Z`;
        return (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity="0.22" />
                <Stop offset="1" stopColor={color} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path d={area} fill={`url(#${gid})`} />
            <Path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="3" fill="#fff" stroke={color} strokeWidth="2" />
          </Svg>
        );
      })()}
    </View>
  );
}
