import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, StyleSheet } from 'react-native';
import { colors, font, fontDisplay, shadow } from '../../theme';

/* ------------------------------------------------------------------ */
/* Formatting helpers shared by the owner screens                      */
/* ------------------------------------------------------------------ */

export const rupees = paise =>
  '₹' + (Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

export const rupeesCompact = paise => {
  const v = Number(paise || 0) / 100;
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)}L`;
  if (v >= 10000) return `₹${(v / 1000).toFixed(1)}k`;
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

// yyyy-mm-dd in Indian Standard Time
export const istDay = date =>
  new Date(date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export const timeAgo = date => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
};

/* ------------------------------------------------------------------ */
/* Order status model                                                  */
/* ------------------------------------------------------------------ */

export const STATUS = {
  pending: { label: 'Pending', fg: '#9A5B00', bg: '#FDEBD3' },
  confirmed: { label: 'Confirmed', fg: '#1F5FA8', bg: '#E1EEFB' },
  packing: { label: 'Packing', fg: '#6B3FA0', bg: '#EDE4F7' },
  out_for_delivery: { label: 'Out for delivery', fg: '#0B6E6E', bg: '#D9F1F0' },
  delivered: { label: 'Delivered', fg: colors.green600, bg: colors.mint },
  cancelled: { label: 'Cancelled', fg: colors.pinkDeep, bg: colors.pinkSoft },
};

export const FLOW = ['pending', 'confirmed', 'packing', 'out_for_delivery', 'delivered'];

export function StatusPill({ status, small }) {
  const t = STATUS[status] || { label: String(status || '—'), fg: colors.muted, bg: colors.line };
  return (
    <View style={[u.pill, { backgroundColor: t.bg }, small && { paddingVertical: 3 }]}>
      <View style={[u.dot, { backgroundColor: t.fg }]} />
      <Text style={[u.pillText, { color: t.fg }]}>{t.label}</Text>
    </View>
  );
}

// Horizontal progress through the delivery flow.
export function StatusStepper({ status }) {
  if (status === 'cancelled') {
    return (
      <View style={u.stepRow}>
        <Text style={[u.stepLabel, { color: colors.pinkDeep, fontWeight: '800' }]}>
          Order cancelled
        </Text>
      </View>
    );
  }
  const idx = Math.max(0, FLOW.indexOf(status));
  return (
    <View style={u.stepRow}>
      {FLOW.map((key, i) => {
        const done = i <= idx;
        return (
          <React.Fragment key={key}>
            <View style={u.stepCol}>
              <View style={[u.stepDot, done && u.stepDotDone, i === idx && u.stepDotNow]} />
              <Text
                numberOfLines={1}
                style={[u.stepLabel, i === idx && { color: colors.forest800, fontWeight: '800' }]}
              >
                {STATUS[key].label}
              </Text>
            </View>
            {i < FLOW.length - 1 && (
              <View style={[u.stepLine, i < idx && { backgroundColor: colors.green500 }]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

export function Btn({ title, onPress, variant = 'primary', disabled, small }) {
  const v = {
    primary: { bg: colors.forest800, fg: '#fff', bd: colors.forest800 },
    danger: { bg: colors.pinkDeep, fg: '#fff', bd: colors.pinkDeep },
    soft: { bg: colors.mintSoft, fg: colors.forest800, bd: colors.mint },
    outline: { bg: 'transparent', fg: colors.forest800, bd: colors.line },
    dangerSoft: { bg: colors.pinkSoft, fg: colors.pinkDeep, bd: colors.pinkSoft },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ hovered, pressed }) => [
        u.btn,
        small && u.btnSmall,
        { backgroundColor: v.bg, borderColor: v.bd },
        hovered && !disabled && { opacity: 0.88 },
        pressed && !disabled && { transform: [{ scale: 0.98 }] },
        disabled && { opacity: 0.45 },
      ]}
    >
      <Text style={[u.btnText, small && { fontSize: 12 }, { color: v.fg }]}>{title}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* KPI card                                                            */
/* ------------------------------------------------------------------ */

export function StatCard({ label, value, delta, deltaGoodWhenUp = true, hint, tone, onPress, loading }) {
  const hasDelta = Number.isFinite(delta);
  const up = delta > 0;
  const good = hasDelta && (delta === 0 ? null : up === deltaGoodWhenUp);
  const accent = tone || colors.green500;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ hovered }) => [u.stat, hovered && onPress && { boxShadow: shadow.lift, transform: [{ translateY: -2 }] }]}
    >
      <View style={[u.statBar, { backgroundColor: accent }]} />
      <Text style={u.statLabel}>{label}</Text>
      {loading ? (
        <View style={u.statSkeleton} />
      ) : (
        <Text style={u.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      )}
      <View style={u.statFoot}>
        {hasDelta && !loading && (
          <View style={[u.delta, { backgroundColor: good === null ? colors.line : good ? colors.mintSoft : colors.pinkSoft }]}>
            <Text style={[u.deltaText, { color: good === null ? colors.muted : good ? colors.green600 : colors.pinkDeep }]}>
              {delta === 0 ? '–' : up ? '▲' : '▼'} {Math.abs(Math.round(delta))}%
            </Text>
          </View>
        )}
        {!!hint && <Text style={u.statHint} numberOfLines={1}>{hint}</Text>}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Bar chart (pure Views, works on web + native)                       */
/* ------------------------------------------------------------------ */

export function BarChart({ data, height = 120, format = v => String(v), highlightLast = true }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map(d => d.value));
  const shown = hover != null ? data[hover] : data[data.length - 1];
  return (
    <View style={{ gap: 10 }}>
      <View style={u.chartHead}>
        <Text style={u.chartHeadLabel}>{shown?.label}</Text>
        <Text style={u.chartHeadValue}>{shown ? format(shown.value) : ''}</Text>
      </View>
      <View style={[u.chart, { height }]}>
        {data.map((d, i) => {
          const last = highlightLast && i === data.length - 1;
          return (
            <Pressable
              key={d.label + i}
              onHoverIn={() => setHover(i)}
              onHoverOut={() => setHover(null)}
              onPress={() => setHover(h => (h === i ? null : i))}
              style={u.chartCol}
            >
              <View
                style={[
                  u.chartBar,
                  {
                    height: Math.max(4, (d.value / max) * (height - 4)),
                    backgroundColor: last || hover === i ? colors.green500 : colors.lime,
                    opacity: hover != null && hover !== i ? 0.45 : last ? 1 : 0.75,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={u.chartAxis}>
        {data.map((d, i) => (
          <Text key={d.label + i} style={u.chartTick} numberOfLines={1}>{d.short || d.label}</Text>
        ))}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Empty / error states                                                */
/* ------------------------------------------------------------------ */

export function EmptyState({ icon = '🌿', title, text, action }) {
  return (
    <View style={u.empty}>
      <Text style={{ fontSize: 34 }}>{icon}</Text>
      <Text style={u.emptyTitle}>{title}</Text>
      {!!text && <Text style={u.emptyText}>{text}</Text>}
      {action}
    </View>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={u.errorBanner}>
      <Text style={u.errorText}>{message}</Text>
      {onRetry && <Btn small variant="dangerSoft" title="Try again" onPress={onRetry} />}
    </View>
  );
}

export function Card({ title, subtitle, right, children, style }) {
  return (
    <View style={[u.card, style]}>
      {(title || right) && (
        <View style={u.cardHead}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {!!title && <Text style={u.cardTitle}>{title}</Text>}
            {!!subtitle && <Text style={u.cardSub}>{subtitle}</Text>}
          </View>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Toast + confirm dialog                                              */
/* ------------------------------------------------------------------ */

export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const show = useCallback((text, kind = 'ok') => {
    clearTimeout(timer.current);
    setToast({ text, kind, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const node = toast ? (
    <View pointerEvents="none" style={u.toastWrap}>
      <View style={[u.toast, toast.kind === 'error' && { backgroundColor: colors.pinkDeep }]}>
        <Text style={u.toastText}>{toast.kind === 'error' ? '⚠  ' : '✓  '}{toast.text}</Text>
      </View>
    </View>
  ) : null;

  return [show, node];
}

export function useConfirm() {
  const [state, setState] = useState(null);

  const ask = useCallback(
    opts => new Promise(resolve => setState({ ...opts, resolve })),
    []
  );

  const close = ok => {
    state?.resolve(ok);
    setState(null);
  };

  const node = (
    <Modal transparent visible={!!state} animationType="fade" onRequestClose={() => close(false)}>
      <Pressable style={u.backdrop} onPress={() => close(false)}>
        <Pressable style={u.dialog} onPress={() => {}}>
          <Text style={u.dialogTitle}>{state?.title}</Text>
          {!!state?.message && <Text style={u.dialogText}>{state.message}</Text>}
          <View style={u.dialogActions}>
            <Btn variant="outline" title={state?.cancelText || 'Go back'} onPress={() => close(false)} />
            <Btn
              variant={state?.danger ? 'danger' : 'primary'}
              title={state?.confirmText || 'Confirm'}
              onPress={() => close(true)}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return [ask, node];
}

/* ------------------------------------------------------------------ */

const u = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, alignSelf: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 11.5, fontWeight: '800', fontFamily: font.family, letterSpacing: 0.2 },

  stepRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  stepCol: { alignItems: 'center', width: 62, gap: 5 },
  stepDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.line, borderWidth: 2, borderColor: colors.line },
  stepDotDone: { backgroundColor: colors.green500, borderColor: colors.green500 },
  stepDotNow: { borderColor: colors.mint, boxShadow: '0 0 0 3px rgba(58,130,18,0.22)' },
  stepLine: { flex: 1, height: 2, backgroundColor: colors.line, marginTop: 5, marginHorizontal: -14 },
  stepLabel: { fontSize: 10, color: colors.muted, fontFamily: font.family, textAlign: 'center' },

  btn: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  btnText: { fontWeight: '700', fontSize: 13, fontFamily: font.family },

  stat: { flexGrow: 1, flexBasis: 200, backgroundColor: colors.card, borderRadius: 20, padding: 18, paddingTop: 20, gap: 6, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', boxShadow: shadow.card },
  statBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  statLabel: { color: colors.muted, fontSize: 12.5, fontWeight: '700', fontFamily: font.family, letterSpacing: 0.3 },
  statValue: { color: colors.forest800, fontSize: 30, fontWeight: '600', fontFamily: fontDisplay.family, letterSpacing: -0.5 },
  statSkeleton: { height: 34, width: '55%', borderRadius: 8, backgroundColor: colors.line, opacity: 0.7 },
  statFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 },
  statHint: { color: colors.faint, fontSize: 12, fontFamily: font.family, flexShrink: 1 },
  delta: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  deltaText: { fontSize: 11.5, fontWeight: '800', fontFamily: font.family },

  chartHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  chartHeadLabel: { color: colors.muted, fontSize: 12.5, fontFamily: font.family, fontWeight: '600' },
  chartHeadValue: { color: colors.forest800, fontSize: 20, fontWeight: '700', fontFamily: fontDisplay.family },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  chartCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  chartBar: { width: '100%', borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  chartAxis: { flexDirection: 'row', gap: 8 },
  chartTick: { flex: 1, textAlign: 'center', fontSize: 11, color: colors.faint, fontFamily: font.family },

  empty: { alignItems: 'center', gap: 8, paddingVertical: 34, paddingHorizontal: 20, backgroundColor: colors.cream, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line },
  emptyTitle: { color: colors.forest800, fontSize: 16, fontWeight: '800', fontFamily: font.family },
  emptyText: { color: colors.muted, fontSize: 13.5, textAlign: 'center', maxWidth: 340, lineHeight: 20, fontFamily: font.family },

  errorBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, backgroundColor: colors.pinkSoft, borderRadius: 14, padding: 12, paddingHorizontal: 16 },
  errorText: { color: colors.pinkDeep, fontWeight: '700', fontSize: 13.5, fontFamily: font.family, flexShrink: 1 },

  card: { backgroundColor: colors.card, borderRadius: 22, borderWidth: 1, borderColor: colors.line, padding: 20, gap: 14, boxShadow: shadow.card },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { color: colors.forest800, fontSize: 17, fontWeight: '800', fontFamily: font.family },
  cardSub: { color: colors.muted, fontSize: 12.5, marginTop: 2, fontFamily: font.family },

  toastWrap: { position: 'fixed', left: 0, right: 0, bottom: 28, alignItems: 'center', zIndex: 9999 },
  toast: { backgroundColor: colors.forest900, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 14, maxWidth: '92%', boxShadow: shadow.pop },
  toastText: { color: '#fff', fontWeight: '700', fontSize: 13.5, fontFamily: font.family },

  backdrop: { flex: 1, backgroundColor: 'rgba(7,47,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: colors.card, borderRadius: 22, padding: 24, gap: 10, boxShadow: shadow.pop },
  dialogTitle: { color: colors.forest800, fontSize: 19, fontWeight: '700', fontFamily: fontDisplay.family },
  dialogText: { color: colors.muted, fontSize: 14, lineHeight: 21, fontFamily: font.family },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10, marginTop: 10 },
});
