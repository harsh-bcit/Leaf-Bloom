import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { colors, font, shadow, MAX_W } from '../../theme';
import { amount, pct, clock } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { noTranslateRef } from '../../utils/translate';
import NavIcon from './NavIcon';
import AccountMenu from './AccountMenu';

const logoFull = require('../../../assets/logo-full.png');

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
      {items.slice(0, 10).map(it => {
        const up = (it.changePct ?? 0) >= 0;
        const hasChg = Number.isFinite(it.changePct) && it.changePct !== 0;
        return (
          <Pressable key={it.id} style={styles.tickItem} onPress={() => onSelect(it.id)}>
            <Text style={styles.tickName}>{it.en} · {it.market}</Text>
            <Text style={styles.tickPrice}>{amount(it.price, it.symbol)}</Text>
            {hasChg && (
              <Text style={[styles.tickChg, { color: up ? colors.mintOnDark : colors.pinkOnDark }]}>
                {up ? '▲' : '▼'} {pct(Math.abs(it.changePct), false)}
              </Text>
            )}
            <Text style={styles.tickSep}>•</Text>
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


function statusOf(feed, items) {
  if (feed?.pending) return { tone: 'sync', text: 'Syncing prices…' };
  if (feed?.hasError) return { tone: 'off', text: 'Prices offline' };
  const at = feed?.checkedAt ? new Date(feed.checkedAt) : null;
  return { tone: 'live', text: at && !Number.isNaN(at.getTime()) ? 'Live · ' + clock(at) : 'Live prices' };
}

const TONE = { live: '#22C55E', sync: '#EAB308', off: '#EF4444' };

export default function Header({ items, feed, lang, setLang, onSelect, onHome, onOpenAuth, nav = [], activeKey, onNavigate }) {
  const { width } = useWindowDimensions();
  const phone = width < 900;
  const { user, role, signOut } = useAuth();

  // Pick the richest header layout that actually fits, so nothing overlaps.
  const BRAND_W = 175;
  const LANG_W = 80;
  const ACCOUNT_W = 150;
  const GAPS = 22 * 2 + 10 * 2;
  const room = Math.min(width, MAX_W + 80); // the header is centred and capped in width
  const linksWidth = (short, icons) =>
    nav.reduce((sum, n) => {
      const label = (short && n.short) || n.label;
      return sum + label.length * 7.6 + 24 + (icons ? 20 : 0) + (n.live ? 12 : 0) + 4;
    }, 0);
  const statusWidth = { text: 135, dot: 38, none: 0 };
  const layouts = [
    { short: false, icons: true, status: 'text' },
    { short: false, icons: true, status: 'dot' },
    { short: true, icons: true, status: 'dot' },
    { short: true, icons: true, status: 'none' },
    { short: true, icons: false, status: 'none' },
  ];
  const layout =
    layouts.find(l =>
      room >= 28 + BRAND_W + LANG_W + ACCOUNT_W + GAPS + linksWidth(l.short, l.icons) + statusWidth[l.status]
    ) || layouts[layouts.length - 1];
  const labelOf = (n) => (layout.short && n.short) || n.label;
  const status = statusOf(feed, items);

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <View style={[styles.inner, phone && { paddingHorizontal: 12, height: 56 }]}>
          <Pressable onPress={onHome} style={styles.brand} accessibilityRole="link" accessibilityLabel="Leaf and Bloom home">
            <View style={[styles.badge, phone && styles.badgeSmall]}>
              <Image source={logoFull} style={[styles.badgeImg, phone && styles.badgeImgSmall]} resizeMode="contain" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text ref={noTranslateRef} style={[styles.brandText, phone && { fontSize: 16 }]} numberOfLines={1}>
                Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom
              </Text>
              {!phone && <Text style={styles.brandSub}>GURGAON MANDI</Text>}
            </View>
          </Pressable>

          {!phone && (
            <View style={styles.links} accessibilityRole="tablist">
              {nav.map(n => {
                const on = n.key === activeKey;
                return (
                  <Pressable key={n.key} onPress={() => onNavigate(n.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                    style={({ hovered }) => [styles.link, hovered && !on && styles.linkHover, on && styles.linkOn]}>
                    {layout.icons && <NavIcon name={n.icon} size={16} color={on ? '#fff' : 'rgba(255,255,255,0.72)'} sw={on ? 2.3 : 2} />}
                    <Text style={[styles.linkTxt, on && styles.linkTxtOn]} numberOfLines={1}>{labelOf(n)}</Text>
                    {n.live && <View style={styles.pulse} />}
                    {on && <View style={styles.underline} />}
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.actions}>
            {!phone && layout.status !== 'none' && (
              <View style={styles.status} accessibilityLabel={status.text}>
                <View style={[styles.statusDot, { backgroundColor: TONE[status.tone], boxShadow: `0 0 0 3px ${TONE[status.tone]}40` }]} />
                {layout.status === 'text' && <Text style={styles.statusTxt} numberOfLines={1}>{status.text}</Text>}
              </View>
            )}

            <View ref={noTranslateRef} style={styles.langToggle}>
              {[['en', 'EN'], ['hi', 'हि']].map(([k, label]) => (
                <Pressable key={k} onPress={() => setLang(k)} accessibilityRole="button" accessibilityLabel={k === 'en' ? 'English' : 'Hindi'}
                  style={[styles.langBtn, lang === k && styles.langOn]}>
                  <Text style={[styles.langTxt, lang === k && styles.langTxtOn]}>{label}</Text>
                </Pressable>
              ))}
            </View>

            <AccountMenu user={user} role={role} signOut={signOut} onOpenAuth={onOpenAuth} compact={phone || width < 900} />
          </View>
        </View>
      </View>
      {items.length > 0 && <Ticker items={items} onSelect={onSelect} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.forest900, zIndex: 999, boxShadow: shadow.nav },
  bar: { position: 'relative', zIndex: 2, backgroundColor: colors.forest800 },
  inner: {
    width: '100%', maxWidth: MAX_W + 40, alignSelf: 'center', paddingHorizontal: 20, height: 66, gap: 22,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, flexShrink: 1, minWidth: 0 },
  badge: {
    width: 42, height: 42, borderRadius: 13, backgroundColor: colors.cream, alignItems: 'center',
    justifyContent: 'center', padding: 3, overflow: 'hidden', boxShadow: '0 2px 10px rgba(0,0,0,0.28)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', flexShrink: 0,
  },
  badgeSmall: { width: 36, height: 36, borderRadius: 11, padding: 2 },
  badgeImg: { width: 36, height: 36, resizeMode: 'contain' },
  badgeImgSmall: { width: 32, height: 32 },
  brandText: { color: '#fff', fontSize: 18.5, fontWeight: '800', letterSpacing: -0.3, fontFamily: font.family },
  brandSub: { color: colors.mintOnDark, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.6, marginTop: 1, fontFamily: font.family },

  links: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0, justifyContent: 'flex-start', marginRight: 14 },
  link: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: 12,
    position: 'relative', transitionProperty: 'background-color', transitionDuration: '150ms',
  },
  linkHover: { backgroundColor: 'rgba(255,255,255,0.08)' },
  linkOn: { backgroundColor: 'rgba(255,255,255,0.12)' },
  linkTxt: { color: 'rgba(255,255,255,0.78)', fontSize: 13.5, fontWeight: '700', fontFamily: font.family },
  linkTxtOn: { color: '#fff' },
  underline: { position: 'absolute', left: 12, right: 12, bottom: -13, height: 3, borderRadius: 3, backgroundColor: colors.lime },
  pulse: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.pinkOnDark },

  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 },
  status: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 36, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusTxt: { color: 'rgba(255,255,255,0.88)', fontSize: 12, fontWeight: '700', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  langToggle: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.09)', borderRadius: 999, padding: 3,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  langBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, minWidth: 32, alignItems: 'center' },
  langOn: { backgroundColor: colors.cream },
  langTxt: { fontSize: 11.5, fontWeight: '800', color: 'rgba(255,255,255,0.8)', fontFamily: font.family },
  langTxtOn: { color: colors.forest800 },

  tickBar: {
    zIndex: 1,
    backgroundColor: colors.forest950, overflow: 'hidden', height: 32, justifyContent: 'center',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)',
  },
  tickRow: { flexDirection: 'row', alignItems: 'center' },
  tickItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14 },
  tickName: { color: '#fff', fontSize: 12, fontWeight: '700', fontFamily: font.family },
  tickPrice: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  tickChg: { fontSize: 11, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  tickSep: { color: 'rgba(255,255,255,0.2)', fontSize: 11, marginLeft: 8 },
});