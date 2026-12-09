import React, {
  useEffect,
  useState
} from 'react';

import {
  View,
  Text,
  Pressable,
  StyleSheet
} from 'react-native';

import { supabase } from '../../lib/supabase';

import {
  colors,
  font,
  MAX_W
} from '../../theme';


export default function OwnerOverview({

  onManageProducts,
  onManageOrders

}) {

  const [products, setProducts] = useState([]);

  const [pending, setPending] = useState(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');


  async function load() {

    setLoading(true);
    setError('');

    try {

      const [productResult, orderResult] =
        await Promise.all([

          supabase

            .from('retail_products')

            .select(
              'commodity_key,product_name,is_active,price_source,markup_type,markup_value'
            )

            .order('product_name'),

          supabase

            .from('retail_orders')

            .select('id', {
              count: 'exact',
              head: true
            })

            .eq('status', 'pending')

        ]);


      if (productResult.error) {
        throw productResult.error;
      }

      if (orderResult.error) {
        throw orderResult.error;
      }


      setProducts(productResult.data || []);

      setPending(orderResult.count ?? 0);


    } catch (e) {

      setError(
        e.message || 'Unable to load overview.'
      );

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    load();

  }, []);


  const active = products.filter(
    p => p.is_active
  );

  const automatic = active.filter(
    p => p.price_source === 'government'
  );

  const manual = active.filter(
    p => p.price_source === 'manual'
  );


  const stats = [

    {
      title: 'Active Products',
      value: active.length,
      note: 'Enabled products',
      action: onManageProducts
    },

    {
      title: 'Automatic Pricing',
      value: automatic.length,
      note: 'Government reference',
      action: onManageProducts
    },

    {
      title: 'Manual Pricing',
      value: manual.length,
      note: 'Farmer-defined cost',
      action: onManageProducts
    },

    {
      title: 'Pending Orders',
      value: pending,
      note: 'Awaiting confirmation',
      action: onManageOrders
    }

  ];


  return (

    <View style={s.outer}>

      <View style={s.panel}>

        <View style={s.between}>

          <View style={{ flex: 1 }}>

            <Text style={s.eyebrow}>
              OWNER ONLY
            </Text>

            <Text style={s.title}>
              Business Overview
            </Text>

            <Text style={s.note}>
              Manage your products, prices and orders.
            </Text>

          </View>


          <Pressable
            onPress={load}
            disabled={loading}
            style={s.button}
          >

            <Text style={s.buttonText}>

              {loading
                ? 'Loading...'
                : 'Refresh'}

            </Text>

          </Pressable>

        </View>


        {!!error && (

          <Text style={s.note}>
            {error}
          </Text>

        )}


        <View style={s.stats}>

          {stats.map(stat => (

            <Pressable

              key={stat.title}

              onPress={stat.action}

              style={s.statCard}

            >

              <Text style={s.note}>
                {stat.title}
              </Text>


              <Text style={s.value}>

                {loading || error

                  ? '—'

                  : stat.value ?? '—'}

              </Text>


              <Text style={s.note}>
                {stat.note}
              </Text>

            </Pressable>

          ))}

        </View>


        <Text style={s.heading}>
          Product Pricing Summary
        </Text>


        {!loading && !error &&
          !products.length && (

            <Text style={s.note}>
              No products configured yet.
            </Text>

          )}


        {!loading && !error &&
          products.map(p => (

            <View
              key={p.commodity_key}
              style={s.product}
            >

              <View style={{
                flex: 1,
                minWidth: 0
              }}>

                <Text style={s.label}>
                  {p.product_name}
                </Text>

                <Text style={s.note}>

                  {p.price_source === 'government'

                    ? 'Automatic pricing'

                    : 'Manual pricing'}

                </Text>

              </View>


              <Text style={s.label}>

                {p.markup_type === 'percent'

                  ? `+${Number(p.markup_value)}%`

                  : `+₹${Number(p.markup_value)}`}

              </Text>


              <Text style={{

                color: p.is_active

                  ? colors.green600

                  : colors.muted,

                fontWeight: '700'

              }}>

                {p.is_active
                  ? 'Enabled'
                  : 'Hidden'}

              </Text>

            </View>

          ))}


        <Pressable
          onPress={onManageProducts}
          style={s.button}
        >

          <Text style={s.buttonText}>
            Manage Products & Pricing
          </Text>

        </Pressable>

      </View>

    </View>

  );

}


const s = StyleSheet.create({

  outer: {

    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: 12

  },

  panel: {

    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 22,
    gap: 18

  },

  between: {

    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12

  },

  eyebrow: {

    color: colors.green600,
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 1.5

  },

  title: {

    color: colors.forest800,
    fontFamily: font.family,
    fontSize: 24,
    fontWeight: '800'

  },

  heading: {

    color: colors.forest800,
    fontFamily: font.family,
    fontWeight: '800',
    fontSize: 18

  },

  note: {

    fontFamily: font.family,
    fontSize: 13,
    color: colors.muted

  },

  label: {

    color: colors.ink,
    fontFamily: font.family,
    fontWeight: '700',
    fontSize: 14

  },

  stats: {

    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12

  },

  statCard: {

    flexGrow: 1,
    flexBasis: 180,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    padding: 16,
    borderRadius: 16,
    gap: 8

  },

  value: {

    fontSize: 32,
    fontWeight: '800',
    color: colors.forest800

  },

  product: {

    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line

  },

  button: {

    alignSelf: 'flex-start',
    backgroundColor: colors.forest800,
    borderRadius: 12,
    padding: 12

  },

  buttonText: {

    color: '#fff',
    fontFamily: font.family,
    fontWeight: '700'

  }

});