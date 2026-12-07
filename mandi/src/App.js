import HistoryAudit from './components/common/HistoryAudit';
import Skeleton, { Reveal } from './components/common/Skeleton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, Text, StatusBar, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, shadow } from './theme';
import { fetchPrices, makeItems } from './services/api';
import AppShell from './components/common/AppShell';
import Hero from './components/home/Hero';
import OwnerPricing from './components/home/OwnerPricing';
import OwnerOrders from './components/home/OwnerOrders';
import OwnerSync from './components/home/OwnerSync';
import RoleDashboard from './components/home/RoleDashboard';
import Detail from './components/detail/Detail';
import LiveBoard from './components/home/LiveBoard';
import Footer from './components/common/Footer';
import LivePage from './components/market/LivePage';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthModal from './components/auth/AuthModal';
import AdminDashboard from './components/admin/AdminDashboard';
import { ArrowUpIcon } from './components/common/Icons';
import { navFor, useRoute } from './navigation';

import { initWebTranslate, setWebLanguage, getSavedWebLanguage } from './utils/translate';

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function AppContent() {
  const {
    user,
    role,
    loading,
    roleLoading,
    roleError,
    accessToken
  } = useAuth();
  const [path, navigate] = useRoute();
  const [lang, setLang] = useState(getSavedWebLanguage);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    initWebTranslate();
  }, []);

  const changeLang = useCallback((nextLang) => {
    setLang(nextLang);
    setWebLanguage(nextLang);
  }, []);

  if (loading || roleLoading) return <View style={styles.root}><View style={{ backgroundColor: colors.forest800, padding: 16 }}><Text style={{ color: '#fff', fontWeight: '800' }}>Leaf &amp; Bloom</Text></View><Skeleton type="dashboard" /></View>;
  if (user && (roleError || !role || !accessToken)) {
    return <Text>Unable to verify account permissions.</Text>;
  }
  if (role === 'admin' && user && accessToken) {
    return <AdminDashboard key={user.id} />;
  }
  if (path === '/admin') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ fontSize: 24, fontWeight: 'bold' }}>Access Denied</Text>
        <Text>Please log in with an Admin account.</Text>
        <Text
          accessibilityRole="link"
          onPress={() => { window.location.href = '/'; }}
          style={{ color: '#167A57', marginTop: 20 }}
        >
          Return to Homepage
        </Text>
      </View>
    );
  }
  if ((user && !['merchant', 'owner', 'admin'].includes(role)) || path.startsWith('/retailer')) {
    return <WholesaleAccessDenied />;
  }
  const accountKey = `${user?.id || 'guest'}:${role || 'consumer'}`;
  const shared = { accessToken, lang, setLang: changeLang, navigate, onOpenAuth: () => setAuthOpen(true) };
  return (
    <>
      {path === '/live'
        ? <LivePage key={accountKey} {...shared} />
        : <Home key={accountKey} {...shared} />}
      <AuthModal visible={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}

// Heading shown in the welcome card for each owner section.
const OWNER_SECTIONS = {
  Dashboard: { title: 'Owner dashboard', intro: 'Review government prices, manage pricing settings and refresh mandi data.' },
  'Live Board': { title: 'Live mandi board', intro: 'Every price is shown with your government, merchant and consumer rates side by side.' },
  Orders: { title: 'Retail orders', intro: 'Confirm, pack and dispatch consumer orders as they come in.' },
};
const OWNER_TAB_BY_KEY = { dashboard: 'Dashboard', board: 'Live Board', orders: 'Orders' };
const KEY_BY_OWNER_TAB = { Dashboard: 'dashboard', 'Live Board': 'board', Orders: 'orders' };

function Home({ accessToken, lang, setLang, navigate, onOpenAuth }) {
  const { user, role } = useAuth();
  const { width } = useWindowDimensions();
  const phone = width < 900;
  const [ownerTab, setOwnerTab] = useState(() => {
    const tab = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
    return OWNER_TAB_BY_KEY[tab] || 'Dashboard';
  });
  const isOwner = role === 'owner';
  const boardOpen = !isOwner || ownerTab === 'Live Board';
  const [selectedId, setSelectedId] = useState(null);
  const [showTop, setShowTop] = useState(false);
  const [feed, setFeed] = useState({ commodities: [], pending: true, status: 'Loading Gurgaon prices…', hasError: false, dataSource: 'none' });
  const [refreshVersion, setRefreshVersion] = useState(0);

  // Re-check the API every 5 minutes so a newly stored price appears on the board without a page reload.
  useEffect(() => {
    let controller;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchPrices('/api/gurgaon', signal, accessToken).then(body => {
        if (signal.aborted) return;
        const list = Array.isArray(body.commodities) ? body.commodities : [];
        setFeed({
          role: body.role,
          pricingSettings: body.pricingSettings ?? null,
          commodities: list,
          status: body.error ? 'Could not check for newer prices' : '',
          checkedAt: body.checkedAt,
          hasError: Boolean(body.error),
          dataSource: body.dataSource || (list.length ? 'server' : 'none'),
        });
      }).catch(error => {
        if (!signal.aborted) {
          setFeed(prev => (prev.commodities.length
            ? { ...prev, status: 'Could not refresh prices', hasError: true, dataSource: 'none' }
            : { commodities: [], status: error.message, hasError: true, dataSource: 'none' }));
        }
      });
    };
    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => { clearInterval(timer); controller?.abort(); };
  }, [accessToken, refreshVersion]);
  const items = useMemo(() => makeItems(feed.commodities), [feed.commodities]);
  const scroller = useRef(null);
  const detailY = useRef(0);
  const dashY = useRef(0);

  const scrollTo = useCallback((y) => {
    scroller.current && scroller.current.scrollTo({ y: Math.max(y, 0), animated: true });
  }, []);

  const select = useCallback((id) => {
    if (isOwner) setOwnerTab('Live Board');
    setSelectedId(id);
    // wait for the detail section to lay out, then bring it into view
    setTimeout(() => scrollTo(detailY.current - 24), 120);
  }, [isOwner, scrollTo]);

  const home = useCallback(() => {
    setSelectedId(null);
    scrollTo(0);
  }, [scrollTo]);

  const nav = useMemo(() => navFor(isOwner ? 'owner' : role), [isOwner, role]);
  const activeKey = isOwner ? KEY_BY_OWNER_TAB[ownerTab] : 'rates';

  const onNavigate = useCallback((key) => {
    if (key === 'table') return navigate('/live');
    if (OWNER_TAB_BY_KEY[key]) {
      setOwnerTab(OWNER_TAB_BY_KEY[key]);
      setSelectedId(null);
      return scrollTo(0);
    }
    if (key === 'estimator') return scrollTo(dashY.current - 16);
    return home();
  }, [navigate, scrollTo, home]);

  const onScroll = useCallback((e) => {
    const past = e.nativeEvent.contentOffset.y > 700;
    setShowTop(prev => (prev === past ? prev : past));
  }, []);

  const item = items.find(quote => quote.id === selectedId);
  const section = isOwner ? OWNER_SECTIONS[ownerTab] : null;

  return (
    <AppShell
      nav={nav} activeKey={activeKey} onNavigate={onNavigate} items={items} feed={feed} lang={lang} setLang={setLang}
      onSelect={select} onHome={() => { setOwnerTab('Dashboard'); home(); }} onOpenAuth={onOpenAuth}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView ref={scroller} onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={{ backgroundColor: colors.page }} keyboardShouldPersistTaps="handled">
        {!(isOwner && ownerTab === 'Orders') && (
          <Hero loading={feed.pending} items={items} lang={lang} onSelect={select} selectedId={selectedId} />
        )}
        {(isOwner || ['merchant', 'consumer'].includes(feed.role)) && (
          <View onLayout={(e) => (dashY.current = e.nativeEvent.layout.y)}>
            <RoleDashboard role={isOwner ? 'owner' : feed.role} user={user} items={items} lang={lang} onSelect={select} section={section} />
          </View>
        )}
        <View style={isOwner && ownerTab !== 'Dashboard' ? styles.hidden : undefined}>
          {feed.role === 'owner' && feed.pricingSettings && (
            <OwnerPricing
              settings={feed.pricingSettings}
              onSaved={() => setRefreshVersion(v => v + 1)}
            />
          )}
          {feed.role === 'owner' && (
            <OwnerSync
              accessToken={accessToken}
              onSynced={() => setRefreshVersion(v => v + 1)}
            />
          )}
        </View>
        {isOwner && ownerTab === 'Dashboard' && <HistoryAudit accessToken={accessToken} />}
        {isOwner && ownerTab === 'Orders' && <OwnerOrders accessToken={accessToken} />}
        {boardOpen && item && (
          <View onLayout={(e) => (detailY.current = e.nativeEvent.layout.y)}>
            <Detail accessToken={accessToken} key={item.id} item={item} lang={lang} onClose={home} />
          </View>
        )}
        {feed.pending && <Skeleton type={boardOpen ? 'price' : 'dashboard'} />}
        {boardOpen && !feed.pending && <Reveal><LiveBoard items={items} feed={feed} lang={lang} onSelect={select} selectedId={selectedId} /></Reveal>}
        <Footer nav={nav} onNavigate={onNavigate} onOpenAuth={onOpenAuth} signedIn={Boolean(user)} />
      </ScrollView>
      {showTop && (
        <Pressable onPress={() => scrollTo(0)} accessibilityRole="button" accessibilityLabel="Back to top"
          style={({ hovered }) => [styles.top, phone && { right: 14, bottom: 14 }, hovered && { backgroundColor: colors.forest900 }]}>
          <ArrowUpIcon size={18} color="#fff" />
        </Pressable>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },
  hidden: { display: 'none' },
  top: {
    position: 'absolute', right: 24, bottom: 24, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.forest800,
    alignItems: 'center', justifyContent: 'center', boxShadow: shadow.lift, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
});

function WholesaleAccessDenied() {
  const { signOut } = useAuth();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: colors.page }}>
      <Text style={{ fontSize: 24, fontWeight: '700', marginBottom: 12, fontFamily: font.family }}>Wholesale Platform</Text>
      <Text style={{ textAlign: 'center', fontFamily: font.family }}>
        This platform is for merchants and authorized staff. Consumer accounts should use the retail platform.
      </Text>
      <Pressable accessibilityRole="button" onPress={async () => {
        await signOut();
        window.location.replace('/');
      }} style={{ marginTop: 24, padding: 14, borderRadius: 12, backgroundColor: colors.forest800 }}>
        <Text style={{ color: '#fff' }}>Return to Homepage</Text>
      </Pressable>
    </View>
  );
}
