import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Animated, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';
import { SearchIcon, MicIcon, CloseIcon, LeafShape, BloomShape } from '../common/Icons';

function Highlight({ text, q, style, hlStyle }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <Text style={style}>{text}</Text>;
  return (
    <Text style={style}>
      {text.slice(0, i)}
      <Text style={hlStyle}>{text.slice(i, i + q.length)}</Text>
      {text.slice(i + q.length)}
    </Text>
  );
}

export default function Hero({ items, lang, onSelect, selectedId, children, loading }) {
  const narrow = useWindowDimensions().width < 560;
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const [listening, setListening] = useState(false);
  const pulse = useRef(new Animated.Value(0)).current;
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const blurTimer = useRef(null);
  const [voiceError, setVoiceError] = useState('');
  useEffect(() => () => {
    clearTimeout(blurTimer.current);
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.abort();
  }, []);

  const toggleVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }
    const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!Recognition) {
      setVoiceError('Voice search is unavailable in this browser. You can type a commodity name.');
      return;
    }
    setVoiceError('');
    // Start fresh: clear the previous search so the "Listening…" placeholder is visible again.
    clearTimeout(blurTimer.current);
    setQ('');
    setFocus(false);
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const query = event.results[event.resultIndex][0].transcript.trim().replace(/[.,!?।]+$/u, '').trim();
      if (query) {
        clearTimeout(blurTimer.current);
        setQ(query);
        inputRef.current?.focus();
        setFocus(true);
      }
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition) return;
      const messages = {
        'not-allowed': 'Allow microphone access for this site, then tap the mic again.',
        'audio-capture': 'Check that a microphone is connected and enabled.',
        'no-speech': 'No speech detected. Tap the mic and try again.',
        network: 'Voice recognition could not connect. Please try again.',
      };
      setVoiceError(messages[event.error] || 'Voice search is unavailable. Please try again.');
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setListening(false);
    };
    try {
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setVoiceError('Could not start voice search. Check microphone access and try again.');
    }
  };

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return items.filter(i => i.en.toLowerCase().includes(s) || i.hi.includes(s) || i.alias.includes(s)).slice(0, 6);
  }, [q, items]);
  const open = focus && q.trim().length > 0;

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    if (!selectedId) setQ('');
  }, [selectedId]);

  useEffect(() => {
    if (!listening) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: false })
    );
    pulse.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [listening]);

  const pick = (it) => {
    setQ(lang === 'hi' ? it.hi : it.en);
    setFocus(false);
    inputRef.current && inputRef.current.blur();
    onSelect(it.id);
  };

  const onKey = (e) => {
    const k = e.nativeEvent.key;
    if (k === 'ArrowDown') { e.preventDefault && e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (k === 'ArrowUp') { e.preventDefault && e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (k === 'Enter' && results[active]) pick(results[active]);
    else if (k === 'Escape') setFocus(false);
  };

  const coverage = useMemo(() => {
    const tracked = new Set();
    const reportedToday = new Set();
    for (const item of items) {
      tracked.add(item.key);
      if (item.isToday) reportedToday.add(item.key);
    }
    return { total: tracked.size, today: reportedToday.size };
  }, [items]);

  const marketHighlights = useMemo(() => {
    if (!items.length) return { gainer: null, loser: null };
    let gainer = null;
    let loser = null;
    for (const it of items) {
      if (!Number.isFinite(it.changePct) || it.changePct === 0) continue;
      if (it.changePct > 0 && (!gainer || it.changePct > gainer.changePct)) gainer = it;
      if (it.changePct < 0 && (!loser || it.changePct < loser.changePct)) loser = it;
    }
    return { gainer, loser };
  }, [items]);

  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOp = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View style={styles.hero}>
      <LinearGradient colors={[colors.forest950, colors.forest800, colors.forest900]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <LeafShape size={340} style={{ position: 'absolute', right: -80, top: -60, transform: [{ rotate: '22deg' }] }} opacity={0.08} />
        <LeafShape size={260} style={{ position: 'absolute', left: -90, bottom: -70, transform: [{ rotate: '-150deg' }] }} opacity={0.07} color={colors.lime} />
        <BloomShape size={220} style={{ position: 'absolute', right: 40, bottom: -110 }} opacity={0.14} />
      </View>

      <View style={styles.inner}>
        <View style={styles.eyebrowPill}>
          <View style={styles.eyebrowDot} />
          <Text style={styles.eyebrow}>{narrow ? 'GURGAON DISTRICT MANDI' : 'GURGAON DISTRICT MANDI · DAILY MARKET INTELLIGENCE'}</Text>
        </View>

        <Text style={[styles.title, narrow && { fontSize: 34, lineHeight: 40 }]}>
          Fresh mandi rates, <Text style={{ color: colors.mintOnDark, fontStyle: 'italic' }}>updated daily.</Text>
        </Text>
        <Text style={styles.sub}>
          Track verified wholesale fruit &amp; vegetable prices across Gurgaon in English or हिंदी — compare trends before you buy or sell.
        </Text>

        <View style={styles.searchWrap}>
          <View style={[styles.search, focus && styles.searchFocus]}>
            <SearchIcon />
            <TextInput
              ref={inputRef}
              value={q}
              onChangeText={text => { setVoiceError(''); setQ(text); }}
              onFocus={() => { clearTimeout(blurTimer.current); setFocus(true); }}
              onBlur={() => { blurTimer.current = setTimeout(() => setFocus(false), 150); }}
              onKeyPress={onKey}
              placeholder={listening ? 'Listening…' : lang === 'hi' ? 'टमाटर, आलू, सेब खोजें…' : 'Search tomato, सेब…'}
              placeholderTextColor={colors.faint}
              style={[styles.input, Platform.OS === 'web' && { outlineStyle: 'none' }]}
              autoCorrect={false}
              returnKeyType="search"
            />
            {q ? (
              <Pressable onPress={() => { setQ(''); inputRef.current && inputRef.current.focus(); }} hitSlop={8} style={{ marginRight: 4 }}>
                <CloseIcon />
              </Pressable>
            ) : null}
            <Pressable onPress={toggleVoice} accessibilityRole="button" accessibilityLabel={listening ? 'Stop voice search' : 'Voice search'} style={styles.micWrap}>
              {listening && (
                <Animated.View style={[styles.micRing, { transform: [{ scale: ring }], opacity: ringOp }]} />
              )}
              <View style={styles.mic}>
                <MicIcon />
              </View>
            </Pressable>
          </View>

          {Boolean(voiceError) && <Text accessibilityRole="alert" style={styles.sub}>{voiceError}</Text>}
          {open && !voiceError && (
            <View style={styles.drop}>
              {results.length === 0 ? (
                <Text style={styles.none}>No match for “{q}”. Try tomato, aloo or सेब.</Text>
              ) : (
                results.map((it, i) => (
                  <Pressable
                    key={it.id}
                    onPress={() => pick(it)}
                    onHoverIn={() => setActive(i)}
                    style={[styles.opt, i === active && styles.optActive]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flex: 1, flexWrap: 'wrap' }}>
                      <Highlight text={it.en} q={q} style={styles.optEn} hlStyle={styles.hl} />
                      <Highlight text={it.hi} q={q} style={styles.optHi} hlStyle={styles.hl} />
                    </View>
                    <Text style={styles.optCat}>{[it.market, it.variety, it.grade].filter(Boolean).join(' · ')}</Text>
                  </Pressable>
                ))
              )}
            </View>
          )}
        </View>

        {loading ? (
          <>
            <Skeleton type="hero-chips" count={6} />
            <Skeleton type="hero-stats" count={3} />
          </>
        ) : (
          <Reveal style={{ width: '100%' }}>
            <View style={styles.chips}>
              <Text style={styles.trendingLabel}>Popular:</Text>
              {items.filter((it, i, all) => all.findIndex(o => o.key === it.key) === i).slice(0, 6).map(it => {
                const id = it.id;
                return (
                  <Pressable
                    key={id}
                    onPress={() => pick(it)}
                    style={({ hovered, pressed }) => [styles.chip, (hovered || pressed) && styles.chipHover, selectedId === id && styles.chipOn]}
                  >
                    <Text style={[styles.chipTxt, selectedId === id && { color: colors.forest800 }]}>{lang === 'hi' ? it.hi : it.en}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Live Market Pulse Cards */}
            <View style={styles.pulseGrid}>
              <View style={styles.pulseCard}>
                <Text style={styles.pulseLabel}>ACTIVE COVERAGE</Text>
                <Text style={styles.pulseVal}>{coverage.today} reported today</Text>
                <Text style={styles.pulseMeta}>
                  {coverage.total} {coverage.total === 1 ? 'commodity' : 'commodities'} tracked
                </Text>
              </View>

              {marketHighlights.gainer && (
                <Pressable onPress={() => pick(marketHighlights.gainer)} style={styles.pulseCard}>
                  <Text style={[styles.pulseLabel, { color: colors.mintOnDark }]}>TOP GAINER</Text>
                  <Text style={styles.pulseVal} numberOfLines={1}>
                    {lang === 'hi' ? marketHighlights.gainer.hi : marketHighlights.gainer.en}
                  </Text>
                  <Text style={[styles.pulseMeta, { color: colors.mintOnDark }]}>
                    ▲ +{marketHighlights.gainer.changePct.toFixed(1)}% (₹{marketHighlights.gainer.price.toFixed(2)}/kg)
                  </Text>
                </Pressable>
              )}

              {marketHighlights.loser && (
                <Pressable onPress={() => pick(marketHighlights.loser)} style={styles.pulseCard}>
                  <Text style={[styles.pulseLabel, { color: colors.pinkOnDark }]}>BIGGEST DROP</Text>
                  <Text style={styles.pulseVal} numberOfLines={1}>
                    {lang === 'hi' ? marketHighlights.loser.hi : marketHighlights.loser.en}
                  </Text>
                  <Text style={[styles.pulseMeta, { color: colors.pinkOnDark }]}>
                    ▼ {marketHighlights.loser.changePct.toFixed(1)}% (₹{marketHighlights.loser.price.toFixed(2)}/kg)
                  </Text>
                </Pressable>
              )}
            </View>
          </Reveal>
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { zIndex: 5, position: 'relative' },
  inner: {
    width: '100%', maxWidth: 840, alignSelf: 'center', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 52, paddingBottom: 48,
  },
  eyebrowPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  eyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  eyebrow: { color: colors.cream, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, fontFamily: font.family, textAlign: 'center' },
  title: { color: '#fff', fontSize: 48, fontWeight: '600', letterSpacing: -1.2, lineHeight: 54, marginTop: 18, textAlign: 'center', fontFamily: fontDisplay.family },
  sub: { color: 'rgba(255,255,255,0.82)', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 12, maxWidth: 520, fontFamily: font.family },
  searchWrap: { width: '100%', marginTop: 28, zIndex: 40 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 40,
    paddingLeft: 18, paddingRight: 7, height: 64, boxShadow: shadow.search, borderWidth: 2, borderColor: 'transparent',
  },
  searchFocus: { borderColor: colors.orange },
  input: { flex: 1, fontSize: 17, color: colors.ink, height: '100%', fontFamily: font.family, minWidth: 0 },
  micWrap: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mic: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: colors.orange, alignItems: 'center',
    justifyContent: 'center', boxShadow: '0 4px 12px rgba(240,138,44,0.5)',
  },
  micRing: { position: 'absolute', width: 48, height: 48, borderRadius: 24, backgroundColor: colors.orange },
  drop: {
    position: 'absolute', top: 70, left: 6, right: 6, backgroundColor: '#fff', borderRadius: 18, padding: 6,
    boxShadow: '0 18px 40px rgba(0,0,0,0.3)', zIndex: 60,
  },
  opt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12 },
  optActive: { backgroundColor: colors.mint },
  optEn: { fontSize: 15, fontWeight: '700', color: colors.ink, fontFamily: font.family },
  optHi: { fontSize: 14, color: colors.muted, fontFamily: font.family },
  hl: { color: colors.green500, backgroundColor: colors.pinkSoft },
  optCat: { fontSize: 11.5, color: colors.faint, fontFamily: font.family },
  none: { padding: 16, color: colors.muted, fontSize: 14, fontFamily: font.family },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 24 },
  trendingLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12.5, fontWeight: '700', marginRight: 2, fontFamily: font.family },
  chip: {
    paddingHorizontal: 15, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.07)',
  },
  chipHover: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: colors.lime },
  chipOn: { backgroundColor: colors.mint, borderColor: colors.mint },
  chipTxt: { color: '#fff', fontSize: 13, fontWeight: '600', fontFamily: font.family },
  pulseGrid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12,
    width: '100%', marginTop: 28,
  },
  pulseCard: {
    flex: 1, minWidth: 150, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  pulseLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '800', letterSpacing: 1.2, fontFamily: font.family },
  pulseVal: { color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 4, fontFamily: font.family },
  pulseMeta: { color: 'rgba(255,255,255,0.78)', fontSize: 12, fontWeight: '600', marginTop: 2, fontFamily: font.family },
});
