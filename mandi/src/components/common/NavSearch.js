import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, StyleSheet, Platform } from 'react-native';
import { colors, font, shadow } from '../../theme';
import { amount } from '../../utils/format';
import { SearchIcon, CloseIcon } from './Icons';

function useResults(items, q) {
  return useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return items.filter(i => i.en.toLowerCase().includes(s) || i.hi.includes(s) || i.alias.includes(s)).slice(0, 7);
  }, [items, q]);
}

function ResultRow({ it, lang, active, onPick, onHover }) {
  return (
    <Pressable onPress={() => onPick(it)} onHoverIn={onHover} style={[styles.row, active && styles.rowOn]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowName} numberOfLines={1}>
          {lang === 'hi' ? it.hi : it.en} <Text style={styles.rowAlt}>{lang === 'hi' ? it.en : it.hi}</Text>
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{[it.market, it.variety, it.grade].filter(Boolean).join(' · ')}</Text>
      </View>
      <Text style={styles.rowPrice}>{amount(it.price, it.symbol)}<Text style={styles.rowUnit}>/kg</Text></Text>
    </Pressable>
  );
}

function Results({ q, results, active, setActive, lang, onPick }) {
  if (!q.trim()) return null;
  if (!results.length) return <Text style={styles.none}>No match for “{q}”. Try tomato, aloo or सेब.</Text>;
  return results.map((it, i) => (
    <ResultRow key={it.id} it={it} lang={lang} active={i === active} onHover={() => setActive(i)} onPick={onPick} />
  ));
}

// Compact search that lives in the desktop nav bar.
export function NavSearch({ items, lang, onSelect }) {
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const timer = useRef(null);
  const results = useResults(items, q);
  useEffect(() => setActive(0), [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // "/" focuses search from anywhere (web only), like most data apps.
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const onKey = (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (e.key === '/' && !/INPUT|TEXTAREA/.test(tag)) { e.preventDefault(); ref.current && ref.current.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pick = (it) => { setQ(''); setFocus(false); ref.current && ref.current.blur(); onSelect(it.id); };
  const onKey = (e) => {
    const k = e.nativeEvent.key;
    if (k === 'ArrowDown') { e.preventDefault && e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
    else if (k === 'ArrowUp') { e.preventDefault && e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (k === 'Enter' && results[active]) pick(results[active]);
    else if (k === 'Escape') { setFocus(false); ref.current && ref.current.blur(); }
  };

  return (
    <View style={styles.inlineWrap}>
      <View style={[styles.inline, focus && styles.inlineFocus]}>
        <SearchIcon size={16} color="rgba(255,255,255,0.7)" />
        <TextInput
          ref={ref}
          value={q}
          onChangeText={setQ}
          onFocus={() => { clearTimeout(timer.current); setFocus(true); }}
          onBlur={() => { timer.current = setTimeout(() => setFocus(false), 150); }}
          onKeyPress={onKey}
          placeholder="Search commodities"
          placeholderTextColor="rgba(255,255,255,0.55)"
          style={[styles.inlineInput, Platform.OS === 'web' && { outlineStyle: 'none' }]}
          autoCorrect={false}
          accessibilityLabel="Search commodities"
        />
        {q ? (
          <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel="Clear search"><CloseIcon size={14} color="rgba(255,255,255,0.7)" /></Pressable>
        ) : (
          <View style={styles.kbd}><Text style={styles.kbdTxt}>/</Text></View>
        )}
      </View>
      {focus && q.trim().length > 0 && (
        <View style={styles.drop}>
          <Results q={q} results={results} active={active} setActive={setActive} lang={lang} onPick={pick} />
        </View>
      )}
    </View>
  );
}

// Full-screen search for phones and tablets.
export function SearchSheet({ visible, onClose, items, lang, onSelect }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const results = useResults(items, q);
  useEffect(() => { if (!visible) setQ(''); }, [visible]);
  useEffect(() => setActive(0), [q]);
  const pick = (it) => { onClose(); onSelect(it.id); };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close search" />
      <View style={styles.sheet} pointerEvents="box-none">
        <View style={styles.sheetCard}>
          <View style={styles.sheetBar}>
            <SearchIcon size={20} color={colors.muted} />
            <TextInput
              autoFocus
              value={q}
              onChangeText={setQ}
              placeholder={lang === 'hi' ? 'टमाटर, आलू, सेब खोजें…' : 'Search tomato, सेब…'}
              placeholderTextColor={colors.faint}
              style={[styles.sheetInput, Platform.OS === 'web' && { outlineStyle: 'none' }]}
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => results[0] && pick(results[0])}
            />
            <Pressable onPress={onClose} hitSlop={8} style={styles.cancel}><Text style={styles.cancelTxt}>Cancel</Text></Pressable>
          </View>
          <View style={{ paddingBottom: 8 }}>
            {q.trim() ? <Results q={q} results={results} active={active} setActive={setActive} lang={lang} onPick={pick} />
              : <Text style={styles.hint}>Type a commodity name in English or हिंदी.</Text>}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  inlineWrap: { position: 'relative', width: 260, zIndex: 50 },
  inline: {
    flexDirection: 'row', alignItems: 'center', gap: 9, height: 38, paddingHorizontal: 12, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  inlineFocus: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: colors.lime },
  inlineInput: { flex: 1, minWidth: 0, color: '#fff', fontSize: 13.5, fontFamily: font.family, height: '100%' },
  kbd: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  kbdTxt: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '700', fontFamily: font.family },
  drop: {
    position: 'absolute', top: 46, right: 0, width: 380, backgroundColor: '#fff', borderRadius: 16, padding: 6,
    boxShadow: shadow.pop, borderWidth: 1, borderColor: colors.line,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 11 },
  rowOn: { backgroundColor: colors.mintSoft },
  rowName: { fontSize: 14.5, fontWeight: '700', color: colors.ink, fontFamily: font.family },
  rowAlt: { fontSize: 13, fontWeight: '500', color: colors.muted },
  rowMeta: { fontSize: 11.5, color: colors.faint, marginTop: 1, fontFamily: font.family },
  rowPrice: { fontSize: 14.5, fontWeight: '800', color: colors.forest800, fontFamily: font.family, fontVariant: ['tabular-nums'] },
  rowUnit: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  none: { padding: 16, color: colors.muted, fontSize: 13.5, fontFamily: font.family },
  hint: { padding: 18, color: colors.muted, fontSize: 13.5, fontFamily: font.family },

  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(7,47,0,0.55)' },
  sheet: { flex: 1, justifyContent: 'flex-start', paddingTop: 56, paddingHorizontal: 12 },
  sheetCard: { width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: '#fff', borderRadius: 22, overflow: 'hidden', boxShadow: shadow.pop },
  sheetBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 58, borderBottomWidth: 1, borderBottomColor: colors.line },
  sheetInput: { flex: 1, minWidth: 0, fontSize: 16, color: colors.ink, fontFamily: font.family, height: '100%' },
  cancel: { paddingVertical: 6, paddingHorizontal: 4 },
  cancelTxt: { color: colors.green500, fontWeight: '800', fontSize: 13.5, fontFamily: font.family },
});
