import HistoryAudit from './components/common/HistoryAudit';
import Skeleton, { Reveal } from './components/common/Skeleton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, Text, StatusBar, StyleSheet } from 'react-native';
import { colors } from './theme';
import { fetchPrices, makeItems } from './services/api';
import Header from './components/common/Header';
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
    accessToken,
    signOut
  } = useAuth();
  if (loading || roleLoading) return <View style={styles.root}><View style={{ backgroundColor: colors.forest800, padding: 16 }}><Text style={{ color: '#fff', fontWeight: '800' }}>Leaf &amp; Bloom</Text></View><Skeleton type="dashboard" /></View>;
  if (user && (roleError || !role || !accessToken)) {
    return <Text>Unable to verify account permissions.</Text>;
  }
  const path = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '';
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
  if (user && !['merchant', 'owner', 'admin'].includes(role)) {
    return (
      <View style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        gap: 16
      }}>
        <Text style={{
          fontSize: 24,
          fontWeight: '800',
          color: colors.forest800
        }}>
          Access Denied
        </Text>

        <Text style={{
          textAlign: 'center',
          color: colors.muted
        }}>
          This application is for Merchants, Owners and Admins.
          Please use the Leaf & Bloom Retailer application
          with your Consumer account.
        </Text>

        <Pressable onPress={signOut}>
          <Text style={{
            color: colors.forest800,
            fontWeight: '700'
          }}>
            Sign Out
          </Text>
        </Pressable>
      </View>
    );
  }

  if (path.startsWith('/retailer')) {
    return <StoreLink path={path} />;
  }
  const accountKey = `${user?.id || 'guest'}:${role || 'consumer'}`;
  return path === '/live'
    ? <LivePage key={accountKey} accessToken={accessToken} />
    : <Home key={accountKey} accessToken={accessToken} />;
}

function Home({ accessToken }) {
  const { user, role } = useAuth();
  const [ownerTab, setOwnerTab] = useState('Dashboard');
  const isOwner = role === 'owner';
  const boardOpen = !isOwner || ownerTab === 'Live Board';
  const [lang, setLang] = useState(getSavedWebLanguage);
  const [selectedId, setSelectedId] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [feed, setFeed] = useState({ commodities: [], pending: true, status: 'Loading Gurgaon prices…', hasError: false, dataSource: 'none' });
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    initWebTranslate();
  }, []);

  const changeLang = useCallback((nextLang) => {
    setLang(nextLang);
    setWebLanguage(nextLang);
  }, []);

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

  const select = useCallback((id) => {
    if (isOwner) setOwnerTab('Live Board');
    setSelectedId(id);
    // wait for the detail section to lay out, then bring it into view
    setTimeout(() => scroller.current && scroller.current.scrollTo({ y: Math.max(detailY.current - 96, 0), animated: true }), 80);
  }, [isOwner]);

  const home = useCallback(() => {
    setSelectedId(null);
    scroller.current && scroller.current.scrollTo({ y: 0, animated: true });
  }, []);

  const item = items.find(quote => quote.id === selectedId);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView ref={scroller} stickyHeaderIndices={[0]} contentContainerStyle={{ backgroundColor: colors.page }} keyboardShouldPersistTaps="handled">
        <Header items={items} feed={feed} lang={lang} setLang={changeLang} onSelect={select} onHome={() => { setOwnerTab('Dashboard'); home(); }} onOpenAuth={() => setAuthOpen(true)} />
        <AuthModal visible={authOpen} onClose={() => setAuthOpen(false)} />
        <Hero loading={feed.pending} items={items} lang={lang} onSelect={select} selectedId={selectedId} />
        {(isOwner || ['merchant', 'consumer'].includes(feed.role)) && (
          <RoleDashboard role={isOwner ? 'owner' : feed.role} user={user} items={items} lang={lang} onSelect={select}>
            {isOwner && (
              <View accessibilityRole="tablist" style={styles.tabs}>
                {[['Dashboard', '⊞'], ['Live Board', '▥'], ['Orders', '≡']].map(([tab, icon]) => (
                  <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: ownerTab === tab }}
                    onPress={() => { setOwnerTab(tab); setSelectedId(null); }}
                    style={[styles.tab, ownerTab === tab && styles.activeTab]}>
                    <Text style={[styles.tabText, ownerTab === tab && styles.activeTabText]}>{icon}  {tab}</Text>
                    {tab === 'Live Board' && <View style={styles.liveDot} />}
                  </Pressable>
                ))}
              </View>
            )}
          </RoleDashboard>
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
        <Footer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },
  tabs: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 32, padding: 4 },
  tab: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 12, minHeight: 40, borderRadius: 24 },
  activeTab: { backgroundColor: colors.forest800 },
  tabText: { fontSize: 13, color: colors.forest800, fontWeight: '700' },
  activeTabText: { color: '#fff' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  hidden: { display: 'none' },
});

function StoreLink({ path }) {
  const base =
    process.env.EXPO_PUBLIC_RETAILER_URL ||
    (__DEV__ ? 'http://localhost:8082' : null);

  const dest = base
    ? new URL(
        path.startsWith('/retailer/') ? path : '/',
        base
      ).href
    : null;

  useEffect(() => {
    if (dest) {
      window.location.replace(dest);
    }
  }, [dest]);

  return (
    <Text>
      {dest
        ? 'Opening the Leaf & Bloom shop…'
        : 'Retailer URL is not configured.'}
    </Text>
  );
}
