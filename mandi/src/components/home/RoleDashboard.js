import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, useWindowDimensions, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';
import { amount, pct } from '../../utils/format';
import { LeafShape, BloomShape } from '../common/Icons';

// Role-specific home panel for signed-in users.
// Prices in `items` are already priced for the signed-in role by the API, so everything here is derived from them.
const ROLE = {
  owner: {
    label: 'OWNER',
    badge: colors.green600,
    title: 'Owner dashboard',
    intro: 'Review government prices, manage pricing settings and refresh mandi data.',
  },
  merchant: {
    label: 'MERCHANT',
    badge: colors.pinkDeep,
    title: 'Merchant dashboard',
    intro: 'Every rate on this page is your merchant rate. Track the movers and estimate bulk orders before you buy.',
    calcTitle: 'Bulk order estimator',
    calcSub: 'Add commodities and quantities to see your estimated order value.',
    defaultUnit: 'qtl',
    fallTitle: 'Best buying opportunities',
    fallSub: 'Biggest price drops since the previous report',
    riseTitle: 'Rising prices',
    riseSub: 'Biggest increases since the previous report',
  },
  consumer: {
    label: 'CONSUMER',
    badge: colors.green600,
    title: 'Consumer dashboard',
    intro: 'Every rate on this page is your consumer rate. See what got cheaper and estimate your shopping basket.',
    calcTitle: 'Shopping basket',
    calcSub: 'Pick what you need to see an estimated total for your basket.',
    defaultUnit: 'kg',
    fallTitle: 'Cheaper today',
    fallSub: 'Biggest price drops since the previous report',
    riseTitle: 'Getting costlier',
    riseSub: 'Biggest increases since the previous report',
  },
};

const money = (n) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function MoverList({ title, sub, rows, tone, lang, onSelect }) {
  const down = tone === 'down';
  return (
    <View style={styles.panel}>
      <View style={[styles.panelBar, { backgroundColor: down ? colors.green500 : colors.pink }]} />
      <Text style={styles.panelTitle}>{title}</Text>
      <Text style={styles.panelSub}>{sub}</Text>
      {rows.length === 0 ? (
        <Text style={styles.empty}>No {down ? 'drops' : 'increases'} reported yet.</Text>
      ) : rows.map((it, i) => (
        <Pressable
          key={it.id}
          onPress={() => onSelect(it.id)}
          style={({ hovered }) => [styles.mover, i === rows.length - 1 && { borderBottomWidth: 0 }, hovered && { backgroundColor: colors.cream }]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.moverName} numberOfLines={1}>{lang === 'hi' ? it.hi : it.en}</Text>
            <Text style={styles.moverMeta}>{amount(it.price, it.symbol)}/kg</Text>
          </View>
          <View style={[styles.pill, { backgroundColor: down ? colors.mintSoft : colors.pinkSoft }]}>
            <Text style={[styles.pillTxt, { color: down ? colors.green600 : colors.pinkDeep }]}>
              {down ? '▼' : '▲'} {pct(Math.abs(it.changePct), false)}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function WelcomeCard({ badge, label, title, intro, name, children }) {
  const compact = useWindowDimensions().width < 600;
  return (
    <View style={styles.welcome}>
      <LinearGradient colors={[colors.forest950, colors.forest800, colors.forest900]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <LeafShape size={compact ? 30 : 64} style={{ position: 'absolute', right: 8, bottom: 8, transform: [{ rotate: '22deg' }] }} opacity={0.09} />
        <BloomShape size={compact ? 22 : 40} style={{ position: 'absolute', right: compact ? 44 : 82, bottom: 8 }} opacity={0.16} />
      </View>
      <View style={styles.welcomeTop}>
        <View style={styles.roleRow}>
        <View style={[styles.roleBadge, { backgroundColor: badge }]}><Text style={styles.roleBadgeTxt}>{label}</Text></View>
        {!!name && <Text style={styles.hello} numberOfLines={1}>Welcome back, {name}</Text>}
        </View>
        {children}
      </View>
      <Text style={styles.welcomeTitle}>{title}</Text>
      {!!intro && <Text style={styles.welcomeSub}>{intro}</Text>}
    </View>
  );
}

export default function RoleDashboard({ visible = true, role, user, items, lang, onSelect, section, children }) {
  const cfg = ROLE[role];
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [unit, setUnit] = useState(cfg?.defaultUnit || 'kg');
  const [q, setQ] = useState('');
  const [basket, setBasket] = useState([]); // [{ id, qty }]

  const name = user?.user_metadata?.full_name || (user?.email ? user.email.split('@')[0] : '');

  const { falling, rising } = useMemo(() => {
    const moved = items.filter(i => Number.isFinite(i.changePct) && i.changePct !== 0);
    return {
      falling: moved.filter(i => i.changePct < 0).sort((a, b) => a.changePct - b.changePct).slice(0, 4),
      rising: moved.filter(i => i.changePct > 0).sort((a, b) => b.changePct - a.changePct).slice(0, 4),
    };
  }, [items]);

  const suggestions = useMemo(() => {
    const s = q.trim().toLowerCase();
    const inBasket = new Set(basket.map(b => b.id));
    return items
      .filter(i => !inBasket.has(i.id) && (!s || i.en.toLowerCase().includes(s) || i.hi.includes(s) || i.alias.includes(s)))
      .slice(0, 10);
  }, [items, q, basket]);

  if (!cfg || !visible) return null;

  const byId = (id) => items.find(i => i.id === id);
  const mult = unit === 'qtl' ? 100 : 1;
  const lines = basket.map(b => {
    const it = byId(b.id);
    const qty = Number(b.qty);
    const valid = Number.isFinite(qty) && qty > 0;
    return { ...b, it, valid, total: it && valid ? it.price * qty * mult : 0 };
  }).filter(l => l.it);
  const grand = lines.reduce((sum, l) => sum + l.total, 0);

  const add = (id) => { setBasket(prev => [...prev, { id, qty: '1' }]); setQ(''); };
  const remove = (id) => setBasket(prev => prev.filter(b => b.id !== id));
  const setQty = (id, qty) => setBasket(prev => prev.map(b => (b.id === id ? { ...b, qty: qty.replace(/[^0-9.]/g, '') } : b)));

  const welcome = <WelcomeCard {...cfg} {...(section || {})} name={name}>{children}</WelcomeCard>;

  if (role === 'owner') return <View style={styles.outer}>{welcome}</View>;

  const calculator = (
    <View style={styles.panel}>
      <View style={[styles.panelBar, { backgroundColor: colors.orange }]} />
      <View style={styles.calcHead}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Text style={styles.panelTitle}>{cfg.calcTitle}</Text>
          <Text style={styles.panelSub}>{cfg.calcSub}</Text>
        </View>
        <View style={styles.segmented}>
          {[['kg', 'kg'], ['qtl', 'Quintal']].map(([val, label]) => (
            <Pressable key={val} onPress={() => setUnit(val)} style={[styles.segBtn, unit === val && styles.segBtnOn]}>
              <Text style={[styles.segTxt, unit === val && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder={lang === 'hi' ? 'सामान खोजें…' : 'Search a commodity to add…'}
        placeholderTextColor={colors.faint}
        style={[styles.search, Platform.OS === 'web' && { outlineStyle: 'none' }]}
        autoCorrect={false}
      />
      <View style={styles.chipRow}>
        {suggestions.map(it => (
          <Pressable key={it.id} onPress={() => add(it.id)} style={({ hovered }) => [styles.chip, hovered && styles.chipHover]}>
            <Text style={styles.chipTxt}>+ {lang === 'hi' ? it.hi : it.en} · {[it.market, it.variety, it.grade].filter(Boolean).join(' · ')}</Text>
          </Pressable>
        ))}
        {suggestions.length === 0 && <Text style={styles.empty}>{q ? 'No match.' : 'Everything is added.'}</Text>}
      </View>

      {lines.length === 0 ? (
        <View style={styles.blank}>
          <Text style={styles.blankTxt}>Your list is empty. Tap a commodity above to add it.</Text>
        </View>
      ) : (
        <View style={{ marginTop: 6 }}>
          {lines.map(l => (
            <View key={l.id} style={styles.line}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Text style={styles.lineName} numberOfLines={1}>{lang === 'hi' ? l.it.hi : l.it.en}</Text>
                <Text style={styles.lineMeta}>{[l.it.market, l.it.variety, l.it.grade].filter(Boolean).join(' · ')}</Text>
                <Text style={styles.lineMeta}>
                  {unit === 'qtl' ? `₹${Math.round(l.it.price * 100).toLocaleString('en-IN')}/qtl` : `${amount(l.it.price, l.it.symbol)}/kg`}
                </Text>
              </View>
              <View style={styles.qtyBox}>
                <Pressable accessibilityRole="button" accessibilityLabel={"Decrease quantity of " + l.it.en} onPress={() => setQty(l.id, String(Math.max(0, Number(((l.valid ? Number(l.qty) : 0) + (-1)).toFixed(6)))))} style={styles.qtyStep}>
                  <Text style={styles.qtyStepText}>−</Text>
                </Pressable>
                <TextInput
                  value={l.qty}
                  onChangeText={(v) => setQty(l.id, v)}
                  keyboardType="decimal-pad"
                  style={[styles.qty, { width: Math.min(16, Math.max(1, l.qty.length)) + 'ch' }, !l.valid && { color: colors.pinkDeep }, Platform.OS === 'web' && { outlineStyle: 'none' }]}
                  accessibilityLabel={`Quantity of ${l.it.en}`}
                />
                <Text style={styles.qtyUnit}>{unit === 'qtl' ? 'qtl' : 'kg'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={"Increase quantity of " + l.it.en} onPress={() => setQty(l.id, String(Math.max(0, Number(((l.valid ? Number(l.qty) : 0) + (1)).toFixed(6)))))} style={styles.qtyStep}>
                  <Text style={styles.qtyStepText}>+</Text>
                </Pressable>
              </View>
              <Text style={styles.lineTotal}>{money(l.total)}</Text>
              <Pressable onPress={() => remove(l.id)} accessibilityLabel={`Remove ${l.it.en}`} style={styles.remove}>
                <Text style={styles.removeTxt}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={styles.totalRow}>
            <View>
              <Text style={styles.totalLabel}>ESTIMATED TOTAL</Text>
              <Text style={styles.totalNote}>Based on the latest reported rates</Text>
            </View>
            <Text style={styles.totalVal}>{money(grand)}</Text>
          </View>
          <Pressable onPress={() => setBasket([])} style={styles.clear}>
            <Text style={styles.clearTxt}>Clear list</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  const merchantWide = wide && role === 'merchant';
  const movers = (
    <View style={{ gap: 14, flexDirection: merchantWide ? 'row' : 'column', minWidth: 0 }}>
      <View style={merchantWide && { flex: 1, minWidth: 0 }}><MoverList title={cfg.fallTitle} sub={cfg.fallSub} rows={falling} tone="down" lang={lang} onSelect={onSelect} /></View>
      <View style={merchantWide && { flex: 1, minWidth: 0 }}><MoverList title={cfg.riseTitle} sub={cfg.riseSub} rows={rising} tone="up" lang={lang} onSelect={onSelect} /></View>
    </View>
  );

  return (
    <View style={styles.outer}>
      {welcome}
      {wide && !merchantWide ? (
        <View style={styles.cols}>
          <View style={{ flex: 1.35, minWidth: 0 }}>{calculator}</View>
          {movers}
        </View>
      ) : (
        <View style={{ gap: 14, marginTop: 14 }}>
          {calculator}
          {movers}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 22 },
  welcome: { borderRadius: 26, padding: 26, overflow: 'hidden', boxShadow: '0 14px 32px rgba(12,76,0,0.28)', backgroundColor: colors.forest800 },
  welcomeTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleBadgeTxt: { color: '#fff', fontSize: 10.5, fontWeight: '800', letterSpacing: 1, fontFamily: font.family },
  hello: { color: 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: '600', fontFamily: font.family, flexShrink: 1 },
  welcomeTitle: { color: '#fff', fontSize: 30, fontWeight: '600', letterSpacing: -0.6, marginTop: 12, fontFamily: fontDisplay.family },
  welcomeSub: { color: 'rgba(255,255,255,0.82)', fontSize: 14.5, lineHeight: 22, marginTop: 6, maxWidth: 560, fontFamily: font.family },

  cols: { flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'flex-start' },
  panel: {
    backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.line,
    padding: 20, paddingTop: 24, overflow: 'hidden', boxShadow: shadow.card,
  },
  panelBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  panelTitle: { fontSize: 18, fontWeight: '800', color: colors.forest800, letterSpacing: -0.3, fontFamily: font.family },
  panelSub: { fontSize: 12.5, color: colors.muted, marginTop: 2, marginBottom: 10, lineHeight: 18, fontFamily: font.family },
  empty: { fontSize: 12.5, color: colors.faint, paddingVertical: 8, fontFamily: font.family },

  mover: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 8,
    borderBottomWidth: 1, borderBottomColor: '#F1ECD8', borderRadius: 10,
  },
  moverName: { fontSize: 15, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  moverMeta: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.family, fontVariant: ['tabular-nums'] },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillTxt: { fontSize: 12, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },

  calcHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  segmented: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 12, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line },
  segBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9 },
  segBtnOn: { backgroundColor: colors.forest800 },
  segTxt: { fontSize: 12, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  search: {
    borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 15, color: colors.ink, backgroundColor: colors.cream, fontFamily: font.family,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.mintSoft, borderWidth: 1, borderColor: colors.mint },
  chipHover: { backgroundColor: colors.mint },
  chipTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  blank: { marginTop: 14, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line, padding: 22, alignItems: 'center' },
  blankTxt: { fontSize: 13, color: colors.muted, textAlign: 'center', fontFamily: font.family },

  line: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#F1ECD8',
  },
  lineName: { fontSize: 15, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  lineMeta: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.family },
  qtyStep: { width: 26, height: 32, alignItems: 'center', justifyContent: 'center' },
  qtyStepText: { fontSize: 18, fontWeight: '700', color: colors.forest800 },
  qtyBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderColor: colors.line,
    borderRadius: 12, backgroundColor: colors.cream, paddingHorizontal: 10,
  },
  qty: { minWidth: 0, paddingHorizontal: 0, fontVariant: ['tabular-nums'], paddingVertical: 8, fontSize: 15, fontWeight: '800', color: colors.forest800, textAlign: 'right', fontFamily: font.family },
  qtyUnit: { fontSize: 12, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  lineTotal: { minWidth: 96, textAlign: 'right', fontSize: 15, fontWeight: '800', color: colors.forest800, fontFamily: font.family, fontVariant: ['tabular-nums'] },
  remove: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.pinkSoft, alignItems: 'center', justifyContent: 'center' },
  removeTxt: { fontSize: 11, fontWeight: '800', color: colors.pinkDeep },
  totalRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 14,
    backgroundColor: colors.forest800, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 14,
  },
  totalLabel: { color: colors.mintOnDark, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, fontFamily: font.family },
  totalNote: { color: 'rgba(255,255,255,0.7)', fontSize: 11.5, marginTop: 2, fontFamily: font.family },
  totalVal: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.5, fontFamily: font.family, fontVariant: ['tabular-nums'] },
  clear: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4, marginTop: 4 },
  clearTxt: { fontSize: 12.5, fontWeight: '800', color: colors.pinkDeep, fontFamily: font.family },
});
