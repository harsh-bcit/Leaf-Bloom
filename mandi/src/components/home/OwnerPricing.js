import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet
} from 'react-native';

import { supabase } from '../../lib/supabase';
import { colors, font, shadow, MAX_W } from '../../theme';

export default function OwnerPricing({ settings, onSaved }) {
  const [merchant, setMerchant] = useState('');
  const [consumer, setConsumer] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setMerchant(String(settings.merchantMarkup));
    setConsumer(String(settings.consumerMarkup));
  }, [settings.merchantMarkup, settings.consumerMarkup]);

  async function saveSettings() {
    const m = Number(merchant);
    const c = Number(consumer);

    if (
      !merchant.trim() || !consumer.trim() ||
      !Number.isFinite(m) || !Number.isFinite(c) ||
      m < 0 || c < 0 || m > 100 || c > 100
    ) {
      setMessage('Enter a valid percentage between 0 and 100.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { data, error } = await supabase
        .from('pricing_settings')
        .update({
          merchant_markup: m,
          consumer_markup: c,
        })
        .eq('id', 1)
        .select('id')
        .single();

      if (error) throw error;
      if (!data) throw new Error('Settings not updated.');

      setMessage('Pricing settings saved successfully.');
      onSaved?.();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const isError = /^enter|not updated|error|fail/i.test(message) || (message && !/success/i.test(message));
  return (
    <View style={styles.outer}>
      <View style={styles.container}>
        <View style={styles.accent} />
        <View style={styles.headRow}>
          <View style={styles.iconTile}><Text style={styles.iconTxt}>%</Text></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.eyebrow}>OWNER ONLY</Text>
            <Text style={styles.title}>Owner Pricing Controls</Text>
            <Text style={styles.sub}>Set the markup added to the government price for merchants and consumers.</Text>
          </View>
        </View>

        <View style={styles.fields}>
          <View style={styles.field}>
            <Text style={styles.label}>Merchant Increment (%)</Text>
            <TextInput
              style={styles.input}
              value={merchant}
              onChangeText={setMerchant}
              keyboardType="decimal-pad"
              editable={!saving}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Consumer Increment (%)</Text>
            <TextInput
              style={styles.input}
              value={consumer}
              onChangeText={setConsumer}
              keyboardType="decimal-pad"
              editable={!saving}
            />
          </View>
        </View>

        <View style={styles.footRow}>
          <Pressable
            style={[styles.button, saving && { opacity: 0.5 }]}
            onPress={saveSettings}
            disabled={saving}
          >
            <Text style={styles.buttonText}>
              {saving ? 'Saving...' : 'Save Pricing Settings'}
            </Text>
          </Pressable>
          {!!message && (
            <View style={[styles.msg, isError ? styles.msgErr : styles.msgOk]}>
              <Text style={[styles.msgTxt, { color: isError ? colors.pinkDeep : colors.green600 }]}>{message}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 22 },
  container: {
    padding: 22, paddingTop: 26, backgroundColor: colors.card, borderRadius: 24, borderWidth: 1,
    borderColor: colors.line, gap: 18, overflow: 'hidden', boxShadow: shadow.card,
  },
  accent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: colors.orange },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconTile: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  iconTxt: { fontSize: 20, fontWeight: '800', color: colors.orangeDeep, fontFamily: font.family },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, color: colors.orangeDeep, fontFamily: font.family },
  title: { fontSize: 21, fontWeight: '800', color: colors.forest800, letterSpacing: -0.4, marginTop: 2, fontFamily: font.family },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 2, lineHeight: 18, fontFamily: font.family },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  field: { flex: 1, minWidth: 180, gap: 8 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, color: colors.muted, fontFamily: font.family },
  input: {
    borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 18, fontWeight: '700', color: colors.ink, backgroundColor: colors.cream, fontFamily: font.family,
  },
  footRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  button: {
    backgroundColor: colors.forest800, paddingHorizontal: 20, paddingVertical: 13, borderRadius: 999,
    boxShadow: '0 6px 14px rgba(12,76,0,0.28)',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14, fontFamily: font.family },
  msg: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12, flexShrink: 1 },
  msgOk: { backgroundColor: colors.mintSoft },
  msgErr: { backgroundColor: colors.pinkSoft },
  msgTxt: { fontSize: 12.5, fontWeight: '700', fontFamily: font.family },
});
