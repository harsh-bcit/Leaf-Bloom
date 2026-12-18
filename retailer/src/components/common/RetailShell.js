import React from 'react';
import { View, Text, Image, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, shadow, MAX_W, DOCK_H } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import NavIcon from './NavIcon';
import AccountMenu from './AccountMenu';

const logo = require('../../../assets/logo-full.png');
const TABS = [
  { key: 'shop', label: 'Shop', icon: 'shop' },
  { key: 'cart', label: 'Cart', icon: 'cart' },
  { key: 'checkout', label: 'Checkout', icon: 'checkout' },
  { key: 'orders', label: 'My Orders', short: 'Orders', icon: 'orders' },
];

const OWNER_TABS = [
  {
    key: 'overview',
    label: 'Dashboard',
    icon: 'grid'
  },
  {
    key: 'products',
    label: 'Products',
    icon: 'grid'
  },
  {
    key: 'orders',
    label: 'Orders',
    icon: 'orders'
  },
  {
    key: 'storefront',
    label: 'View Store',
    icon: 'shop'
  }
];

// Frame for every retail screen: sticky top bar, content, and a thumb-reach tab bar on phones.
export default function RetailShell({ screen, cartCount = 0, canCheckout = false, navigate, requestLogin, logout, ownerMode = false, children }) {
  const { width } = useWindowDimensions();
  const phone = width < (ownerMode ? 900 : 820);
  const { user, role } = useAuth();
  const tabs = (ownerMode ? OWNER_TABS : TABS).map(t => ({
    ...t,
    badge: t.key === 'cart' ? cartCount : 0,
    disabled: t.key === 'checkout' && !canCheckout && screen !== 'checkout',
  }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <View style={styles.wrap}>
        <View style={[styles.inner, phone && { height: 56, paddingHorizontal: 12 }]}>
          <Pressable style={styles.brand} onPress={() => navigate(ownerMode ? 'overview' : 'shop')} accessibilityRole="link" accessibilityLabel="Leaf and Bloom store home">
            <View style={[styles.badge, phone && { width: 36, height: 36, borderRadius: 11 }]}>
              <Image source={logo} style={[styles.logo, phone && { width: 32, height: 32 }]} resizeMode="contain" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text style={[styles.brandName, phone && { fontSize: 16 }]} numberOfLines={1}>Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom</Text>
              {!phone && <Text style={styles.brandSub}>{ownerMode ? 'STORE MANAGEMENT' : 'FRESH GROCERY STORE'}</Text>}
            </View>
          </Pressable>

          {!phone && (
            <View style={styles.links} accessibilityRole="tablist">
              {tabs.map(t => {
                const on = t.key === screen;
                return (
                  <Pressable key={t.key} disabled={t.disabled} onPress={() => navigate(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on, disabled: t.disabled }}
                    style={({ hovered }) => [styles.link, hovered && !on && !t.disabled && styles.linkHover, on && styles.linkOn, t.disabled && { opacity: 0.45 }]}>
                    <NavIcon name={t.icon} size={16} color={on ? '#fff' : 'rgba(255,255,255,0.72)'} sw={on ? 2.3 : 2} />
                    <Text style={[styles.linkTxt, on && { color: '#fff' }]}>{t.label}</Text>
                    {t.badge > 0 && <View style={styles.badgePill}><Text style={styles.badgeTxt}>{t.badge}</Text></View>}
                    {on && <View style={styles.underline} />}
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.actions}>
            <AccountMenu user={user} role={role} signOut={logout} onOpenAuth={() => requestLogin({ screen: 'shop' })} compact={phone || width < 1000} />
          </View>
        </View>
      </View>

      <View style={{ flex: 1, minHeight: 0 }}>{children}</View>

      {phone && (
        <View style={styles.dock} accessibilityRole="tablist">
          {tabs.map(t => {
            const on = t.key === screen;
            return (
              <Pressable key={t.key} disabled={t.disabled} onPress={() => navigate(t.key)} accessibilityRole="tab" accessibilityState={{ selected: on, disabled: t.disabled }}
                style={[styles.tab, t.disabled && { opacity: 0.4 }]}>
                <View style={[styles.iconWrap, on && styles.iconWrapOn]}>
                  <NavIcon name={t.icon} size={21} color={on ? colors.forest800 : colors.muted} sw={on ? 2.3 : 2} />
                  {t.badge > 0 && <View style={[styles.badgePill, styles.tabBadge]}><Text style={styles.badgeTxt}>{t.badge}</Text></View>}
                </View>
                <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>{t.short || t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.forest800, zIndex: 999, boxShadow: shadow.nav },
  inner: { width: '100%', maxWidth: MAX_W + 40, alignSelf: 'center', paddingHorizontal: 20, height: 66, gap: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 11, flexShrink: 1, minWidth: 0 },
  badge: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', padding: 3, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', flexShrink: 0 },
  logo: { width: 36, height: 36 },
  brandName: { color: '#fff', fontSize: 18.5, fontWeight: '800', letterSpacing: -0.3, fontFamily: font.family },
  brandSub: { color: colors.mintOnDark, fontSize: 9.5, fontWeight: '800', letterSpacing: 1.6, marginTop: 1, fontFamily: font.family },
  links: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 14, borderRadius: 12, position: 'relative' },
  linkHover: { backgroundColor: 'rgba(255,255,255,0.08)' },
  linkOn: { backgroundColor: 'rgba(255,255,255,0.12)' },
  linkTxt: { color: 'rgba(255,255,255,0.78)', fontSize: 13.5, fontWeight: '700', fontFamily: font.family },
  underline: { position: 'absolute', left: 14, right: 14, bottom: -13, height: 3, borderRadius: 3, backgroundColor: colors.lime },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 },
  cartBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  badgePill: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: '#fff', fontSize: 10.5, fontWeight: '800', fontFamily: font.family, fontVariant: ['tabular-nums'] },
  cartBadge: { position: 'absolute', top: -6, right: -6, borderWidth: 2, borderColor: colors.forest800 },

  dock: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(14px)', borderTopWidth: 1, borderTopColor: colors.line, boxShadow: shadow.dock, minHeight: DOCK_H, paddingBottom: 'env(safe-area-inset-bottom)', zIndex: 900 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 6, paddingBottom: 4, minWidth: 0 },
  iconWrap: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconWrapOn: { backgroundColor: colors.mint },
  tabBadge: { position: 'absolute', top: -3, right: 4, borderWidth: 2, borderColor: '#fff' },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted, fontFamily: font.family },
  labelOn: { color: colors.forest800, fontWeight: '800' },
});
