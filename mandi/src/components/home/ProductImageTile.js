import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors, font } from '../../theme';

export default function ProductImageTile({ label, onPress, disabled = false }) {
  const Container = onPress ? Pressable : View;
  const interaction = onPress ? {
    accessibilityRole: 'button', disabled, onPress,
    style: ({ hovered, focused }) => [s.tile, !disabled && (hovered || focused) && s.highlight],
  } : { style: s.tile };

  return (
    <Container {...interaction}>
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke={colors.green600} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M4 18l5-5 3 3 4-5 4 4M19 2v6m-3-3h6" />
        <Circle cx={8} cy={9} r={1.4} />
      </Svg>
      <Text style={s.label}>{label}</Text>
    </Container>
  );
}

const s = StyleSheet.create({
  tile: { minHeight: 96, padding: 14, gap: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  highlight: { backgroundColor: colors.mintSoft, borderColor: colors.green600 },
  label: { fontFamily: font.family, fontSize: 14, color: colors.muted, textAlign: 'center' },
});
