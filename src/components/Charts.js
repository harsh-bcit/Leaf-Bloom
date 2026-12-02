import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line, Text as SvgText, Rect, Circle, G } from 'react-native-svg';
import { colors, font } from '../theme';
import { niceTicks, mmdd, isoDate, monYY } from '../utils';

const PAD = { l: 44, r: 12, t: 12, b: 28 };

export function PriceChart({ data, symbol, unit, height = 240 }) {
  const [w, setW] = useState(320);
  const [hover, setHover] = useState(null);

  const g = useMemo(() => {
    const lo = Math.min(...data.map((d) => d.low ?? d.modal));
    const hi = Math.max(...data.map((d) => d.high ?? d.modal));
    const ticks = niceTicks(lo, hi, 6);
    const yMin = ticks[0], yMax = ticks[ticks.length - 1];
    return { ticks, yMin, yMax };
  }, [data]);

  const iw = w - PAD.l - PAD.r, ih = height - PAD.t - PAD.b;
  // Position by real date so a gap between reported dates is drawn as a gap.
  const t0 = data[0].date.getTime(), t1 = data[data.length - 1].date.getTime();
  const x = (i) => PAD.l + (data.length === 1 || t1 === t0 ? iw / 2 : ((data[i].date.getTime() - t0) / (t1 - t0)) * iw);
  const y = (v) => PAD.t + ih - ((v - g.yMin) / (g.yMax - g.yMin || 1)) * ih;

  // Runs of consecutive reports; a gap of more than 10 days breaks the line instead of joining it.
  const runs = [];
  data.forEach((d, i) => {
    const last = runs[runs.length - 1];
    if (last && (d.date - data[last[last.length - 1]].date) / 86400000 <= 10) last.push(i); else runs.push([i]);
  });
  const line = runs.map(run => run.map((i, k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(data[i].modal).toFixed(1)}`).join(' ')).join(' ');
  const band = runs.filter(run => run.length > 1 && run.every(i => data[i].low != null && data[i].high != null)).map(run =>
    run.map((i, k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)} ${y(data[i].high).toFixed(1)}`).join(' ') + ' ' +
    [...run].reverse().map(i => `L${x(i).toFixed(1)} ${y(data[i].low).toFixed(1)}`).join(' ') + ' Z').join(' ');
  const lone = runs.filter(run => run.length === 1).map(run => run[0]);

  const nx = Math.min(6, data.length);
  const wanted = nx === 1 ? [0] : Array.from({ length: nx }, (_, k) => Math.round((k / (nx - 1)) * (data.length - 1)));
  // Drop a label that would sit on top of the previous one.
  const xl = wanted.filter((i, k) => k === 0 || (i !== wanted[k - 1] && x(i) - x(wanted[k - 1]) >= 44));

  const locate = (e) => {
    const px = e.nativeEvent.locationX;
    let best = 0;
    data.forEach((d, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
    setHover(best);
  };

  const hd = hover != null ? data[hover] : null;
  const tipW = 112;
  const tipX = hd ? Math.max(PAD.l, Math.min(w - PAD.r - tipW, x(hover) - tipW / 2)) : 0;

  return (
    <View
      style={{ height }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={locate}
      onResponderMove={locate}
      onResponderRelease={() => {}}
    >
      <Svg width={w} height={height}>
        {g.ticks.map((t) => (
          <G key={t}>
            <Line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.line} strokeWidth="1" strokeDasharray="3 4" />
            <SvgText x={PAD.l - 8} y={y(t) + 3.5} fontSize="10.5" fill={colors.muted} textAnchor="end" fontFamily={font.family}>
              {symbol}{t % 1 === 0 ? t : t.toFixed(1)}
            </SvgText>
          </G>
        ))}
        <Line x1={PAD.l} x2={PAD.l} y1={PAD.t} y2={PAD.t + ih} stroke={colors.line} />
        <Path d={band} fill={colors.lime} opacity="0.28" />
        <Path d={line} fill="none" stroke={colors.forest800} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {lone.map(i => <Circle key={i} cx={x(i)} cy={y(data[i].modal)} r={3.5} fill={colors.forest800} />)}
        {xl.map((i, k) => (
          <SvgText key={k} x={x(i)} y={height - 8} fontSize="10.5" fill={colors.muted} fontFamily={font.family}
            textAnchor={k === 0 ? 'start' : k === xl.length - 1 ? 'end' : 'middle'}>
            {mmdd(data[i].date)}
          </SvgText>
        ))}
        {hd && (
          <G>
            <Line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} stroke={colors.green500} strokeWidth="1" strokeDasharray="3 3" />
            <Circle cx={x(hover)} cy={y(hd.modal)} r="5" fill="#fff" stroke={colors.forest800} strokeWidth="2.5" />
            <Rect x={tipX} y={PAD.t + 4} width={tipW} height={40} rx="8" fill={colors.forest900} />
            <SvgText x={tipX + 10} y={PAD.t + 20} fontSize="11" fontWeight="700" fill="#fff" fontFamily={font.family}>{isoDate(hd.date)}</SvgText>
            <Rect x={tipX + 10} y={PAD.t + 27} width="8" height="8" rx="2" fill={colors.mintOnDark} />
            <SvgText x={tipX + 23} y={PAD.t + 35} fontSize="11" fill="#fff" fontFamily={font.family}>{symbol}{hd.modal.toFixed(2)} {unit}</SvgText>
          </G>
        )}
      </Svg>
    </View>
  );
}

export function MonthlyBars({ months, symbol, height = 230 }) {
  const [w, setW] = useState(320);
  const [sel, setSel] = useState(null);
  const maxV = Math.max(...months.map((m) => m.avg));
  const ticks = niceTicks(0, maxV, 5);
  const yMax = ticks[ticks.length - 1] || 1;
  const iw = w - PAD.l - PAD.r, ih = height - PAD.t - PAD.b;
  const slot = iw / months.length;
  const bw = slot * 0.72;
  const y = (v) => PAD.t + ih - (v / yMax) * ih;

  return (
    <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={height}>
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.line} strokeWidth="1" strokeDasharray="3 4" />
            <SvgText x={PAD.l - 8} y={y(t) + 3.5} fontSize="10.5" fill={colors.muted} textAnchor="end" fontFamily={font.family}>
              {symbol}{t}
            </SvgText>
          </G>
        ))}
        {months.map((m, i) => {
          const last = i === months.length - 1;
          const bx = PAD.l + i * slot + (slot - bw) / 2;
          return (
            <G key={i}>
              <Rect
                x={bx} y={y(m.avg)} width={bw} height={PAD.t + ih - y(m.avg)} rx="3"
                fill={last ? colors.orange : sel === i ? colors.green400 : colors.green600}
                onPress={() => setSel(sel === i ? null : i)}
              />
              {i % 2 === 0 && (
                <SvgText x={bx + bw / 2} y={height - 8} fontSize="10.5" fill={colors.muted} textAnchor="middle" fontFamily={font.family}>
                  {monYY(m.date)}
                </SvgText>
              )}
            </G>
          );
        })}
        {months[sel] && (() => {
          const m = months[sel];
          const cx = PAD.l + sel * slot + slot / 2;
          const tw = 92;
          const tx = Math.max(PAD.l, Math.min(w - PAD.r - tw, cx - tw / 2));
          const ty = Math.max(PAD.t, y(m.avg) - 44);
          return (
            <G>
              <Rect x={tx} y={ty} width={tw} height={36} rx="8" fill={colors.forest900} />
              <SvgText x={tx + 10} y={ty + 15} fontSize="11" fontWeight="700" fill="#fff" fontFamily={font.family}>{monYY(m.date)}</SvgText>
              <SvgText x={tx + 10} y={ty + 29} fontSize="11" fill="#fff" fontFamily={font.family}>{symbol}{m.avg.toFixed(2)} avg</SvgText>
            </G>
          );
        })()}
      </Svg>
    </View>
  );
}
