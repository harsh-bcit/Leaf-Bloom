import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthModal from './components/auth/AuthModal';
import Skeleton from './components/common/Skeleton';
import Retailer from './components/retailer/Retailer';
import OwnerPortal from './components/owner/OwnerPortal';

const intentKey = 'leaf-bloom-retail-login-intent';
const previewKey = 'leaf-bloom-owner-preview';
function ownerPreviewOn() {
  try { return sessionStorage.getItem(previewKey) === '1'; } catch { return false; }
}
function remember(intent) {
  try {
    if (intent) sessionStorage.setItem(intentKey, JSON.stringify(intent));
    else sessionStorage.removeItem(intentKey);
  } catch {}
}
function initialIntent() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(intentKey));
    if (saved && ['orders','cart','checkout','shop'].includes(saved.screen)) return saved;
  } catch {}
  const route = typeof window !== 'undefined' && window.location.pathname.match(/^\/retailer\/(cart|checkout|orders)\/?$/);
  return route ? { screen: route[1] } : null;
}
function Store() {
  const { user, role, loading, roleLoading, accessToken, signOut } = useAuth();
  const [intent, setIntent] = useState(initialIntent);
  const [login, setLogin] = useState(Boolean(intent));
  const [previewNote, setPreviewNote] = useState('');
  const previewing = Boolean(user && role === 'owner' && accessToken && ownerPreviewOn());
  const backToDashboard = () => {
    try { sessionStorage.removeItem(previewKey); } catch {}
    window.location.assign('/owner');
  };
  const requestLogin = useCallback(value => {
    remember(value); setIntent(value); setLogin(true);
  }, []);
  const clear = useCallback(() => { remember(null); setIntent(null); setLogin(false); }, []);
  const cancel = () => {
    clear(); window.history.replaceState({}, '', '/');
  };
  useEffect(() => {
    if (!loading && !roleLoading && !user) {
      try { sessionStorage.removeItem(previewKey); } catch {}
    }
    if (!loading && !roleLoading && user && role === 'owner' && accessToken && !ownerPreviewOn()) {
      remember(null);
      window.location.replace('/owner');
    }
  }, [loading, roleLoading, user, role, accessToken]);

  if (loading || roleLoading) return <Skeleton type="dashboard" />;
  if (previewing) return (
    <View style={{ flex: 1 }}>
      <View style={{ backgroundColor: '#F08A2C', paddingVertical: 8, paddingHorizontal: 14, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
          {previewNote || 'Owner preview — this is how customers see your store. Ordering is disabled.'}
        </Text>
        <Pressable onPress={backToDashboard} accessibilityRole="button" style={{ backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 5 }}>
          <Text style={{ color: '#0C4C00', fontWeight: '800', fontSize: 12.5 }}>← Back to dashboard</Text>
        </Pressable>
      </View>
      <Retailer preview key="owner-preview" requestLogin={() => setPreviewNote('Preview only — sign in with a customer account to place orders.')} intent={null} clearIntent={() => {}} />
    </View>
  );
  if (user && role === 'owner' && accessToken) return <Skeleton type="dashboard" />;
  if (user && (role !== 'consumer' || !accessToken)) return (
    <View style={{ padding: 28, gap: 16 }}>
      <Text>Please sign in with a verified Consumer account to shop.</Text>
      <Pressable onPress={() => { cancel(); signOut(); }}><Text>Sign out and return to shop</Text></Pressable>
    </View>
  );
  return <>
    <Retailer key={user?.id || 'guest'} requestLogin={requestLogin} intent={intent} clearIntent={clear} />
    {!user && login && <AuthModal visible onClose={cancel} onAuthenticated={() => setLogin(false)} />}
  </>;
}
export default function App() {
  const ownerRoute = /^\/owner(?:\/|$)/.test(window.location.pathname);
  return <AuthProvider>{ownerRoute ? <OwnerPortal /> : <Store />}</AuthProvider>;
}
