import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, shadow, MAX_W } from '../../theme';
import { amount, clock, pct } from '../../utils/format';

export const useCols = () => {
  const { width } = useWindowDimensions();
  return width < 380 ? 1 : width < 680 ? 2 : width < 980 ? 3 : 4;
};

const CATEGORY_META = {
  Vegetable: {
    titleEn: 'Fresh Vegetables',
    titleHi: 'ताज़ी सब्ज़ियाँ',
    sub: 'Daily mandi arrival · Farm-to-kitchen & retail crates',
    accent: colors.green500,
    badgeBg: colors.mintSoft,
    badgeTxt: colors.green600,
  },
  Leafy: {
    titleEn: 'Leafy Greens & Herbs',
    titleHi: 'हरी पत्तेदार सब्ज़ियाँ',
    sub: 'Morning harvest bunches · High-turnover perishables',
    accent: colors.lime,
    badgeBg: colors.mintSoft,
    badgeTxt: colors.forest800,
  },
  Fruit: {
    titleEn: 'Seasonal Fruits',
    titleHi: 'मौसमी फल',
    sub: 'Direct orchard boxes & per-kg retail supply',
    accent: colors.pink,
    badgeBg: colors.pinkSoft,
    badgeTxt: colors.pinkDeep,
  },
};

function PriceCard({ item, lang, onPress, active, unitMode }) {
  const primary = lang === 'hi' ? item.hi : item.en;
  const secondary = lang === 'hi' ? item.en : item.hi;
  const meta = CATEGORY_META[item.category] || CATEGORY_META.Vegetable;
  const hasChg = Number.isFinite(item.changePct) && item.changePct !== 0;
  const up = (item.changePct ?? 0) >= 0;

  const isQuintal = unitMode === 'qtl';
  const displayPrice = isQuintal ? item.price * 100 : item.price;
  const displayUnit = isQuintal ? '/qtl' : '/kg';

  return (
    <Pressable
      onPress={onPress}
      style={({ hovered, pressed }) => [styles.card, (hovered || pressed) && styles.cardHover, active && styles.cardActive]}
    >
      <View>
        <View style={styles.top}>
          <View style={{ flex: 1, minWidth: 0, paddingRight: 6 }}>
            <Text style={styles.name} numberOfLines={1}>{primary}</Text>
            <Text style={styles.hi} numberOfLines={1}>{secondary}</Text>
          </View>
          <View style={[styles.catBadge, { backgroundColor: meta.badgeBg }]}>
            <Text style={[styles.catTxt, { color: meta.badgeTxt }]}>{item.category}</Text>
          </View>
        </View>

        <View style={styles.priceBox}>
          <View style={styles.priceRow}>
            <Text style={styles.price}>
              {isQuintal ? `₹${Math.round(displayPrice).toLocaleString('en-IN')}` : amount(displayPrice, item.symbol)}
            </Text>
            <Text style={styles.unit}>{displayUnit}</Text>
          </View>
        </View>
      </View>

      <View style={styles.cardFoot}>
        {hasChg ? (
          <View style={[styles.pill, { backgroundColor: up ? colors.mintSoft : colors.pinkSoft }]}>
            <Text style={[styles.chg, { color: up ? colors.green600 : colors.pinkDeep }]}>
              {up ? '▲' : '▼'} {pct(Math.abs(item.changePct), false)}
            </Text>
          </View>
        ) : (
          <Text style={styles.steady}>Stable rate</Text>
        )}
        <Text style={styles.trendLink}>View Chart →</Text>
      </View>
    </Pressable>
  );
}

export default function LiveBoard({ items, feed, lang, onSelect, selectedId }) {
  const cols = useCols();
  const [filter, setFilter] = useState('All');
  const [unitMode, setUnitMode] = useState('kg');
  const [sortBy, setSortBy] = useState('az');
  const gap = 14;

  const sections = useMemo(() => {
    const order = ['Vegetable', 'Leafy', 'Fruit'];
    const activeKeys = filter === 'All'
      ? order
      : filter === 'Fruits'
      ? ['Fruit']
      : filter === 'Leafy'
      ? ['Leafy']
      : ['Vegetable'];

    const sorter = (a, b) => {
      if (sortBy === 'gainers') return (b.changePct ?? 0) - (a.changePct ?? 0);
      if (sortBy === 'losers') return (a.changePct ?? 0) - (b.changePct ?? 0);
      return a.en.localeCompare(b.en);
    };

    return activeKeys
      .map((catKey) => ({
        key: catKey,
        meta: CATEGORY_META[catKey],
        list: items.filter((i) => (i.category || 'Vegetable') === catKey).sort(sorter),
      }))
      .filter((sec) => sec.list.length > 0);
  }, [items, filter, sortBy]);

  const counts = useMemo(() => ({
    All: items.length,
    Vegetables: items.filter((i) => i.category === 'Vegetable').length,
    Leafy: items.filter((i) => i.category === 'Leafy').length,
    Fruits: items.filter((i) => i.category === 'Fruit').length,
  }), [items]);

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <View>
          <Text style={styles.h2}>Live Mandi Board</Text>
          <Text style={styles.updated}>
            {[
              feed.checkedAt && 'Updated ' + clock(new Date(feed.checkedAt)),
              feed.status || 'Gurgaon District Wholesale Modal Prices',
            ].filter(Boolean).join(' · ')}
          </Text>
        </View>

        <View style={styles.controlsGroup}>
          {/* Unit Switcher */}
          <View style={styles.segmented}>
            {[
              ['kg', '₹ / kg'],
              ['qtl', '₹ / Quintal'],
            ].map(([val, label]) => {
              const on = unitMode === val;
              return (
                <Pressable key={val} onPress={() => setUnitMode(val)} style={[styles.segBtn, on && styles.segBtnOn]}>
                  <Text style={[styles.segTxt, on && styles.segTxtOn]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Sort Switcher */}
          <View style={styles.segmented}>
            {[
              ['az', 'A–Z'],
              ['gainers', '▲ Gainers'],
              ['losers', '▼ Losers'],
            ].map(([val, label]) => {
              const on = sortBy === val;
              return (
                <Pressable key={val} onPress={() => setSortBy(val)} style={[styles.segBtn, on && styles.segBtnOn]}>
                  <Text style={[styles.segTxt, on && styles.segTxtOn]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.toolbarRow}>
        <View style={styles.filterRow}>
          {['All', 'Vegetables', 'Leafy', 'Fruits'].map((tab) => {
            const on = filter === tab;
            return (
              <Pressable key={tab} onPress={() => setFilter(tab)} style={[styles.filterBtn, on && styles.filterBtnOn]}>
                <Text style={[styles.filterTxt, on && styles.filterTxtOn]}>
                  {tab} ({counts[tab]})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {sections.map((sec) => (
        <View key={sec.key} style={styles.sectionBlock}>
          <View style={styles.secHead}>
            <View style={styles.secTitleRow}>
              <View style={[styles.secDot, { backgroundColor: sec.meta.accent }]} />
              <Text style={styles.secTitle}>
                {lang === 'hi' ? sec.meta.titleHi : sec.meta.titleEn}
              </Text>
              <View style={[styles.secCountPill, { backgroundColor: sec.meta.badgeBg }]}>
                <Text style={[styles.secCountTxt, { color: sec.meta.badgeTxt }]}>
                  {sec.list.length} items
                </Text>
              </View>
            </View>
            <Text style={styles.secSub}>{sec.meta.sub}</Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
            {sec.list.map((it) => (
              <View key={it.id} style={{ width: `${100 / cols}%`, padding: gap / 2 }}>
                <PriceCard
                  item={it}
                  lang={lang}
                  active={it.id === selectedId}
                  unitMode={unitMode}
                  onPress={() => onSelect(it.id)}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 8, paddingBottom: 20, paddingTop: 18, overflow: 'hidden' },
  headRow: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap',
    paddingHorizontal: 2, marginBottom: 10, gap: 6, maxWidth: '100%',
  },
  h2: { fontSize: 21, fontWeight: '800', color: colors.forest800, letterSpacing: -0.4, fontFamily: font.family },
  updated: { fontSize: 11.5, color: colors.muted, marginTop: 2, fontFamily: font.family, flexShrink: 1, maxWidth: '100%' },
  controlsGroup: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, maxWidth: '100%', flexShrink: 1,
  },
  segmented: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 2, padding: 3, borderRadius: 10,
    backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, maxWidth: '100%',
  },
  segBtn: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  segBtnOn: { backgroundColor: colors.forest800 },
  segTxt: { fontSize: 11.5, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  segTxtOn: { color: '#fff' },

  toolbarRow: {
    width: '100%', maxWidth: '100%', marginBottom: 14, paddingHorizontal: 2,
  },

  filterRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', width: '100%', maxWidth: '100%', gap: 6,
  },
  filterBtn: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line,
  },
  filterBtnOn: {
    backgroundColor: colors.forest800, borderColor: colors.forest800,
    boxShadow: '0 2px 6px rgba(12,76,0,0.2)',
  },
  filterTxt: { fontSize: 12, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  filterTxtOn: { color: '#fff' },

  successBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    backgroundColor: colors.forest800, borderRadius: 14, padding: 14, marginBottom: 18, boxShadow: shadow.card,
  },
  successTxt: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '700', fontFamily: font.family },
  dismissTxt: { color: colors.mintOnDark, fontSize: 12, fontWeight: '800', fontFamily: font.family },

  sectionBlock: { marginTop: 14, marginBottom: 12 },
  secHead: {
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap',
    paddingHorizontal: 4, marginBottom: 10, paddingBottom: 8, borderBottomWidth: 1.5, borderBottomColor: colors.line, gap: 6,
  },
  secTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secDot: { width: 10, height: 10, borderRadius: 5 },
  secTitle: { fontSize: 19, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  secCountPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  secCountTxt: { fontSize: 11, fontWeight: '800', fontFamily: font.family },
  secSub: { fontSize: 12, color: colors.muted, fontFamily: font.family },

  card: {
    flex: 1, justifyContent: 'space-between', backgroundColor: colors.card, borderRadius: 18, padding: 16,
    boxShadow: shadow.card, borderWidth: 1, borderColor: colors.line,
    transitionDuration: '160ms', transitionProperty: 'transform, box-shadow',
  },
  cardHover: { transform: [{ translateY: -3 }], boxShadow: shadow.lift },
  cardActive: { backgroundColor: colors.cream },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 },
  name: { fontSize: 16, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  hi: { fontSize: 12.5, color: colors.muted, marginTop: 2, fontWeight: '500', fontFamily: font.family },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catTxt: { fontSize: 10.5, fontWeight: '800', fontFamily: font.family },

  priceBox: { marginTop: 14 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline' },
  price: {
    fontSize: 27, fontWeight: '800', color: colors.forest800, letterSpacing: -0.7,
    fontFamily: font.family, fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 12.5, color: colors.muted, marginLeft: 3, fontWeight: '600', fontFamily: font.family },
  bulkSub: { fontSize: 11.5, color: colors.pinkDeep, fontWeight: '700', marginTop: 3, fontFamily: font.family },

  cardFoot: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.page,
  },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  chg: { fontSize: 11.5, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  steady: { fontSize: 11.5, color: colors.faint, fontWeight: '600', fontFamily: font.family },
  trendLink: { fontSize: 12, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
});
