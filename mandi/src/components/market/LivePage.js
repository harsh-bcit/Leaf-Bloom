import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet, StatusBar, Platform, useWindowDimensions } from 'react-native';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';
import { fetchPrices } from '../../services/api';
import { amount, clock } from '../../utils/format';
import AppShell from '../common/AppShell';
import Footer from '../common/Footer';
import { SearchIcon, CloseIcon } from '../common/Icons';
import { useAuth } from '../../context/AuthContext';
import { navFor } from '../../navigation';

const HEADS = ['COMMODITY', 'MARKET', 'MIN', 'MODAL', 'MAX', 'DATE'];
const FLEX = [1.6, 1.5, 0.8, 0.9, 0.8, 1.1];

// Each row represents a reported market, variety and grade.
export default function LivePage({ accessToken, lang, setLang, navigate, onOpenAuth }) {
  const { user, role } = useAuth();
  const { width } = useWindowDimensions();
  const phone = width < 720;
  const [feed, setFeed] = useState({ rows: null, role: null, error: null });
  const [market, setMarket] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let controller;
    const load = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      fetchPrices('/api/gurgaon/live', signal, accessToken)
        .then(body => {
          if (!signal.aborted) setFeed({ rows: body.rows, role: body.role, fetchedAt: body.fetchedAt, error: null });
        })
        .catch(error => { if (!signal.aborted) setFeed({ rows: null, role: null, error: error.message }); });
    };
    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => { clearInterval(timer); controller?.abort(); };
  }, [accessToken]);

  const markets = useMemo(() => ['All', ...[...new Set((feed.rows || []).map(r => r.market))].sort()], [feed.rows]);
  const rows = useMemo(() => (feed.rows || [])
    .filter(r => (market === 'All' || r.market === market) && r.commodity.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || a.commodity.localeCompare(b.commodity) || a.market.localeCompare(b.market)),
  [feed.rows, market, query]);
  const newest = feed.rows?.length ? feed.rows.reduce((m, r) => (r.date > m ? r.date : m), '') : null;

  const nav = useMemo(() => navFor(role), [role]);
  const onNavigate = (key) => {
    if (key === 'estimator') return navigate('/estimator');
    if (key === 'table') return undefined;
    if (['dashboard', 'board', 'products', 'orders'].includes(key)) return navigate('/?tab=' + key);
    return navigate('/');
  };
  const shellFeed = { checkedAt: feed.fetchedAt, pending: !feed.rows && !feed.error, hasError: Boolean(feed.error) };

  const showDate = feed.role === 'owner';
  const priceType = feed.role === 'owner' || feed.role === 'guest' ? 'Government wholesale' : feed.role === 'merchant' ? 'Merchant price' : feed.role ? 'Consumer price' : null;

  return (
    <AppShell
      nav={nav} activeKey="table" onNavigate={onNavigate} feed={shellFeed} lang={lang} setLang={setLang}
      onHome={() => navigate('/')} onOpenAuth={onOpenAuth} searchable={false}
    >
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={{ backgroundColor: colors.page, minHeight: '100%' }}>
        <View style={[styles.wrap, phone && { paddingTop: 22 }]}>
          <View style={styles.crumbs}>
            <Pressable onPress={() => navigate('/')} accessibilityRole="link"><Text style={styles.crumbLink}>Market Rates</Text></Pressable>
            <Text style={styles.crumbSep}>/</Text>
            <Text style={styles.crumbNow}>Mandi Table</Text>
          </View>
          <Text style={styles.eyebrow}>GURGAON DISTRICT · TODAY</Text>
          <Text style={[styles.h1, phone && { fontSize: 32 }]}>Live mandi prices</Text>
          <Text style={styles.sub}>
            Today's Gurgaon mandi prices from Data.gov.in, one row per market, variety and grade.
            {showDate && ' Each row shows its actual reported date.'}
          </Text>

          <View style={styles.facts}>
            {priceType && <Fact label="PRICE TYPE" value={priceType} />}
            {feed.fetchedAt && <Fact label="CHECKED" value={clock(new Date(feed.fetchedAt))} />}
            {showDate && newest && <Fact label="NEWEST REPORT" value={newest} />}
            {feed.rows && <Fact label="PRICES" value={String(rows.length)} />}
          </View>

          <View style={styles.toolbar}>
            <View style={styles.searchBox}>
              <SearchIcon size={17} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Filter by commodity"
                placeholderTextColor={colors.faint}
                style={[styles.searchInput, Platform.OS === 'web' && { outlineStyle: 'none' }]}
                autoCorrect={false}
                accessibilityLabel="Filter by commodity"
              />
              {!!query && <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear filter"><CloseIcon size={15} /></Pressable>}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={styles.chips}>
              {markets.map(m => (
                <Pressable key={m} onPress={() => setMarket(m)} accessibilityState={{ selected: market === m }} style={[styles.chip, market === m && styles.chipOn]}>
                  <Text style={[styles.chipTxt, market === m && { color: '#fff' }]}>{m === 'All' ? 'All markets' : m}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {feed.error && <Text style={styles.error}>{feed.rows ? 'Could not refresh: ' + feed.error : feed.error}</Text>}
          {!feed.rows && !feed.error && <Skeleton type="table" />}
          {feed.rows && !rows.length && !feed.error && <Text style={styles.note}>{feed.rows.length ? 'No prices to show for this selection.' : 'Data.gov.in has returned no Gurgaon prices for today.'}</Text>}

          {rows.length > 0 && (
            <Reveal><View style={styles.card}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ minWidth: 640, flexGrow: 1 }}>
                  <View style={[styles.tr, styles.thRow]}>
                    {HEADS.filter(h => h !== 'DATE' || showDate).map((h, i) => (
                      <Text key={h} style={[styles.th, { flex: FLEX[i] }, i >= 2 && i <= 4 && { textAlign: 'right' }]}>{h}</Text>
                    ))}
                  </View>
                  {rows.map((r, i) => (
                    <View key={i} style={[styles.tr, styles.trBody, i === rows.length - 1 && { borderBottomWidth: 0 }]}>
                      <View style={{ flex: FLEX[0] }}>
                        <Text style={styles.name}>{r.commodity}</Text>
                        {!!r.variety && !/^(other|not specified|-)$/i.test(r.variety) && <Text style={styles.variety}>{r.variety}</Text>}
                        {!!r.grade && <Text style={styles.variety}>Grade: {r.grade}</Text>}
                      </View>
                      <Text style={[styles.td, { flex: FLEX[1] }]}>{r.market}</Text>
                      <Text style={[styles.td, styles.num, { flex: FLEX[2] }]}>{amount(r.min)}</Text>
                      <View style={{ flex: FLEX[3], alignItems: 'flex-end' }}>
                        <Text style={styles.modal}>₹{r.modal.toFixed(2)}</Text>
                      </View>
                      <Text style={[styles.td, styles.num, { flex: FLEX[4] }]}>{amount(r.max)}</Text>
                      {showDate && <Text style={[styles.td, { flex: FLEX[5] }]}>{r.date}</Text>}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View></Reveal>
          )}
          <Text style={styles.foot}>Prices in ₹ per kg (Rs/quintal ÷ 100). Scroll sideways on small screens to see every column.</Text>
        </View>
        <Footer nav={nav} onNavigate={onNavigate} onOpenAuth={onOpenAuth} signedIn={Boolean(user)} />
      </ScrollView>
    </AppShell>
  );
}

const Fact = ({ label, value }) => (
  <View style={styles.fact}>
    <Text style={styles.factLabel}>{label}</Text>
    <Text style={styles.factVal}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 32, paddingBottom: 24 },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  crumbLink: { fontSize: 12.5, fontWeight: '700', color: colors.green500, fontFamily: font.family },
  crumbSep: { fontSize: 12.5, color: colors.faint },
  crumbNow: { fontSize: 12.5, fontWeight: '700', color: colors.muted, fontFamily: font.family },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6, color: colors.green500, fontFamily: font.family },
  h1: { fontSize: 42, fontWeight: '600', color: colors.forest800, letterSpacing: -1, marginTop: 6, fontFamily: fontDisplay.family },
  sub: { fontSize: 14.5, color: colors.muted, marginTop: 10, lineHeight: 22, maxWidth: 700, fontFamily: font.family },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  fact: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  factLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.1, color: colors.muted, fontFamily: font.family },
  factVal: { fontSize: 14, fontWeight: '800', color: colors.forest800, marginTop: 2, fontFamily: font.family, fontVariant: ['tabular-nums'] },

  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 22, marginBottom: 14 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 14, minWidth: 240, flexGrow: 1, flexBasis: 240, maxWidth: 380,
    backgroundColor: colors.card, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line,
  },
  searchInput: { flex: 1, minWidth: 0, fontSize: 14.5, color: colors.ink, fontFamily: font.family, height: '100%' },
  chips: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chip: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { backgroundColor: colors.forest800, borderColor: colors.forest800, boxShadow: '0 4px 10px rgba(12,76,0,0.25)' },
  chipTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },

  note: { fontSize: 14, color: colors.muted, paddingVertical: 20, fontFamily: font.family },
  error: { fontSize: 13.5, color: colors.pinkDeep, paddingVertical: 10, fontFamily: font.family },
  foot: { fontSize: 12, color: colors.faint, marginTop: 12, fontFamily: font.family },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 6, borderWidth: 1, borderColor: colors.line, boxShadow: shadow.card, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#F1ECD8', gap: 8 },
  thRow: { backgroundColor: colors.cream, borderRadius: 14, paddingVertical: 11, borderBottomWidth: 0, marginBottom: 2 },
  trBody: { borderBottomColor: '#F1ECD8' },
  th: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.1, color: colors.muted, fontFamily: font.family },
  td: { fontSize: 13.5, color: colors.muted, fontFamily: font.family, fontVariant: ['tabular-nums'] },
  num: { textAlign: 'right' },
  modal: {
    fontSize: 13.5, fontWeight: '800', color: colors.green600, fontFamily: font.family, fontVariant: ['tabular-nums'],
    backgroundColor: colors.mintSoft, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8, overflow: 'hidden',
  },
  name: { fontSize: 14.5, fontWeight: '800', color: colors.ink, fontFamily: font.family },
  variety: { fontSize: 11.5, color: colors.muted, marginTop: 1, fontFamily: font.family },
});
