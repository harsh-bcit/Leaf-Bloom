import React from 'react';
import { View, Text, Image, Pressable, StyleSheet } from 'react-native';
import { colors, font, fontDisplay, MAX_W } from '../../theme';
import { noTranslateRef } from '../../utils/translate';
import { ArrowUpIcon } from './Icons';

const logo = require('../../../assets/logo-full.png');

export default function Footer({ nav = [], onNavigate, onOpenAuth, signedIn }) {
  return (
    <View style={styles.outer}>
      <View style={styles.wrap}>
        <View style={styles.topRow}>
          <View style={styles.brandCol}>
            <View style={styles.brandRow}>
              <View style={styles.logoWrap}><Image source={logo} style={styles.logo} resizeMode="contain" /></View>
              <View>
                <Text ref={noTranslateRef} style={styles.brandTitle}>Leaf <Text style={{ color: colors.pink }}>&amp;</Text> Bloom</Text>
                <Text style={styles.tagline}>Nature's goodness, grown organically.</Text>
              </View>
            </View>
            <Text style={styles.note}>
              Gurgaon District, Haryana. Official wholesale modal prices from Agmarknet and data.gov.in, standardised to ₹/kg (Rs/quintal ÷ 100) for easy comparison.
            </Text>
          </View>

          <View style={styles.col}>
            <Text style={styles.colHead}>EXPLORE</Text>
            {nav.map(n => (
              <Pressable key={n.key} onPress={() => onNavigate && onNavigate(n.key)} accessibilityRole="link">
                {({ hovered }) => <Text style={[styles.link, hovered && styles.linkHover]}>{n.label}</Text>}
              </Pressable>
            ))}
            {!signedIn && (
              <Pressable onPress={onOpenAuth} accessibilityRole="link">
                {({ hovered }) => <Text style={[styles.link, hovered && styles.linkHover]}>Sign in or register</Text>}
              </Pressable>
            )}
          </View>

          <View style={styles.col}>
            <Text style={styles.colHead}>ABOUT THE DATA</Text>
            <Text style={styles.plain}>Prices refresh automatically every few minutes.</Text>
            <Text style={styles.plain}>Sources: Agmarknet · Data.gov.in</Text>
            <Text style={styles.plain}>Rates shown in English or हिंदी.</Text>
          </View>
        </View>

        <View style={styles.bottomBar}>
          <Text style={styles.copy}>
            © {new Date().getFullYear()} <Text ref={noTranslateRef}>Leaf &amp; Bloom</Text>. All rights reserved.
          </Text>
          <Text style={styles.badge}>Powered by official mandi feeds</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', backgroundColor: colors.forest950, marginTop: 48 },
  wrap: { width: '100%', maxWidth: MAX_W + 40, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 40, paddingBottom: 24 },
  topRow: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 36, paddingBottom: 28,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  brandCol: { flexGrow: 2, flexBasis: 320, minWidth: 260, maxWidth: 480 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoWrap: { width: 56, height: 56, borderRadius: 16, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', padding: 4 },
  logo: { width: 48, height: 48 },
  brandTitle: { fontSize: 22, fontWeight: '600', color: '#fff', fontFamily: fontDisplay.family, letterSpacing: -0.3 },
  tagline: { fontSize: 13, fontWeight: '600', color: colors.mintOnDark, marginTop: 2, fontFamily: font.family },
  note: { fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 20, marginTop: 16, fontFamily: font.family },
  col: { flexGrow: 1, flexBasis: 180, minWidth: 160, gap: 10 },
  colHead: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6, color: colors.lime, marginBottom: 4, fontFamily: font.family },
  link: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.82)', fontFamily: font.family },
  linkHover: { color: '#fff', textDecorationLine: 'underline' },
  plain: { fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 19, fontFamily: font.family },
  bottomBar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', paddingTop: 18, gap: 8 },
  copy: { fontSize: 12, color: 'rgba(255,255,255,0.5)', fontFamily: font.family },
  badge: {
    fontSize: 11.5, fontWeight: '700', color: colors.mintOnDark, backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: 'hidden', fontFamily: font.family,
  },
});
