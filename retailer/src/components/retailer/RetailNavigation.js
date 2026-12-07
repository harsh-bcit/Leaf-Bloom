import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font } from '../../theme';

const tabs = [['shop', 'Shop'], ['cart', 'Cart'], ['checkout', 'Checkout'], ['orders', 'My Orders']];

export function RetailNav({ screen, count, navigate, canCheckout }) {
  return (
    <View style={styles.bar}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map(([key, label]) => {
          const selected = key === screen;
          const disabled = key === 'checkout' && !canCheckout && !selected;
          return (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected, disabled }}
              disabled={disabled} onPress={() => navigate(key)}
              style={({ hovered }) => [styles.tab, hovered && !disabled && styles.hover, selected && styles.active]}>
              <Text style={[styles.label, selected && styles.selected, disabled && styles.disabled]}>
                {label}{key === 'cart' && count > 0 ? ' (' + count + ')' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { maxWidth: '100%' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', backgroundColor: '#fff', borderRadius: 28, padding: 4 },
  tab: { paddingHorizontal: 9, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 24, transitionDuration: '150ms', transitionProperty: 'background-color' },
  hover: { backgroundColor: colors.mintSoft },
  active: { backgroundColor: colors.forest800 },
  label: { fontFamily: font.family, color: colors.forest800, fontWeight: '700', fontSize: 13 },
  selected: { color: '#fff' }, disabled: { opacity: 0.55 },
});
