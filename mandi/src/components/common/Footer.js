import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { colors, font, MAX_W } from '../../theme';
import { noTranslateRef } from '../../utils/translate';

const logo = require('../../../assets/logo-full.png');

export default function Footer() {
  return (
    <View style={styles.outer}>
      <View style={styles.wrap}>
        <View style={styles.topRow}>
          <View style={styles.brandCard}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
          </View>
          <View style={styles.infoCol}>
            <Text ref={noTranslateRef} style={styles.brandTitle}>
              Leaf <Text style={{ color: colors.pink }}>&amp;</Text> Bloom
            </Text>
            <Text style={styles.tagline}>Nature's Goodness, Grown Organically.</Text>
            <Text style={styles.note}>
              Gurgaon District, Haryana · Official wholesale modal prices sourced from Agmarknet &amp; data.gov.in. All rates are standardized to ₹/kg (Rs/quintal ÷ 100) for clear comparison.
            </Text>
          </View>
        </View>
        <View style={styles.bottomBar}>
          <Text style={styles.copy}>
            © {new Date().getFullYear()} <Text ref={noTranslateRef}>Leaf &amp; Bloom</Text>. All rights reserved.
          </Text>
          <Text style={styles.badge}>Powered by Official Mandi Feeds</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    width: '100%', backgroundColor: colors.cream, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 36,
  },
  wrap: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 32, paddingBottom: 28,
  },
  topRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24, paddingBottom: 24,
    borderBottomWidth: 1, borderBottomColor: colors.line,
  },
  brandCard: {
    alignItems: 'center', justifyContent: 'center',
  },
  logo: { width: 120, height: 120 },
  infoCol: { flex: 1, minWidth: 260 },
  brandTitle: { fontSize: 20, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  tagline: { fontSize: 13.5, fontWeight: '700', color: colors.green500, marginTop: 2, fontFamily: font.family },
  note: { fontSize: 12.5, color: colors.muted, lineHeight: 19, marginTop: 8, maxWidth: 620, fontFamily: font.family },
  bottomBar: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 16, gap: 8,
  },
  copy: { fontSize: 12, color: colors.faint, fontFamily: font.family },
  badge: {
    fontSize: 11.5, fontWeight: '700', color: colors.forest800, backgroundColor: colors.mintSoft,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, fontFamily: font.family,
  },
});
