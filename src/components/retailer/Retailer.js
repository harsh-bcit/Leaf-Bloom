import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View, Text, Image, TextInput, Pressable, ScrollView, StyleSheet,
  ActivityIndicator, useWindowDimensions,
} from 'react-native';
import { getStatesOfCountry } from 'country-state-city/lib/state';
import { getAllStatesWithDistricts } from 'india-state-district';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, font, shadow, MAX_W } from '../../theme';
import { fetchPrices, makeItems } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { SearchIcon, CloseIcon, UserIcon, LeafShape, BloomShape } from '../common/Icons';

import ConsumerOrders from './ConsumerOrders';

const logo = require('../../../assets/logo-full.png');

const ROUTES = {
  shop: '/retailer',
  cart: '/retailer/cart',
  checkout: '/retailer/checkout',
  orders: '/retailer/orders',
};
const MAX_QTY = 100;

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

const money = n => `₹${Number(n).toFixed(2)}`;
const cents = n => Math.round(Number(n) * 100);

const productIcons = {
  apple: '🍎', banana: '🍌', onion: '🧅', tomato: '🍅', potato: '🥔', carrot: '🥕',
  mango: '🥭', orange: '🍊', grapes: '🍇', watermelon: '🍉', pineapple: '🍍',
  lemon: '🍋', cucumber: '🥒', brinjal: '🍆', garlic: '🧄', broccoli: '🥦',
  cabbage: '🥬', spinach: '🥬', capsicum: '🫑', 'green chili': '🌶️',
  strawberry: '🍓', pear: '🍐', wheat: '🌾', rice: '🌾', papaya: '🧡', guava: '🍐',
  pomegranate: '🍎', kinnow: '🍊', litchi: '🍒', plum: '🍑', cauliflower: '🥦',
  'green peas': '🫛', ginger: '🫚', okra: '🥬', pumpkin: '🎃',
};

function productIcon(item) {
  return productIcons[item.key] || (
    item.category === 'Fruits' ? '🍐' : item.category === 'Cereals' ? '🌾' : '🥬'
  );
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

function ActionButton({ title, onPress, secondary = false, disabled = false, large = false }) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      style={({ hovered, pressed }) => [
        styles.action,
        large && styles.actionLarge,
        secondary && styles.actionSecondary,
        hovered && !disabled && (secondary ? styles.actionSecondaryHover : styles.actionHover),
        pressed && { opacity: 0.85 },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.actionText, secondary && { color: colors.forest800 }]}>{title}</Text>
    </Pressable>
  );
}

function Quantity({ quantity, onChange, compact }) {
  if (!quantity) {
    return <ActionButton title="ADD  +" secondary onPress={() => onChange(1)} />;
  }
  return (
    <View style={[styles.quantity, compact && { alignSelf: 'flex-end', minWidth: 132 }]}>
      <Pressable accessibilityLabel="Decrease quantity" style={styles.qtyButton} onPress={() => onChange(quantity - 1)}>
        <Text style={styles.qtyText}>−</Text>
      </Pressable>
      <Text style={styles.qtyValue}>{quantity} kg</Text>
      <Pressable
        accessibilityLabel="Increase quantity"
        style={[styles.qtyButton, quantity >= MAX_QTY && styles.disabled]}
        disabled={quantity >= MAX_QTY}
        onPress={() => onChange(quantity + 1)}
      >
        <Text style={styles.qtyText}>+</Text>
      </Pressable>
    </View>
  );
}

function Trend({ pct }) {
  if (!Number.isFinite(pct) || Math.abs(pct) < 0.005) return null;
  const up = pct > 0;
  return (
    <View style={[styles.trend, { backgroundColor: up ? colors.pinkSoft : colors.mint }]}>
      <Text style={[styles.trendText, { color: up ? colors.pinkDeep : colors.green600 }]}>
        {up ? '▲' : '▼'} {Math.abs(pct).toFixed(1)}%
      </Text>
    </View>
  );
}

function ProductCard({ item, quantity, onChange, listView, width }) {
  return (
    <View style={[
      styles.product,
      { width: listView ? '100%' : width },
      listView && styles.listProduct,
      quantity > 0 && styles.productInCart,
    ]}>
      <LinearGradient
        colors={[colors.mint, colors.mintSoft, colors.cream]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.productImage, listView && styles.listImage]}
      >
        <Text style={[styles.productEmoji, listView && { fontSize: 44 }]}>{productIcon(item)}</Text>
        <View style={styles.trendSlot}><Trend pct={item.changePct} /></View>
        {item.isToday && (
          <View style={styles.todayBadge}>
            <View style={styles.todayDot} />
            <Text style={styles.todayText}>TODAY</Text>
          </View>
        )}
      </LinearGradient>

      <View style={styles.productInfo}>
        <Text style={styles.categoryLabel}>{item.category.toUpperCase()}</Text>
        <Text style={styles.productName} numberOfLines={2}>{item.en}</Text>
        {item.hi !== item.en && <Text style={styles.muted}>{item.hi}</Text>}
        <Text style={styles.marketTag} numberOfLines={1}>📍 {item.market}</Text>
        {(item.variety || item.grade) ? (
          <Text style={styles.muted} numberOfLines={1}>
            {[item.variety, item.grade && `Grade ${item.grade}`].filter(Boolean).join(' · ')}
          </Text>
        ) : null}

        <View style={styles.productBottom}>
          <View style={styles.priceRow}>
            <Text style={styles.productPrice}>{money(item.price)}</Text>
            <Text style={styles.perKg}>/ kg</Text>
          </View>

          <Quantity quantity={quantity} onChange={onChange} />
        </View>
      </View>
    </View>
  );
}

function Steps({ screen }) {
  const order = ['cart', 'checkout', 'review'];
  const at = screen === 'cart' ? 0 : 1;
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

function BillSummary({ bill, totalQty }) {
  const toFree = FREE_DELIVERY_ABOVE - bill.items;
  return (
    <View style={styles.panel}>
      <Text style={styles.sectionTitle}>Bill Summary</Text>

      <View style={styles.between}>
        <Text style={styles.muted}>Items total ({totalQty} kg)</Text>
        <Text style={styles.strong}>{money(bill.items)}</Text>
      </View>

      {bill.gst > 0 ? (
        <>
          <View style={styles.between}>
            <Text style={styles.muted}>CGST</Text>
            <Text style={styles.strong}>{money(bill.gst / 2)}</Text>
          </View>
          <View style={styles.between}>
            <Text style={styles.muted}>SGST</Text>
            <Text style={styles.strong}>{money(bill.gst / 2)}</Text>
          </View>
        </>
      ) : (
        <View style={styles.between}>
          <Text style={styles.muted}>GST (fresh produce – exempt)</Text>
          <Text style={styles.strong}>{money(0)}</Text>
        </View>
      )}

      <View style={styles.between}>
        <Text style={styles.muted}>Delivery charges</Text>
        {bill.delivery === 0
          ? <Text style={[styles.strong, { color: colors.green600 }]}>FREE</Text>
          : <Text style={styles.strong}>{money(bill.delivery)}</Text>}
      </View>

      <View style={styles.between}>
        <Text style={styles.muted}>Packaging &amp; handling</Text>
        <Text style={styles.strong}>{money(bill.packing)}</Text>
      </View>

      {bill.delivery > 0 && (
        <View style={styles.nudge}>
          <Text style={styles.nudgeText}>
            Add {money(toFree)} more to get FREE delivery
          </Text>
        </View>
      )}

      <View style={styles.divider} />
      <View style={styles.between}>
        <Text style={styles.totalLabel}>Grand Total</Text>
        <Text style={styles.productPrice}>{money(bill.total)}</Text>
      </View>
      <Text style={styles.muted}>Inclusive of all taxes · Pay on delivery</Text>
    </View>
  );
}

/* ---------- screen ---------- */

export default function Retailer() {
  const { user, accessToken, signOut } = useAuth();
  const storageKey = `leaf-bloom-retail-cart:${user.id}`;
  const { width } = useWindowDimensions();
  const small = width < 560;

  const [screen, setScreen] = useState(currentScreen);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [market, setMarket] = useState('All');
  const [layout, setLayout] = useState('grid');
  const [cart, setCart] = useState(() => restoreCart(storageKey));
  const [address, setAddress] = useState({
    name: user.user_metadata?.full_name || '', phone: '', line1: '', line2: '',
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
  const [formError, setFormError] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState(null);
  const [orderError, setOrderError] = useState('');

  const submittingRef = useRef(false);
  const reviewQuote = useRef(null);
  const pendingAttempt = useRef(null);

  const pendingKey = `leaf-bloom-pending-order:${user.id}`;

  // Browser URL + back/forward.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname.replace(/\/+$/, '');
    if (!Object.values(ROUTES).includes(path)) window.history.replaceState({}, '', ROUTES.shop);
    const onPop = () => setScreen(currentScreen());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(next) {
    if (!ROUTES[next]) return;
    setScreen(next);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== ROUTES[next]) window.history.pushState({}, '', ROUTES[next]);
      window.scrollTo(0, 0);
    }
  }

  // Consumer prices from the existing mandi API.
  useEffect(() => {
    let controller;
    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setLoading(true);
      setError('');
      try {
        const result = await fetchPrices('/api/gurgaon', signal, accessToken);
        if (signal.aborted) return;
        if (result.role !== 'consumer') throw new Error('Consumer account verification failed.');
        setItems(makeItems(result.commodities || []));
      } catch (err) {
        if (!signal.aborted) setError(err.message || 'Unable to load products.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    load();
    const timer = setInterval(load, 5 * 60 * 1000);
    return () => { clearInterval(timer); controller?.abort(); };
  }, [accessToken, revision]);

  // Product ids and quantities only; delivery details are never stored.
  useEffect(() => {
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

  const productMap = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const cartLines = useMemo(
    () => Object.entries(cart).map(([id, qty]) => ({ id, qty, item: productMap.get(id) })),
    [cart, productMap]
  );
  const unavailable = cartLines.some(l => !l.item);
  const subtotal = cartLines.reduce((s, l) => s + (l.item ? cents(l.item.price) * l.qty : 0), 0) / 100;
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

  function changeQty(id, qty) {
    if (submittingRef.current) return;
    setReviewed(false);
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id]; else next[id] = Math.min(MAX_QTY, qty);
      return next;
    });
  }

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
    if (q.length < 3) { setPlaces([]); return; }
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
  }, [lookupText, activeField]);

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
    if (!canCheckout) { setFormError('Please refresh and verify your cart.'); return; }
    if (
      !address.name.trim() ||
      !/^[6-9]\d{9}$/.test(address.phone.trim()) ||
      address.line1.trim().length < 3 ||
      !address.city.trim() ||
      !address.district.trim() ||
      !address.state.trim() ||
      !/^[1-9]\d{5}$/.test(address.pincode.trim())
    ) { setFormError('Please enter valid delivery details.'); return; }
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
  const columns = avail >= 900 ? 4 : avail >= 600 ? 3 : 2;
  const productWidth = Math.floor((avail - (columns - 1) * 12) / columns);
  const firstName = (user.user_metadata?.full_name || user.email || '').split(/[ @]/)[0];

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
            <Pressable
              style={styles.headerCart}
              onPress={() => navigate('orders')}
              accessibilityRole="button"
            >
              <Text style={styles.white}>
                {small ? 'Orders' : 'My Orders'}
              </Text>
            </Pressable>
            <Pressable style={styles.headerCart} onPress={() => navigate('cart')} accessibilityRole="button">
              <Text style={styles.cartIcon}>🛒</Text>
              {!small && <Text style={styles.white}>Cart</Text>}
              {cartLines.length > 0 && (
                <View style={styles.cartCount}>
                  <Text style={styles.cartCountText}>{cartLines.length}</Text>
                </View>
              )}
            </Pressable>
            <Pressable style={styles.logoutBtn} onPress={logout} accessibilityRole="button">
              <UserIcon size={15} color="#fff" />
              <Text style={styles.logoutText}>{small ? 'Logout' : `${firstName} · Logout`}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView
        key={screen}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 130 }}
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
              <Text style={styles.heroNote}>
                Hand-picked fruits and vegetables at honest mandi-linked prices{firstName ? `, ${firstName}` : ''}.
              </Text>

              <View style={styles.searchBox}>
                <SearchIcon size={20} />
                <TextInput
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
                {['✓ Mandi-linked prices', '✓ Cash on delivery', '✓ Updated every 5 min'].map(t => (
                  <View key={t} style={styles.trustChip}><Text style={styles.trustText}>{t}</Text></View>
                ))}
              </View>
            </View>
          </View>
        )}

        <View style={styles.container}>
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
              <View>
                <Text style={styles.filterHeading}>CATEGORY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                  {categories.map(name => (
                    <Pressable key={name} onPress={() => setCategory(name)}
                      style={[styles.filter, category === name && styles.filterActive]}>
                      <Text style={[styles.filterText, category === name && styles.white]}>{name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              {markets.length > 2 && (
                <View>
                  <Text style={styles.filterHeading}>MANDI</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
                    {markets.map(name => (
                      <Pressable key={name} onPress={() => setMarket(name)}
                        style={[styles.filter, styles.filterAlt, market === name && styles.filterActiveAlt]}>
                        <Text style={[styles.filterText, market === name && styles.white]}>
                          {name === 'All' ? 'All Mandis' : name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}

              <View style={styles.between}>
                <View>
                  <Text style={styles.sectionTitle}>Shop Products</Text>
                  <Text style={styles.muted}>{products.length} products available</Text>
                </View>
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
            </>
          )}

          {error ? (
            <View style={[styles.panel, { borderColor: colors.pinkSoft }]}>
              <Text style={styles.error}>{error}</Text>
              <ActionButton title="Retry" onPress={() => setRevision(v => v + 1)} />
            </View>
          ) : null}

          {loading && <ActivityIndicator color={colors.forest800} size="large" style={{ marginVertical: 20 }} />}

          {screen === 'shop' && (
            <View style={styles.productGrid} onLayout={e => setGridW(Math.floor(e.nativeEvent.layout.width))}>
              {products.map(item => (
                <ProductCard
                  key={item.id}
                  item={item}
                  width={productWidth}
                  listView={layout === 'list'}
                  quantity={cart[item.id] || 0}
                  onChange={qty => changeQty(item.id, qty)}
                />
              ))}
              {!loading && !error && !products.length && (
                <View style={[styles.panel, { width: '100%', alignItems: 'center' }]}>
                  <Text style={{ fontSize: 40 }}>🔍</Text>
                  <Text style={styles.strong}>No matching products found</Text>
                  <Text style={styles.muted}>Try a different search or filter.</Text>
                </View>
              )}
            </View>
          )}

          {(screen === 'cart' || screen === 'checkout') && (
            <>
              <Pressable onPress={() => navigate(screen === 'checkout' ? 'cart' : 'shop')}>
                <Text style={styles.back}>← {screen === 'checkout' ? 'Back to cart' : 'Continue shopping'}</Text>
              </Pressable>

              <Text style={[styles.pageTitle, small && { fontSize: 26 }]}>
                {screen === 'cart' ? 'My Cart' : 'Checkout'}
              </Text>

              <Steps screen={screen} />

              {!cartLines.length && (
                <View style={[styles.panel, { alignItems: 'center', paddingVertical: 36 }]}>
                  <Text style={{ fontSize: 52 }}>🧺</Text>
                  <Text style={styles.sectionTitle}>Your cart is empty</Text>
                  <Text style={styles.muted}>Add fresh produce to get started.</Text>
                  <ActionButton title="Shop Products" onPress={() => navigate('shop')} />
                </View>
              )}

              {cartLines.map(line => (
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

              {screen === 'checkout' && cartLines.length > 0 && (
                <View style={styles.panel}>
                  <Text style={styles.sectionTitle}>Delivery Details</Text>

                  <View style={styles.formRow}>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>Full name</Text>
                      <TextInput
                        value={address.name}
                        onChangeText={v => changeAddress('name', v)}
                        placeholder="Full name"
                        placeholderTextColor={colors.faint}
                        maxLength={100}
                        autoComplete="name"
                        style={styles.input}
                      />
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>Mobile number</Text>
                      <TextInput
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
                    </View>
                  </View>

                  <View>
                    <Text style={styles.fieldLabel}>Address line 1</Text>
                    <TextInput
                      value={address.line1}
                      onChangeText={v => changeAddress('line1', v)}
                      placeholder="House / flat no., building, street"
                      placeholderTextColor={colors.faint}
                      maxLength={200}
                      autoComplete="address-line1"
                      style={styles.input}
                    />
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
                        value={address.city}
                        onChangeText={v => changeAddress('city', v)}
                        onFocus={() => setActiveField('city')}
                        placeholder="City / town"
                        placeholderTextColor={colors.faint}
                        maxLength={80}
                        style={styles.input}
                      />
                      {activeField === 'city' && (
                        <Suggestions list={places} onPick={pickPlace}
                          labelOf={p => `${p.area}, ${p.district}, ${p.state} – ${p.pincode}`} />
                      )}
                    </View>
                    <View style={[styles.formCol, styles.dropdownAnchor, activeField === 'district' && styles.dropdownLayer]}>
                      <Text style={styles.fieldLabel}>District</Text>
                      <TextInput
                        value={address.district}
                        onChangeText={v => changeAddress('district', v)}
                        onFocus={() => setActiveField('district')}
                        placeholder="District"
                        placeholderTextColor={colors.faint}
                        maxLength={80}
                        style={styles.input}
                      />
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
                        value={address.state}
                        onChangeText={v => changeAddress('state', v)}
                        onFocus={() => setActiveField('state')}
                        placeholder="State"
                        placeholderTextColor={colors.faint}
                        maxLength={60}
                        style={styles.input}
                      />
                      {activeField === 'state' && (
                        <Suggestions list={stateMatches} labelOf={st => st}
                          onPick={st => { changeAddress('state', st); setActiveField(''); }} />
                      )}
                    </View>
                    <View style={styles.formCol}>
                      <Text style={styles.fieldLabel}>PIN code</Text>
                      <TextInput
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

                  {formError ? <Text style={styles.error}>{formError}</Text> : null}
                </View>
              )}

              {cartLines.length > 0 && (screen === 'cart' || !reviewed) && <BillSummary bill={bill} totalQty={totalQty} />}

              {screen === 'checkout' && cartLines.length > 0 && (
                <>
                  {!reviewed && (
                    <ActionButton large title="Review Order" disabled={!canCheckout || placingOrder} onPress={reviewCheckout} />
                  )}

                  {reviewed && canCheckout && (
                    <View style={[styles.panel, styles.reviewPanel]}>
                      <Text style={styles.sectionTitle}>Order Review ✓</Text>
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
              <Text style={styles.bottomPrice}>{money(subtotal)}</Text>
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.page },

  // header
  header: { backgroundColor: colors.forest800, width: '100%', zIndex: 10, boxShadow: '0 2px 12px rgba(7,47,0,0.25)' },
  headerInner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  logoBadge: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colors.cream,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  logo: { width: 40, height: 40 },
  brandName: { color: '#fff', fontSize: 21, fontWeight: '800', letterSpacing: -0.3, fontFamily: font.family },
  brandSub: { color: colors.mintOnDark, fontSize: 10, fontWeight: '700', letterSpacing: 1.6, fontFamily: font.family },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerCart: {
    flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 24, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)',
  },
  cartIcon: { fontSize: 15 },
  cartCount: {
    minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.pink, paddingHorizontal: 5,
    alignItems: 'center', justifyContent: 'center',
  },
  cartCountText: { color: '#fff', fontSize: 11, fontWeight: '800', fontFamily: font.family },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  logoutText: { color: '#fff', fontSize: 12, fontWeight: '700', fontFamily: font.family },
  white: { color: '#FFFFFF', fontWeight: '700', fontFamily: font.family },

  // hero
  hero: { position: 'relative', width: '100%' },
  heroInner: {
    width: '100%', maxWidth: MAX_W, alignSelf: 'center', paddingHorizontal: 16,
    paddingTop: 34, paddingBottom: 38, alignItems: 'center',
  },
  eyebrow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 14, paddingVertical: 6,
  },
  eyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.lime },
  eyebrowText: { color: colors.mintOnDark, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, fontFamily: font.family },
  heroTitle: {
    color: '#fff', fontSize: 42, fontWeight: '800', letterSpacing: -1, marginTop: 16,
    textAlign: 'center', fontFamily: font.family,
  },
  heroNote: {
    color: 'rgba(255,255,255,0.78)', fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 22,
    textAlign: 'center', maxWidth: 520, fontFamily: font.family,
  },
  searchBox: {
    width: '100%', maxWidth: 640, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#fff', borderRadius: 40, paddingHorizontal: 20, paddingVertical: 4,
    boxShadow: shadow.search,
  },
  searchInput: {
    flex: 1, paddingVertical: 14, color: colors.ink, fontSize: 15, fontFamily: font.family,
    outlineStyle: 'none',
  },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  trustChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
  },
  trustText: { color: colors.mintOnDark, fontSize: 11.5, fontWeight: '700', fontFamily: font.family },

  container: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: 16, gap: 18 },

  // filters
  filterHeading: {
    color: colors.faint, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.5, marginBottom: 8, fontFamily: font.family,
  },
  chipScroll: { gap: 8, paddingRight: 16 },
  filter: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 22, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line,
  },
  filterAlt: { backgroundColor: colors.cream },
  filterActive: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  filterActiveAlt: { backgroundColor: colors.orangeDeep, borderColor: colors.orangeDeep },
  filterText: { color: colors.forest800, fontWeight: '700', fontSize: 12.5, fontFamily: font.family },

  toggle: {
    flexDirection: 'row', backgroundColor: colors.card, borderRadius: 20, padding: 3,
    borderWidth: 1, borderColor: colors.line,
  },
  toggleBtn: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 17 },
  toggleOn: { backgroundColor: colors.forest800 },
  toggleText: { color: colors.forest800, fontWeight: '700', fontSize: 12, fontFamily: font.family },

  sectionTitle: { color: colors.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.4, fontFamily: font.family },
  pageTitle: { color: colors.forest800, fontSize: 32, fontWeight: '800', letterSpacing: -0.6, fontFamily: font.family },

  // products
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' },
  product: {
    justifyContent: 'space-between',
    backgroundColor: colors.card, borderRadius: 22, borderWidth: 1, borderColor: colors.line,
    padding: 10, gap: 12, boxShadow: shadow.card,
  },
  productInCart: { borderColor: colors.green500, boxShadow: shadow.lift },
  listProduct: { flexDirection: 'row', alignItems: 'stretch', justifyContent: 'flex-start' },
  productImage: { borderRadius: 16, height: 128, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  listImage: { width: 96, height: 112 },
  productEmoji: { fontSize: 62 },
  trendSlot: { position: 'absolute', top: 8, right: 8 },
  trend: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10 },
  trendText: { fontSize: 10, fontWeight: '800', fontFamily: font.family },
  todayBadge: {
    position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10,
  },
  todayDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green400 },
  todayText: { color: colors.forest800, fontSize: 9, fontWeight: '800', letterSpacing: 0.8, fontFamily: font.family },
  productInfo: { flex: 1, minWidth: 0, gap: 4, paddingHorizontal: 4, paddingBottom: 4 },
  productBottom: { marginTop: 'auto', paddingTop: 6, gap: 2 },
  categoryLabel: {
    color: colors.green600, backgroundColor: colors.mintSoft, alignSelf: 'flex-start', paddingHorizontal: 8,
    paddingVertical: 3, borderRadius: 10, fontWeight: '800', fontSize: 9.5, letterSpacing: 0.8, fontFamily: font.family,
  },
  productName: { color: colors.ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.2, fontFamily: font.family },
  marketTag: { color: colors.orangeDeep, fontWeight: '700', fontSize: 11.5, fontFamily: font.family },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 4, marginBottom: 4 },
  productPrice: { color: colors.forest800, fontSize: 24, fontWeight: '800', letterSpacing: -0.5, fontFamily: font.family },
  perKg: { color: colors.muted, fontSize: 12, fontWeight: '600', fontFamily: font.family },

  muted: { color: colors.muted, fontSize: 12, lineHeight: 18, fontFamily: font.family },
  strong: { color: colors.ink, fontWeight: '800', fontFamily: font.family },

  // buttons
  action: {
    backgroundColor: colors.forest800, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center',
  },
  actionLarge: { paddingVertical: 16, borderRadius: 14 },
  actionHover: { backgroundColor: colors.forest700 },
  actionSecondary: { backgroundColor: colors.mintSoft, borderWidth: 1, borderColor: colors.green500 },
  actionSecondaryHover: { backgroundColor: colors.mint },
  actionText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13, letterSpacing: 0.4, fontFamily: font.family },
  disabled: { opacity: 0.45 },

  quantity: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.forest800, borderRadius: 12, minHeight: 42,
  },
  qtyButton: { minWidth: 40, paddingHorizontal: 10, paddingVertical: 9, alignItems: 'center' },
  qtyText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  qtyValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', fontFamily: font.family },

  // panels / cart
  panel: {
    backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line,
    padding: 18, gap: 12, boxShadow: shadow.card,
  },
  reviewPanel: { borderColor: colors.green500, backgroundColor: colors.mintSoft },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  divider: { height: 1, backgroundColor: colors.line },
  totalLabel: { color: colors.ink, fontWeight: '800', fontSize: 16, fontFamily: font.family },
  back: { color: colors.forest800, fontWeight: '700', fontFamily: font.family },
  cartRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cartEmojiBox: {
    width: 64, height: 64, borderRadius: 16, backgroundColor: colors.mintSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  cartEmoji: { fontSize: 34 },
  cartName: { color: colors.ink, fontSize: 16, fontWeight: '800', fontFamily: font.family },
  lineTotal: { color: colors.forest800, fontSize: 17, fontWeight: '800', fontFamily: font.family },
  lineFooter: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10,
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12,
  },
  remove: { color: colors.pinkDeep, fontWeight: '700', fontFamily: font.family },

  // steps
  steps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepDot: {
    width: 26, height: 26, borderRadius: 13, backgroundColor: colors.card, borderWidth: 1.5,
    borderColor: colors.line, alignItems: 'center', justifyContent: 'center',
  },
  stepDotOn: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  stepNum: { color: colors.faint, fontSize: 12, fontWeight: '800', fontFamily: font.family },
  stepLabel: { color: colors.faint, fontSize: 12.5, fontWeight: '700', fontFamily: font.family },
  stepLine: { flex: 1, height: 2, borderRadius: 1, backgroundColor: colors.line, minWidth: 14 },

  // form
  formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  formCol: { flex: 1, flexBasis: 220, minWidth: 0 },
  optional: { color: colors.faint, fontWeight: '600' },
  pinHint: { backgroundColor: colors.mintSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  pinHintText: { color: colors.forest700, fontSize: 12, lineHeight: 17, fontWeight: '600', fontFamily: font.family },
  pinStatus: { color: colors.green600, fontSize: 11.5, fontWeight: '600', marginTop: 6, fontFamily: font.family },
  dropdownAnchor: { position: 'relative', alignSelf: 'flex-start' },
  dropdownLayer: { zIndex: 2 },
  suggestBox: {
    position: 'absolute', top: '100%', left: 0, right: 0, maxHeight: 240,
    marginTop: 6, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line,
    boxShadow: shadow.card,
  },
  suggestItem: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  suggestText: { color: colors.ink, fontSize: 13, fontWeight: '600', fontFamily: font.family },
  fieldLabel: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: 6, fontFamily: font.family },
  input: {
    backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
    padding: 13, color: colors.ink, fontSize: 14, fontFamily: font.family, outlineStyle: 'none',
  },
  payment: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.mintSoft, borderRadius: 14,
    borderWidth: 1.5, borderColor: colors.green500, padding: 14,
  },
  radioOn: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.forest800,
    alignItems: 'center', justifyContent: 'center',
  },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.forest800 },
  nudge: { backgroundColor: colors.orangeSoft, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  nudgeText: { color: colors.orangeDeep, fontSize: 12, fontWeight: '700', fontFamily: font.family },
  error: { color: colors.pinkDeep, fontWeight: '600', fontFamily: font.family },

  // floating cart bar
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 12, alignItems: 'center' },
  bottomInner: {
    width: '100%', maxWidth: 720, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 22, paddingHorizontal: 20, paddingVertical: 12, boxShadow: '0 10px 30px rgba(7,47,0,0.35)',
  },
  bottomSmall: { color: colors.mintOnDark, fontSize: 12, fontWeight: '600', fontFamily: font.family },
  bottomPrice: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.4, fontFamily: font.family },
  cartAction: { backgroundColor: colors.cream, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 12 },
  cartActionText: { color: colors.forest800, fontWeight: '800', fontSize: 14, fontFamily: font.family },
});
