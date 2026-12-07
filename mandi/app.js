import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, StatusBar, StyleSheet } from 'react-native';
import { colors } from './src/theme';
import { fetchPrices, makeItems } from './src/data';
import Header from './src/components/Header';
import Hero from './src/components/Hero';
import Detail from './src/components/Detail';
import LiveBoard from './src/components/LiveBoard';
import Footer from './src/components/Footer';
import LivePage from './src/components/LivePage';

export default function App() {
  const path = typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') : '';
  if (path === '/live') return <LivePage />;
  return <Home />;
}

function Home() {
  const [lang, setLang] = useState('en');
  const [selectedId, setSelectedId] = useState(null);
  const [feed, setFeed] = useState({ commodities: [], status: 'Loading Gurgaon prices…' });
  // Re-check the API every 5 minutes so a newly stored price appears on the board without a page reload.
  useEffect(() => {
    let controller;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchPrices('/api/gurgaon', signal).then(body => {
        setFeed({ commodities: body.commodities, status: body.error ? 'Could not check for newer prices' : '', checkedAt: body.checkedAt });
      }).catch(error => {
        if (!signal.aborted) setFeed(prev => (prev.commodities.length ? { ...prev, status: 'Could not refresh prices' } : { commodities: [], status: error.message }));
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
        <Header items={items} onSelect={select} onHome={home} />
        <Hero items={items} lang={lang} setLang={setLang} onSelect={select} selectedId={selectedId} />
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
