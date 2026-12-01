import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View, StatusBar, StyleSheet } from 'react-native';
import { colors } from './src/theme';
import { fetchPrices, makeItems } from './src/data';
import Header from './src/components/Header';
import Hero from './src/components/Hero';
import Detail from './src/components/Detail';
import LiveBoard from './src/components/LiveBoard';
import Footer from './src/components/Footer';

export default function App() {
  const [lang, setLang] = useState('en');
  const [selectedId, setSelectedId] = useState(null);
  const [feed, setFeed] = useState({ records: [], status: 'Loading Gurgaon APMC prices…' });
  useEffect(() => {
    const controller = new AbortController();
    fetchPrices('/api/gurgaon', controller.signal).then(body => {
      const warnings = body.errors.map(e => e.source + ' unavailable').join(' · ');
      setFeed({ records: body.records, status: warnings, retrievedAt: body.retrievedAt });
    }).catch(error => {
      if (!controller.signal.aborted) setFeed({ records: [], status: error.message });
    });
    return () => controller.abort();
  }, []);
  const items = useMemo(() => makeItems(feed.records), [feed.records]);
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
            <Detail records={feed.records} key={item.id} item={item} lang={lang} onClose={home} />
          </View>
        )}
        <LiveBoard items={items} feed={feed} lang={lang} onSelect={select} selectedId={selectedId} />
        <Footer />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.page } });
