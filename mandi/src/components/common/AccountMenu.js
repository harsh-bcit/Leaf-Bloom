import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, font, shadow } from '../../theme';
import { UserIcon, ChevronDownIcon, LogOutIcon, ShieldIcon } from './Icons';
import { noTranslateRef } from '../../utils/translate';

const ROLE_LABEL = { owner: 'Owner', merchant: 'Merchant', admin: 'Admin', consumer: 'Consumer' };

export default function AccountMenu({ user, role, signOut, onOpenAuth, compact }) {
  const [open, setOpen] = useState(false);

  if (!user) {
    return (
      <Pressable onPress={onOpenAuth} accessibilityRole="button" accessibilityLabel="Sign in or create account"
        style={({ hovered, pressed }) => [styles.signIn, (hovered || pressed) && styles.signInHover, compact && styles.signInCompact]}>
        <UserIcon size={16} color={colors.forest800} />
        {!compact && <Text style={styles.signInTxt}>Sign in</Text>}
      </Pressable>
    );
  }

  const name = user.user_metadata?.full_name || (user.email ? user.email.split('@')[0] : 'Account');
  const initial = name.trim().charAt(0).toUpperCase() || 'U';

  return (
    <View style={{ position: 'relative', zIndex: 60 }}>
      <Pressable onPress={() => setOpen(o => !o)} accessibilityRole="button" accessibilityLabel="Account menu" accessibilityState={{ expanded: open }}
        style={({ hovered }) => [styles.trigger, (hovered || open) && styles.triggerOn]}>
        <View style={styles.avatar}><Text style={styles.avatarTxt}>{initial}</Text></View>
        {!compact && (
          <>
            <Text ref={noTranslateRef} style={styles.triggerName} numberOfLines={1}>{name}</Text>
            <ChevronDownIcon size={14} color="rgba(255,255,255,0.75)" />
          </>
        )}
      </Pressable>

      {open && (
        <>
          <Pressable style={styles.scrim} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
          <View style={styles.menu}>
            <View style={styles.menuHead}>
              <View style={[styles.avatar, styles.avatarLg]}><Text style={[styles.avatarTxt, { fontSize: 17 }]}>{initial}</Text></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text ref={noTranslateRef} style={styles.menuName} numberOfLines={1}>{name}</Text>
                <Text ref={noTranslateRef} style={styles.menuMail} numberOfLines={1}>{user.email}</Text>
              </View>
            </View>
            {!!role && (
              <View style={styles.roleRow}>
                <ShieldIcon size={14} color={colors.green500} />
                <Text style={styles.roleTxt}>{ROLE_LABEL[role] || role} account</Text>
              </View>
            )}
            <View style={styles.divider} />
            <Pressable onPress={() => { setOpen(false); signOut(); }} accessibilityRole="button"
              style={({ hovered }) => [styles.item, hovered && styles.itemHover]}>
              <LogOutIcon size={16} color={colors.pinkDeep} />
              <Text style={styles.itemTxtDanger}>Sign out</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  signIn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 38, paddingHorizontal: 16, borderRadius: 999,
    backgroundColor: colors.cream, boxShadow: '0 2px 10px rgba(0,0,0,0.22)',
  },
  signInCompact: { width: 38, paddingHorizontal: 0, justifyContent: 'center' },
  signInHover: { backgroundColor: '#fff' },
  signInTxt: { color: colors.forest800, fontWeight: '800', fontSize: 13.5, fontFamily: font.family },

  trigger: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 4, paddingRight: 12, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', maxWidth: 220,
  },
  triggerOn: { backgroundColor: 'rgba(255,255,255,0.17)' },
  avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  avatarLg: { width: 40, height: 40, borderRadius: 20 },
  avatarTxt: { color: colors.forest950, fontWeight: '800', fontSize: 13, fontFamily: font.family },
  triggerName: { color: '#fff', fontWeight: '700', fontSize: 13, maxWidth: 110, fontFamily: font.family },

  scrim: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 1 },
  menu: {
    position: 'absolute', top: 48, right: 0, width: 270, zIndex: 2, backgroundColor: '#fff', borderRadius: 18, padding: 8,
    borderWidth: 1, borderColor: colors.line, boxShadow: shadow.pop,
  },
  menuHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  menuName: { fontSize: 14.5, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  menuMail: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.family },
  roleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginHorizontal: 10, marginBottom: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.mintSoft },
  roleTxt: { fontSize: 12, fontWeight: '800', color: colors.forest700, fontFamily: font.family },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 6, marginHorizontal: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 11 },
  itemHover: { backgroundColor: colors.pinkSoft },
  itemTxtDanger: { fontSize: 14, fontWeight: '700', color: colors.pinkDeep, fontFamily: font.family },
});
