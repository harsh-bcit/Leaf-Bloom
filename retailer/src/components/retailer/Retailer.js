import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, Image, TextInput, Pressable, ScrollView, StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { getStatesOfCountry } from 'country-state-city/lib/state';
import { getAllStatesWithDistricts } from 'india-state-district';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, MAX_W } from '../../theme';
import { fetchPrices, makeItems } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { SearchIcon, CloseIcon, UserIcon, LeafShape, BloomShape } from '../common/Icons';

import { styles } from './retailerStyles';
import { ProductCard, ActionButton, Quantity, MAX_QTY, money, productIcon } from './ProductCard';
import CatalogFilters from './CatalogFilters';
import { RetailNav } from './RetailNavigation';
import BillSummary from './BillSummary';
import { WelcomeCard } from '../home/RoleDashboard';
import ConsumerOrders from './ConsumerOrders';

const logo = require('../../../assets/logo-full.png');

const ROUTES = {
  shop: '/',
  cart: '/retailer/cart',
  checkout: '/retailer/checkout',
  orders: '/retailer/orders',
};


// ---- Billing configuration (change these to match your business) ----
// Fresh, unprocessed fruits, vegetables and unbranded cereals are GST-exempt (0%) in India.
// If you sell packed / branded / processed goods, raise the rate for that category here.
const GST_BY_CATEGORY = { default: 0 }; // e.g. { Cereals: 5, default: 0 }
const DELIVERY_FEE = 40;                // flat delivery charge (Rs)
const FREE_DELIVERY_ABOVE = 500;        // delivery is free from this items total (Rs)
const PACKING_FEE = 10;                 // packaging & handling (Rs)
const STATES = getStatesOfCountry('IN').map(state => state.name);
const DISTRICTS = getAllStatesWithDistricts().flatMap(({ name: state, districts }) =>
  districts.map(district => ({ district, state }))
).sort((a, b) => a.district.localeCompare(b.district));

function districtSuggestions({ district, state, city }) {
  const stateKey = value => value.toLowerCase().replace(/&/g, ' and ').trim().replace(/\s+/g, ' ');
  const selectedState = stateKey(state);
  const query = district.trim().toLowerCase();
  const cityName = city.trim().toLowerCase();
  const matches = DISTRICTS.filter(place =>
    (!selectedState || stateKey(place.state) === selectedState) &&
    place.district.toLowerCase().includes(query)
  );
  if (!query && cityName) {
    matches.sort((a, b) => Number(b.district.toLowerCase() === cityName) - Number(a.district.toLowerCase() === cityName));
  }
  return matches.slice(0, 12);
}

const PIN_API = 'https://api.postalpincode.in';
// District administration: https://samba.gov.in/public-utility/tehsil-vijaypur/
const verifiedLocations = {
  '184120': { city: 'Vijaypur', district: 'Samba', state: 'Jammu and Kashmir' },
};
const titleCase = t => String(t || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());

// Turns India Post offices into { city, district, state, pincode } options.
function toPlaces(offices = []) {
  const seen = new Set();
  const out = [];
  for (const o of offices) {
    const place = {
      area: titleCase(o.Name), district: titleCase(o.District),
      state: titleCase(o.State), pincode: String(o.Pincode || ''),
      ...verifiedLocations[String(o.Pincode || '')],
    };
    if (!/^[1-9]\d{5}$/.test(place.pincode)) continue;
    const k = JSON.stringify([place.area, place.pincode, place.district, place.state]);
    if (!seen.has(k)) { seen.add(k); out.push(place); }
  }
  return out;
}

const gstRate = category => GST_BY_CATEGORY[category] ?? GST_BY_CATEGORY.default ?? 0;

const cents = n => Math.round(Number(n) * 100);

function firstAddressError(address) {
  if (!address.name.trim()) return { field: 'name', message: 'Enter your full name.' };
  if (!/^[6-9]\d{9}$/.test(address.phone.trim())) return { field: 'phone', message: 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.' };
  if (address.line1.trim().length < 3) return { field: 'line1', message: 'Enter at least 3 characters in address line 1.' };
  if (!address.city.trim()) return { field: 'city', message: 'Enter your city or town.' };
  if (!address.district.trim()) return { field: 'district', message: 'Enter your district.' };
  if (!address.state.trim()) return { field: 'state', message: 'Enter your state or union territory.' };
  if (!/^[1-9]\d{5}$/.test(address.pincode.trim())) return { field: 'pincode', message: 'Enter a 6-digit PIN code starting with 1–9.' };
  return null;
}

function currentScreen() {
  if (typeof window === 'undefined') return 'shop';
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === ROUTES.orders) return 'orders';
  if (path === ROUTES.cart) return 'cart';
  if (path === ROUTES.checkout) return 'checkout';
  return 'shop';
}

function restoreCart(key) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) || '{}');
    if (!stored || typeof stored !== 'object') return {};
    return Object.fromEntries(Object.entries(stored).filter(
      ([id, q]) => typeof id === 'string' && Number.isInteger(q) && q > 0 && q <= MAX_QTY
    ));
  } catch {
    return {};
  }
}

/* ---------- small pieces ---------- */

function Steps({ screen }) {
  const order = ['cart', 'checkout', 'review'];
  const at = order.indexOf(screen);
  const labels = ['Cart', 'Delivery', 'Review'];
  return (
    <View style={styles.steps}>
      {order.map((k, i) => (
        <React.Fragment key={k}>
          <View style={styles.stepItem}>
            <View style={[styles.stepDot, i <= at && styles.stepDotOn]}>
              <Text style={[styles.stepNum, i <= at && { color: '#fff' }]}>{i < at ? '✓' : i + 1}</Text>
            </View>
            <Text style={[styles.stepLabel, i <= at && { color: colors.forest800 }]}>{labels[i]}</Text>
          </View>
          {i < order.length - 1 && <View style={[styles.stepLine, i < at && { backgroundColor: colors.green500 }]} />}
        </React.Fragment>
      ))}
    </View>
  );
}

function Suggestions({ list, onPick, labelOf }) {
  if (!list.length) return null;
  return (
    <ScrollView style={styles.suggestBox} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
      {list.map((entry, i) => (
        <Pressable
          key={i}
          onPress={() => onPick(entry)}
          style={({ hovered }) => [styles.suggestItem, hovered && { backgroundColor: colors.mintSoft }]}
        >
          <Text style={styles.suggestText} numberOfLines={1}>{labelOf(entry)}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/* ---------- screen ---------- */

export default function Retailer({ requestLogin, intent, clearIntent }) {
  const { user, accessToken, signOut } = useAuth();
  const storageKey = `leaf-bloom-retail-cart:${user?.id || 'guest'}`;
  const { width } = useWindowDimensions();
  const small = width < 560;

  const [screen, setScreen] = useState(() => user ? currentScreen() : 'shop');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [refreshStatus, setRefreshStatus] = useState('');
  const manualRefresh = useRef(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [market, setMarket] = useState('All');
  const [limit, setLimit] = useState(12);
  const [layout, setLayout] = useState('grid');
  const [cart, setCart] = useState(() => user ? restoreCart(storageKey) : {});
  const [address, setAddress] = useState({
    name: user?.user_metadata?.full_name || '', phone: '', line1: '', line2: '',
    city: '', district: '', state: '', pincode: '',
  });
  const [activeField, setActiveField] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  useEffect(() => {
    if (!selectedDistrict) return;
    setAddress(prev => ({ ...prev, district: selectedDistrict.district, state: selectedDistrict.state }));
    setReviewed(false);
    setFormError('');
    setActiveField('');
    setSelectedDistrict(null);
  }, [selectedDistrict]);

  const districtMatches = useMemo(() => {
    if (activeField !== 'district') return [];
    return districtSuggestions(address);
  }, [activeField, address.state, address.city, address.district]);
  const [places, setPlaces] = useState([]);
  const [pinStatus, setPinStatus] = useState('');
  const skipLookup = useRef('');
  const addressInputs = useRef({});
  const [invalidField, setInvalidField] = useState(null);
  const [formError, setFormError] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState(null);
  const [orderError, setOrderError] = useState('');

  const submittingRef = useRef(false);
  const reviewQuote = useRef(null);
  const pendingAttempt = useRef(null);

  const pendingKey = `leaf-bloom-pending-order:${user?.id || 'guest'}`;

  // Browser URL + back/forward.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname.replace(/\/+$/, '');
    if (!Object.values(ROUTES).includes(path)) window.history.replaceState({}, '', ROUTES.shop);
    const onPop = () => {
      const next = currentScreen();
      if (!user && next !== 'shop') { setScreen('shop'); requestLogin({screen: next}); }
      else setScreen(next);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(next) {
    if (!ROUTES[next] || submittingRef.current && next !== 'shop') return;
    if (!user && next !== 'shop') { requestLogin({screen: next}); return; }
    setScreen(next);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== ROUTES[next]) window.history.pushState({}, '', ROUTES[next]);
      window.scrollTo(0, 0);
    }
  }

  // Consumer prices from the existing mandi API.
  useEffect(() => {
    let controller;
    let initial = true;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      if (initial) setLoading(true);
      setError('');
      try {
        const result = await fetchPrices('/api/gurgaon/catalog', signal, accessToken);
        if (signal.aborted) return;
        if (result.role !== 'consumer') throw new Error('Consumer account verification failed.');
        setItems(makeItems(result.commodities || []));
        if (manualRefresh.current) setRefreshStatus('Prices refreshed.');
      } catch (err) {
        if (!signal.aborted) {
          setRefreshStatus('');
          setError(err.message || 'Unable to load products.');
        }
      } finally {
        if (!signal.aborted) { manualRefresh.current = false; initial = false; setLoading(false); }
      }
    }
    load();
    const timer = setInterval(() => { if (typeof document === 'undefined' || !document.hidden) load(); }, 5 * 60 * 1000);
    return () => { clearInterval(timer); controller?.abort(); };
  }, [accessToken, revision]);

  // Product ids and quantities only; delivery details are never stored.
  useEffect(() => {
    if (!user) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(cart)); } catch { /* storage disabled */ }
  }, [cart, storageKey]);

  const categories = useMemo(() => ['All', ...new Set(items.map(i => i.category))], [items]);
  const markets = useMemo(() => ['All', ...new Set(items.map(i => i.market))], [items]);

  const products = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(item => {
      const hay = [item.en, item.hi, item.alias, item.market, item.variety, item.grade]
        .filter(Boolean).join(' ').toLowerCase();
      return (category === 'All' || item.category === category)
        && (market === 'All' || item.market === market)
        && (!q || hay.includes(q));
    });
  }, [items, search, category, market]);

  useEffect(() => setLimit(12), [search, category, market]);

  const productMap = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const cartLines = useMemo(
    () => Object.entries(cart).map(([id, qty]) => ({ id, qty, item: productMap.get(id) })),
    [cart, productMap]
  );
  const unavailable = cartLines.some(l => !l.item);
  const bill = useMemo(() => {
    let itemsC = 0, gstC = 0;
    for (const l of cartLines) {
      if (!l.item) continue;
      const line = cents(l.item.price) * l.qty;
      itemsC += line;
      gstC += Math.round(line * gstRate(l.item.category) / 100);
    }
    const hasItems = itemsC > 0;
    const deliveryC = hasItems && itemsC < FREE_DELIVERY_ABOVE * 100 ? DELIVERY_FEE * 100 : 0;
    const packingC = hasItems ? PACKING_FEE * 100 : 0;
    return {
      items: itemsC / 100, gst: gstC / 100, delivery: deliveryC / 100, packing: packingC / 100,
      total: (itemsC + gstC + deliveryC + packingC) / 100,
    };
  }, [cartLines]);

  const totalQty = cartLines.reduce((s, l) => s + l.qty, 0);
  const canCheckout = cartLines.length > 0 && !unavailable && !loading && !error;

  const changeQty = useCallback((id, qty) => {
    if (submittingRef.current) return;
    if (!user) { requestLogin({ screen: 'checkout', product: id }); return; }
    setReviewed(false);
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id]; else next[id] = Math.min(MAX_QTY, qty);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!user || !intent || loading || error) return;
    if (intent.product && !productMap.has(intent.product)) {
      setRefreshStatus('This product is no longer available.');
      navigate('shop');
    } else {
      if (intent.product) setCart(prev => ({ ...prev, [intent.product]: Math.min(MAX_QTY, (prev[intent.product] || 0) + 1) }));
      navigate(intent.screen);
    }
    clearIntent();
  }, [user, intent, loading, error, productMap, clearIntent]);

  function reorderItems(previousItems) {
    if (submittingRef.current) {
      return {
        error: 'An order submission is in progress.',
      };
    }

    if (loading || error) {
      return {
        error: 'Please refresh the product catalogue first.',
      };
    }

    if (!previousItems.length) {
      return {
        error: 'No products found in this order.',
      };
    }

    const nextCart = {};

    for (const previous of previousItems) {
      const current = productMap.get(
        previous.product_id
      );

      if (!current) {
        return {
          error:
            `${previous.commodity_name} is no longer ` +
            'available in the same mandi, variety or grade. ' +
            'Please select products from the store.',
        };
      }

      const quantity = Number(previous.quantity_kg);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > MAX_QTY
      ) {
        return {
          error: 'Invalid previous order quantity.',
        };
      }

      nextCart[current.id] = quantity;
    }

    if (
      Object.keys(cart).length &&
      !window.confirm(
        'Replace your current cart with this previous order?'
      )
    ) {
      return { cancelled: true };
    }

    setCart(nextCart);
    setReviewed(false);
    setOrderReceipt(null);
    setOrderError('');

    reviewQuote.current = null;

    navigate('cart');

    return { success: true };
  }

  function changeAddress(field, value) {
    if (submittingRef.current) return;
    setReviewed(false);
    setFormError('');
    if (field === 'phone' || field === 'pincode') value = value.replace(/\D/g, '');
    if (field === 'pincode' && value !== address.pincode) {
      skipLookup.current = '';
      setPinStatus('');
      setAddress(prev => ({ ...prev, pincode: value, city: '', district: '', state: '' }));
      return;
    }
    setAddress(prev => ({ ...prev, [field]: value }));
  }

  // Selecting a suggestion fills city, district, state and PIN together.
  function pickPlace(place) {
    if (submittingRef.current) return;
    skipLookup.current = address.pincode === place.pincode ? '' : place.pincode;
    setActiveField('');
    setPlaces([]);
    setPinStatus('');
    setReviewed(false);
    setFormError('');
    setAddress(prev => ({
      ...prev, city: place.city || (prev.pincode === place.pincode || activeField === 'city' ? prev.city : ''),
      district: place.district, state: place.state, pincode: place.pincode,
    }));
  }

  // PIN code -> city, district, state.
  useEffect(() => {
    const pin = address.pincode;
    if (!/^[1-9]\d{5}$/.test(pin)) { setPinStatus(''); return; }
    if (skipLookup.current === pin) { skipLookup.current = ''; return; }
    const verified = verifiedLocations[pin];
    if (verified) {
      setAddress(prev => prev.pincode === pin ? { ...prev, ...verified } : prev);
      setPinStatus('');
      return;
    }
    const controller = new AbortController();
    setPinStatus('Looking up PIN code…');
    fetch(`${PIN_API}/pincode/${pin}`, { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error('Postal lookup unavailable');
        return r.json();
      })
      .then(body => {
        if (controller.signal.aborted) return;
        const list = toPlaces(body?.[0]?.PostOffice || []).filter(p => p.pincode === pin);
        if (!list.length) { setPinStatus('PIN code not found. Please enter city, district and state.'); return; }
        const districts = new Set(list.map(p => p.district));
        const states = new Set(list.map(p => p.state));
        setPinStatus(districts.size === 1 && list[0].district
          ? ''
          : 'This PIN has no single district in the postal directory. Select your district below and enter your city or town.');
        setAddress(prev => prev.pincode !== pin ? prev : {
          ...prev,
          district: prev.district || (districts.size === 1 ? list[0].district : ''),
          state: prev.state || (states.size === 1 ? list[0].state : ''),
        });
      })
      .catch(err => {
        if (err.name !== 'AbortError') setPinStatus('Could not look up PIN. Please fill the details manually.');
      });
    return () => controller.abort();
  }, [address.pincode]);

  // Typing a city or district -> suggestions (each fills the rest, incl. PIN).
  const lookupText = activeField === 'city' ? address.city : '';
  useEffect(() => {
    const q = lookupText.trim();
    setPlaces([]);
    if (screen !== 'checkout' || reviewed || q.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`${PIN_API}/postoffice/${encodeURIComponent(q)}`, { signal: controller.signal })
        .then(r => r.json())
        .then(body => {
          if (!controller.signal.aborted) setPlaces(toPlaces(body?.[0]?.PostOffice || []).slice(0, 8));
        })
        .catch(() => {});
    }, 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [lookupText, activeField, screen, reviewed]);

  const stateMatches = useMemo(() => {
    const q = address.state.trim().toLowerCase();
    if (activeField !== 'state' || !q) return activeField === 'state' && !q ? STATES.slice(0, 8) : [];
    return STATES.filter(st => st.toLowerCase().includes(q) && st.toLowerCase() !== q).slice(0, 8);
  }, [address.state, activeField]);

  async function placeOrder() {
    if (
      submittingRef.current ||
      !reviewed ||
      !canCheckout ||
      !reviewQuote.current
    ) {
      return;
    }

    submittingRef.current = true;

    setPlacingOrder(true);
    setOrderError('');

    try {
      const quote = reviewQuote.current;

      // Fingerprint the reviewed order without storing
      // the customer's address in browser storage.
      const digestBuffer = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(quote))
      );

      const digest = Array.from(
        new Uint8Array(digestBuffer),
        byte => byte.toString(16).padStart(2, '0')
      ).join('');

      let previous = pendingAttempt.current;

      try {
        previous = JSON.parse(
          window.sessionStorage.getItem(pendingKey) || 'null'
        ) || previous;
      } catch {
        // Retain the in-memory attempt.
      }

      if (previous && previous.digest !== digest) {
        throw new Error(
          'A previous order submission is unresolved. ' +
          'Please verify it with the Owner before submitting a different order.'
        );
      }

      const attempt = previous || {
        requestId: window.crypto.randomUUID(),
        digest,
      };

      pendingAttempt.current = attempt;

      try {
        window.sessionStorage.setItem(
          pendingKey,
          JSON.stringify(attempt)
        );
      } catch {
        // In-memory retry protection remains active.
      }

      const response = await fetch(
        '/api/gurgaon/orders',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          cache: 'no-store',
          body: JSON.stringify({
            ...quote,
            request_id: attempt.requestId,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {

        if (
          result.code === 'PRICE_CHANGED' ||
          result.code === 'INVALID_ORDER'
        ) {
          pendingAttempt.current = null;

          try {
            window.sessionStorage.removeItem(pendingKey);
          } catch {}

          setReviewed(false);
          setRevision(v => v + 1);
        }

        throw new Error(
          result.error || 'Order submission failed.'
        );
      }

      // Clear cart only after server confirmation.
      setOrderReceipt(result);
      setCart({});
      setReviewed(false);

      pendingAttempt.current = null;
      reviewQuote.current = null;

      try {
        window.localStorage.removeItem(storageKey);
        window.sessionStorage.removeItem(pendingKey);
      } catch {}

      navigate('shop');

    } catch (error) {
      setOrderError(
        error.message || 'Unable to submit order.'
      );

    } finally {
      submittingRef.current = false;
      setPlacingOrder(false);
    }
  }

  function reviewCheckout() {
    if (!canCheckout) { setInvalidField(null); setFormError('Please refresh and verify your cart.'); return; }
    const invalid = firstAddressError(address);
    if (invalid) {
      setInvalidField(invalid.field);
      setFormError(invalid.message);
      addressInputs.current[invalid.field]?.focus();
      return;
    }
    reviewQuote.current = {
      address: { ...address },

      expected_total_paise: cents(bill.total),

      items: cartLines.map(line => ({
        id: line.id,
        qty: line.qty,
        quoted_unit_paise: cents(line.item.price),
      })).sort((a, b) => a.id.localeCompare(b.id)),
    };

    setOrderError('');
    setFormError('');
    setReviewed(true);
  }

  async function logout() {
    await signOut();
    if (typeof window !== 'undefined') window.location.replace('/');
  }

  const [gridW, setGridW] = useState(0);
  const avail = gridW || Math.min(width, MAX_W) - 32;
  const columns = avail >= 1000 ? 5 : avail >= 800 ? 4 : avail >= 600 ? 3 : avail >= 308 ? 2 : 1;
  const productWidth = Math.floor((avail - (columns - 1) * 12) / columns);
  const firstName = (user?.user_metadata?.full_name || user?.email || '').split(/[ @]/)[0];

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.headerInner, small && { paddingVertical: 8, paddingHorizontal: 12 }]}>
          <Pressable style={styles.brand} onPress={() => navigate('shop')} accessibilityRole="link">
            <View style={styles.logoBadge}>
              <Image source={logo} style={styles.logo} resizeMode="contain" />
            </View>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <Text style={[styles.brandName, small && { fontSize: 17 }]} numberOfLines={1}>
                Leaf <Text style={{ color: colors.pinkOnDark }}>&amp;</Text> Bloom
              </Text>
              {!small && <Text style={styles.brandSub}>FRESH GROCERY STORE</Text>}
            </View>
          </Pressable>

          <View style={styles.headerActions}>
            <Pressable style={styles.logoutBtn} onPress={user ? logout : () => requestLogin({screen: 'shop'})} accessibilityRole="button">
              <UserIcon size={15} color="#fff" />
              <Text style={styles.logoutText}>{!user ? 'Log in' : small ? 'Logout' : `${firstName} · Logout`}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        key={screen}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: totalQty && (screen === 'cart' || screen === 'shop') ? 100 : 28 }}
      >
        {screen === 'shop' && (
          <View style={styles.hero}>
            <LinearGradient
              colors={[colors.forest950, colors.forest800, colors.forest900]}
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
              <LeafShape size={340} style={{ position: 'absolute', right: -80, top: -60, transform: [{ rotate: '22deg' }] }} opacity={0.08} />
              <LeafShape size={260} style={{ position: 'absolute', left: -90, bottom: -70, transform: [{ rotate: '-150deg' }] }} opacity={0.07} color={colors.lime} />
              <BloomShape size={220} style={{ position: 'absolute', right: 40, bottom: -110 }} opacity={0.14} />
            </View>

            <View style={styles.heroInner}>

                  <View style={styles.eyebrow}>
                    <View style={styles.eyebrowDot} />
                    <Text style={styles.eyebrowText}>GURGAON · LIVE MANDI PRICES</Text>
                  </View>
                  <Text style={[styles.heroTitle, small && { fontSize: 30 }]}>
                    Freshness in every basket.
                  </Text>


                  <View style={[styles.searchBox, { marginVertical: 14 }]}>
                    <SearchIcon size={20} />
                    <TextInput
                      accessibilityLabel="Search by product, mandi or variety"
                      value={search}
                      onChangeText={setSearch}
                      placeholder="Search apple, tomato, सेब, टमाटर…"
                      placeholderTextColor={colors.faint}
                      style={styles.searchInput}
                    />
                    {search ? (
                      <Pressable onPress={() => setSearch('')} accessibilityLabel="Clear search" hitSlop={10}>
                        <CloseIcon size={18} />
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.trustRow}>
                    {['✓ Mandi-linked prices', '✓ Cash on delivery', '✓ Updated every 5 min'].map(label => (
                      <View key={label} style={styles.trustChip}>
                        <Text style={styles.trustText}>{label}</Text>
                      </View>
                    ))}
                  </View>

            </View>
          </View>

        )}
        <View style={styles.container}>
          <WelcomeCard badge={colors.green600} label="RETAILER" name={firstName} title="Retailer dashboard">
            <RetailNav screen={screen} count={cartLines.length} navigate={navigate} canCheckout={canCheckout} />
          </WelcomeCard>
          {screen === 'orders' && (
            <ConsumerOrders
              key={user.id}
              userId={user.id}
              accessToken={accessToken}
              onBack={() => navigate('shop')}
              onReorder={reorderItems}
            />
          )}
          {orderReceipt && screen === 'shop' && (
            <View style={[styles.panel, styles.reviewPanel]}>

              <Text style={styles.sectionTitle}>
                Order Received ✓
              </Text>

              <Text style={styles.strong}>
                Order ID: {orderReceipt.orderId}
              </Text>

              <Text style={styles.strong}>
                Total: {money(orderReceipt.totalPaise / 100)}
              </Text>

              <Text style={styles.muted}>
                Payment: Cash on Delivery
              </Text>

              <Text style={styles.muted}>
                Status: {orderReceipt.status}
              </Text>

              <Text style={styles.muted}>
                Your order has been submitted successfully.
                The Owner will review it.
              </Text>

              <ActionButton
                title="Continue Shopping"
                onPress={() => setOrderReceipt(null)}
              />

            </View>
          )}
          {screen === 'shop' && (
            <>
              <CatalogFilters label="Category" options={categories} value={category} onSelect={setCategory} />
              {markets.length > 2 && <CatalogFilters label="Mandi" options={markets} value={market} onSelect={setMarket} />}

              <View style={styles.between}>
                <View>
                  <Text style={styles.sectionTitle}>Shop Products</Text>
                  <Text style={styles.muted}>{products.length} products available</Text>
                  {refreshStatus === 'Prices refreshed.' && <Text accessibilityLiveRegion="polite" style={styles.muted}>{refreshStatus}</Text>}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <ActionButton secondary title={refreshStatus === 'Refreshing…' ? refreshStatus : 'Refresh'}
                    disabled={loading || manualRefresh.current}
                    onPress={() => {
                      if (manualRefresh.current) return;
                      manualRefresh.current = true;
                      setRefreshStatus('Refreshing…');
                      setRevision(v => v + 1);
                    }} />
                <View style={styles.toggle}>
                  {['grid', 'list'].map(mode => (
                    <Pressable key={mode} onPress={() => setLayout(mode)}
                      style={[styles.toggleBtn, layout === mode && styles.toggleOn]}>
                      <Text style={[styles.toggleText, layout === mode && { color: '#fff' }]}>
                        {mode === 'grid' ? 'Grid' : 'List'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                </View>
              </View>
            </>
          )}

          {error && screen !== 'orders' ? (
            <View style={[styles.panel, { borderColor: colors.pinkSoft }]}>
              <Text style={styles.error}>{error}</Text>
              <ActionButton title="Retry" onPress={() => setRevision(v => v + 1)} />
            </View>
          ) : null}

          {screen === 'shop' && loading && !items.length && <Skeleton type={layout === 'list' ? 'cart' : 'product'} width={productWidth} count={columns * 2} />}
          {(screen === 'cart' || screen === 'checkout') && loading && !items.length && cartLines.length > 0 && <Skeleton type="cart" count={Math.min(cartLines.length, 4)} />}

          {screen === 'shop' && (!loading || items.length > 0) && (
            <Reveal><View style={styles.productGrid} onLayout={e => setGridW(Math.floor(e.nativeEvent.layout.width))}>
              {products.slice(0, limit).map(item => (
                <ProductCard
                  key={item.id}
                  item={item}
                  width={productWidth}
                  listView={layout === 'list'}
                  quantity={cart[item.id] || 0}
                  onChange={(id, qty) => {
                    changeQty(id, qty);
                    if (user && !cart[id] && qty > 0) navigate('checkout');
                  }}
                />
              ))}
              {products.length > limit && (
                <View style={{ width: '100%', alignItems: 'center' }}>
                  <ActionButton secondary title={'Show more (' + (products.length - limit) + ')'} onPress={() => setLimit(n => n + 12)} />
                </View>
              )}
              {!loading && !error && !products.length && (
                <View style={[styles.panel, { width: '100%', alignItems: 'center' }]}>
                  <Text style={{ fontSize: 40 }}>🔍</Text>
                  <Text style={styles.strong}>No matching products found</Text>
                  <Text style={styles.muted}>Try a different search or filter.</Text>
                  {(search || category !== 'All' || market !== 'All') ? <ActionButton secondary title="Clear filters" onPress={() => { setSearch(''); setCategory('All'); setMarket('All'); }} /> : null}
                </View>
              )}
            </View></Reveal>
          )}

          {(screen === 'cart' || screen === 'checkout') && (
            <>
              <Pressable onPress={() => navigate(screen === 'checkout' ? 'cart' : 'shop')}>
                <Text style={styles.back}>← {screen === 'checkout' ? 'Back to cart' : 'Continue shopping'}</Text>
              </Pressable>

              <Text style={[styles.pageTitle, small && { fontSize: 26 }]}>
                {screen === 'cart' ? 'My Cart' : 'Checkout'}
              </Text>

              <Steps screen={reviewed && screen === 'checkout' ? 'review' : screen} />

              {!cartLines.length && (
                <View style={[styles.panel, { alignItems: 'center', paddingVertical: 36 }]}>
                  <Text style={{ fontSize: 52 }}>🧺</Text>
                  <Text style={styles.sectionTitle}>Your cart is empty</Text>
                  <Text style={styles.muted}>Add fresh produce to get started.</Text>
                  <ActionButton title="Shop Products" onPress={() => navigate('shop')} />
                </View>
              )}

              {screen === 'cart' && (!loading || items.length > 0) && cartLines.map(line => (
                <View key={line.id} style={styles.panel}>
                  {!line.item ? (
                    <>
                      <Text style={styles.error}>{loading ? 'Checking product…' : 'Product unavailable'}</Text>
                      <ActionButton title="Remove" secondary onPress={() => changeQty(line.id, 0)} />
                    </>
                  ) : (
                    <>
                      <View style={styles.cartRow}>
                        <View style={styles.cartEmojiBox}>
                          <Text style={styles.cartEmoji}>{productIcon(line.item)}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text style={styles.cartName}>{line.item.en}</Text>
                          <Text style={styles.muted}>📍 {line.item.market}</Text>
                          {(line.item.variety || line.item.grade) ? (
                            <Text style={styles.muted}>
                              {[line.item.variety, line.item.grade].filter(Boolean).join(' · ')}
                            </Text>
                          ) : null}
                          <Text style={styles.muted}>{money(line.item.price)} / kg × {line.qty} kg</Text>
                        </View>
                        <Text style={styles.lineTotal}>
                          {money(cents(line.item.price) * line.qty / 100)}
                        </Text>
                      </View>

                      {screen === 'cart' && (
                        <View style={styles.lineFooter}>
                          <Pressable onPress={() => changeQty(line.id, 0)}>
                            <Text style={styles.remove}>Remove</Text>
                          </Pressable>
                          <Quantity compact quantity={line.qty} onChange={qty => changeQty(line.id, qty)} />
                        </View>
                      )}
                    </>
                  )}
                </View>
              ))}

              {screen === 'checkout' && !reviewed && cartLines.length > 0 && (
                <View style={styles.panel}>
                  <Text style={styles.sectionTitle}>Delivery Details</Text>

                  <View style={styles.formRow}>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>Full name</Text>
                      <TextInput
                        ref={input => { addressInputs.current.name = input; }}
                        value={address.name}
                        onChangeText={v => changeAddress('name', v)}
                        placeholder="Full name"
                        placeholderTextColor={colors.faint}
                        maxLength={100}
                        autoComplete="name"
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'name' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>Mobile number</Text>
                      <TextInput
                        ref={input => { addressInputs.current.phone = input; }}
                        value={address.phone}
                        onChangeText={v => changeAddress('phone', v)}
                        placeholder="10-digit mobile number"
                        placeholderTextColor={colors.faint}
                        keyboardType="number-pad"
                        inputMode="numeric"
                        maxLength={10}
                        autoComplete="tel"
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'phone' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                    </View>
                  </View>

                  <View>
                    <Text style={styles.fieldLabel}>Address line 1</Text>
                    <TextInput
                      ref={input => { addressInputs.current.line1 = input; }}
                      value={address.line1}
                      onChangeText={v => changeAddress('line1', v)}
                      placeholder="House / flat no., building, street"
                      placeholderTextColor={colors.faint}
                      maxLength={200}
                      autoComplete="address-line1"
                      style={styles.input}
                    />
                    {!!formError && invalidField === 'line1' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                  </View>

                  <View>
                    <Text style={styles.fieldLabel}>Address line 2 <Text style={styles.optional}>(optional)</Text></Text>
                    <TextInput
                      value={address.line2}
                      onChangeText={v => changeAddress('line2', v)}
                      placeholder="Area, sector, landmark"
                      placeholderTextColor={colors.faint}
                      maxLength={200}
                      autoComplete="address-line2"
                      style={styles.input}
                    />
                  </View>

                  <View style={styles.pinHint}>
                    <Text style={styles.pinHintText}>
                      Enter your PIN code to look up the district and state. Enter your city or town as it appears in your delivery address.
                    </Text>
                  </View>

                  <View style={[styles.formRow, (activeField === 'city' || activeField === 'district') && styles.dropdownLayer]}>
                    <View style={[styles.formCol, styles.dropdownAnchor, activeField === 'city' && styles.dropdownLayer]}>
                      <Text style={styles.fieldLabel}>City</Text>
                      <TextInput
                        ref={input => { addressInputs.current.city = input; }}
                        value={address.city}
                        onChangeText={v => changeAddress('city', v)}
                        onFocus={() => setActiveField('city')}
                        placeholder="City / town"
                        placeholderTextColor={colors.faint}
                        maxLength={80}
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'city' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                      {activeField === 'city' && (
                        <Suggestions list={places} onPick={pickPlace}
                          labelOf={p => `${p.area}, ${p.district}, ${p.state} – ${p.pincode}`} />
                      )}
                    </View>
                    <View style={[styles.formCol, styles.dropdownAnchor, activeField === 'district' && styles.dropdownLayer]}>
                      <Text style={styles.fieldLabel}>District</Text>
                      <TextInput
                        ref={input => { addressInputs.current.district = input; }}
                        value={address.district}
                        onChangeText={v => changeAddress('district', v)}
                        onFocus={() => setActiveField('district')}
                        placeholder="District"
                        placeholderTextColor={colors.faint}
                        maxLength={80}
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'district' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                      {activeField === 'district' && (
                        <Suggestions list={districtMatches} onPick={setSelectedDistrict}
                          labelOf={p => [p.district, p.state].join(', ')} />
                      )}
                    </View>
                  </View>

                  <View style={[styles.formRow, (activeField === 'state') && styles.dropdownLayer]}>
                    <View style={[styles.formCol, styles.dropdownAnchor, activeField === 'state' && styles.dropdownLayer]}>
                      <Text style={styles.fieldLabel}>State</Text>
                      <TextInput
                        ref={input => { addressInputs.current.state = input; }}
                        value={address.state}
                        onChangeText={v => changeAddress('state', v)}
                        onFocus={() => setActiveField('state')}
                        placeholder="State"
                        placeholderTextColor={colors.faint}
                        maxLength={60}
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'state' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                      {activeField === 'state' && (
                        <Suggestions list={stateMatches} labelOf={st => st}
                          onPick={st => { changeAddress('state', st); setActiveField(''); }} />
                      )}
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>PIN code</Text>
                      <TextInput
                        ref={input => { addressInputs.current.pincode = input; }}
                        value={address.pincode}
                        onChangeText={v => changeAddress('pincode', v)}
                        onFocus={() => setActiveField('pincode')}
                        placeholder="6-digit PIN code"
                        placeholderTextColor={colors.faint}
                        keyboardType="number-pad"
                        inputMode="numeric"
                        maxLength={6}
                        autoComplete="postal-code"
                        style={styles.input}
                      />
                      {!!formError && invalidField === 'pincode' && <Text accessibilityRole="alert" style={styles.error}>{formError}</Text>}
                      {pinStatus ? <Text style={styles.pinStatus}>{pinStatus}</Text> : null}
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Payment Preference</Text>
                  <View style={styles.payment}>
                    <View style={styles.radioOn}><View style={styles.radioDot} /></View>
                    <View>
                      <Text style={styles.strong}>Cash on Delivery</Text>
                      <Text style={styles.muted}>Proposed payment option</Text>
                    </View>
                  </View>

                  {formError && !invalidField ? <Text style={styles.error}>{formError}</Text> : null}
                </View>
              )}

              {cartLines.length > 0 && (screen === 'cart' || !reviewed) && <BillSummary freeDeliveryAbove={FREE_DELIVERY_ABOVE} bill={bill} totalQty={totalQty} />}

              {screen === 'checkout' && cartLines.length > 0 && (
                <>
                  {!reviewed && (
                    <ActionButton large title="Review Order" disabled={!canCheckout || placingOrder} onPress={reviewCheckout} />
                  )}

                  {reviewed && canCheckout && (
                    <View style={[styles.panel, styles.reviewPanel]}>
                      <View style={styles.between}><Text style={styles.sectionTitle}>Order Review ✓</Text>
                        <ActionButton secondary title="Edit details" disabled={placingOrder} onPress={() => setReviewed(false)} />
                      </View>
                      <Text style={styles.strong}>{address.name}</Text>
                      <Text style={styles.muted}>{address.phone}</Text>
                      <Text style={styles.muted}>
                        {[address.line1, address.line2].filter(l => l.trim()).join(', ')}
                      </Text>
                      <Text style={styles.muted}>
                        {address.city}, {address.district}, {address.state} – {address.pincode}
                      </Text>
                      <View style={styles.divider} />
                      <Text style={styles.strong}>Grand Total: {money(bill.total)}</Text>
                      <Text style={styles.muted}>
                        Payment: Cash on Delivery.
                        Your order is subject to availability and
                        Owner confirmation.
                      </Text>

                      <ActionButton
                        large
                        title={
                          placingOrder
                            ? 'Placing Order...'
                            : `Place Order · ${money(bill.total)}`
                        }
                        disabled={placingOrder || !canCheckout}
                        onPress={placeOrder}
                      />
                    </View>
                  )}
                  {orderError ? <Text style={styles.error}>{orderError}</Text> : null}
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* Floating cart bar */}
      {totalQty > 0 && (screen === 'cart' || screen === 'shop') && (
        <View style={styles.bottom} pointerEvents="box-none">
          <LinearGradient
            colors={[colors.forest900, colors.forest800]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.bottomInner}
          >
            <View>
              <Text style={styles.bottomSmall}>{totalQty} kg · {cartLines.length} item{cartLines.length > 1 ? 's' : ''}</Text>
              <Text style={styles.bottomPrice}>{money(bill.items)}</Text>
            </View>
            <Pressable
              disabled={screen === 'cart' && !canCheckout}
              style={[styles.cartAction, screen === 'cart' && !canCheckout && styles.disabled]}
              onPress={() => navigate(screen === 'shop' ? 'cart' : 'checkout')}
              accessibilityRole="button"
            >
              <Text style={styles.cartActionText}>{screen === 'shop' ? 'View Cart →' : 'Checkout →'}</Text>
            </Pressable>
          </LinearGradient>
        </View>
      )}
    </View>
  );
}
