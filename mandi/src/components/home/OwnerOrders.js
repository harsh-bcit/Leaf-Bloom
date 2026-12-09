import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';

import { supabase } from '../../lib/supabase';
import { colors, font, shadow, MAX_W } from '../../theme';
import {
  Btn,
  StatusPill,
  StatusStepper,
  EmptyState,
  ErrorBanner,
  STATUS,
  rupees,
  timeAgo,
  useToast,
  useConfirm,
} from './ui';

const PAGE_SIZE = 25;
const SEARCH_WINDOW = 200;

const nextStatuses = {
  pending: [['confirmed', 'Confirm order'], ['cancelled', 'Cancel']],
  confirmed: [['packing', 'Start packing'], ['cancelled', 'Cancel']],
  packing: [['out_for_delivery', 'Dispatch'], ['cancelled', 'Cancel']],
  out_for_delivery: [['delivered', 'Mark delivered']],
  delivered: [],
  cancelled: [],
};

const filters = ['all', 'pending', 'confirmed', 'packing', 'out_for_delivery', 'delivered', 'cancelled'];
const filterLabel = f => (f === 'all' ? 'All' : STATUS[f].label);

const digits = v => String(v || '').replace(/\D/g, '');

export default function OwnerOrders({ accessToken }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({});
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [toast, toastNode] = useToast();
  const [confirm, confirmNode] = useConfirm();

  const q = search.trim().toLowerCase();
  const searching = q.length > 0;
  const lastPending = useRef(null);

  const loadCounts = useCallback(async () => {
    const { data } = await supabase
      .from('retail_orders')
      .select('status')
      .order('created_at', { ascending: false })
      .limit(2000);
    if (!data) return;
    const next = { all: data.length };
    data.forEach(r => { next[r.status] = (next[r.status] || 0) + 1; });
    setCounts(next);
    if (lastPending.current !== null && (next.pending || 0) > lastPending.current) {
      toast('New order received');
    }
    lastPending.current = next.pending || 0;
  }, [toast]);

  const loadOrders = useCallback(async () => {
    if (!accessToken) return;

    let query = supabase
      .from('retail_orders')
      .select('*,retail_order_items(*)', { count: 'exact' });

    if (filter !== 'all') query = query.eq('status', filter);

    const from = searching ? 0 : page * PAGE_SIZE;
    const to = searching ? SEARCH_WINDOW - 1 : from + PAGE_SIZE - 1;

    const { data, count, error: err } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to);

    if (err) {
      setError('Unable to load orders. Check your connection and try again.');
      setLoading(false);
      return;
    }

    setError('');
    setOrders(data || []);
    setTotal(count || 0);
    setLoading(false);
  }, [accessToken, filter, page, searching]);

  useEffect(() => {
    setLoading(true);
    loadOrders();
    loadCounts();
    const timer = setInterval(() => { loadOrders(); loadCounts(); }, 30000);
    return () => clearInterval(timer);
  }, [loadOrders, loadCounts]);

  async function run(rpc, args, okText) {
    if (busy) return;
    setBusy(true);
    try {
      const { error: err } = await supabase.rpc(rpc, args);
      if (err) throw err;
      toast(okText);
      await Promise.all([loadOrders(), loadCounts()]);
    } catch (e) {
      toast(e.message || 'Something went wrong', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(order, status, label) {
    if (status === 'cancelled') {
      const ok = await confirm({
        title: 'Cancel this order?',
        message: `Order #${order.id.slice(0, 8).toUpperCase()} for ${order.delivery_address?.name || 'the customer'} will be cancelled. This cannot be undone.`,
        confirmText: 'Yes, cancel order',
        cancelText: 'Keep order',
        danger: true,
      });
      if (!ok) return;
    }
    run(
      'owner_update_retail_order',
      { p_order_id: order.id, p_next_status: status },
      status === 'cancelled' ? 'Order cancelled' : `${label} — done`
    );
  }

  async function recordPayment(order) {
    const ok = await confirm({
      title: 'Record COD payment?',
      message: `Confirm that you have actually received ${rupees(order.total_paise)} in cash.`,
      confirmText: 'Payment received',
    });
    if (ok) run('owner_record_cod_payment', { p_order_id: order.id }, 'COD payment recorded');
  }

  async function declineCancellation(order) {
    const ok = await confirm({
      title: 'Decline cancellation request?',
      message: 'The order stays active and the customer is not cancelled.',
      confirmText: 'Decline request',
    });
    if (ok) run('owner_decline_cancellation', { p_order_id: order.id }, 'Cancellation request declined');
  }

  const visible = searching
    ? orders.filter(o => {
        const a = o.delivery_address || {};
        const hay = [o.id, a.name, a.phone, a.city, a.pincode].join(' ').toLowerCase();
        return hay.includes(q) || (digits(q) && digits(a.phone).includes(digits(q)));
      })
    : orders;

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <View style={s.outer}>
      <View style={s.container}>
        <View style={s.head}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={s.title}>Orders</Text>
            <Text style={s.muted}>
              {counts.pending ? `${counts.pending} waiting for confirmation` : 'Everything is up to date'}
              {' · auto-refreshes every 30s'}
            </Text>
          </View>
          <Btn variant="outline" small title="↻ Refresh" onPress={() => { loadOrders(); loadCounts(); }} />
        </View>

        <TextInput
          value={search}
          onChangeText={t => { setSearch(t); setPage(0); }}
          placeholder="Search by customer, phone, order ID or pincode"
          placeholderTextColor={colors.faint}
          style={s.search}
        />

        <View style={s.chips}>
          {filters.map(value => {
            const on = filter === value;
            const n = counts[value];
            const tone = value === 'pending' && n > 0;
            return (
              <Pressable
                key={value}
                onPress={() => { setPage(0); setFilter(value); }}
                style={[s.chip, on && s.chipOn]}
              >
                <Text style={[s.chipTxt, on && { color: '#fff' }]}>{filterLabel(value)}</Text>
                {n != null && (
                  <View style={[s.badge, on ? { backgroundColor: 'rgba(255,255,255,0.22)' } : tone && { backgroundColor: colors.orange }]}>
                    <Text style={[s.badgeTxt, (on || tone) && { color: '#fff' }]}>{n}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <ErrorBanner message={error} onRetry={loadOrders} />

        {loading && <Skeleton type="orders" />}

        {!loading && !visible.length && !error && (
          <EmptyState
            icon={searching ? '🔍' : '📦'}
            title={searching ? 'No orders match your search' : 'No orders here yet'}
            text={searching ? 'Try a different name, phone number or order ID.' : 'New orders will appear in this list automatically.'}
          />
        )}

        {visible.map(order => {
          const address = order.delivery_address || {};
          const items = order.retail_order_items || [];
          const expanded = !!open[order.id];
          const cancelling =
            order.cancellation_requested_at && ['pending', 'confirmed', 'packing'].includes(order.status);
          const actions = order.cancellation_requested_at ? [] : nextStatuses[order.status] || [];
          const phone = digits(address.phone);

          return (
            <Reveal key={order.id}>
              <View style={[s.order, order.status === 'pending' && s.orderPending, cancelling && s.orderCancelling]}>
                <View style={s.rowBetween}>
                  <View style={{ gap: 3, flex: 1, minWidth: 180 }}>
                    <Text style={s.cust}>
                      {address.name || 'Customer'}
                      <Text style={s.id}>   #{order.id.slice(0, 8).toUpperCase()}</Text>
                    </Text>
                    <Text style={s.muted}>
                      {timeAgo(order.created_at)} · {new Date(order.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text style={s.amount}>{rupees(order.total_paise)}</Text>
                    <StatusPill status={order.status} />
                  </View>
                </View>

                <Text style={s.muted} numberOfLines={expanded ? 4 : 1}>
                  {items.map(i => `${i.commodity_name} × ${i.quantity_kg} kg`).join('  ·  ')}
                </Text>

                <StatusStepper status={order.status} />

                {cancelling && (
                  <View style={s.cancelBox}>
                    <Text style={s.cancelTitle}>Customer asked to cancel this order</Text>
                    <Text style={s.muted}>Resolve this before processing the order further.</Text>
                    <View style={s.actions}>
                      <Btn small variant="danger" title="Approve cancellation" disabled={busy} onPress={() => updateStatus(order, 'cancelled', 'Cancel')} />
                      <Btn small variant="outline" title="Decline request" disabled={busy} onPress={() => declineCancellation(order)} />
                    </View>
                  </View>
                )}

                <View style={s.actions}>
                  {actions.map(([status, label], i) => (
                    <Btn
                      key={status}
                      small={status === 'cancelled'}
                      variant={status === 'cancelled' ? 'dangerSoft' : 'primary'}
                      title={label}
                      disabled={busy}
                      onPress={() => updateStatus(order, status, label)}
                    />
                  ))}
                  {order.status === 'delivered' && order.payment_status === 'unpaid' && (
                    <Btn title="Record COD payment" disabled={busy} onPress={() => recordPayment(order)} />
                  )}
                  {!!phone && (
                    <Btn
                      small
                      variant="soft"
                      title="WhatsApp"
                      onPress={() => window.open(`https://wa.me/${phone.length === 10 ? '91' + phone : phone}`, '_blank')}
                    />
                  )}
                  <Btn
                    small
                    variant="outline"
                    title={expanded ? 'Hide details' : 'Details'}
                    onPress={() => setOpen(o => ({ ...o, [order.id]: !o[order.id] }))}
                  />
                </View>

                {expanded && (
                  <View style={s.details}>
                    <View style={s.address}>
                      <Text style={s.label}>Deliver to</Text>
                      <Text style={s.strong}>{address.name}</Text>
                      <Text selectable style={s.muted}>{address.phone}</Text>
                      <Text selectable style={s.muted}>
                        {[address.line1, address.line2, address.city, address.district, address.state, address.pincode]
                          .filter(Boolean).join(', ')}
                      </Text>
                    </View>

                    <Text style={s.label}>Items</Text>
                    {items.map(item => (
                      <View key={item.id} style={s.item}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={s.strong}>{item.commodity_name} × {item.quantity_kg} kg</Text>
                          <Text style={s.muted}>
                            {[item.market_name, item.variety, item.grade].filter(Boolean).join(' · ')}
                            {' · '}{rupees(item.unit_price_paise)}/kg
                          </Text>
                        </View>
                        <Text style={s.strong}>{rupees(item.line_total_paise)}</Text>
                      </View>
                    ))}

                    {[
                      ['Items subtotal', order.subtotal_paise],
                      ['GST', order.gst_paise],
                      ['Delivery', order.delivery_paise],
                      ['Packing', order.packing_paise],
                    ].map(([label, value]) => (
                      <View key={label} style={s.rowBetween}>
                        <Text style={s.muted}>{label}</Text>
                        <Text style={s.strong}>{rupees(value)}</Text>
                      </View>
                    ))}
                    <View style={s.divider} />
                    <View style={s.rowBetween}>
                      <Text style={s.strong}>Grand total</Text>
                      <Text style={s.amount}>{rupees(order.total_paise)}</Text>
                    </View>
                    <Text style={s.muted}>
                      Payment: COD · {String(order.payment_status || '').replace(/_/g, ' ')}
                    </Text>
                  </View>
                )}
              </View>
            </Reveal>
          );
        })}

        {!searching && total > PAGE_SIZE && (
          <View style={s.rowBetween}>
            <Btn variant="outline" small title="← Previous" disabled={page === 0 || loading} onPress={() => setPage(p => p - 1)} />
            <Text style={s.muted}>Page {page + 1} of {pages}</Text>
            <Btn variant="outline" small title="Next →" disabled={loading || (page + 1) * PAGE_SIZE >= total} onPress={() => setPage(p => p + 1)} />
          </View>
        )}
        {searching && (
          <Text style={[s.muted, { textAlign: 'center' }]}>
            Searching your {Math.min(total, SEARCH_WINDOW)} most recent {filter === 'all' ? '' : filterLabel(filter).toLowerCase() + ' '}orders
          </Text>
        )}
      </View>
      {toastNode}
      {confirmNode}
    </View>
  );
}

const s = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 14 },
  container: { padding: 20, backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.line, gap: 14, boxShadow: shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  title: { fontSize: 24, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },

  search: { backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, color: colors.ink, fontFamily: font.family, outlineStyle: 'none' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingLeft: 14, paddingRight: 8, paddingVertical: 7 },
  chipOn: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  chipTxt: { color: colors.forest800, fontWeight: '700', fontSize: 12.5, fontFamily: font.family },
  badge: { minWidth: 22, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.line, alignItems: 'center' },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: colors.muted, fontFamily: font.family },

  order: { backgroundColor: colors.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: colors.line, gap: 12, boxShadow: shadow.card },
  orderPending: { borderLeftWidth: 4, borderLeftColor: colors.orange },
  orderCancelling: { borderLeftWidth: 4, borderLeftColor: colors.pinkDeep },

  cust: { color: colors.ink, fontSize: 16, fontWeight: '800', fontFamily: font.family },
  id: { color: colors.faint, fontSize: 12, fontWeight: '600' },
  amount: { color: colors.forest800, fontSize: 22, fontWeight: '800', fontFamily: font.family },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19, fontFamily: font.family },
  strong: { color: colors.ink, fontSize: 14, fontWeight: '800', fontFamily: font.family },
  label: { color: colors.faint, fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', fontFamily: font.family },

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  cancelBox: { backgroundColor: colors.pinkSoft, borderRadius: 14, padding: 14, gap: 8 },
  cancelTitle: { color: colors.pinkDeep, fontWeight: '800', fontSize: 14, fontFamily: font.family },

  details: { gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  address: { padding: 12, backgroundColor: colors.cream, borderRadius: 12, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  divider: { height: 1, backgroundColor: colors.line },
});
