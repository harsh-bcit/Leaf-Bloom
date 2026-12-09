import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

import { supabase } from '../../lib/supabase';
import { colors, font, MAX_W } from '../../theme';
import {
  Btn,
  StatCard,
  StatusPill,
  BarChart,
  Card,
  EmptyState,
  ErrorBanner,
  rupees,
  rupeesCompact,
  istDay,
  timeAgo,
} from './ui';

const DAY_MS = 86400000;
const DAYS = 30;
const STALE_PENDING_MIN = 30;

const pctChange = (now, before) => (before > 0 ? ((now - before) / before) * 100 : null);

export default function OwnerOverview({ onManageProducts, onManageOrders }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);
  const [range, setRange] = useState(7);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const since = new Date(Date.now() - DAYS * DAY_MS).toISOString();
      const [productResult, orderResult] = await Promise.all([
        supabase
          .from('retail_products')
          .select('commodity_key,product_name,is_active,price_source,markup_type,markup_value')
          .order('product_name'),
        supabase
          .from('retail_orders')
          .select(
            'id,status,created_at,total_paise,payment_status,cancellation_requested_at,delivery_address,retail_order_items(commodity_name,quantity_kg,line_total_paise)'
          )
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1000),
      ]);
      if (productResult.error) throw productResult.error;
      if (orderResult.error) throw orderResult.error;
      setProducts(productResult.data || []);
      setOrders(orderResult.data || []);
      setUpdated(new Date());
    } catch (e) {
      setError(e.message || 'Unable to load the dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const m = useMemo(() => {
    const live = orders.filter(o => o.status !== 'cancelled');
    const today = istDay(Date.now());
    const yesterday = istDay(Date.now() - DAY_MS);

    const byDay = {};
    live.forEach(o => {
      const k = istDay(o.created_at);
      byDay[k] = byDay[k] || { count: 0, revenue: 0 };
      byDay[k].count += 1;
      byDay[k].revenue += Number(o.total_paise || 0);
    });

    const t = byDay[today] || { count: 0, revenue: 0 };
    const y = byDay[yesterday] || { count: 0, revenue: 0 };

    const series = [];
    for (let i = DAYS - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY_MS);
      const k = istDay(d);
      series.push({
        key: k,
        revenue: byDay[k]?.revenue || 0,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }),
        short: d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).slice(0, 3),
      });
    }

    const totalRevenue = live.reduce((s, o) => s + Number(o.total_paise || 0), 0);
    const aov = live.length ? totalRevenue / live.length : 0;

    const pending = orders.filter(o => o.status === 'pending');
    const staleCutoff = Date.now() - STALE_PENDING_MIN * 60000;
    const stale = pending.filter(o => new Date(o.created_at).getTime() < staleCutoff);
    const cancelReq = orders.filter(
      o => o.cancellation_requested_at && ['pending', 'confirmed', 'packing'].includes(o.status)
    );
    const unpaid = orders.filter(o => o.status === 'delivered' && o.payment_status === 'unpaid');
    const inProgress = orders.filter(o => ['confirmed', 'packing', 'out_for_delivery'].includes(o.status));

    const sellers = {};
    live.forEach(o =>
      (o.retail_order_items || []).forEach(it => {
        const s = (sellers[it.commodity_name] = sellers[it.commodity_name] || { name: it.commodity_name, kg: 0, revenue: 0 });
        s.kg += Number(it.quantity_kg || 0);
        s.revenue += Number(it.line_total_paise || 0);
      })
    );
    const top = Object.values(sellers).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return { t, y, series, aov, pending, stale, cancelReq, unpaid, inProgress, top, live };
  }, [orders]);

  const active = products.filter(p => p.is_active);
  const auto = active.filter(p => p.price_source === 'government').length;
  const manual = active.filter(p => p.price_source === 'manual').length;
  const hidden = products.length - active.length;

  const chartData = m.series.slice(-range).map(d => ({
    label: d.label,
    short: range <= 7 ? d.short : d.label.split(' ')[0],
    value: d.revenue,
  }));
  const rangeTotal = chartData.reduce((s, d) => s + d.value, 0);

  const attention = [
    m.cancelReq.length && {
      key: 'cancel',
      tone: 'bad',
      text: `${m.cancelReq.length} cancellation request${m.cancelReq.length > 1 ? 's' : ''} waiting`,
      cta: 'Review',
      go: onManageOrders,
    },
    m.stale.length && {
      key: 'stale',
      tone: 'warn',
      text: `${m.stale.length} order${m.stale.length > 1 ? 's' : ''} waiting more than ${STALE_PENDING_MIN} minutes`,
      cta: 'Confirm now',
      go: onManageOrders,
    },
    m.unpaid.length && {
      key: 'cod',
      tone: 'warn',
      text: `${m.unpaid.length} delivered order${m.unpaid.length > 1 ? 's' : ''} with COD payment not recorded`,
      cta: 'Record payment',
      go: onManageOrders,
    },
    !loading && products.length === 0 && {
      key: 'noprod',
      tone: 'warn',
      text: 'No products are listed in your store yet',
      cta: 'Add products',
      go: onManageProducts,
    },
  ].filter(Boolean);

  const hour = Number(new Date().toLocaleString('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <View style={s.outer}>
      <View style={s.topRow}>
        <View style={{ flex: 1, minWidth: 220 }}>
          <Text style={s.hello}>{greeting} 👋</Text>
          <Text style={s.sub}>
            {updated ? `Updated ${timeAgo(updated)} · refreshes every minute` : 'Loading your store…'}
          </Text>
        </View>
        <Btn variant="outline" small title={loading ? 'Refreshing…' : '↻ Refresh'} onPress={load} disabled={loading} />
      </View>

      <ErrorBanner message={error} onRetry={load} />

      {/* Needs attention */}
      {!loading && !error && (
        attention.length > 0 ? (
          <View style={s.attention}>
            <Text style={s.attentionTitle}>Needs your attention</Text>
            {attention.map(a => (
              <Pressable key={a.key} onPress={a.go} style={({ hovered }) => [s.attRow, hovered && { backgroundColor: 'rgba(255,255,255,0.7)' }]}>
                <View style={[s.attDot, { backgroundColor: a.tone === 'bad' ? colors.pinkDeep : colors.orangeDeep }]} />
                <Text style={s.attText}>{a.text}</Text>
                <Text style={s.attCta}>{a.cta} →</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={s.allGood}>
            <Text style={s.allGoodText}>✓  All caught up — nothing needs your attention right now.</Text>
          </View>
        )
      )}

      {/* KPIs */}
      <View style={s.grid}>
        <StatCard
          label="Today's revenue"
          value={rupeesCompact(m.t.revenue)}
          delta={pctChange(m.t.revenue, m.y.revenue)}
          hint="vs yesterday"
          loading={loading && !orders.length}
        />
        <StatCard
          label="Today's orders"
          value={String(m.t.count)}
          delta={pctChange(m.t.count, m.y.count)}
          hint="vs yesterday"
          tone={colors.lime}
          onPress={onManageOrders}
          loading={loading && !orders.length}
        />
        <StatCard
          label="Pending orders"
          value={String(m.pending.length)}
          hint={m.pending.length ? 'Tap to confirm' : 'None waiting'}
          tone={colors.orange}
          onPress={onManageOrders}
          loading={loading && !orders.length}
        />
        <StatCard
          label="Avg. order value"
          value={rupees(m.aov)}
          hint={`${m.live.length} orders · 30 days`}
          tone={colors.pink}
          loading={loading && !orders.length}
        />
      </View>

      <View style={s.cols}>
        {/* Revenue */}
        <Card
          style={{ flex: 2, flexBasis: 420 }}
          title="Revenue"
          subtitle={`${rupees(rangeTotal)} in the last ${range} days`}
          right={
            <View style={s.seg}>
              {[7, 30].map(r => (
                <Pressable key={r} onPress={() => setRange(r)} style={[s.segBtn, range === r && s.segOn]}>
                  <Text style={[s.segTxt, range === r && { color: '#fff' }]}>{r}D</Text>
                </Pressable>
              ))}
            </View>
          }
        >
          {rangeTotal === 0 && !loading ? (
            <EmptyState icon="📈" title="No sales in this period" text="Revenue appears here as soon as customers start ordering." />
          ) : (
            <BarChart data={chartData} format={rupees} height={150} />
          )}
        </Card>

        {/* Top sellers */}
        <Card style={{ flex: 1, flexBasis: 280 }} title="Top sellers" subtitle="By revenue, last 30 days">
          {m.top.length === 0 ? (
            <Text style={s.muted}>No sales yet.</Text>
          ) : (
            m.top.map((p, i) => {
              const max = m.top[0].revenue || 1;
              return (
                <View key={p.name} style={{ gap: 6 }}>
                  <View style={s.sellerHead}>
                    <Text style={s.sellerName} numberOfLines={1}>{i + 1}. {p.name}</Text>
                    <Text style={s.sellerVal}>{rupeesCompact(p.revenue)}</Text>
                  </View>
                  <View style={s.track}>
                    <View style={[s.fill, { width: `${Math.max(6, (p.revenue / max) * 100)}%` }]} />
                  </View>
                  <Text style={s.tiny}>{Math.round(p.kg * 10) / 10} kg sold</Text>
                </View>
              );
            })
          )}
        </Card>
      </View>

      <View style={s.cols}>
        {/* Recent orders */}
        <Card
          style={{ flex: 2, flexBasis: 420 }}
          title="Recent orders"
          right={<Btn small variant="soft" title="View all" onPress={onManageOrders} />}
        >
          {orders.length === 0 && !loading ? (
            <EmptyState icon="🛒" title="No orders yet" text="When customers place an order it will show up here instantly." />
          ) : (
            orders.slice(0, 6).map((o, i) => (
              <Pressable
                key={o.id}
                onPress={onManageOrders}
                style={({ hovered }) => [s.orderRow, i === 0 && { borderTopWidth: 0 }, hovered && { backgroundColor: colors.cream }]}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={s.orderName} numberOfLines={1}>
                    {o.delivery_address?.name || 'Customer'}
                    <Text style={s.orderId}>  #{o.id.slice(0, 6).toUpperCase()}</Text>
                  </Text>
                  <Text style={s.tiny}>
                    {(o.retail_order_items || []).length} item{(o.retail_order_items || []).length === 1 ? '' : 's'} · {timeAgo(o.created_at)}
                  </Text>
                </View>
                <StatusPill small status={o.status} />
                <Text style={s.orderAmt}>{rupees(o.total_paise)}</Text>
              </Pressable>
            ))
          )}
        </Card>

        {/* Store health */}
        <Card style={{ flex: 1, flexBasis: 280 }} title="Store catalogue" right={<Btn small variant="soft" title="Manage" onPress={onManageProducts} />}>
          <View style={s.healthRow}>
            <Health n={active.length} label="Live" />
            <Health n={hidden} label="Hidden" />
          </View>
          <View style={s.split}>
            <View style={[s.splitA, { flex: Math.max(auto, 0.01) }]} />
            <View style={[s.splitB, { flex: Math.max(manual, 0.01) }]} />
          </View>
          <View style={s.legendRow}>
            <Legend color={colors.green500} text={`${auto} auto-priced`} />
            <Legend color={colors.orange} text={`${manual} manual`} />
          </View>
          <Text style={s.tiny}>
            Auto-priced items follow the government mandi rate plus your markup, so they update on their own.
          </Text>
          <View style={s.mini}>
            <Text style={s.miniLabel}>In progress</Text>
            <Text style={s.miniVal}>{m.inProgress.length} orders</Text>
          </View>
        </Card>
      </View>
    </View>
  );
}

function Health({ n, label }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.healthN}>{n}</Text>
      <Text style={s.tiny}>{label}</Text>
    </View>
  );
}

function Legend({ color, text }) {
  return (
    <View style={s.legend}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={s.tiny}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: 12, gap: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, paddingTop: 6 },
  hello: { color: colors.forest800, fontSize: 22, fontWeight: '800', fontFamily: font.family },
  sub: { color: colors.muted, fontSize: 12.5, marginTop: 2, fontFamily: font.family },
  muted: { color: colors.muted, fontSize: 13.5, fontFamily: font.family },
  tiny: { color: colors.faint, fontSize: 12, fontFamily: font.family },

  attention: { backgroundColor: colors.orangeSoft, borderRadius: 20, padding: 14, gap: 4, borderWidth: 1, borderColor: '#F6D3A4' },
  attentionTitle: { color: '#8A4B00', fontWeight: '800', fontSize: 13, letterSpacing: 0.4, paddingHorizontal: 8, paddingBottom: 4, fontFamily: font.family },
  attRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  attDot: { width: 8, height: 8, borderRadius: 4 },
  attText: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '600', fontFamily: font.family },
  attCta: { color: '#8A4B00', fontWeight: '800', fontSize: 13, fontFamily: font.family },
  allGood: { backgroundColor: colors.mintSoft, borderRadius: 16, padding: 14, paddingHorizontal: 18, borderWidth: 1, borderColor: colors.mint },
  allGoodText: { color: colors.green600, fontWeight: '700', fontSize: 14, fontFamily: font.family },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cols: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'stretch' },

  seg: { flexDirection: 'row', backgroundColor: colors.cream, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: colors.line },
  segBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  segOn: { backgroundColor: colors.forest800 },
  segTxt: { fontSize: 12, fontWeight: '800', color: colors.forest800, fontFamily: font.family },

  sellerHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  sellerName: { color: colors.ink, fontWeight: '700', fontSize: 13.5, flex: 1, fontFamily: font.family },
  sellerVal: { color: colors.forest800, fontWeight: '800', fontSize: 13.5, fontFamily: font.family },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.line, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.green500 },

  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: colors.line, borderRadius: 10, flexWrap: 'wrap' },
  orderName: { color: colors.ink, fontWeight: '800', fontSize: 14, fontFamily: font.family },
  orderId: { color: colors.faint, fontWeight: '600', fontSize: 12 },
  orderAmt: { color: colors.forest800, fontWeight: '800', fontSize: 14.5, minWidth: 70, textAlign: 'right', fontFamily: font.family },

  healthRow: { flexDirection: 'row' },
  healthN: { color: colors.forest800, fontSize: 30, fontWeight: '600', fontFamily: font.family },
  split: { flexDirection: 'row', height: 10, borderRadius: 6, overflow: 'hidden', gap: 3 },
  splitA: { backgroundColor: colors.green500, borderRadius: 6 },
  splitB: { backgroundColor: colors.orange, borderRadius: 6 },
  legendRow: { flexDirection: 'row', gap: 16, flexWrap: 'wrap' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  mini: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  miniLabel: { color: colors.muted, fontSize: 13, fontFamily: font.family },
  miniVal: { color: colors.forest800, fontWeight: '800', fontSize: 13, fontFamily: font.family },
});
