import React, {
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
import { colors, font, shadow, MAX_W } from '../../theme';

export default function OwnerSync({
  accessToken,
  onSynced,
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [logs, setLogs] = useState([]);

  async function loadLogs() {
    const { data, error } = await supabase
      .from('mandi_sync_logs')
      .select(
        'id,trigger_type,status,records_fetched,' +
        'records_saved,started_at,completed_at,error_message'
      )
      .order('started_at', {
        ascending: false,
      })
      .limit(10);

    if (error) {
      setMessage('Unable to load sync history.');
      return;
    }

    setLogs(data || []);
  }

  useEffect(() => {
    loadLogs();

    const timer = setInterval(
      loadLogs,
      60000
    );

    return () => clearInterval(timer);
  }, []);

  async function refreshPrices() {
    if (busy || !accessToken) return;

    setBusy(true);
    setMessage('Fetching latest government prices...');

    try {
      const response = await fetch(
        '/api/gurgaon/refresh',
        {
          method: 'POST',

          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },

          body: '{}',
          cache: 'no-store',
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || 'Synchronization failed'
        );
      }

      setMessage(
        `Success! ${result.recordsFetched} fetched, ` +
        `${result.recordsSaved} records saved or updated.`
      );

      onSynced?.();

    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
      await loadLogs();
    }
  }

  const lastSuccess = logs.find(
    log => log.status === 'success'
  );

  const formatTime = value =>
    value
      ? new Date(value).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
        })
      : 'Not available';

  const ok = status => String(status).toLowerCase() === 'success';
  return (
    <View style={styles.outer}>
      <View style={styles.container}>
        <View style={styles.accent} />
        <View style={styles.headRow}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={styles.eyebrow}>OWNER ONLY</Text>
            <Text style={styles.title}>Data Synchronization</Text>
            <View style={styles.factRow}>
              <View style={styles.fact}>
                <Text style={styles.factLabel}>INTERVAL</Text>
                <Text style={styles.factVal}>Every 30 minutes</Text>
              </View>
              <View style={styles.fact}>
                <Text style={styles.factLabel}>LAST SUCCESSFUL SYNC</Text>
                <Text style={styles.factVal}>{formatTime(lastSuccess?.completed_at)}</Text>
              </View>
            </View>
          </View>

          <Pressable
            disabled={busy || !accessToken}
            onPress={refreshPrices}
            style={[styles.button, (busy || !accessToken) && { opacity: 0.5 }]}
          >
            <Text style={styles.buttonText}>
              {busy ? 'Fetching Prices...' : 'Fetch & Update Now'}
            </Text>
          </Pressable>
        </View>

        {!!message && (
          <View style={styles.messageBox}>
            <Text style={styles.message}>{message}</Text>
          </View>
        )}

        <Text style={styles.historyTitle}>Recent Sync History</Text>

        <View>
          {logs.map(log => (
            <View key={log.id} style={styles.logRow}>
              <View style={{ flex: 1, minWidth: 200, gap: 3 }}>
                <View style={styles.logTop}>
                  <View style={[styles.status, ok(log.status) ? styles.statusOk : styles.statusBad]}>
                    <Text style={[styles.statusTxt, { color: ok(log.status) ? colors.green600 : colors.pinkDeep }]}>
                      {log.status.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={styles.trigger}>{log.trigger_type.toUpperCase()}</Text>
                </View>
                <Text style={styles.logTime}>{formatTime(log.started_at)}</Text>
                {!!log.error_message && (
                  <Text style={styles.logErr}>{log.error_message}</Text>
                )}
              </View>
              <Text style={styles.logCount}>
                Fetched: {log.records_fetched}{' · '}Saved: {log.records_saved}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 14 },
  container: {
    padding: 22, paddingTop: 26, backgroundColor: colors.card, borderRadius: 24, borderWidth: 1,
    borderColor: colors.line, gap: 16, overflow: 'hidden', boxShadow: shadow.card,
  },
  accent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: colors.green500 },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 },
  eyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, color: colors.green500, fontFamily: font.family },
  title: { fontSize: 21, fontWeight: '800', color: colors.forest800, letterSpacing: -0.4, marginTop: 2, fontFamily: font.family },
  factRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  fact: { backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 9 },
  factLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.1, color: colors.muted, fontFamily: font.family },
  factVal: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: 3, fontFamily: font.family },
  button: {
    backgroundColor: colors.forest800, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 999,
    boxShadow: '0 6px 14px rgba(12,76,0,0.28)',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 14, fontFamily: font.family },
  messageBox: { backgroundColor: colors.mintSoft, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  message: { fontSize: 13, fontWeight: '600', color: colors.forest800, fontFamily: font.family },
  historyTitle: { fontSize: 15, fontWeight: '800', color: colors.forest800, marginTop: 4, fontFamily: font.family },
  logRow: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1ECD8',
  },
  logTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  statusOk: { backgroundColor: colors.mintSoft },
  statusBad: { backgroundColor: colors.pinkSoft },
  statusTxt: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, fontFamily: font.family },
  trigger: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: colors.muted, fontFamily: font.family },
  logTime: { fontSize: 12.5, color: colors.muted, fontFamily: font.family },
  logErr: { fontSize: 12, color: colors.pinkDeep, fontFamily: font.family },
  logCount: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family, fontVariant: ['tabular-nums'] },
});
