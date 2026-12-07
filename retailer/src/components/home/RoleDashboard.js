import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, fontDisplay } from '../../theme';
import { LeafShape, BloomShape } from '../common/Icons';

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

const styles = StyleSheet.create({
  welcome: { borderRadius: 26, padding: 26, overflow: 'hidden', boxShadow: '0 14px 32px rgba(12,76,0,0.28)', backgroundColor: colors.forest800 },
  welcomeTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  roleBadgeTxt: { color: '#fff', fontSize: 10.5, fontWeight: '800', letterSpacing: 1, fontFamily: font.family },
  hello: { color: 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: '600', fontFamily: font.family, flexShrink: 1 },
  welcomeTitle: { color: '#fff', fontSize: 30, fontWeight: '600', letterSpacing: -0.6, marginTop: 12, fontFamily: fontDisplay.family },
  welcomeSub: { color: 'rgba(255,255,255,0.82)', fontSize: 14.5, lineHeight: 22, marginTop: 6, maxWidth: 560, fontFamily: font.family },
});
