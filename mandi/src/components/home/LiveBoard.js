import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';
import { amount, clock, dayMon, pct } from '../../utils/format';
import Sparkline from '../common/Sparkline';
import { LeafShape } from '../common/Icons';

function formatUpdated(date) {
  return `Updated ${dayMon(date)} ${date.getFullYear()}, ${clock(date)}`;
}

export const useCols = () => {
  const { width } = useWindowDimensions();
  return width < 380 ? 1 : width < 680 ? 2 : width < 980 ? 3 : 4;
};

const CATEGORY_META = {
  Vegetables: {
    titleEn: 'Fresh Vegetables',
    titleHi: 'ताज़ी सब्ज़ियाँ',
    sub: 'Daily mandi prices',
    accent: colors.green500,
    badgeBg: colors.mintSoft,
    badgeTxt: colors.green600,
  },
  Fruits: {
    titleEn: 'Seasonal Fruits',
    titleHi: 'मौसमी फल',
    sub: 'Daily mandi prices',
    accent: colors.pink,
    badgeBg: colors.pinkSoft,
    badgeTxt: colors.pinkDeep,
  },
  Cereals: {
    titleEn: 'Cereals & Grains',
    titleHi: 'अनाज',
    sub: 'Daily mandi prices',
    accent: colors.orange,
    badgeBg: colors.orangeSoft,
    badgeTxt: colors.orangeDeep,
  },
};
function PriceCard({ item, lang, onPress, active, unitMode, compact }) {
  const primary = lang === 'hi' ? item.hi : item.en;
  const secondary = lang === 'hi' ? item.en : item.hi;
  const meta = CATEGORY_META[item.category] || {
    accent: colors.muted,
    badgeBg: colors.cream,
    badgeTxt: colors.muted,
  };
  const hasChg = Number.isFinite(item.changePct) && item.changePct !== 0;
  const up = (item.changePct ?? 0) >= 0;
  const trendColor = colors.green500;

  const isQuintal = unitMode === 'qtl';
  const displayUnit = isQuintal ? '/qtl' : '/kg';
  const isOwner = Number.isFinite(item.latest?.governmentPrice);
  const formatPrice = value => isQuintal
    ? `₹${Math.round(value * 100).toLocaleString('en-IN')}`
    : amount(value, item.symbol);
  const trend = useMemo(() => item.series.slice(-30).map(r => r.modal), [item.series]);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${primary} price chart`}
      style={({ hovered, pressed }) => [styles.card, (hovered || pressed) && styles.cardHover, active && styles.cardActive]}
    >
      <View style={[styles.accentBar, { backgroundColor: meta.accent }]} />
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
          {isOwner ? [
            ['Government Price', item.latest.governmentPrice],
            ['Merchant Price', item.latest.merchantPrice],
            ['Consumer Price', item.latest.consumerPrice],
          ].map(([label, value]) => (
            <View key={label} style={styles.ownerPriceRow}>
              <Text style={styles.ownerPriceLabel}>{label}</Text>
              <Text style={styles.ownerPriceValue}>
                {formatPrice(value)}<Text style={styles.unit}>{displayUnit}</Text>
              </Text>
            </View>
          )) : (
            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatPrice(item.price)}</Text>
              <Text style={styles.unit}>{displayUnit}</Text>
            </View>
          )}
        </View>

        {trend.length > 1 && (
          <View style={styles.spark}>
            <Sparkline values={trend} color={trendColor} />
          </View>
        )}

        <View style={styles.priceInfo}>
          <View style={styles.infoRow}>
            <View style={[styles.infoDot, { backgroundColor: meta.accent }]} />
            <Text style={styles.infoMarket} numberOfLines={1}>{item.market}</Text>
          </View>
          {isOwner && (
            <View style={styles.tagRow}>
              <View style={styles.tag}>
                <Text style={styles.tagTxt}>{item.isToday ? 'Today’s reported price' : 'Last available price'}</Text>
              </View>
            </View>
          )}
          {isOwner && (
            <Text style={styles.priceInfoText}>Price date: {item.latest.date}</Text>
          )}
          {(!!item.variety || !!item.grade) && (
            <View style={styles.tagRow}>
              {!!item.variety && <View style={styles.tag}><Text style={styles.tagTxt}>Variety: {item.variety}</Text></View>}
              {!!item.grade && <View style={styles.tag}><Text style={styles.tagTxt}>Grade: {item.grade}</Text></View>}
            </View>
          )}
          <Text style={styles.priceInfoText}>
            Source: {item.source === 'data.gov.in' ? 'Data.gov.in' : 'Agmarknet report'}
          </Text>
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
          <Text style={styles.steady}>{item.changePct == null ? 'No previous report' : 'Stable rate'}</Text>
        )}
        <View style={styles.trendWrap}>
          {!compact && <Text style={styles.trendLink}>View Chart</Text>}
          <View style={styles.trendArrow}><Text style={styles.trendArrowTxt}>→</Text></View>
        </View>
      </View>
    </Pressable>
  );
}

export default function LiveBoard({ items, feed, lang, onSelect, selectedId }) {
  const cols = useCols();
  const [filter, setFilter] = useState('All');
  const [unitMode, setUnitMode] = useState('kg');
  const [sortBy, setSortBy] = useState('az');
  const [marketFilter, setMarketFilter] = useState('All Mandis');
  const markets = useMemo(() => [...new Set(items.map(item => item.market))].sort(), [items]);
  const filteredItems = useMemo(() => marketFilter === 'All Mandis' ? items
    : items.filter(item => item.market === marketFilter), [items, marketFilter]);
  const gap = 14;

  const categories = useMemo(() => [...new Set(items.map(item => item.category))], [items]);

  const sections = useMemo(() => {
    const activeKeys = filter === 'All'
      ? categories
      : categories.filter(cat => cat === filter);

    const sorter = (a, b) => {
      if (sortBy === 'gainers') return (b.changePct ?? 0) - (a.changePct ?? 0);
      if (sortBy === 'losers') return (a.changePct ?? 0) - (b.changePct ?? 0);
      return a.en.localeCompare(b.en);
    };

    return activeKeys
      .map((catKey) => ({
        key: catKey,
        meta: CATEGORY_META[catKey] || {
          titleEn: catKey,
          titleHi: catKey,
          sub: 'Daily mandi prices',
          accent: colors.muted,
          badgeBg: colors.cream,
          badgeTxt: colors.muted,
        },
        list: filteredItems.filter(item => item.category === catKey).sort(sorter),
      }))
      .filter((sec) => sec.list.length > 0);
  }, [filteredItems, filter, sortBy, categories]);

  const counts = useMemo(() => ({
    All: new Set(filteredItems.map(item => item.key)).size,
    ...Object.fromEntries(categories.map(cat => [cat, new Set(filteredItems.filter(item => item.category === cat).map(item => item.key)).size])),
  }), [filteredItems, categories]);

  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <View style={{ flexShrink: 1, minWidth: 0 }}>
          <View style={styles.eyebrowRow}>
            <LeafShape size={16} color={colors.green500} opacity={0.9} />
            <Text style={styles.eyebrow}>GURGAON DISTRICT · WHOLESALE</Text>
          </View>
          <Text style={styles.h2}>Live Mandi Board</Text>
          <View style={styles.titleRule} />
        </View>
        <View style={styles.updatedPill}>
          <View style={styles.updatedDot} />
          <Text style={styles.updated} numberOfLines={2}>
            {[
              feed.checkedAt && formatUpdated(new Date(feed.checkedAt)),
              feed.status || 'Latest reported Gurgaon mandi prices',
            ].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <View style={{ marginBottom: 16, gap: 8 }}>
        <Text style={styles.priceInfoText}>Filter by mandi</Text>
        <View style={styles.filterRow}>
          {['All Mandis', ...markets].map(market => (
            <Pressable key={market} onPress={() => setMarketFilter(market)}
              accessibilityState={{ selected: marketFilter === market }}
              style={[styles.filterBtn, marketFilter === market && styles.filterBtnOn]}>
              <Text style={[styles.filterTxt, marketFilter === market && styles.filterTxtOn]}>{market}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.priceInfoText}>{counts.All} commodities · {filteredItems.length} price cards</Text>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.filterRow}>
          {['All', ...categories].map((tab) => {
            const on = filter === tab;
            return (
              <Pressable key={tab} onPress={() => setFilter(tab)} accessibilityState={{ selected: on }} style={[styles.filterBtn, on && styles.filterBtnOn]}>
                <Text style={[styles.filterTxt, on && styles.filterTxtOn]}>{tab}</Text>
                <View style={[styles.filterCount, on && styles.filterCountOn]}>
                  <Text style={[styles.filterCountTxt, on && { color: colors.forest800 }]}>{counts[tab]}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.controlsGroup}>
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

      {sections.map((sec) => (
        <View key={sec.key} style={styles.sectionBlock}>
          <View style={styles.secHead}>
            <View style={styles.secTitleRow}>
              <View style={[styles.secIcon, { backgroundColor: sec.meta.badgeBg }]}>
                <View style={[styles.secDot, { backgroundColor: sec.meta.accent }]} />
              </View>
              <View>
                <Text style={styles.secTitle}>
                  {lang === 'hi' ? sec.meta.titleHi : sec.meta.titleEn}
                </Text>
                <Text style={styles.secSub}>{sec.meta.sub}</Text>
              </View>
            </View>
            <View style={[styles.secCountPill, { backgroundColor: sec.meta.badgeBg }]}>
              <Text style={[styles.secCountTxt, { color: sec.meta.badgeTxt }]}>
                {sec.list.length} items
              </Text>
            </View>
            <View style={[styles.secRuleAccent, { backgroundColor: sec.meta.accent }]} />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
            {sec.list.map((it) => (
              <View key={it.id} style={{ width: `${100 / cols}%`, padding: gap / 2 }}>
                <PriceCard
                  item={it}
                  lang={lang}
                  active={it.id === selectedId}
                  unitMode={unitMode}
                  compact={cols === 2}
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
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', marginHorizontal: 'auto', paddingHorizontal: 12, paddingBottom: 24, paddingTop: 40, overflow: 'hidden' },
  headRow: {
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap',
    paddingHorizontal: 4, marginBottom: 18, gap: 12, maxWidth: '100%',
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6, color: colors.green500, fontFamily: font.family },
  h2: { fontSize: 38, fontWeight: '600', color: colors.forest800, letterSpacing: -0.9, marginTop: 6, fontFamily: fontDisplay.family },
  titleRule: { width: 54, height: 4, borderRadius: 2, marginTop: 10, backgroundColor: colors.pink },
  updatedPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', flexShrink: 1,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 8, boxShadow: shadow.card,
  },
  updatedDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime, boxShadow: '0 0 0 3px rgba(141,184,30,0.25)' },
  updated: { fontSize: 12, color: colors.muted, fontWeight: '600', fontFamily: font.family, flexShrink: 1 },

  toolbar: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12, boxShadow: shadow.card, maxWidth: '100%',
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '100%' },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 14, paddingRight: 6, paddingVertical: 6,
    borderRadius: 999, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line,
  },
  filterBtnOn: { backgroundColor: colors.forest800, borderColor: colors.forest800, boxShadow: '0 4px 10px rgba(12,76,0,0.25)' },
  filterTxt: { fontSize: 13, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  filterTxtOn: { color: '#fff' },
  filterCount: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint },
  filterCountOn: { backgroundColor: colors.mintOnDark },
  filterCountTxt: { fontSize: 11.5, fontWeight: '800', color: colors.green600, fontFamily: font.family },

  controlsGroup: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, maxWidth: '100%', flexShrink: 1 },
  segmented: {
    flexDirection: 'row', alignItems: 'center', gap: 2, padding: 3, borderRadius: 12,
    backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, maxWidth: '100%',
  },
  segBtn: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9 },
  segBtnOn: { backgroundColor: colors.forest800, boxShadow: '0 2px 6px rgba(12,76,0,0.25)' },
  segTxt: { fontSize: 12, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  segTxtOn: { color: '#fff' },

  successBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    backgroundColor: colors.forest800, borderRadius: 14, padding: 14, marginBottom: 18, boxShadow: shadow.card,
  },
  successTxt: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '700', fontFamily: font.family },
  dismissTxt: { color: colors.mintOnDark, fontSize: 12, fontWeight: '800', fontFamily: font.family },

  sectionBlock: { marginTop: 22, marginBottom: 10 },
  secHead: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap',
    paddingHorizontal: 4, marginBottom: 12, paddingBottom: 14, borderBottomWidth: 1.5, borderBottomColor: colors.line, gap: 8,
    position: 'relative',
  },
  secRuleAccent: { position: 'absolute', left: 4, bottom: -1.5, width: 64, height: 3, borderRadius: 2 },
  secTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  secIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  secDot: { width: 14, height: 14, borderRadius: 7 },
  secTitle: { fontSize: 24, fontWeight: '600', color: colors.ink, letterSpacing: -0.4, fontFamily: fontDisplay.family },
  secSub: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.family },
  secCountPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  secCountTxt: { fontSize: 11.5, fontWeight: '800', fontFamily: font.family },

  card: {
    flex: 1, justifyContent: 'space-between', backgroundColor: colors.card, borderRadius: 22, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 16,
    boxShadow: shadow.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden',
    transitionDuration: '200ms', transitionProperty: 'transform, box-shadow, border-color',
  },
  cardHover: { transform: [{ translateY: -4 }], boxShadow: shadow.lift, borderColor: 'rgba(58,130,18,0.35)' },
  cardActive: { backgroundColor: colors.cream, borderColor: colors.green500 },
  accentBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 },
  name: { fontSize: 17, fontWeight: '800', color: colors.ink, letterSpacing: -0.2, fontFamily: font.family },
  hi: { fontSize: 12.5, color: colors.muted, marginTop: 2, fontWeight: '500', fontFamily: font.family },
  catBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  catTxt: { fontSize: 10.5, fontWeight: '800', fontFamily: font.family },

  priceBox: { marginTop: 16 },
  spark: { marginTop: 8 },
  priceInfo: { marginTop: 12, gap: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.page },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  infoDot: { width: 6, height: 6, borderRadius: 3 },
  infoMarket: { flex: 1, fontSize: 12, fontWeight: '700', color: colors.ink, fontFamily: font.family },
  priceInfoText: { fontSize: 11.5, color: colors.muted, fontFamily: font.family },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginVertical: 2 },
  tag: { backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2 },
  tagTxt: { fontSize: 10.5, fontWeight: '600', color: colors.forest700, fontFamily: font.family },
  ownerPriceRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    flexWrap: 'wrap', paddingVertical: 8, gap: 6,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  ownerPriceLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  ownerPriceValue: { fontSize: 16, fontWeight: '800', color: colors.forest800 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline' },
  price: {
    fontSize: 32, fontWeight: '800', color: colors.forest800, letterSpacing: -1,
    fontFamily: font.family, fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 13, color: colors.muted, marginLeft: 4, fontWeight: '600', fontFamily: font.family },
  bulkSub: { fontSize: 11.5, color: colors.pinkDeep, fontWeight: '700', marginTop: 3, fontFamily: font.family },

  cardFoot: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.page,
  },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chg: { fontSize: 12, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  steady: { fontSize: 11.5, color: colors.faint, fontWeight: '600', fontFamily: font.family },
  trendWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  trendLink: { fontSize: 12.5, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  trendArrow: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.forest800, alignItems: 'center', justifyContent: 'center' },
  trendArrowTxt: { color: '#fff', fontSize: 12, fontWeight: '800', marginTop: -1 },
});
