import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { colors, font, shadow, MAX_W } from '../theme';
import { RANGES, fetchPrices, observations, monthlyAverages } from '../data';
import { amount, pct, dayMon } from '../utils';
import { PriceChart, MonthlyBars } from './Charts';
import { ArrowLeftIcon } from './Icons';

const Stat = ({ label, value, tone }) => (
  <View style={styles.stat}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={[styles.statVal, tone === 'up' && { color: colors.green400 }, tone === 'down' && { color: colors.pink }]}>{value}</Text>
  </View>
);

const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

export default function Detail({ item, records, lang, onClose }) {
  const [range, setRange] = useState('30D');
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const r = RANGES.find(x => x.key === range);
  const [historyFeed, setHistory] = useState(null);
  const supportsHistory = Boolean(item.record.marketDate);
  const archived = useMemo(() => {
    const dates = records.filter(rec => rec.archive && rec.marketKey === item.record.marketKey && rec.commodityKey === item.record.commodityKey)
      .map(rec => rec.marketDate).sort();
    return dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null;
  }, [records, item]);
  useEffect(() => {
    if (!supportsHistory) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ commodity: item.en, market: item.market, end: item.marketDate, days: String(r.days) });
    fetchPrices('/api/gurgaon/history?' + params, controller.signal).then(body => {
      setHistory({ range, records: body.records });
    }).catch(error => {
      if (!controller.signal.aborted) setHistory({ range, records: [], error: error.message });
    });
    return () => controller.abort();
  }, [item.id, range, supportsHistory]);
  const selectedHistory = historyFeed?.range === range ? historyFeed : null;
  const days = useMemo(() => observations(item, [...records, ...(selectedHistory?.records || [])], r.days),
    [item, records, selectedHistory, r.days]);
  const months = useMemo(() => monthlyAverages(days), [days]);
  const completeDays = days.filter(d => d.low !== null && d.high !== null);
  const highs = days.map(d => d.high).filter(Number.isFinite);
  const lows = days.map(d => d.low).filter(Number.isFinite);
  const high = highs.length ? Math.max(...highs) : null;
  const low = lows.length ? Math.min(...lows) : null;
  const avg = days.length ? days.reduce((sum, d) => sum + d.modal, 0) / days.length : null;
  const change = days.length > 1 && days[0].modal > 0 ? (item.price / days[0].modal - 1) * 100 : null;
  const recent = days.slice(-6).reverse();
  const unitLabel = item.record.normalizedPricesPerKg ? (item.record.normalizedUnit === 'INR/QUINTAL' ? 'CALCULATED ₹/KG' : '₹/KG') : item.unit.toUpperCase();
  const historyNote = selectedHistory?.error || (supportsHistory && !selectedHistory ? 'Loading market history…' :
    days.length < 2 ? 'A trend needs two market dates for this commodity and market.' :
    'Based on reported market dates through ' + item.marketDate + '.' + (days.some(d => d.archive) ? ' Includes archived Agmarknet prices.'
      : archived ? ' Archived prices for this mandi (' + archived.from + ' to ' + archived.to + ') are outside this range: try 1Y.' : ''));

  const live = (
    <View style={styles.live}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={styles.liveDot} />
        <Text style={styles.liveLabel}>MODAL PRICE · {unitLabel}</Text>
      </View>
      <Text style={styles.big}>{amount(item.price, item.symbol)}</Text>
      <Text style={[styles.today, { color: item.isLive ? colors.mintOnDark : colors.pinkOnDark }]}>
        {item.status.toUpperCase()} · {item.marketDate}
      </Text>
      {!item.isLive && <Text style={styles.liveNote}>Today's price for this mandi has not been published. This is the most recent record we have, not a live price.</Text>}
      <Text style={styles.liveNote}>{[item.record.source, item.record.market, item.variety, item.record.grade].filter(Boolean).join(' · ')}</Text>
    </View>
  );

  const stats = (
    <View style={styles.statsGrid}>
      <Stat label="HIGH" value={amount(high, item.symbol)} />
      <Stat label="LOW" value={amount(low, item.symbol)} />
      <Stat label="AVERAGE" value={amount(avg, item.symbol)} />
      <Stat label={`CHANGE · ${range}`} value={change === null ? '—' : pct(change)} tone={change === null ? undefined : change >= 0 ? 'up' : 'down'} />
    </View>
  );

  const history = (
    <Card>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>Price history</Text>
        <View style={styles.seg}>
          {RANGES.map((x) => (
            <Pressable key={x.key} onPress={() => setRange(x.key)} style={[styles.segBtn, range === x.key && styles.segOn]}>
              <Text style={[styles.segTxt, range === x.key && { color: '#fff' }]}>{x.key}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {completeDays.length > 0 && <PriceChart data={completeDays} symbol={item.symbol} unit={item.unit} />}
      <Text style={styles.foot}>{historyNote}</Text>
    </Card>
  );

  const monthly = (
    <Card>
      <Text style={styles.cardTitle}>Monthly average</Text>
      <View style={{ marginTop: 8 }}>{months.length > 0 && <MonthlyBars key={range} months={months} symbol={item.symbol} />}</View>
      <Text style={styles.foot}>Mean modal price across the reported dates in the selected range ({days.length}).</Text>
    </Card>
  );

  const table = (
    <Card>
      <Text style={styles.cardTitle}>Recent days</Text>
      <View style={styles.tr}>
        {['DATE', 'LOW', 'MODAL', 'HIGH'].map((h, i) => (
          <Text key={h} style={[styles.th, i === 0 ? { flex: 1.2, textAlign: 'left' } : { flex: 1 }]}>{h}</Text>
        ))}
      </View>
      {recent.map((d, i) => (
        <View key={i} style={[styles.tr, styles.trBody]}>
          <Text style={[styles.td, { flex: 1.2, textAlign: 'left', color: colors.ink }]}>{dayMon(d.date)}</Text>
          <Text style={[styles.td, { flex: 1 }]}>{amount(d.low)}</Text>
          <Text style={[styles.td, { flex: 1, fontWeight: '700', color: colors.green500 }]}>{d.modal.toFixed(2)}</Text>
          <Text style={[styles.td, { flex: 1 }]}>{amount(d.high)}</Text>
        </View>
      ))}
    </Card>
  );

  return (
    <View style={styles.wrap}>
      <Pressable onPress={onClose} style={styles.back}>
        <ArrowLeftIcon />
        <Text style={styles.backTxt}>Back to all rates</Text>
      </Pressable>
      <View style={styles.titleRow}>
        <View style={styles.tag}><Text style={styles.tagTxt}>{item.category.toUpperCase()}</Text></View>
        <Text style={styles.name}>{lang === 'hi' ? item.hi : item.en}</Text>
        <Text style={styles.nameHi}>{lang === 'hi' ? item.en : item.hi}</Text>
      </View>

      {wide ? (
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }}>
          <View style={{ width: 340, gap: 12 }}>
            {live}
            {stats}
            {table}
          </View>
          <View style={{ flex: 1, gap: 16, minWidth: 0 }}>
            {history}
            {monthly}
          </View>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {live}
          {stats}
          {history}
          {monthly}
          {table}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 26 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 6, marginBottom: 10 },
  backTxt: { color: colors.forest800, fontWeight: '600', fontSize: 14, fontFamily: font.family },
  titleRow: { marginBottom: 14 },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.orangeSoft, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  tagTxt: { color: colors.orangeDeep, fontSize: 11, fontWeight: '800', letterSpacing: 0.9, fontFamily: font.family },
  name: { fontSize: 32, fontWeight: '800', color: colors.forest800, marginTop: 10, letterSpacing: -0.6, fontFamily: font.family },
  nameHi: { fontSize: 16, color: colors.muted, marginTop: 2, fontFamily: font.family },

  live: { backgroundColor: colors.forest800, borderRadius: 20, padding: 22, boxShadow: '0 10px 26px rgba(12,76,0,0.28)' },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime, borderWidth: 2, borderColor: colors.mintOnDark },
  liveLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 11.5, fontWeight: '700', letterSpacing: 1.2, fontFamily: font.family },
  big: { color: '#fff', fontSize: 50, fontWeight: '800', marginTop: 16, letterSpacing: -1.5, fontFamily: font.family },
  today: { fontSize: 14.5, fontWeight: '600', marginTop: 8, fontFamily: font.family },
  liveNote: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 18, fontFamily: font.family },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { flexBasis: '47%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 16, padding: 16, boxShadow: shadow.card },
  statLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, fontFamily: font.family },
  statVal: { fontSize: 22, fontWeight: '800', color: colors.forest800, marginTop: 8, letterSpacing: -0.4, fontFamily: font.family },

  card: { backgroundColor: '#fff', borderRadius: 20, padding: 18, boxShadow: shadow.card },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  seg: { flexDirection: 'row', backgroundColor: colors.mintSoft, borderRadius: 22, padding: 3 },
  segBtn: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 18 },
  segOn: { backgroundColor: colors.forest800 },
  segTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  foot: { fontSize: 11.5, color: colors.muted, marginTop: 10, lineHeight: 17, fontFamily: font.family },

  tr: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  trBody: { borderBottomColor: '#F1ECD8' },
  th: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, textAlign: 'right', fontFamily: font.family },
  td: { fontSize: 14, color: colors.muted, textAlign: 'right', fontFamily: font.family },
});
