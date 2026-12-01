import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { colors, font, MAX_W } from '../theme';

const logo = require('../../assets/logo-full.png');

export default function Footer() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.note}>
        Gurgaon district, Haryana · Wholesale modal prices from data.gov.in and MandiBhavAajKa. Rates marked ₹/kg use the unit reported by the provider.
      </Text>
      <View style={styles.brand}>
        <Image source={logo} style={styles.logo} resizeMode="contain" />
      </View>
      <Text style={styles.copy}>© {new Date().getFullYear()} Leaf &amp; Bloom · Nature's Goodness, Grown Organically.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 36, paddingBottom: 40, alignItems: 'center' },
  note: { fontSize: 12.5, color: colors.muted, textAlign: 'center', lineHeight: 19, maxWidth: 640, fontFamily: font.family },
  brand: { marginTop: 28, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.cream, boxShadow: '0 4px 18px rgba(12,76,0,0.08)' },
  logo: { width: 200, height: 200 },
  copy: { fontSize: 12, color: colors.faint, marginTop: 18, fontFamily: font.family },
});
