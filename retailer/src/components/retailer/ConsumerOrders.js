import Skeleton, { Reveal } from '../common/Skeleton';
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet,
} from 'react-native';

import { supabase } from '../../lib/supabase';

import {
  colors,
  font,
  shadow,
} from '../../theme';

const PAGE_SIZE = 20;

const money = paise =>
  `₹${(Number(paise) / 100).toFixed(2)}`;

const stages = [
  ['pending', 'Order placed'],
  ['confirmed', 'Order confirmed'],
  ['packing', 'Preparing your order'],
  ['out_for_delivery', 'Out for delivery'],
  ['delivered', 'Delivered'],
];

const statusText = value =>
  String(value || '')
    .replace(/_/g, ' ')
    .toUpperCase();

function Button({
  title,
  onPress,
  secondary,
  disabled,
  danger,
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        secondary && styles.secondary,
        danger && styles.danger,
        disabled && { opacity: 0.5 },
      ]}
    >
      <Text style={[
        styles.buttonText,
        secondary && { color: colors.forest800 },
        danger && { color: colors.pinkDeep },
      ]}>
        {title}
      </Text>
    </Pressable>
  );
}

function Tracking({ status }) {
  if (status === 'cancelled') {
    return (
      <View style={styles.cancelBox}>
        <Text style={styles.cancelText}>
          This order has been cancelled.
        </Text>
      </View>
    );
  }

  const current = stages.findIndex(
    ([key]) => key === status
  );

  return (
    <View style={styles.tracking}>
      {stages.map(([key, label], index) => {
        const completed = index <= current;

        return (
          <View key={key}>

            <View style={styles.trackRow}>
              <View style={[
                styles.dot,
                completed && styles.dotOn,
              ]}>
                <Text style={[
                  styles.dotText,
                  completed && { color: '#fff' },
                ]}>
                  {completed ? '✓' : '·'}
                </Text>
              </View>

              <Text style={[
                styles.muted,
                completed && styles.trackActive,
              ]}>
                {label}
              </Text>
            </View>

            {index < stages.length - 1 && (
              <View style={[
                styles.trackLine,
                index < current && {
                  backgroundColor: colors.green500,
                },
              ]} />
            )}

          </View>
        );
      })}
    </View>
  );
}

export default function ConsumerOrders({
  userId,
  accessToken,
  onBack,
  onReorder,
}) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState({});
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');

  const requestVersion = useRef(0);
  const inFlight = useRef(false);

  const loadOrders = useCallback(async (manual = false) => {
    if (!userId || !accessToken) return;

    const version = ++requestVersion.current;
    inFlight.current = true;
    setRefreshing(manual);
    if (manual) {
      setMessage('');
      setLoadError('');
    }

    try {
      let query = supabase
        .from('retail_orders')
        .select(`
          id,
          status,
          payment_status,
          payment_method,
          delivery_address,
          subtotal_paise,
          gst_paise,
          delivery_paise,
          packing_paise,
          total_paise,
          created_at,
          updated_at,
          cancellation_requested_at,
          retail_order_items (
            id,
            product_id,
            commodity_name,
            commodity_group,
            market_name,
            variety,
            grade,
            quantity_kg,
            unit_price_paise,
            line_total_paise
          )
        `, { count: 'exact' })
        .eq('consumer_id', userId);

      if (filter === 'active') {
        query = query.in('status', [
          'pending',
          'confirmed',
          'packing',
          'out_for_delivery',
        ]);
      }

      if (
        filter === 'delivered' ||
        filter === 'cancelled'
      ) {
        query = query.eq('status', filter);
      }

      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(
          page * PAGE_SIZE,
          page * PAGE_SIZE + PAGE_SIZE - 1
        );

      if (version !== requestVersion.current) return;

      if (error) throw error;

      setLoadError('');
      setOrders(data || []);
      setTotal(count || 0);
      if (manual) setMessage('Orders refreshed.');

    } catch {
      if (version === requestVersion.current) {
        setLoadError('Unable to refresh orders. Use Refresh to try again.');
      }
    } finally {
      if (version === requestVersion.current) {
        inFlight.current = false;
        setRefreshing(false);
        setLoading(false);
      }
    }

  }, [userId, accessToken, filter, page]);

  useEffect(() => {
    setLoading(true);
    setOrders([]);

    loadOrders();

    const timer = setInterval(() => {
      if (!inFlight.current && (typeof document === 'undefined' || !document.hidden)) loadOrders();
    }, 15000);

    return () => {
      clearInterval(timer);
      requestVersion.current++;
    };

  }, [loadOrders]);

  async function requestCancellation(orderId) {
    if (busy) return;

    if (!window.confirm(
      'Send a cancellation request to the Owner?'
    )) {
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc(
        'consumer_request_cancellation',
        { p_order_id: orderId }
      );

      if (error) throw error;

      setMessage('Cancellation request submitted.');
      await loadOrders();

    } catch (error) {
      setMessage(
        error.message || 'Cancellation request failed.'
      );
    } finally {
      setBusy(false);
    }
  }

  function reorder(order) {
    const result = onReorder(
      order.retail_order_items || []
    );

    if (result?.error) {
      setMessage(result.error);
    }
  }

  return (
    <View style={styles.root}>

      <Pressable onPress={onBack}>
        <Text style={styles.back}>
          ← Continue shopping
        </Text>
      </Pressable>

      <View style={styles.between}>
        <View>
          <Text style={styles.title}>
            My Orders
          </Text>
          <Text style={styles.muted}>
            Track and manage your purchases
          </Text>
        </View>

        <Button
          title={refreshing ? 'Refreshing…' : 'Refresh'}
          secondary
          disabled={loading || refreshing}
          onPress={() => loadOrders(true)}
        />
      </View>

      <View style={styles.actions}>
        {[
          ['all', 'All Orders'],
          ['active', 'Active'],
          ['delivered', 'Delivered'],
          ['cancelled', 'Cancelled'],
        ].map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => {
              setPage(0);
              setFilter(key);
              setMessage('');
            }}
            style={[
              styles.filter,
              filter === key && styles.filterOn,
            ]}
          >
            <Text style={[
              styles.filterText,
              filter === key && { color: '#fff' },
            ]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {!!message && (
        <Text style={styles.muted}>
          {message}
        </Text>
      )}

      {loading && (
        <Skeleton type="orders" />
      )}

      {!!loadError && <Text accessibilityRole="alert" style={styles.cancelText}>{loadError}</Text>}
      {!loadError && !loading && !orders.length && (
        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>
            No orders found
          </Text>
          <Text style={styles.muted}>
            Your orders will appear here.
          </Text>
          <Button
            title="Shop Products"
            onPress={onBack}
          />
        </View>
      )}

      {orders.map(order => {
        const address = order.delivery_address || {};
        const items = order.retail_order_items || [];

        const isExpanded = Boolean(expanded[order.id]);

        const canCancel = [
          'pending',
          'confirmed',
          'packing',
        ].includes(order.status);

        return (
          <Reveal key={order.id}><View style={styles.panel}>

            <View style={styles.between}>
              <Text style={styles.strong}>
                Order #{order.id.slice(0, 8).toUpperCase()}
              </Text>

              <Text style={[
                styles.status,
                order.status === 'cancelled' && {
                  backgroundColor: colors.pinkSoft,
                  color: colors.pinkDeep,
                },
              ]}>
                {statusText(order.status)}
              </Text>
            </View>

            <Text style={styles.muted}>
              {new Date(order.created_at).toLocaleString(
                'en-IN',
                { timeZone: 'Asia/Kolkata' }
              )}
            </Text>

            {!isExpanded && <Text style={styles.muted} numberOfLines={2}>{items.map(item => item.commodity_name + ' × ' + item.quantity_kg + ' kg').join(', ')}</Text>}
            {isExpanded && items.map(item => (
              <View key={item.id} style={styles.item}>

                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.strong}>
                    {item.commodity_name}
                    {' × '}{item.quantity_kg} kg
                  </Text>

                  <Text style={styles.muted}>
                    {[
                      item.market_name,
                      item.variety,
                      item.grade,
                    ].filter(Boolean).join(' · ')}
                  </Text>

                  <Text style={styles.muted}>
                    {money(item.unit_price_paise)}/kg
                  </Text>
                </View>

                <Text style={styles.strong}>
                  {money(item.line_total_paise)}
                </Text>

              </View>
            ))}

            <View style={styles.between}>
              <Text style={styles.strong}>
                Order total
              </Text>

              <Text style={styles.amount}>
                {money(order.total_paise)}
              </Text>
            </View>

            <Text style={styles.muted}>
              Cash on Delivery ·
              {' '}{statusText(order.payment_status)}
            </Text>

            {order.cancellation_requested_at &&
              canCancel && (
                <View style={styles.cancelBox}>
                  <Text style={styles.cancelText}>
                    Cancellation requested.
                    Awaiting Owner approval.
                  </Text>
                </View>
              )}

            {isExpanded && (
              <>
                <View style={styles.divider} />

                <Text style={styles.sectionTitle}>
                  Track Order
                </Text>

                <Tracking status={order.status} />

                <View style={styles.divider} />

                <Text style={styles.sectionTitle}>
                  Delivery Address
                </Text>

                <Text style={styles.strong}>
                  {address.name}
                </Text>

                <Text style={styles.muted}>
                  {address.phone}
                </Text>

                <Text style={styles.muted}>
                  {[
                    address.line1,
                    address.line2,
                    address.city,
                    address.district,
                    address.state,
                    address.pincode,
                  ].filter(Boolean).join(', ')}
                </Text>

                <View style={styles.divider} />

                <Text style={styles.sectionTitle}>
                  Bill Details
                </Text>

                {[
                  ['Items subtotal', order.subtotal_paise],
                  ['GST', order.gst_paise],
                  ['Delivery', order.delivery_paise],
                  ['Packaging', order.packing_paise],
                  ['Grand total', order.total_paise],
                ].map(([label, amount]) => (
                  <View key={label} style={styles.between}>
                    <Text style={styles.muted}>
                      {label}
                    </Text>

                    <Text style={styles.strong}>
                      {money(amount)}
                    </Text>
                  </View>
                ))}
              </>
            )}

            <View style={styles.actions}>
              <Button
                secondary
                title={
                  isExpanded
                    ? 'Hide Details'
                    : 'View Details & Tracking'
                }
                onPress={() => setExpanded(prev => ({
                  ...prev,
                  [order.id]: !prev[order.id],
                }))}
              />

              {['delivered', 'cancelled']
                .includes(order.status) && (
                  <Button
                    title="Order Again"
                    onPress={() => reorder(order)}
                  />
                )}

              {canCancel &&
                !order.cancellation_requested_at && (
                  <Button
                    danger
                    title="Request Cancellation"
                    disabled={busy}
                    onPress={() =>
                      requestCancellation(order.id)
                    }
                  />
                )}
            </View>

          </View></Reveal>
        );
      })}

      <View style={styles.between}>
        <Button
          title="Previous"
          secondary
          disabled={page === 0 || loading}
          onPress={() => setPage(p => p - 1)}
        />

        <Text style={styles.muted}>
          Page {page + 1} of{' '}
          {Math.max(1, Math.ceil(total / PAGE_SIZE))}
        </Text>

        <Button
          title="Next"
          secondary
          disabled={
            loading ||
            (page + 1) * PAGE_SIZE >= total
          }
          onPress={() => setPage(p => p + 1)}
        />
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 16,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.forest800,
    fontFamily: font.family,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.ink,
    fontFamily: font.family,
  },

  back: {
    color: colors.forest800,
    fontWeight: '700',
    fontFamily: font.family,
  },

  panel: {
    backgroundColor: colors.card,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
    boxShadow: shadow.card,
  },

  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },

  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 12,
  },

  strong: {
    fontWeight: '800',
    color: colors.ink,
    fontFamily: font.family,
    fontSize: 14,
  },

  muted: {
    color: colors.muted,
    fontFamily: font.family,
    fontSize: 13,
    lineHeight: 19,
  },

  amount: {
    fontSize: 25,
    color: colors.forest800,
    fontWeight: '800',
    fontFamily: font.family,
  },

  status: {
    color: colors.forest800,
    backgroundColor: colors.mint,
    fontSize: 11,
    fontWeight: '800',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },

  button: {
    backgroundColor: colors.forest800,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },

  secondary: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderWidth: 1,
  },

  danger: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkSoft,
  },

  buttonText: {
    fontSize: 12,
    color: '#fff',
    fontFamily: font.family,
    fontWeight: '800',
  },

  filter: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },

  filterOn: {
    backgroundColor: colors.forest800,
  },

  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forest800,
    fontFamily: font.family,
  },

  divider: {
    height: 1,
    backgroundColor: colors.line,
  },

  tracking: {
    paddingVertical: 8,
  },

  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  dot: {
    height: 26,
    width: 26,
    borderRadius: 13,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },

  dotOn: {
    backgroundColor: colors.forest800,
    borderColor: colors.forest800,
  },

  dotText: {
    color: colors.muted,
    fontWeight: '800',
  },

  trackActive: {
    color: colors.forest800,
    fontWeight: '700',
  },

  trackLine: {
    width: 2,
    height: 20,
    marginLeft: 12,
    backgroundColor: colors.line,
  },

  cancelBox: {
    padding: 12,
    backgroundColor: colors.pinkSoft,
    borderRadius: 12,
  },

  cancelText: {
    color: colors.pinkDeep,
    fontWeight: '700',
    fontSize: 12,
    fontFamily: font.family,
  },
});
