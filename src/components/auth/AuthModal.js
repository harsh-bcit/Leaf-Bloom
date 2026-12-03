import React, { useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { colors, font, shadow } from '../../theme';
import { useAuth } from '../../context/AuthContext';
import { CloseIcon } from '../common/Icons';

function EyeToggle({ shown, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.eyeBtn} accessibilityLabel={shown ? 'Hide password' : 'Show password'}>
      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        {shown ? (
          <>
            <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <Path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <Line x1="1" y1="1" x2="23" y2="23" />
          </>
        ) : (
          <>
            <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <Circle cx="12" cy="12" r="3" />
          </>
        )}
      </Svg>
    </Pressable>
  );
}

function RoleCheckbox({ label, desc, checked, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.roleBox, checked && styles.roleBoxActive]}>
      <View style={[styles.checkbox, checked && styles.checkboxActive]}>
        {checked && (
          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M20 6L9 17l-5-5" />
          </Svg>
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.roleTitle, checked && styles.roleTitleActive]}>{label}</Text>
        <Text style={styles.roleDesc}>{desc}</Text>
      </View>
    </Pressable>
  );
}

export default function AuthModal({ visible, onClose }) {
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('consumer');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [closeHovered, setCloseHovered] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfo('');
    setShowPass(false);
    setShowConfirmPass(false);
  };

  const submit = async () => {
    setError('');
    setInfo('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (mode === 'forgot') {
      setBusy(true);
      try {
        await resetPassword(cleanEmail);
        setInfo('Password reset link sent! Check your email inbox.');
      } catch (err) {
        setError(err.message || 'Could not send reset email.');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!password) {
      setError('Please enter both email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(cleanEmail, password, rememberMe);
        onClose();
      } else {
        const res = await signUp(cleanEmail, password, name.trim(), role);
        if (res?.session) {
          onClose();
        } else {
          setInfo('Account created! Check your email to confirm your address.');
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.scrollCenter} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <View style={styles.top}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={styles.title}>
                  {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create account' : 'Reset password'}
                </Text>
                <Text style={styles.sub}>
                  {mode === 'forgot'
                    ? 'Enter your email to receive a reset link'
                    : 'Leaf & Bloom · Gurgaon Mandi Tracker'}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                onHoverIn={() => setCloseHovered(true)}
                onHoverOut={() => setCloseHovered(false)}
                style={[styles.closeBtn, closeHovered && styles.closeBtnHover]}
              >
                <CloseIcon size={18} color={closeHovered ? '#DC2626' : colors.muted} />
              </Pressable>
            </View>

            {mode !== 'forgot' && (
              <View style={styles.tabs}>
                <Pressable style={[styles.tab, mode === 'login' && styles.tabActive]} onPress={() => reset('login')}>
                  <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>Login</Text>
                </Pressable>
                <Pressable style={[styles.tab, mode === 'signup' && styles.tabActive]} onPress={() => reset('signup')}>
                  <Text style={[styles.tabText, mode === 'signup' && styles.tabTextActive]}>Sign up</Text>
                </Pressable>
              </View>
            )}

            {mode === 'signup' && (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Account Type</Text>
                  <View style={styles.roleRow}>
                    <RoleCheckbox
                      label="Consumer"
                      desc="Track daily mandi rates"
                      checked={role === 'consumer'}
                      onPress={() => setRole('consumer')}
                    />
                    <RoleCheckbox
                      label="Merchant"
                      desc="Trader & bulk buyer"
                      checked={role === 'merchant'}
                      onPress={() => setRole('merchant')}
                    />
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>Full Name</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Jagpreet Singh"
                    placeholderTextColor={colors.faint}
                    style={styles.input}
                  />
                </View>
              </>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.faint}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>

            {mode !== 'forgot' && (
              <View style={styles.field}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    placeholderTextColor={colors.faint}
                    secureTextEntry={!showPass}
                    onSubmitEditing={mode === 'login' ? submit : undefined}
                    style={styles.passInput}
                  />
                  <EyeToggle shown={showPass} onPress={() => setShowPass((v) => !v)} />
                </View>
              </View>
            )}

            {mode === 'login' && (
              <View style={styles.loginMetaRow}>
                <Pressable style={styles.rememberRow} onPress={() => setRememberMe((v) => !v)}>
                  <View style={[styles.smallCheck, rememberMe && styles.checkboxActive]}>
                    {rememberMe && (
                      <Svg width={11} height={11} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M20 6L9 17l-5-5" />
                      </Svg>
                    )}
                  </View>
                  <Text style={styles.rememberText}>Remember me</Text>
                </Pressable>

                <Pressable onPress={() => reset('forgot')}>
                  <Text style={styles.forgotText}>Forgot password?</Text>
                </Pressable>
              </View>
            )}

            {mode === 'signup' && (
              <View style={styles.field}>
                <Text style={styles.label}>Confirm Password</Text>
                <View style={styles.passWrap}>
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="••••••••"
                    placeholderTextColor={colors.faint}
                    secureTextEntry={!showConfirmPass}
                    onSubmitEditing={submit}
                    style={styles.passInput}
                  />
                  <EyeToggle shown={showConfirmPass} onPress={() => setShowConfirmPass((v) => !v)} />
                </View>
              </View>
            )}

            {!!error && (
              <View style={styles.errBox}>
                <Text style={styles.err}>{error}</Text>
              </View>
            )}
            {!!info && (
              <View style={styles.okBox}>
                <Text style={styles.ok}>{info}</Text>
              </View>
            )}

            <Pressable style={[styles.submit, busy && { opacity: 0.7 }]} onPress={submit} disabled={busy}>
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'login'
                    ? 'Sign In'
                    : mode === 'forgot'
                    ? 'Send Reset Link'
                    : `Create ${role === 'merchant' ? 'Merchant' : 'Consumer'} Account`}
                </Text>
              )}
            </Pressable>

            {mode === 'forgot' && (
              <Pressable style={styles.backBtn} onPress={() => reset('login')}>
                <Text style={styles.backText}>← Back to Login</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(7,47,0,0.58)',
  },
  scrollCenter: {
    flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16,
  },
  card: {
    width: '100%', maxWidth: 420, backgroundColor: colors.card, borderRadius: 20, padding: 24,
    borderWidth: 1, borderColor: colors.line, boxShadow: shadow.lift,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 18 },
  title: { fontSize: 22, fontWeight: '800', color: colors.ink, fontFamily: font.family, letterSpacing: -0.3 },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 3, fontFamily: font.family },
  closeBtn: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: colors.page,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent',
  },
  closeBtnHover: {
    backgroundColor: '#FEE2E2', borderColor: '#FCA5A5',
  },
  tabs: { flexDirection: 'row', backgroundColor: colors.page, borderRadius: 12, padding: 4, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: colors.card, boxShadow: shadow.card },
  tabText: { fontSize: 13.5, fontWeight: '600', color: colors.muted, fontFamily: font.family },
  tabTextActive: { color: colors.forest800, fontWeight: '700' },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, padding: 11, borderRadius: 12,
    borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.cream,
  },
  roleBoxActive: {
    borderColor: colors.forest800, backgroundColor: colors.mintSoft,
  },
  checkbox: {
    width: 19, height: 19, borderRadius: 6, borderWidth: 1.5, borderColor: colors.muted,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: colors.forest800, borderColor: colors.forest800,
  },
  roleTitle: { fontSize: 13, fontWeight: '700', color: colors.ink, fontFamily: font.family },
  roleTitleActive: { color: colors.forest800 },
  roleDesc: { fontSize: 11, color: colors.muted, marginTop: 1, fontFamily: font.family },
  field: { marginBottom: 13 },
  label: { fontSize: 12.5, fontWeight: '600', color: colors.ink, marginBottom: 6, fontFamily: font.family },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 11,
    fontSize: 14, color: colors.ink, backgroundColor: colors.cream, fontFamily: font.family,
  },
  passWrap: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line,
    borderRadius: 11, backgroundColor: colors.cream,
  },
  passInput: {
    flex: 1, paddingHorizontal: 13, paddingVertical: 11, fontSize: 14, color: colors.ink, fontFamily: font.family,
  },
  eyeBtn: { paddingHorizontal: 12, paddingVertical: 10, justifyContent: 'center', alignItems: 'center' },
  loginMetaRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, marginTop: -2,
  },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  smallCheck: {
    width: 17, height: 17, borderRadius: 5, borderWidth: 1.5, borderColor: colors.muted,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },
  rememberText: { fontSize: 12.5, fontWeight: '600', color: colors.ink, fontFamily: font.family },
  forgotText: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  backBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 4 },
  backText: { fontSize: 13, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  errBox: {
    backgroundColor: '#FEE2E2', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12,
  },
  err: { color: '#B91C1C', fontSize: 12.5, fontWeight: '600', fontFamily: font.family },
  okBox: {
    backgroundColor: colors.mintSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12,
  },
  ok: { color: colors.forest800, fontSize: 12.5, fontWeight: '600', fontFamily: font.family },
  submit: {
    backgroundColor: colors.forest800, borderRadius: 11, paddingVertical: 13, alignItems: 'center', marginTop: 4,
    boxShadow: shadow.card,
  },
  submitText: { color: '#fff', fontSize: 14.5, fontWeight: '700', fontFamily: font.family },
});