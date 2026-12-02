import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Animated, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, shadow, MAX_W } from '../theme';
import { SearchIcon, MicIcon, CloseIcon, LeafShape, BloomShape } from './Icons';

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

export default function Hero({ items, lang, setLang, onSelect, selectedId }) {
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

  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOp = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View style={styles.hero}>
      <LinearGradient colors={[colors.forest800, colors.forest900, colors.forest950]} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
        <LeafShape size={300} style={{ position: 'absolute', right: -70, top: -50, transform: [{ rotate: '25deg' }] }} opacity={0.07} />
        <LeafShape size={230} style={{ position: 'absolute', left: -80, bottom: -60, transform: [{ rotate: '-155deg' }] }} opacity={0.06} color={colors.lime} />
        <BloomShape size={190} style={{ position: 'absolute', right: -40, bottom: -90 }} opacity={0.12} />
      </View>

      <View style={styles.inner}>
        <Text style={styles.eyebrow}>FRESH RATES FROM THE MANDI</Text>
        <Text style={styles.title}>What's the price today?</Text>
        <Text style={styles.sub}>Type or speak the name of any fruit or vegetable, in English or हिंदी.</Text>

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
            <View style={styles.langToggle}>
              {[['en', 'EN'], ['hi', 'हि']].map(([k, label]) => (
                <Pressable key={k} onPress={() => setLang(k)} style={[styles.langBtn, lang === k && styles.langOn]}>
                  <Text style={[styles.langTxt, lang === k && { color: colors.forest800 }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={toggleVoice} accessibilityRole="button" accessibilityLabel={listening ? 'Stop voice search' : 'Voice search'} style={styles.micWrap}>
              {listening && (
                <Animated.View style={[styles.micRing, { transform: [{ scale: ring }], opacity: ringOp }]} />
              )}
              <View style={styles.mic}>
                <MicIcon />
              </View>
            </Pressable>
          </View>

          {voiceError && <Text accessibilityRole="alert" style={styles.sub}>{voiceError}</Text>}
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
                    <Text style={styles.optCat}>{it.category}</Text>
                  </Pressable>
                ))
              )}
            </View>
          )}
        </View>

        <View style={styles.chips}>
          {items.slice(0, 6).map(it => {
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
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { zIndex: 5, position: 'relative' },
  inner: {
    width: '100%', maxWidth: 760, alignSelf: 'center', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 44, paddingBottom: 44,
  },
  eyebrow: { color: colors.orange, fontSize: 12, fontWeight: '700', letterSpacing: 2.2, fontFamily: font.family, textAlign: 'center' },
  title: { color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: -0.8, marginTop: 14, textAlign: 'center', fontFamily: font.family },
  sub: { color: 'rgba(255,255,255,0.82)', fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 12, maxWidth: 520, fontFamily: font.family },
  searchWrap: { width: '100%', marginTop: 30, zIndex: 40 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 40,
    paddingLeft: 18, paddingRight: 7, height: 62, boxShadow: shadow.search, borderWidth: 2, borderColor: 'transparent',
  },
  searchFocus: { borderColor: colors.orange },
  input: { flex: 1, fontSize: 17, color: colors.ink, height: '100%', fontFamily: font.family, minWidth: 0 },
  langToggle: { flexDirection: 'row', backgroundColor: colors.mintSoft, borderRadius: 20, padding: 3 },
  langBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16 },
  langOn: { backgroundColor: '#fff', boxShadow: '0 1px 3px rgba(12,76,0,0.2)' },
  langTxt: { fontSize: 12.5, fontWeight: '700', color: colors.muted, fontFamily: font.family },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 28 },
  chip: {
    paddingHorizontal: 18, paddingVertical: 9, borderRadius: 22, borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.06)',
  },
  chipHover: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: colors.pinkOnDark },
  chipOn: { backgroundColor: colors.mint, borderColor: colors.mint },
  chipTxt: { color: '#fff', fontSize: 14, fontWeight: '600', fontFamily: font.family },
});
