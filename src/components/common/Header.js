import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Animated, Easing, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { colors, font, MAX_W } from '../../theme';
import { amount, pct } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { noTranslateRef } from '../../utils/translate';
import { UserIcon } from './Icons';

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
            <Text style={styles.tickName}>{it.en}</Text>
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

export default function Header({ items, feed, lang, setLang, onSelect, onHome, onOpenAuth }) {
  const small = useWindowDimensions().width < 560;
  const { user, signOut } = useAuth();
  const role = user?.user_metadata?.role;
  const source = !items.length || feed?.hasError ? 'none' : (feed?.dataSource || 'server');
  const dotStyle = source === 'api'
    ? styles.liveDotApi
    : source === 'supabase' || source === 'server'
      ? styles.liveDotServer
      : source === 'folder'
        ? styles.liveDotFolder
        : styles.liveDotOffline;

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        <View style={[styles.inner, small && { paddingHorizontal: 10, paddingVertical: 8, gap: 8 }]}>
          <Pressable onPress={onHome} style={[styles.brand, small && { gap: 8 }]} accessibilityRole="link">
            <View style={[styles.badge, small && styles.badgeSmall]}>
              <Image source={logoFull} style={[styles.badgeImg, small && styles.badgeImgSmall]} resizeMode="contain" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text ref={noTranslateRef} style={[styles.brandText, small && { fontSize: 15.5 }]} numberOfLines={1}>
                Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom
              </Text>
              {!small && <Text style={styles.brandSub}>GURGAON MANDI BOARD</Text>}
            </View>
          </Pressable>

          <View style={[styles.actions, small && { gap: 6 }]}>
            {!small && (
              <Pressable style={styles.livePill} onPress={() => window.location.assign('/live')} accessibilityRole="link">
                <View style={[styles.liveDot, dotStyle]} />
                <Text style={styles.liveText} numberOfLines={1}>Mandi Table</Text>
              </Pressable>
            )}

            {user ? (
              <View style={styles.userGroup}>
                {!small && role && (
                  <View style={[styles.roleBadge, role === 'merchant' && styles.roleBadgeMerchant]}>
                    <Text style={styles.roleBadgeTxt}>{role.toUpperCase()}</Text>
                  </View>
                )}
                <Pressable
                  style={[styles.authBtn, small && { paddingHorizontal: 9, paddingVertical: 6 }]}
                  onPress={signOut}
                  accessibilityRole="button"
                  accessibilityLabel="Logout"
                >
                  <UserIcon size={15} color="#fff" />
                  <Text style={[styles.authBtnText, small && { fontSize: 11 }]} numberOfLines={1}>
                    {small ? 'Logout' : `${user.email.split('@')[0]} · Logout`}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[styles.userIconBtn, small && styles.userIconBtnSmall]}
                onPress={onOpenAuth}
                accessibilityRole="button"
                accessibilityLabel="Login or Sign up"
              >
                <UserIcon size={small ? 17 : 18} color={colors.forest800} />
              </Pressable>
            )}

            <View ref={noTranslateRef} style={[styles.langToggle, small && { padding: 2 }]}>
              {[['en', 'EN'], ['hi', 'हि']].map(([k, label]) => (
                <Pressable
                  key={k}
                  onPress={() => setLang(k)}
                  style={[styles.langBtn, small && { paddingHorizontal: 7, paddingVertical: 4 }, lang === k && styles.langOn]}
                >
                  <Text style={[styles.langTxt, small && { fontSize: 11 }, lang === k && styles.langTxtOn]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </View>
      <Ticker items={items} onSelect={onSelect} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.forest800, zIndex: 999 },
  bar: { backgroundColor: colors.forest800 },
  inner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 9, gap: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  badge: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cream, alignItems: 'center',
    justifyContent: 'center', padding: 3, overflow: 'hidden', boxShadow: '0 2px 10px rgba(0,0,0,0.28)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', flexShrink: 0,
  },
  badgeSmall: { width: 36, height: 36, borderRadius: 10, padding: 2 },
  badgeImg: { width: 38, height: 38, resizeMode: 'contain' },
  badgeImgSmall: { width: 32, height: 32 },
  brandText: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.3, fontFamily: font.family },
  brandSub: { color: colors.mintOnDark, fontSize: 9.5, fontWeight: '700', letterSpacing: 1.4, marginTop: 1, fontFamily: font.family },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)',
  },
  headerLogo: { maxWidth: '100%', resizeMode: 'contain' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime, boxShadow: '0 0 0 3px rgba(141,184,30,0.28)' },
  liveDotApi: { backgroundColor: '#22C55E', boxShadow: '0 0 0 3px rgba(34,197,94,0.28)' },
  liveDotServer: { backgroundColor: '#3B82F6', boxShadow: '0 0 0 3px rgba(59,130,246,0.28)' },
  liveDotFolder: { backgroundColor: '#EAB308', boxShadow: '0 0 0 3px rgba(234,179,8,0.28)' },
  liveDotOffline: { backgroundColor: '#EF4444', boxShadow: '0 0 0 3px rgba(239,68,68,0.28)' },
  liveText: { color: '#fff', fontSize: 12.5, fontWeight: '600', fontFamily: font.family },
  userGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roleBadge: {
    backgroundColor: colors.green600, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
  },
  roleBadgeMerchant: {
    backgroundColor: colors.pinkDeep,
  },
  roleBadgeTxt: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.8, fontFamily: font.family },
  authBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)',
  },
  authBtnText: { color: '#fff', fontSize: 12.5, fontWeight: '700', fontFamily: font.family },
  userIconBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.cream,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
  },
  userIconBtnSmall: { width: 34, height: 34, borderRadius: 17 },
  langToggle: {
    flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 20, padding: 3,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  langBtn: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 16 },
  langOn: { backgroundColor: colors.cream },
  langTxt: { fontSize: 11.5, fontWeight: '800', color: 'rgba(255,255,255,0.8)', fontFamily: font.family },
  langTxtOn: { color: colors.forest800 },
  tickBar: {
    backgroundColor: colors.forest950, overflow: 'hidden', height: 34, justifyContent: 'center',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
  },
  tickRow: { flexDirection: 'row', alignItems: 'center' },
  tickItem: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 14 },
  tickName: { color: '#fff', fontSize: 12, fontWeight: '700', fontFamily: font.family },
  tickPrice: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '600', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  tickChg: { fontSize: 11, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  tickSep: { color: 'rgba(255,255,255,0.2)', fontSize: 11, marginLeft: 8 },
});
