import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';

import { supabase } from '../../lib/supabase';
import { colors, font, shadow, MAX_W } from '../../theme';

const STALE_MIN = 75; // sync runs every 30 min; flag it if two runs were missed

const ago = value => {
  if (!value) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 24 ? `${hrs} hr ago` : `${Math.round(hrs / 24)} d ago`;
};

const clock = value =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Not available';

export default function OwnerSync({ accessToken, onSynced }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [msgBad, setMsgBad] = useState(false);
  const [logs, setLogs] = useState([]);
  const [open, setOpen] = useState(false);

  async function loadLogs() {
    const { data, error } = await supabase
      .from('mandi_sync_logs')
      .select('id,trigger_type,status,records_fetched,records_saved,started_at,completed_at,error_message')
      .order('started_at', { ascending: false })
      .limit(10);

    if (error) {
      setMsgBad(true);
      setMessage('Unable to load sync history.');
      return;
    }
    setLogs(data || []);
  }

  useEffect(() => {
    loadLogs();
    const timer = setInterval(loadLogs, 60000);
    return () => clearInterval(timer);
  }, []);

  async function refreshPrices() {
    if (busy || !accessToken) return;

    setBusy(true);
    setMsgBad(false);
    setMessage('Fetching latest government prices…');

    try {
      const response = await fetch('/api/gurgaon/refresh', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
        cache: 'no-store',
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Synchronization failed');
      }

      setMessage(`Updated — ${result.recordsFetched} fetched, ${result.recordsSaved} saved.`);
      onSynced?.();
    } catch (error) {
      setMsgBad(true);
      setMessage(error.message);
    } finally {
      setBusy(false);
      await loadLogs();
    }
  }

  const ok = status => String(status).toLowerCase() === 'success';
  const lastSuccess = logs.find(l => ok(l.status));
  const latest = logs[0];
  const minsSince = lastSuccess
    ? (Date.now() - new Date(lastSuccess.completed_at || lastSuccess.started_at).getTime()) / 60000
    : Infinity;

  let tone = colors.green500;
  let state = 'Prices are up to date';
  if (latest && !ok(latest.status)) {
    tone = colors.pinkDeep;
    state = 'Last sync failed';
  } else if (minsSince > STALE_MIN) {
    tone = colors.orangeDeep;
    state = 'Prices may be out of date';
  }

  return (
    <View style={s.outer}>
     <View style={s.card}>
      <View style={s.bar}>
        <View style={s.left}>
          <View style={[s.dot, { backgroundColor: tone }]} />
          <View style={{ flexShrink: 1 }}>
            <Text style={s.state} numberOfLines={1}>{state}</Text>
            <Text style={s.meta} numberOfLines={1}>
              Last sync {lastSuccess ? `${ago(lastSuccess.completed_at || lastSuccess.started_at)} · ${clock(lastSuccess.completed_at || lastSuccess.started_at)}` : '—'}
              {'  ·  auto every 30 min'}
            </Text>
          </View>
        </View>

        <View style={s.right}>
          <Pressable onPress={() => setOpen(o => !o)} style={({ hovered }) => [s.ghost, hovered && { backgroundColor: colors.cream }]}>
            <Text style={s.ghostTxt}>{open ? 'Hide history ▴' : 'History ▾'}</Text>
          </Pressable>
          <Pressable
            disabled={busy || !accessToken}
            onPress={refreshPrices}
            style={({ hovered }) => [s.button, hovered && { opacity: 0.9 }, (busy || !accessToken) && { opacity: 0.5 }]}
          >
            <Text style={s.buttonTxt}>{busy ? 'Fetching…' : '↻ Fetch now'}</Text>
          </Pressable>
        </View>
      </View>

      {!!message && (
        <View style={[s.msg, msgBad && { backgroundColor: colors.pinkSoft }]}>
          <Text style={[s.msgTxt, msgBad && { color: colors.pinkDeep }]}>{message}</Text>
        </View>
      )}

      {open && (
        <View style={s.history}>
          {logs.length === 0 && <Text style={s.meta}>No sync runs recorded yet.</Text>}
          {logs.slice(0, 8).map((log, i) => (
            <View key={log.id} style={[s.row, i === 0 && { borderTopWidth: 0 }]}>
              <View style={[s.rowDot, { backgroundColor: ok(log.status) ? colors.green500 : colors.pinkDeep }]} />
              <Text style={s.rowTime}>{clock(log.started_at)}</Text>
              <Text style={s.rowTrig}>{String(log.trigger_type).toLowerCase()}</Text>
              <Text style={s.rowCount}>
                {ok(log.status) ? `${log.records_fetched} fetched · ${log.records_saved} saved` : (log.error_message || 'failed')}
              </Text>
            </View>
          ))}
        </View>
      )}
     </View>
    </View>
  );
}

const s = StyleSheet.create({
  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 12 },
  card: {
    backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.line,
    boxShadow: shadow.card, overflow: 'hidden',
  },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1, minWidth: 220 },
  dot: { width: 10, height: 10, borderRadius: 5, boxShadow: '0 0 0 4px rgba(58,130,18,0.12)' },
  state: { fontSize: 14, fontWeight: '800', color: colors.forest800, fontFamily: font.family },
  meta: { fontSize: 12, color: colors.muted, marginTop: 1, fontFamily: font.family },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ghost: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.line },
  ghostTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  button: { backgroundColor: colors.forest800, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  buttonTxt: { color: '#fff', fontWeight: '800', fontSize: 12.5, fontFamily: font.family },
  msg: { backgroundColor: colors.mintSoft, paddingHorizontal: 16, paddingVertical: 8 },
  msgTxt: { fontSize: 12.5, fontWeight: '600', color: colors.forest800, fontFamily: font.family },
  history: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: colors.cream },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1ECD8' },
  rowDot: { width: 7, height: 7, borderRadius: 4 },
  rowTime: { fontSize: 12.5, color: colors.ink, fontWeight: '600', width: 118, fontFamily: font.family },
  rowTrig: { fontSize: 11, color: colors.muted, fontWeight: '800', letterSpacing: 0.6, width: 64, textTransform: 'uppercase', fontFamily: font.family },
  rowCount: { flex: 1, fontSize: 12.5, color: colors.muted, textAlign: 'right', fontFamily: font.family },
});