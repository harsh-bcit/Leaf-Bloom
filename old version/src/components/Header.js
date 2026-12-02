import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { colors, font, MAX_W } from '../theme';
import { amount } from '../utils';

const logoMark = require('../../assets/logo-mark.png');

function Ticker({ items, onSelect }) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);

  useEffect(() => {
    if (!w) return;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, { toValue: -w, duration: w * 32, easing: Easing.linear, useNativeDriver: false })
    );
    loop.start();
    return () => loop.stop();
  }, [w]);

  const row = (key, measure) => (
    <View key={key} style={styles.tickRow} onLayout={measure ? (e) => setW(e.nativeEvent.layout.width) : undefined}>
      {items.slice(0, 8).map(it => {
        const id = it.id;
        return (
          <Pressable key={id} style={styles.tickItem} onPress={() => onSelect(id)}>
            <Text style={styles.tickName}>{it.en}</Text>
            <Text style={styles.tickPrice}>{amount(it.price, it.symbol)} {it.unit}</Text>
            <Text style={[styles.tickChg, { color: it.freshness === 'CURRENT' ? colors.mintOnDark : colors.pinkOnDark }]}>
              {it.marketDate}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.tickBar}>
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
        {row('a', true)}
        {row('b', false)}
      </Animated.View>
    </View>
  );
}

export default function Header({ items, onSelect, onHome }) {
  const small = useWindowDimensions().width < 480;
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <View style={styles.inner}>
          <Pressable onPress={onHome} style={styles.brand} accessibilityRole="link">
            <View style={styles.badge}>
              <Image source={logoMark} style={styles.badgeImg} resizeMode="contain" />
            </View>
            <Text style={[styles.brandText, small && { fontSize: 16 }]} numberOfLines={1}>Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom</Text>
          </Pressable>
          <View style={styles.live}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText} numberOfLines={1}>{small ? 'Gurgaon' : 'Gurgaon · Haryana'}</Text>
          </View>
        </View>
      </View>
      <Ticker items={items} onSelect={onSelect} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.forest800, zIndex: 50 },
  bar: { backgroundColor: colors.forest800 },
  inner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 8,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  badge: {
    width: 64, height: 36, borderRadius: 10, backgroundColor: colors.cream, alignItems: 'center',
    justifyContent: 'center', overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
  },
  badgeImg: { width: 60, height: 20 },
  brandText: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.2, fontFamily: font.family },
  live: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 0, marginLeft: 10 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime, boxShadow: '0 0 0 3px rgba(141,184,30,0.25)' },
  liveText: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '500', fontFamily: font.family },
  tickBar: {
    backgroundColor: colors.forest900, overflow: 'hidden', height: 34, justifyContent: 'center',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)',
  },
  tickRow: { flexDirection: 'row', alignItems: 'center' },
  tickItem: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14 },
  tickName: { color: '#fff', fontSize: 12, fontWeight: '700', fontFamily: font.family },
  tickPrice: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontFamily: font.family },
  tickChg: { fontSize: 12, fontWeight: '600', fontFamily: font.family },
});
