import Skeleton, { Reveal } from '../common/Skeleton';
import React, {
  useCallback,
  useEffect,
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
  MAX_W,
} from '../../theme';

const PAGE_SIZE = 25;

const money = paise =>
  `₹${(Number(paise) / 100).toFixed(2)}`;

const nextStatuses = {
  pending: [
    ['confirmed', 'Confirm Order'],
    ['cancelled', 'Cancel Order'],
  ],
  confirmed: [
    ['packing', 'Start Packing'],
    ['cancelled', 'Cancel Order'],
  ],
  packing: [
    ['out_for_delivery', 'Dispatch Order'],
    ['cancelled', 'Cancel Order'],
  ],
  out_for_delivery: [
    ['delivered', 'Mark Delivered'],
  ],
  delivered: [],
  cancelled: [],
};

const filters = [
  'all',
  'pending',
  'confirmed',
  'packing',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

const statusText = value =>
  String(value || '')
    .replace(/_/g, ' ')
    .toUpperCase();

export default function OwnerOrders({ accessToken }) {

  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const loadOrders = useCallback(async () => {
    if (!accessToken) return;

    let query = supabase
      .from('retail_orders')
      .select(
        '*,retail_order_items(*)',
        { count: 'exact' }
      );

    if (filter !== 'all') {
      query = query.eq('status', filter);
    }

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(
        page * PAGE_SIZE,
        page * PAGE_SIZE + PAGE_SIZE - 1
      );

    if (error) {
      setMessage('Unable to load orders.');
      setLoading(false);
      return;
    }

    setOrders(data || []);
    setTotal(count || 0);
    setLoading(false);

  }, [accessToken, filter, page]);

  useEffect(() => {
    setLoading(true);
    setOrders([]);
    loadOrders();

    const timer = setInterval(
      loadOrders,
      30000
    );

    return () => clearInterval(timer);

  }, [loadOrders]);

  async function updateStatus(id, status) {
    if (busy) return;

    if (
      status === 'cancelled' &&
      !window.confirm('Cancel this order?')
    ) {
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc(
        'owner_update_retail_order',
        {
          p_order_id: id,
          p_next_status: status,
        }
      );

      if (error) throw error;

      setMessage('Order status updated.');
      await loadOrders();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function recordPayment(id) {
    if (busy) return;

    if (!window.confirm(
      'Confirm that the COD payment has actually been received.'
    )) {
      return;
    }

    setBusy(true);

    try {
      const { error } = await supabase.rpc(
        'owner_record_cod_payment',
        { p_order_id: id }
      );

      if (error) throw error;

      setMessage('COD payment recorded.');
      await loadOrders();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function declineCancellation(id) {
    if (busy) return;

    if (!window.confirm(
      'Decline the cancellation request?'
    )) {
      return;
    }

    setBusy(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc(
        'owner_decline_cancellation',
        { p_order_id: id }
      );

      if (error) throw error;

      setMessage('Cancellation request declined.');

      await loadOrders();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  function Button({ title, onPress, danger, disabled }) {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.button,
          danger && styles.danger,
          disabled && { opacity: 0.5 },
        ]}
      >
        <Text style={styles.buttonText}>
          {title}
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.outer}>
      <View style={styles.container}>

        <View style={styles.between}>
          <View>
            <Text style={styles.eyebrow}>
              OWNER ONLY
            </Text>

            <Text style={styles.title}>
              Retail Orders
            </Text>

            <Text style={styles.muted}>
              {total} matching orders
            </Text>
          </View>

          <Button
            title="Refresh Orders"
            onPress={loadOrders}
          />
        </View>

        <View style={styles.actions}>
          {filters.map(value => (
            <Pressable
              key={value}
              onPress={() => {
                setPage(0);
                setFilter(value);
              }}
              style={[
                styles.filter,
                filter === value && styles.activeFilter,
              ]}
            >
              <Text style={[
                styles.filterText,
                filter === value && { color: '#fff' },
              ]}>
                {statusText(value)}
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

        {!loading && !orders.length && (
          <Text style={styles.muted}>
            No orders available.
          </Text>
        )}

        {orders.map(order => {
          const address = order.delivery_address || {};

          return (
            <Reveal key={order.id}><View style={styles.order}>

              <View style={styles.between}>
                <Text style={styles.strong}>
                  #{order.id.slice(0, 8).toUpperCase()}
                </Text>

                <Text style={styles.status}>
                  {statusText(order.status)}
                </Text>
              </View>

              <Text style={styles.muted}>
                {new Date(order.created_at).toLocaleString(
                  'en-IN',
                  { timeZone: 'Asia/Kolkata' }
                )}
              </Text>

              <View style={styles.address}>

                <Text style={styles.strong}>
                  {address.name}
                </Text>

                <Text selectable style={styles.muted}>
                  {address.phone}
                </Text>

                <Text selectable style={styles.muted}>
                  {[
                    address.line1,
                    address.line2,
                    address.city,
                    address.district,
                    address.state,
                    address.pincode,
                  ].filter(Boolean).join(', ')}
                </Text>

              </View>

              <Text style={styles.strong}>
                Ordered Products
              </Text>

              {(order.retail_order_items || []).map(item => (
                <View key={item.id} style={styles.item}>

                  <View style={{ flex: 1, gap: 3 }}>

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

              {[
                ['Items subtotal', order.subtotal_paise],
                ['GST', order.gst_paise],
                ['Delivery', order.delivery_paise],
                ['Packing', order.packing_paise],
              ].map(([label, value]) => (
                <View key={label} style={styles.between}>
                  <Text style={styles.muted}>{label}</Text>
                  <Text style={styles.strong}>
                    {money(value)}
                  </Text>
                </View>
              ))}

              <View style={styles.divider} />

              <View style={styles.between}>
                <Text style={styles.strong}>
                  Grand Total
                </Text>

                <Text style={styles.amount}>
                  {money(order.total_paise)}
                </Text>
              </View>

              <Text style={styles.muted}>
                Payment: COD · {statusText(order.payment_status)}
              </Text>

              {order.cancellation_requested_at &&
                ['pending', 'confirmed', 'packing']
                  .includes(order.status) && (

                  <View style={{
                    backgroundColor: colors.pinkSoft,
                    borderRadius: 12,
                    padding: 14,
                    gap: 10,
                  }}>

                    <Text style={{
                      color: colors.pinkDeep,
                      fontWeight: '800',
                    }}>
                      Customer requested cancellation
                    </Text>

                    <Text style={styles.muted}>
                      Resolve this request before processing
                      the order further.
                    </Text>

                    <View style={styles.actions}>

                      <Button
                        title="Approve Cancellation"
                        danger
                        disabled={busy}
                        onPress={() =>
                          updateStatus(order.id, 'cancelled')
                        }
                      />

                      <Button
                        title="Decline Request"
                        disabled={busy}
                        onPress={() =>
                          declineCancellation(order.id)
                        }
                      />

                    </View>

                  </View>
              )}

              <View style={styles.actions}>
                {(order.cancellation_requested_at ? [] : nextStatuses[order.status] || []).map(
                  ([status, label]) => (
                    <Button
                      key={status}
                      title={label}
                      disabled={busy}
                      danger={status === 'cancelled'}
                      onPress={() =>
                        updateStatus(order.id, status)
                      }
                    />
                  )
                )}

                {order.status === 'delivered' &&
                  order.payment_status === 'unpaid' && (
                    <Button
                      title="Record COD Payment"
                      disabled={busy}
                      onPress={() => recordPayment(order.id)}
                    />
                  )}

              </View>
            </View></Reveal>
          );
        })}

        <View style={styles.between}>
          <Button
            title="Previous"
            disabled={page === 0 || loading}
            onPress={() => setPage(p => p - 1)}
          />

          <Text style={styles.muted}>
            Page {page + 1}
          </Text>

          <Button
            title="Next"
            disabled={
              loading ||
              (page + 1) * PAGE_SIZE >= total
            }
            onPress={() => setPage(p => p + 1)}
          />
        </View>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({

  outer: {
    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingTop: 14,
  },

  container: {
    padding: 22,
    backgroundColor: colors.card,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopWidth: 4,
    borderTopColor: colors.green500,
    gap: 16,
    boxShadow: shadow.card,
  },

  eyebrow: {
    color: colors.green600,
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: '800',
    fontFamily: font.family,
  },

  title: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.forest800,
    fontFamily: font.family,
  },

  order: {
    backgroundColor: colors.cream,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },

  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },

  address: {
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    gap: 5,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },

  strong: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '800',
    fontFamily: font.family,
  },

  muted: {
    color: colors.muted,
    fontSize: 13,
    fontFamily: font.family,
    lineHeight: 19,
  },

  status: {
    color: colors.forest800,
    backgroundColor: colors.mint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    fontSize: 11,
    fontWeight: '800',
  },

  amount: {
    color: colors.forest800,
    fontSize: 24,
    fontWeight: '800',
    fontFamily: font.family,
  },

  divider: {
    height: 1,
    backgroundColor: colors.line,
  },

  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  button: {
    backgroundColor: colors.forest800,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  danger: {
    backgroundColor: colors.pinkDeep,
  },

  buttonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
    fontFamily: font.family,
  },

  filter: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },

  activeFilter: {
    backgroundColor: colors.forest800,
  },

  filterText: {
    color: colors.forest800,
    fontWeight: '700',
    fontSize: 11,
  },
});
