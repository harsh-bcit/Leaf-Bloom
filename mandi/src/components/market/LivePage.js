import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Image, Pressable, ScrollView, StyleSheet, StatusBar } from 'react-native';
import { colors, font, shadow, MAX_W } from '../../theme';
import { fetchPrices } from '../../services/api';
import { amount, clock } from '../../utils/format';

const logoMark = require('../../../assets/logo-full.png');
const HEADS = ['COMMODITY', 'MARKET', 'MIN', 'MODAL', 'MAX', 'DATE'];
const FLEX = [1.6, 1.5, 0.8, 0.9, 0.8, 1.1];

// Each row represents a reported market, variety and grade.
export default function LivePage({ accessToken }) {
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

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={{ backgroundColor: colors.page, minHeight: '100%' }}>
        <View style={styles.bar}>
          <View style={styles.barInner}>
            <Pressable onPress={() => window.location.assign('/')} style={styles.brand} accessibilityRole="link">
              <View style={styles.badge}><Image source={logoMark} style={styles.badgeImg} resizeMode="contain" /></View>
              <Text style={styles.brandText} numberOfLines={1}>Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom</Text>
            </Pressable>
            <Pressable onPress={() => window.location.assign('/')} accessibilityRole="link">
              <Text style={styles.back}>← All rates</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.wrap}>
          <Text style={styles.eyebrow}>GURGAON DISTRICT · MANDI TABLE</Text>
          <Text style={styles.h1}>Live prices</Text>
          <View style={styles.titleRule} />
          <Text style={styles.sub}>
            Today's Gurgaon mandi prices from Data.gov.in.
            {feed.role === 'owner' && ' Each row shows its actual reported date.'}
          </Text>
          {feed.role && (
            <Text style={styles.meta}>
              Price type: {feed.role === 'owner' || feed.role === 'guest' ? 'Government wholesale' : feed.role === 'merchant' ? 'Merchant price' : 'Consumer price'}
            </Text>
          )}
          <Text style={styles.meta}>
            {[feed.fetchedAt && 'Checked ' + clock(new Date(feed.fetchedAt)), feed.role === 'owner' && newest && 'Newest report ' + newest, feed.rows && rows.length + ' prices'].filter(Boolean).join(' · ')}
          </Text>

          <View style={styles.filters}>
            <View style={styles.chips}>
              {markets.map(m => (
                <Pressable key={m} onPress={() => setMarket(m)} style={[styles.chip, market === m && styles.chipOn]}>
                  <Text style={[styles.chipTxt, market === m && { color: '#fff' }]}>{m}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {feed.error && <Text style={styles.error}>{feed.rows ? 'Could not refresh: ' + feed.error : feed.error}</Text>}
          {!feed.rows && !feed.error && <Skeleton type="table" />}
          {feed.rows && !rows.length && !feed.error && <Text style={styles.note}>{feed.rows.length ? 'No prices to show for this selection.' : 'Data.gov.in has returned no Gurgaon prices for today.'}</Text>}

          {rows.length > 0 && (
            <Reveal><View style={styles.card}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
                <View style={{ minWidth: 640, flexGrow: 1 }}>
                  <View style={styles.tr}>
                    {HEADS.filter(h => h !== 'DATE' || feed.role === 'owner').map((h, i) => (
                      <Text key={h} style={[styles.th, { flex: FLEX[i] }, i >= 2 && i <= 4 && { textAlign: 'right' }]}>{h}</Text>
                    ))}
                  </View>
                  {rows.map((r, i) => (
                    <View key={i} style={[styles.tr, styles.trBody, i % 2 === 1 && { backgroundColor: colors.cream }]}>
                      <View style={{ flex: FLEX[0] }}>
                        <Text style={styles.name}>{r.commodity}</Text>
                        {!!r.variety && !/^(other|not specified|-)$/i.test(r.variety) && <Text style={styles.variety}>{r.variety}</Text>}
                        {!!r.grade && <Text style={styles.variety}>Grade: {r.grade}</Text>}
                      </View>
                      <Text style={[styles.td, { flex: FLEX[1] }]}>{r.market}</Text>
                      <Text style={[styles.td, styles.num, { flex: FLEX[2] }]}>{amount(r.min)}</Text>
                      <Text style={[styles.td, styles.num, { flex: FLEX[3], fontWeight: '800', color: colors.green500 }]}>₹{r.modal.toFixed(2)}</Text>
                      <Text style={[styles.td, styles.num, { flex: FLEX[4] }]}>{amount(r.max)}</Text>
                      {feed.role === 'owner' && (
                        <Text style={[styles.td, { flex: FLEX[5] }]}>{r.date}</Text>
                      )}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View></Reveal>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },
  bar: { backgroundColor: colors.forest800 },
  barInner: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  badge: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', padding: 3, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', boxShadow: '0 2px 10px rgba(0,0,0,0.28)' },
  badgeImg: { width: 34, height: 34 },
  brandText: { color: '#fff', fontSize: 19, fontWeight: '800', letterSpacing: -0.2, fontFamily: font.family },
  back: { color: '#fff', fontSize: 13, fontWeight: '700', fontFamily: font.family, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 34, paddingBottom: 48 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.6, color: colors.green500, fontFamily: font.family },
  titleRule: { width: 54, height: 4, borderRadius: 2, marginTop: 10, backgroundColor: colors.pink },
  h1: { fontSize: 36, fontWeight: '800', color: colors.forest800, letterSpacing: -1, marginTop: 6, fontFamily: font.family },
  sub: { fontSize: 14, color: colors.muted, marginTop: 14, lineHeight: 20, maxWidth: 720, fontFamily: font.family },
  meta: { fontSize: 12.5, color: colors.muted, marginTop: 8, fontFamily: font.family },
  filters: { marginTop: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  chipOn: { backgroundColor: colors.forest800, borderColor: colors.forest800, boxShadow: '0 4px 10px rgba(12,76,0,0.25)' },
  chipTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  note: { fontSize: 14, color: colors.muted, paddingVertical: 20, fontFamily: font.family },
  error: { fontSize: 13.5, color: colors.pinkDeep, paddingVertical: 10, fontFamily: font.family },
  card: { backgroundColor: '#fff', borderRadius: 24, padding: 8, borderWidth: 1, borderColor: colors.line, boxShadow: shadow.card, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 8 },
  trBody: { borderBottomColor: '#F1ECD8', borderRadius: 10 },
  th: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, fontFamily: font.family },
  td: { fontSize: 13.5, color: colors.muted, fontFamily: font.family },
  num: { textAlign: 'right' },
  name: { fontSize: 14, fontWeight: '700', color: colors.ink, fontFamily: font.family },
  variety: { fontSize: 11.5, color: colors.muted, marginTop: 1, fontFamily: font.family },
});
