import { supabase } from '../lib/supabase';

const FIELDS = [
  'name',
  'phone',
  'line1',
  'line2',
  'city',
  'district',
  'state',
  'pincode'
];

export function emptyAddress(name = '') {
  return {
    name,
    phone: '',
    line1: '',
    line2: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
  };
}

export function addressFields(row) {
  return Object.fromEntries(
    FIELDS.map(field => [
      field,
      String(row?.[field] ?? '').trim()
    ])
  );
}

export async function getAddresses(userId) {
  const { data, error } = await supabase
    .from('customer_addresses')
    .select('*')
    .eq('user_id', userId)
    .order('last_used_at', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

export async function saveAddress(
  userId,
  address,
  label,
  addressId = null
) {
  const payload = {
    ...addressFields(address),
    label,
    last_used_at: new Date().toISOString(),
  };

  const query = addressId
    ? supabase
        .from('customer_addresses')
        .update(payload)
        .eq('id', addressId)
        .eq('user_id', userId)
    : supabase
        .from('customer_addresses')
        .insert({
          ...payload,
          user_id: userId
        });

  const { data, error } = await query
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

export async function markAddressUsed(
  userId,
  addressId
) {
  const { data, error } = await supabase
    .from('customer_addresses')
    .update({
      last_used_at: new Date().toISOString()
    })
    .eq('id', addressId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;

  return data;
}

export async function removeAddress(
  userId,
  addressId
) {
  const { error } = await supabase
    .from('customer_addresses')
    .delete()
    .eq('id', addressId)
    .eq('user_id', userId);

  if (error) throw error;
}
