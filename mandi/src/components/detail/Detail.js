import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, shadow, MAX_W } from '../../theme';
import { RANGES, observations, fetchPrices } from '../../services/api';
import { amount, pct, dayMon } from '../../utils/format';
import { PriceChart, MonthlyBars } from './Charts';
import { ArrowLeftIcon, LeafShape, BloomShape } from '../common/Icons';

import { SkeletonBlock } from '../common/Skeleton';

const Stat = ({ label, value, tone, loading }) => (
  <View style={styles.stat}>
    <View style={[styles.statBar, tone === 'down' ? { backgroundColor: colors.pink } : tone === 'up' ? { backgroundColor: colors.lime } : null]} />
    <Text style={styles.statLabel}>{label}</Text>
    {loading ? <View style={{ marginTop: 8 }}><SkeletonBlock width="65%" height={27} /></View> : <Text style={[styles.statVal, tone === 'up' && { color: colors.green400 }, tone === 'down' && { color: colors.pink }]}>{value}</Text>}
  </View>
);

const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

export default function Detail({ item: originalItem, lang, onClose, accessToken }) {
  const [historyMode, setHistoryMode] = useState('latest');
  const [range,setRange]=useState('30D');
  const [retry,setRetry]=useState(0);
  const [feed,setFeed]=useState(null);
  const scope=historyMode==='district'||!originalItem.liveSeries.length?'district':'market';
  const r=RANGES.find(x=>x.key===range);
  const request=new URLSearchParams({view:'chart',scope,key:originalItem.key,days:String(r.days),
    market:originalItem.market,variety:originalItem.variety,grade:originalItem.grade}).toString();
  useEffect(()=>{
    const c=new AbortController();
    setFeed(null);
    fetchPrices('/api/gurgaon?'+request,c.signal,accessToken).then(data=>{
      if(!c.signal.aborted)setFeed({request,data});
    }).catch(e=>{if(!c.signal.aborted)setFeed({request,error:e.message})});
    return ()=>c.abort();
  },[request,accessToken,retry,originalItem.latest.date,originalItem.price]);
  const detail=feed?.request===request?feed:null;
  const loading = !detail;
  const series=detail?.data?.series?.length?detail.data.series:originalItem.series;
  const latest = series[series.length - 1];
  const item = useMemo(() => ({
    ...originalItem, series, latest, price: latest.modal, source: latest.source,
    market: latest.market || 'Gurgaon District', variety: latest.variety || '', grade: latest.grade || '',
  }), [originalItem, series, latest]);
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const days = useMemo(() => observations(item, r.days), [item, r.days]);
  const months = (detail?.data?.months || []).map(m=>({date:new Date(m.month+'-01T12:00:00'),avg:m.avg}));
  const modals = days.map(d => d.modal);
  const high = modals.length ? Math.max(...modals) : null;
  const low = modals.length ? Math.min(...modals) : null;
  const avg = days.length ? modals.reduce((sum, v) => sum + v, 0) / days.length : null;
  const change = days.length > 1 && days[0].modal > 0 ? (item.price / days[0].modal - 1) * 100 : null;
  const recent = days.slice(-6).reverse();
  const sourceNote = item.source === 'data.gov.in'
    ? ['Data.gov.in', item.market, item.variety, item.grade].filter(Boolean).join(' · ')
    : item.source==='agmarknet-market-history' ? ['Agmarknet',item.market,item.variety,item.grade].filter(Boolean).join(' · ') : 'Agmarknet · Reported district modal price';
  const historyNote = days.length < 2 ? 'A trend needs at least two reported dates for this vegetable.'
    : days.length + ' reported dates, ' + days[0].dateKey + ' to ' + days[days.length - 1].dateKey
      + '. Between reports the line holds the last reported price; the dots and the table are actual reports. Prices are ₹/kg (Rs/quintal ÷ 100).';

  const live = (
    <View style={styles.live}>
      <LinearGradient colors={[colors.forest950, colors.forest800, colors.forest900]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <LeafShape size={190} style={{ position: 'absolute', right: -40, top: -40, transform: [{ rotate: '22deg' }] }} opacity={0.1} />
        <BloomShape size={130} style={{ position: 'absolute', right: -24, bottom: -34 }} opacity={0.18} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={styles.liveDot} />
        <Text style={styles.liveLabel}>MODAL PRICE · ₹/KG</Text>
      </View>
      {loading ? <View style={{ gap: 12, marginTop: 12 }}><SkeletonBlock dark width="68%" height={60} /><SkeletonBlock dark width="44%" height={22} /><SkeletonBlock dark width="80%" height={14} /></View> : <>
      <Text style={styles.big}>{amount(item.price, item.symbol)}</Text>
      <View style={styles.marketPill}><Text style={styles.marketPillTxt}>{item.market}</Text></View>
      {Number.isFinite(item.latest?.governmentPrice) && (
        <Text style={styles.liveNote}>Price date: {item.latest.date}</Text>
      )}
      <Text style={styles.liveNote}>{sourceNote}</Text>
      </>}
    </View>
  );

  const stats = (
    <View style={styles.statsGrid}>
      <Stat loading={loading} label="HIGH" value={amount(high, item.symbol)} />
      <Stat loading={loading} label="LOW" value={amount(low, item.symbol)} />
      <Stat loading={loading} label="AVERAGE" value={amount(avg, item.symbol)} />
      <Stat loading={loading} label={`CHANGE · ${range}`} value={change === null ? '—' : pct(change)} tone={change === null ? undefined : change >= 0 ? 'up' : 'down'} />
    </View>
  );

  const history = (
    <Card>
      <View style={styles.cardHead}>
        <View style={styles.titleWrap}><View style={styles.titleBar} /><Text style={styles.cardTitle}>Price history</Text></View>
        <View style={styles.seg}>
          {RANGES.map((x) => (
            <Pressable key={x.key} onPress={() => setRange(x.key)} style={[styles.segBtn, range === x.key && styles.segOn]}>
              <Text style={[styles.segTxt, range === x.key && { color: '#fff' }]}>{x.key}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {loading ? <SkeletonBlock height={240} /> : days.length > 0 && <PriceChart data={days} symbol={item.symbol} unit={item.unit} />}
      <View style={{ minHeight: 44 }}>{loading ? <View style={styles.loadingFoot}><SkeletonBlock width="85%" height={14} /></View> : <Text style={styles.foot}>{historyNote}</Text>}</View>
    </Card>
  );

  const monthly = (
    <Card>
      <View style={styles.titleWrap}><View style={styles.titleBar} /><Text style={styles.cardTitle}>Monthly average</Text></View>
      <View style={{ marginTop: 8 }}>{loading ? <SkeletonBlock height={230} /> : months.length > 0 && <MonthlyBars key={range} months={months} symbol={item.symbol} />}</View>
      {loading ? <View style={styles.loadingFoot}><SkeletonBlock width="65%" height={17} /></View> : <Text style={styles.foot}>Mean modal price across the reported dates in the selected range ({days.length}).</Text>}
    </Card>
  );

  const table = (
    <Card>
      <View style={[styles.titleWrap, { marginBottom: 6 }]}><View style={styles.titleBar} /><Text style={styles.cardTitle}>Recent reports</Text></View>
      <View style={styles.tr}>
        {(scope==='market'?['DATE','MIN','MODAL','MAX','CHANGE']:['DATE','MODAL','CHANGE']).map((h, i) => (
          <Text key={h} style={[styles.th, i === 0 ? { flex: 1.2, textAlign: 'left' } : { flex: 1 }]}>{h}</Text>
        ))}
      </View>
      <View style={{ minHeight: 228 }}>
      {loading ? Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={[styles.tr, { height: 38, alignItems: 'center', justifyContent: 'space-between' }]}>
          {Array.from({ length: scope === 'market' ? 5 : 3 }, (_, j) => (
            <SkeletonBlock key={j} width="13%" height={12} />
          ))}
        </View>
      )) : recent.map((d, i) => (
        <View key={i} style={[styles.tr, styles.trBody, i % 2 === 1 && { backgroundColor: colors.cream }]}>
          <Text style={[styles.td, { flex: 1.2, textAlign: 'left', color: colors.ink }]}>{dayMon(d.date)}</Text>
          {scope==='market' && <Text style={[styles.td,{flex:1}]}>{d.low?.toFixed(2) ?? '—'}</Text>}
          <Text style={[styles.td, { flex: 1, fontWeight: '700', color: colors.green500 }]}>{d.modal.toFixed(2)}</Text>
          {scope==='market' && <Text style={[styles.td,{flex:1}]}>{d.high?.toFixed(2) ?? '—'}</Text>}
          <Text style={[styles.td, { flex: 1, color: d.change == null ? colors.muted : d.change > 0 ? colors.green400 : d.change < 0 ? colors.pink : colors.muted }]}>
            {d.change == null ? '—' : d.change === 0 ? '0.00' : (d.change > 0 ? '▲ +' : '▼ ') + d.change.toFixed(2)}
          </Text>
        </View>
      ))}
      </View>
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

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {[
          ['latest', 'Latest Price Series'],
          ['district', 'District History'],
          ['market', 'Mandi History'],
        ].filter(([key]) => (key !== 'market' || originalItem.liveSeries?.length) && (key !== 'district' || originalItem.districtSeries?.length)).map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: historyMode === key }}
            onPress={() => setHistoryMode(key)}
            style={[styles.segBtn, historyMode === key && styles.segOn]}
          >
            <Text style={[styles.segTxt, historyMode === key && { color: '#FFFFFF' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {detail && (detail.error || !detail.data.series.length) ? <Card><Text>{detail?.error || 'No reports for this selection.'}</Text>{detail?.error && <Pressable onPress={()=>setRetry(v=>v+1)}><Text>Retry</Text></Pressable>}</Card> : wide ? (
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
  wrap: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 30, paddingBottom: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 7, paddingHorizontal: 14, marginBottom: 14, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, boxShadow: shadow.card },
  backTxt: { color: colors.forest800, fontWeight: '700', fontSize: 14, fontFamily: font.family },
  titleRow: { marginBottom: 14 },
  tag: { alignSelf: 'flex-start', backgroundColor: colors.orangeSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  tagTxt: { color: colors.orangeDeep, fontSize: 11, fontWeight: '800', letterSpacing: 0.9, fontFamily: font.family },
  name: { fontSize: 38, fontWeight: '800', color: colors.forest800, marginTop: 10, letterSpacing: -1, fontFamily: font.family },
  nameHi: { fontSize: 16, color: colors.muted, marginTop: 2, fontFamily: font.family },

  loadingFoot: { marginTop: 10 },
  live: { minHeight: 234, backgroundColor: colors.forest800, borderRadius: 24, padding: 24, overflow: 'hidden', boxShadow: '0 14px 32px rgba(12,76,0,0.3)' },
  marketPill: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  marketPillTxt: { color: colors.mintOnDark, fontSize: 13, fontWeight: '700', fontFamily: font.family },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.lime, borderWidth: 2, borderColor: colors.mintOnDark },
  liveLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 11.5, fontWeight: '700', letterSpacing: 1.2, fontFamily: font.family },
  big: { color: '#fff', fontSize: 56, fontWeight: '800', marginTop: 16, letterSpacing: -1.5, fontFamily: font.family },
  today: { fontSize: 14.5, fontWeight: '600', marginTop: 8, fontFamily: font.family },
  liveNote: { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 14, fontFamily: font.family },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: {
    minHeight: 90, flexBasis: '47%', flexGrow: 1, backgroundColor: '#fff', borderRadius: 18, padding: 16, paddingTop: 19, overflow: 'hidden',
    boxShadow: shadow.card, borderWidth: 1, borderColor: colors.line,
  },
  statLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, fontFamily: font.family },
  statVal: {
    fontSize: 22, fontWeight: '800', color: colors.forest800, marginTop: 8, letterSpacing: -0.4,
    fontFamily: font.family, fontVariant: ['tabular-nums'],
  },

  card: { backgroundColor: '#fff', borderRadius: 24, padding: 20, boxShadow: shadow.card, borderWidth: 1, borderColor: colors.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  seg: { flexDirection: 'row', backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 22, padding: 3 },
  segBtn: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 18 },
  segOn: { backgroundColor: colors.forest800, boxShadow: '0 2px 6px rgba(12,76,0,0.25)' },
  segTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  foot: { fontSize: 11.5, color: colors.muted, marginTop: 10, lineHeight: 17, fontFamily: font.family },

  tr: { flexDirection: 'row', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  trBody: { borderBottomColor: '#F1ECD8', paddingHorizontal: 6, borderRadius: 8 },
  th: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, textAlign: 'right', fontFamily: font.family },
  td: { fontSize: 14, color: colors.muted, textAlign: 'right', fontFamily: font.family },
  statBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 3, backgroundColor: colors.green500 },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  titleBar: { width: 4, height: 18, borderRadius: 2, backgroundColor: colors.pink },
});
