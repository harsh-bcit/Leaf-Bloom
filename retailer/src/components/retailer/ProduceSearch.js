import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Animated, StyleSheet, Platform } from 'react-native';
import { colors, font, shadow } from '../../theme';
import { SearchIcon, MicIcon, CloseIcon } from '../common/Icons';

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

// Same search experience as the Mandi hero: big pill, orange focus ring, voice input,
// live suggestions with highlighted matches and arrow-key navigation.
// `value` / `onChange` keep the product grid filtered while typing; `onPick` runs when a suggestion is chosen.
export default function ProduceSearch({ items, value, onChange, onPick }) {
  const [focus, setFocus] = useState(false);
  const [active, setActive] = useState(0);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const pulse = useRef(new Animated.Value(0)).current;
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const blurTimer = useRef(null);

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
      setVoiceError('Voice search is unavailable in this browser. You can type a product name.');
      return;
    }
    setVoiceError('');
    clearTimeout(blurTimer.current);
    onChange('');
    setFocus(false);
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = 'en-IN';
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const query = event.results[event.resultIndex][0].transcript.trim().replace(/[.,!?।]+$/u, '').trim();
      if (query) {
        clearTimeout(blurTimer.current);
        onChange(query);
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
    const s = value.trim().toLowerCase();
    if (!s) return [];
    return items.filter(i =>
      (i.en || '').toLowerCase().includes(s) ||
      (i.hi || '').includes(s) ||
      (i.alias || '').toLowerCase().includes(s)
    ).slice(0, 6);
  }, [value, items]);
  const open = focus && value.trim().length > 0;

  useEffect(() => setActive(0), [value]);

  useEffect(() => {
    if (!listening) return;
    const loop = Animated.loop(
      Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: false })
    );
    pulse.setValue(0);
    loop.start();
    return () => loop.stop();
  }, [listening, pulse]);

  const pick = it => {
    onChange(it.en);
    setFocus(false);
    inputRef.current && inputRef.current.blur();
    onPick && onPick(it);
  };

  const onKey = e => {
    const k = e.nativeEvent.key;
    if (k === 'ArrowDown') { e.preventDefault && e.preventDefault(); setActive(a => Math.min(a + 1, results.length - 1)); }
    else if (k === 'ArrowUp') { e.preventDefault && e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (k === 'Enter' && results[active]) pick(results[active]);
    else if (k === 'Escape') setFocus(false);
  };

  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const ringOp = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  return (
    <View style={styles.searchWrap}>
      <View style={[styles.search, focus && styles.searchFocus]}>
        <SearchIcon />
        <TextInput
          ref={inputRef}
          accessibilityLabel="Search for fresh produce"
          value={value}
          onChangeText={text => { setVoiceError(''); onChange(text); }}
          onFocus={() => { clearTimeout(blurTimer.current); setFocus(true); }}
          onBlur={() => { blurTimer.current = setTimeout(() => setFocus(false), 150); }}
          onKeyPress={onKey}
          placeholder={listening ? 'Listening…' : 'Search tomato, सेब…'}
          placeholderTextColor={colors.faint}
          style={[styles.input, Platform.OS === 'web' && { outlineStyle: 'none' }]}
          autoCorrect={false}
          returnKeyType="search"
        />
        {value ? (
          <Pressable
            onPress={() => { onChange(''); inputRef.current && inputRef.current.focus(); }}
            accessibilityLabel="Clear search"
            hitSlop={8}
            style={{ marginRight: 4 }}
          >
            <CloseIcon />
          </Pressable>
        ) : null}
        <Pressable
          onPress={toggleVoice}
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Stop voice search' : 'Voice search'}
          style={styles.micWrap}
        >
          {listening && (
            <Animated.View style={[styles.micRing, { transform: [{ scale: ring }], opacity: ringOp }]} />
          )}
          <View style={styles.mic}>
            <MicIcon />
          </View>
        </Pressable>
      </View>

      {Boolean(voiceError) && <Text accessibilityRole="alert" style={styles.voiceError}>{voiceError}</Text>}
      {open && !voiceError && (
        <View style={styles.drop}>
          {results.length === 0 ? (
            <Text style={styles.none}>No match for “{value}”. Try tomato, aloo or सेब.</Text>
          ) : (
            results.map((it, i) => (
              <Pressable
                key={it.id}
                onPress={() => pick(it)}
                onHoverIn={() => setActive(i)}
                style={[styles.opt, i === active && styles.optActive]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flex: 1, flexWrap: 'wrap' }}>
                  <Highlight text={it.en} q={value.trim()} style={styles.optEn} hlStyle={styles.hl} />
                  {it.hi && it.hi !== it.en ? (
                    <Highlight text={it.hi} q={value.trim()} style={styles.optHi} hlStyle={styles.hl} />
                  ) : null}
                </View>
                <Text style={styles.optCat}>{it.category}</Text>
              </Pressable>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: { width: '100%', maxWidth: 640, marginVertical: 14, zIndex: 40 },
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
  voiceError: { color: 'rgba(255,255,255,0.82)', fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, fontFamily: font.family },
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
});
