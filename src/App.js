import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, StatusBar, StyleSheet } from 'react-native';
import { colors } from './theme';
import { fetchPrices, makeItems } from './services/api';
import Header from './components/common/Header';
import Hero from './components/home/Hero';
import Detail from './components/detail/Detail';
import LiveBoard from './components/home/LiveBoard';
import Footer from './components/common/Footer';
import LivePage from './components/market/LivePage';
import { AuthProvider } from './context/AuthContext';
import AuthModal from './components/auth/AuthModal';
import { initWebTranslate, setWebLanguage, getSavedWebLanguage } from './utils/translate';

export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '';
  return (
    <AuthProvider>
      {path === '/live' ? <LivePage /> : <Home />}
    </AuthProvider>
  );
}

function Home() {
  const [lang, setLang] = useState(getSavedWebLanguage);
  const [selectedId, setSelectedId] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [feed, setFeed] = useState({ commodities: [], status: 'Loading Gurgaon prices…', hasError: false, dataSource: 'none' });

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
      fetchPrices('/api/gurgaon', signal).then(body => {
        const list = Array.isArray(body.commodities) ? body.commodities : [];
        setFeed({
          commodities: list,
          status: body.error ? 'Could not check for newer prices' : '',
          checkedAt: body.checkedAt,
          hasError: Boolean(body.error),
          dataSource: !list.length ? 'none' : (body.dataSource || 'server'),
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
  }, []);
  const items = useMemo(() => makeItems(feed.commodities), [feed.commodities]);
  const scroller = useRef(null);
  const detailY = useRef(0);

  const select = useCallback((id) => {
    setSelectedId(id);
    // wait for the detail section to lay out, then bring it into view
    setTimeout(() => scroller.current && scroller.current.scrollTo({ y: Math.max(detailY.current - 96, 0), animated: true }), 80);
  }, []);

  const home = useCallback(() => {
    setSelectedId(null);
    scroller.current && scroller.current.scrollTo({ y: 0, animated: true });
  }, []);

  const item = items.find(quote => quote.id === selectedId);

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView ref={scroller} stickyHeaderIndices={[0]} contentContainerStyle={{ backgroundColor: colors.page }} keyboardShouldPersistTaps="handled">
        <Header items={items} feed={feed} lang={lang} setLang={changeLang} onSelect={select} onHome={home} onOpenAuth={() => setAuthOpen(true)} />
        <AuthModal visible={authOpen} onClose={() => setAuthOpen(false)} />
        <Hero items={items} lang={lang} onSelect={select} selectedId={selectedId} />
        {item && (
          <View onLayout={(e) => (detailY.current = e.nativeEvent.layout.y)}>
            <Detail key={item.id} item={item} lang={lang} onClose={home} />
          </View>
        )}
        <LiveBoard items={items} feed={feed} lang={lang} onSelect={select} selectedId={selectedId} />
        <Footer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.page } });
