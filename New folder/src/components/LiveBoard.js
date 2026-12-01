import React from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, shadow, MAX_W } from '../theme';
import { amount, clock } from '../utils';

export const useCols = () => {
  const { width } = useWindowDimensions();
  return width < 560 ? 2 : width < 860 ? 3 : width < 1120 ? 4 : 5;
};

function PriceCard({ item, lang, onPress, active }) {
  const current = item.freshness === 'CURRENT';
  const primary = lang === 'hi' ? item.hi : item.en;
  const secondary = lang === 'hi' ? item.en : item.hi;
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered, pressed }) => [styles.card, (hovered || pressed) && styles.cardHover, active && styles.cardActive]}
    >
      <View style={styles.top}>
        <View style={{ flex: 1, paddingRight: 6 }}>
          <Text style={styles.name}>{primary}</Text>
          <Text style={styles.hi}>{secondary}</Text>
        </View>
        <Text style={styles.cat}>{item.category}</Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 14 }}>
        <Text style={styles.price}>{amount(item.price, item.symbol)}</Text>
        <Text style={styles.unit}>{item.unit}</Text>
      </View>
      <View style={[styles.pill, { backgroundColor: current ? colors.mintSoft : colors.pinkSoft }]}>
        <Text style={[styles.chg, { color: current ? colors.green500 : colors.pinkDeep }]}>
          {current ? 'Market date' : item.freshness.toLowerCase().replace('_', ' ')} · {item.marketDate}
        </Text>
      </View>
    </Pressable>
  );
}

export default function LiveBoard({ items, feed, lang, onSelect, selectedId }) {
  const cols = useCols();
  const gap = 12;
  return (
    <View style={styles.wrap}>
      <View style={styles.headRow}>
        <Text style={styles.h2}>Live board</Text>
        <Text style={styles.updated}>{[feed.retrievedAt && 'Checked ' + clock(new Date(feed.retrievedAt)), feed.status || (items.length ? 'Gurgaon APMC' : 'No Gurgaon prices returned')].filter(Boolean).join(' · ')}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }}>
        {items.map((it) => (
          <View key={it.id} style={{ width: `${100 / cols}%`, padding: gap / 2 }}>
            <PriceCard item={it} lang={lang} active={it.id === selectedId} onPress={() => onSelect(it.id)} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 30 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', paddingHorizontal: 4, marginBottom: 12, gap: 6 },
  h2: { fontSize: 24, fontWeight: '800', color: colors.forest800, letterSpacing: -0.4, fontFamily: font.family },
  updated: { fontSize: 12.5, color: colors.muted, fontFamily: font.family },
  card: {
    backgroundColor: colors.card, borderRadius: 18, padding: 16, boxShadow: shadow.card,
    borderWidth: 1.5, borderColor: 'transparent', transitionDuration: '160ms', transitionProperty: 'transform, box-shadow',
  },
  cardHover: { transform: [{ translateY: -3 }], boxShadow: shadow.lift },
  cardActive: { borderColor: colors.green400 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  name: { fontSize: 15.5, fontWeight: '700', color: colors.green500, fontFamily: font.family },
  hi: { fontSize: 12.5, color: colors.muted, marginTop: 3, fontFamily: font.family },
  cat: { fontSize: 12.5, color: colors.muted, fontFamily: font.family },
  price: { fontSize: 27, fontWeight: '800', color: colors.forest800, letterSpacing: -0.6, fontFamily: font.family },
  unit: { fontSize: 12.5, color: colors.muted, marginLeft: 2, fontFamily: font.family },
  pill: { alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  chg: { fontSize: 12.5, fontWeight: '700', fontFamily: font.family },
});
