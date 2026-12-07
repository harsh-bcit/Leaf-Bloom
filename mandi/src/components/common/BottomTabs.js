import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, font, shadow, DOCK_H } from '../../theme';
import NavIcon from './NavIcon';
import { SearchIcon, UserIcon } from './Icons';

// Phone navigation: the same destinations as the top bar, within thumb reach.
export default function BottomTabs({ nav, activeKey, onNavigate, onSearch, user, onOpenAuth }) {
  const tabs = nav.map(n => ({ ...n, label: n.short || n.label }));
  return (
    <View style={styles.dock} accessibilityRole="tablist">
      {tabs.map(t => {
        const on = t.key === activeKey;
        return (
          <Pressable key={t.key} onPress={() => onNavigate(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={styles.tab}>
            <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
              <NavIcon name={t.icon} size={21} color={on ? colors.forest800 : colors.muted} sw={on ? 2.3 : 2} />
              {t.live && <View style={styles.liveDot} />}
            </View>
            <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>{t.label}</Text>
          </Pressable>
        );
      })}
      {onSearch && (
        <Pressable onPress={onSearch} accessibilityRole="button" accessibilityLabel="Search commodities" style={styles.tab}>
          <View style={styles.iconWrap}><SearchIcon size={21} color={colors.muted} /></View>
          <Text style={styles.label}>Search</Text>
        </Pressable>
      )}
      {!user && (
        <Pressable onPress={onOpenAuth} accessibilityRole="button" accessibilityLabel="Sign in" style={styles.tab}>
          <View style={styles.iconWrap}><UserIcon size={21} color={colors.muted} /></View>
          <Text style={styles.label}>Sign in</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row', alignItems: 'stretch', backgroundColor: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(14px)',
    borderTopWidth: 1, borderTopColor: colors.line, boxShadow: shadow.dock,
    minHeight: DOCK_H, paddingBottom: 'env(safe-area-inset-bottom)', zIndex: 900,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 6, paddingBottom: 4, minWidth: 0 },
  iconWrap: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconWrapOn: { backgroundColor: colors.mint },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted, fontFamily: font.family },
  labelOn: { color: colors.forest800, fontWeight: '800' },
  liveDot: { position: 'absolute', top: 3, right: 11, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.pink, borderWidth: 1.5, borderColor: '#fff' },
});
