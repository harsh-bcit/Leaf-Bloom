import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthModal from './components/auth/AuthModal';
import Skeleton from './components/common/Skeleton';
import Retailer from './components/retailer/Retailer';
import OwnerPortal from './components/owner/OwnerPortal';

const intentKey = 'leaf-bloom-retail-login-intent';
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
  const requestLogin = useCallback(value => {
    remember(value); setIntent(value); setLogin(true);
  }, []);
  const clear = useCallback(() => { remember(null); setIntent(null); setLogin(false); }, []);
  const cancel = () => {
    clear(); window.history.replaceState({}, '', '/');
  };
  useEffect(() => {
    if (!loading && !roleLoading && user && role === 'owner' && accessToken) {
      remember(null);
      window.location.replace('/owner');
    }
  }, [loading, roleLoading, user, role, accessToken]);

  if (loading || roleLoading) return <Skeleton type="dashboard" />;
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
