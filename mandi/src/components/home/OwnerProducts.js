import React, {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  ScrollView
} from 'react-native';

import { LinearGradient } from 'expo-linear-gradient';
import Skeleton from '../common/Skeleton';
import { useConfirm } from './ui';
import AddCustomProduct from './AddCustomProduct';
import ProductImageEditor from './ProductImageEditor';
import { loadMasterProducts } from '../../services/products';
import { supabase } from '../../lib/supabase';
import { colors, font, fontDisplay, shadow, MAX_W } from '../../theme';


// ============================================
// PRICE UTILITIES
// ============================================

const money = paise =>
  paise == null
    ? '—'
    : `₹${(paise / 100).toFixed(2)}`;

const decimal = value =>
  /^\d+(?:\.\d{1,2})?$/.test(String(value).trim())
    ? Number(value)
    : NaN;

const today = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());


// ============================================
// GOVERNMENT PRICE REFERENCES
// ============================================

function referenceOptions(commodity) {

  const day = today();
  const choices = [];

  function add(id, records, district = false) {

    const row = (records || [])
      .filter(r => {

        const p = r.governmentPrice ?? r.modal;

        return (
          Number.isFinite(p) &&
          p > 0 &&
          r.date &&
          r.date <= day
        );

      })
      .sort((a, b) => b.date.localeCompare(a.date))[0];

    if (!row) return;

    const paise = Math.round(
      (row.governmentPrice ?? row.modal) * 100
    );

    if (
      !Number.isSafeInteger(paise) ||
      paise < 1
    ) return;

    choices.push({

      id,
      paise,
      district,

      date: row.reportedDate || row.date,

      label: district
        ? 'Gurgaon District (reported average)'
        : [
            row.market,
            row.variety,
            row.grade
          ].filter(Boolean).join(' · '),

      priority: district
        ? 2
        : String(row.market).toLowerCase() ===
          'gurgaon apmc'
          ? 0
          : 1

    });

  }

  for (const group of commodity?.marketSeries || []) {

    add(
      'market:' + group.id,
      group.series
    );

  }

  if (commodity?.key) {

    add(
      commodity.key,
      commodity.series,
      true
    );

  }

  return choices.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      a.priority - b.priority ||
      a.id.localeCompare(b.id)
  );

}


// ============================================
// CONVERT DATABASE ROW TO EDITABLE SETTINGS
// ============================================

function toDraft(row) {

  return row
    ? {

        active: row.is_active,

        source: row.price_source,

        referenceId: row.reference_id || '',

        manual:
          row.manual_cost_paise == null
            ? ''
            : (row.manual_cost_paise / 100).toFixed(2),

        type: row.markup_type,

        markup: String(row.markup_value)

      }
    : {

        active: false,
        source: 'government',
        referenceId: '',
        manual: '',
        type: 'percent',
        markup: '0'

      };

}


// ============================================
// OWNER PRODUCT MANAGEMENT
// ============================================

export default function OwnerProducts({

  commodities = [],
  marketUnavailable = false

}) {

  const { width, height } = useWindowDimensions();
  const desktop = width >= 850;
  const panelHeight = Math.max(280, height - 345);
  const PanelScroll = desktop ? ScrollView : View;
  const scrollProps = desktop
    ? {
        showsVerticalScrollIndicator: false,
        showsHorizontalScrollIndicator: false,
        keyboardShouldPersistTaps: 'handled',
        nestedScrollEnabled: true,
        contentContainerStyle: { padding: 3, paddingBottom: 12 },
      }
    : {};

  const [masterProducts, setMasterProducts] = useState([]);
  const [governmentLinks, setGovernmentLinks] = useState([]);
  const [addingProduct, setAddingProduct] = useState(false);

  function applyCatalogue(result) {
    const settings = Object.fromEntries(result.settings.map(row => [row.commodity_key, row]));
    setMasterProducts(result.products);
    setGovernmentLinks(result.links);
    setSaved(settings);
    return settings;
  }

  const [saved, setSaved] = useState({});
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [showAllRefs, setShowAllRefs] = useState(false);
  const [srcOpen, setSrcOpen] = useState(false);
  const topRef = useRef(null);
  const [ask, confirmNode] = useConfirm();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);


  // ==========================================
  // LOAD SAVED PRODUCT SETTINGS
  // ==========================================

  useEffect(() => {

    let alive = true;

    setLoading(true);
    setLoadError('');

    (async () => {

      try {

        const result = await loadMasterProducts();
        if (alive) applyCatalogue(result);
      } catch (e) {

        if (alive) {

          setLoadError(
            e.message ||
            'Unable to load saved product settings.'
          );

        }

      } finally {

        if (alive) setLoading(false);

      }

    })();

    return () => {
      alive = false;
    };

  }, [reload]);


  // ==========================================
  // CREATE UNIQUE PRODUCT LIST
  // ==========================================

  const products = useMemo(() => masterProducts.map(p => ({
    key: p.product_key, commodity: p.product_name, group: p.category,
    hindiName: p.hindi_name, description: p.description,
  })).sort((a, b) => a.commodity.localeCompare(b.commodity)), [masterProducts]);


  const list = products.filter(p =>

    `${p.commodity} ${p.key}`
      .toLowerCase()
      .includes(search.toLowerCase().trim())

  );


  const product = products.find(
    p => p.key === selected
  );


  // ==========================================
  // RESOLVE SELECTED GOVERNMENT PRICE
  // ==========================================

  const linkedKeys = useMemo(() => new Set(governmentLinks
    .filter(link => link.product_key === selected && link.match_status === 'linked')
    .map(link => link.government_key)), [governmentLinks, selected]);
  const refs = useMemo(() => {
    const choices = new Map();
    for (const commodity of commodities) {
      if (linkedKeys.has(commodity.key)) {
        for (const ref of referenceOptions(commodity)) choices.set(ref.id, ref);
      }
    }
    return [...choices.values()].sort((a, b) =>
      b.date.localeCompare(a.date) || a.priority - b.priority || a.id.localeCompare(b.id));
  }, [commodities, linkedKeys]);

  const referenceId =
    draft?.referenceId ||
    refs[0]?.id ||
    '';

  const ref = refs.find(
    r => r.id === referenceId
  );


  // ==========================================
  // CALCULATE PROPOSED SELLING PRICE
  // ==========================================

  const manual = decimal(draft?.manual ?? '');

  const markup = decimal(draft?.markup ?? '');

  const manualPaise = Math.round(manual * 100);

  const base =
    draft?.source === 'government'

      ? (
          !marketUnavailable
            ? ref?.paise ?? null
            : null
        )

      : (
          Number.isSafeInteger(manualPaise) &&
          manualPaise >= 1 &&
          manualPaise <= 10000000

            ? manualPaise
            : null
        );


  const markupValid =

    Number.isFinite(markup) &&
    markup >= 0 &&
    markup <= (
      draft?.type === 'percent'
        ? 1000
        : 100000
    );


  const proposed =

    base != null && markupValid

      ? base + (

          draft.type === 'percent'

            ? Math.round(
                base * Math.round(markup * 100) / 10000
              )

            : Math.round(markup * 100)

        )

      : null;


  const change = (key, value) => {

    setDraft(old => ({
      ...old,
      [key]: value
    }));

  };


  function select(p) {
    setAddingProduct(false);

    setSelected(p.key);
    setDraft(toDraft(saved[p.key]));
    setMessage('');

  }


  // ==========================================
  // SAVE PRODUCT SETTINGS
  // ==========================================

  async function save() {

    if (
      !product ||
      !draft ||
      saving ||
      proposed == null ||
      proposed <= 0
    ) return;

    setSaving(true);
    setMessage('');

    try {

      const payload = {

        commodity_key: product.key,

        product_name:
          product.commodity || product.key,

        is_active: draft.active,

        price_source: draft.source,

        reference_id:

          draft.source === 'government'
            ? referenceId
            : null,

        manual_cost_paise:

          draft.source === 'manual'
            ? manualPaise
            : null,

        markup_type: draft.type,

        markup_value: markup

      };


      const { data, error } = await supabase

        .from('retail_products')

        .upsert(payload, {
          onConflict: 'commodity_key'
        })

        .select('*')
        .single();


      if (error) throw error;


      setSaved(old => ({

        ...old,

        [data.commodity_key]: data

      }));


      setDraft(toDraft(data));

      setMessage(
        'Product settings saved successfully.'
      );


    } catch (e) {

      setMessage(
        e.message || 'Unable to save product.'
      );

    } finally {

      setSaving(false);

    }

  }


  // ==========================================
  // HIDE PRODUCT IMMEDIATELY
  // ==========================================

  async function hide() {

    if (!saved[selected] || saving) return;

    setSaving(true);
    setMessage('');

    try {

      const { data, error } = await supabase

        .from('retail_products')

        .update({
          is_active: false
        })

        .eq('commodity_key', selected)

        .select('*')
        .single();


      if (error) throw error;


      setSaved(old => ({

        ...old,
        [selected]: data

      }));

      setDraft(toDraft(data));

      setMessage(
        'Product visibility updated successfully.'
      );


    } catch (e) {

      setMessage(
        e.message || 'Unable to hide product.'
      );

    } finally {

      setSaving(false);

    }

  }


  // ==========================================
  // REUSABLE SELECTION BUTTON
  // ==========================================

  const chip = (label, active, onPress) => (

    <Pressable

      disabled={saving}
      onPress={onPress}

      style={[
        s.chip,
        active && s.chipActive
      ]}

      accessibilityRole="button"

    >

      <Text style={[
        s.chipText,
        active && s.chipTextActive
      ]}>

        {label}

      </Text>

    </Pressable>

  );


  // ==========================================
  // USER INTERFACE
  // ==========================================

  // On phones the list and the editor are separate screens, so the owner
  // never has to scroll past one to reach the other.
  useEffect(() => {
    setSrcOpen(false);
    setShowAllRefs(false);
    if (!desktop) topRef.current?.scrollIntoView?.({ block: 'start' });
  }, [selected, desktop]);

  async function goBack() {
    const isDirty =
      !!draft && !!selected &&
      JSON.stringify(draft) !== JSON.stringify(toDraft(saved[selected]));
    if (isDirty) {
      const ok = await ask({
        title: 'Discard your changes?',
        message: 'You have unsaved changes for this product.',
        confirmText: 'Discard',
        cancelText: 'Keep editing',
        danger: true
      });
      if (!ok) return;
    }
    setSelected(null);
    setDraft(null);
    setMessage('');
  }

  const savedRows = Object.values(saved);
  const liveCount = savedRows.filter(r => r.is_active).length;
  const hiddenCount = savedRows.length - liveCount;
  const newCount = Math.max(0, products.length - savedRows.length);

  const statusOf = p =>
    saved[p.key]?.is_active ? 'live' : saved[p.key] ? 'hidden' : 'new';

  const shown = list.filter(p => filter === 'all' || statusOf(p) === filter);

  const markupText = row =>
    row
      ? row.markup_type === 'percent'
        ? `+${Number(row.markup_value)}%`
        : `+₹${Number(row.markup_value)}/kg`
      : '';

  const isNew = !!selected && !saved[selected];
  const dirty =
    !!draft &&
    !!selected &&
    JSON.stringify(draft) !== JSON.stringify(toDraft(saved[selected]));
  const canSave = !saving && proposed != null && proposed > 0;
  const markupAmount = proposed != null && base != null ? proposed - base : null;
  const markupPct =
    markupAmount != null && base > 0 ? (markupAmount / base) * 100 : null;
  const messageGood = /success/i.test(message);
  const visibleRefs = desktop
    ? (showAllRefs
        ? refs
        : refs.filter((r, i) => i < 4 || r.id === referenceId))
    : (srcOpen
        ? refs
        : refs.filter(r => r.id === referenceId).slice(0, 1));
  const editing = !!draft && !!product;
  const showList = desktop || (!editing && !addingProduct);
  const showEditor = desktop || editing || addingProduct;

  const seg = (options, value, onChange) => (
    <View style={s.seg}>
      {options.map(([key, label]) => {
        const on = value === key;
        return (
          <Pressable
            key={String(key)}
            disabled={saving}
            onPress={() => onChange(key)}
            accessibilityRole="button"
            style={({ hovered }) => [
              s.segBtn,
              on && s.segOn,
              hovered && !on && { backgroundColor: colors.mintSoft }
            ]}
          >
            <Text style={[s.segTxt, on && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  const radioCard = (on, title, desc, onPress, badge) => (
    <Pressable
      disabled={saving}
      onPress={onPress}
      accessibilityRole="button"
      style={({ hovered }) => [
        s.radioCard,
        on && s.radioCardOn,
        hovered && !on && { backgroundColor: colors.cream }
      ]}
    >
      <View style={[s.radio, on && s.radioOn]}>
        {on && <View style={s.radioDot} />}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={s.radioTop}>
          <Text style={s.radioTitle} numberOfLines={2}>{title}</Text>
          {!!badge && (
            <View style={s.badge}>
              <Text style={s.badgeTxt}>{badge}</Text>
            </View>
          )}
        </View>
        {!!desc && <Text style={s.note}>{desc}</Text>}
      </View>
    </Pressable>
  );

  const statCell = (n, label, tone) => (
    <View style={s.statCell}>
      <View style={[s.statDot, { backgroundColor: tone }]} />
      <Text style={s.statN}>{n}</Text>
      <Text style={s.statL}>{label}</Text>
    </View>
  );

  const FILTERS = [
    ['all', 'All', products.length],
    ['live', 'Live', liveCount],
    ['hidden', 'Hidden', hiddenCount],
    ['new', 'Not set', newCount]
  ];

  const selStatus = product ? statusOf(product) : 'new';

  return (

    <View ref={topRef} style={s.outer}>

      {loading ? (

        <Skeleton type="orders" />

      ) : loadError ? (

        <View style={s.errorCard}>
          <Text accessibilityRole="alert" style={s.errorTxt}>{loadError}</Text>
          {chip('Try again', false, () => setReload(v => v + 1))}
        </View>

      ) : (

        <>

          {desktop && (<View style={s.stats}>
            {statCell(liveCount, 'Live in store', colors.green500)}
            {statCell(hiddenCount, 'Hidden', colors.orange)}
            {statCell(newCount, 'Not set up yet', colors.faint)}
            {statCell(products.length, 'Total products', colors.lime)}
          </View>)}

          <View style={[
            s.row,
            desktop
              ? { height: Math.max(460, panelHeight), alignItems: 'stretch' }
              : { flexDirection: 'column' }
          ]}>


            {/* ---------------- PRODUCT LIST ---------------- */}

            {showList && (<View style={[s.card, desktop ? s.leftColumn : s.mobileColumn]}>

              <View style={s.listHead}>
                <Pressable disabled={saving} onPress={() => { setAddingProduct(true); setMessage(''); }} style={s.save}>
                  <Text style={s.saveText}>+ Add Product</Text>
                </Pressable>

                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="🔍  Search products"
                  placeholderTextColor={colors.faint}
                  style={s.search}
                />

                <View style={s.filterRow}>
                  {FILTERS.map(([key, label, n]) => {
                    const on = filter === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => setFilter(key)}
                        style={[s.fChip, on && s.fChipOn]}
                      >
                        <Text style={[s.fTxt, on && { color: '#fff' }]}>
                          {label}
                          <Text style={{ opacity: 0.7 }}>{'  '}{n}</Text>
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

              </View>

              <PanelScroll
                {...scrollProps}
                style={desktop ? { flex: 1, minHeight: 0 } : undefined}
              >

                {!shown.length && (
                  <View style={s.noMatch}>
                    <Text style={s.note}>No products match.</Text>
                  </View>
                )}

                {shown.map(p => {
                  const st = statusOf(p);
                  const on = p.key === selected;
                  const row = saved[p.key];
                  const name = p.commodity || p.key;
                  return (
                    <Pressable
                      key={p.key}
                      disabled={saving}
                      onPress={() => select(p)}
                      accessibilityRole="button"
                      style={({ hovered }) => [
                        s.pRow,
                        on && s.pRowOn,
                        hovered && !on && { backgroundColor: colors.cream }
                      ]}
                    >
                      {on && <View style={s.pAccent} />}
                      <View style={[
                        s.avatar,
                        {
                          backgroundColor:
                            st === 'live' ? colors.mint
                              : st === 'hidden' ? colors.orangeSoft
                                : colors.line
                        }
                      ]}>
                        <Text style={[
                          s.avatarTxt,
                          {
                            color:
                              st === 'live' ? colors.green600
                                : st === 'hidden' ? colors.orangeDeep
                                  : colors.muted
                          }
                        ]}>
                          {String(name).trim().charAt(0).toUpperCase()}
                        </Text>
                      </View>

                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text style={s.pName} numberOfLines={1}>{name}</Text>
                        <Text style={s.pSub} numberOfLines={1}>
                          {st === 'live'
                            ? `Live · ${row.price_source === 'government' ? 'Auto' : 'Manual'} · ${markupText(row)}`
                            : st === 'hidden'
                              ? 'Hidden from store'
                              : 'Not configured'}
                        </Text>
                      </View>

                      {st === 'live' && <View style={s.liveDot} />}
                    </Pressable>
                  );
                })}

              </PanelScroll>

            </View>)}


            {/* ---------------- PRODUCT EDITOR ---------------- */}

            {showEditor && (<View style={[s.card, desktop ? s.rightColumn : [s.mobileColumn, { overflow: 'visible' }]]}>

              {addingProduct ? (
                <ScrollView keyboardShouldPersistTaps="handled">
                  <AddCustomProduct onClose={() => setAddingProduct(false)} onCreated={async (key, alreadyExists, uploadWarning) => {
                    const settings = applyCatalogue(await loadMasterProducts());
                    setSearch('');
                    setSelected(key);
                    setDraft(toDraft(settings[key]));
                    setAddingProduct(false);
                    setMessage(uploadWarning || (alreadyExists ? 'This product already exists. Opened existing settings.' : 'Product created. Configure pricing and visibility.'));
                  }} />
                </ScrollView>
              ) : !draft || !product ? (

                <View style={s.emptyEditor}>
                  <Text style={{ fontSize: 40 }}>🌿</Text>
                  <Text style={s.emptyTitle}>Choose a product</Text>
                  <Text style={[s.note, { textAlign: 'center', maxWidth: 320 }]}>
                    Pick any product on the left to set its price source,
                    markup and store visibility.
                  </Text>
                </View>

              ) : (

                <>

                  {!desktop && (
                    <Pressable onPress={goBack} accessibilityRole="button" style={s.back}>
                      <Text style={s.backTxt}>‹  All products</Text>
                    </Pressable>
                  )}

                  <View style={s.editHead}>
                    <View style={[
                      s.avatar,
                      s.avatarLg,
                      { backgroundColor: selStatus === 'live' ? colors.mint : colors.orangeSoft }
                    ]}>
                      <Text style={[s.avatarTxt, { fontSize: 20, color: selStatus === 'live' ? colors.green600 : colors.orangeDeep }]}>
                        {String(product.commodity || product.key).trim().charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 140 }}>
                      <Text style={s.editTitle} numberOfLines={1}>
                        {product.commodity || product.key}
                      </Text>
                      <Text style={s.note}>
                        {isNew ? 'New product — not saved yet' : selStatus === 'live' ? 'Currently live in your store' : 'Currently hidden from your store'}
                      </Text>
                    </View>
                    {seg(
                      [[true, 'Show'], [false, 'Hide']],
                      draft.active,
                      v => change('active', v)
                    )}
                  </View>

                  <PanelScroll
                    key={selected || 'empty'}
                    {...scrollProps}
                    style={desktop ? { flex: 1, minHeight: 0 } : undefined}
                  >
                    <View style={s.editBody}>
                      <ProductImageEditor
                        key={selected}
                        productKey={selected}
                        configured={Boolean(saved[selected])}
                        imagePath={saved[selected]?.image_path}
                        onUpdated={row => setSaved(previous => ({
                          ...previous,
                          [row.commodity_key]: { ...previous[row.commodity_key], image_path: row.image_path },
                        }))}
                      />

                      {/* 1 · BASE PRICE */}

                      <View style={s.section}>
                        <Text style={s.step}>1 · BASE PRICE</Text>

                        {!linkedKeys.size && <Text style={s.note}>Government pricing is not available for this product. Use manual pricing.</Text>}
                        {(linkedKeys.size > 0 || draft.source === 'government') && radioCard(
                          draft.source === 'government',
                          'Government mandi price',
                          'Follows the latest reported modal price and updates on its own.',
                          () => change('source', 'government')
                        )}
                        {radioCard(
                          draft.source === 'manual',
                          'Manual cost price',
                          'You set the cost. Mandi updates won’t change it.',
                          () => change('source', 'manual')
                        )}

                        {draft.source === 'government' ? (

                          <View style={{ gap: 8, marginTop: 4 }}>

                            {marketUnavailable && (
                              <View style={s.warn}>
                                <Text style={s.warnTxt}>
                                  Government data is currently unavailable.
                                  Automatic prices can’t be saved until it refreshes.
                                </Text>
                              </View>
                            )}

                            <Text style={s.subLabel}>Price source</Text>

                            {visibleRefs.map((r, i) =>
                              radioCard(
                                r.id === referenceId,
                                r.label || r.id,
                                `${money(r.paise)}/kg · Reported ${r.date}`,
                                () => change('referenceId', r.id),
                                i === 0 ? 'Recommended' : null
                              )
                            )}

                            {!desktop && refs.length > 1 && (
                              <Pressable onPress={() => setSrcOpen(v => !v)}>
                                <Text style={s.link}>
                                  {srcOpen ? 'Show only selected' : `Change source (${refs.length} available)`}
                                </Text>
                              </Pressable>
                            )}

                            {desktop && refs.length > 4 && (
                              <Pressable onPress={() => setShowAllRefs(v => !v)}>
                                <Text style={s.link}>
                                  {showAllRefs ? 'Show fewer sources' : `Show all ${refs.length} sources`}
                                </Text>
                              </Pressable>
                            )}

                            {!ref && (
                              <Text style={s.note}>
                                No price available for this reference. Pick
                                another source or use a manual cost.
                              </Text>
                            )}

                          </View>

                        ) : (

                          <View style={{ gap: 6, marginTop: 4 }}>
                            <Text style={s.subLabel}>Manual cost</Text>
                            <View style={s.field}>
                              <Text style={s.adorn}>₹</Text>
                              <TextInput
                                style={s.fieldInput}
                                keyboardType="decimal-pad"
                                editable={!saving}
                                value={draft.manual}
                                onChangeText={v => change('manual', v)}
                                placeholder="25.00"
                                placeholderTextColor={colors.faint}
                              />
                              <Text style={s.adorn}>per kg</Text>
                            </View>
                          </View>

                        )}
                      </View>

                      {/* 2 · MARKUP */}

                      <View style={s.section}>
                        <Text style={s.step}>2 · YOUR MARKUP</Text>

                        {seg(
                          [['percent', 'Percentage  %'], ['amount', 'Fixed  ₹/kg']],
                          draft.type,
                          v => change('type', v)
                        )}

                        <View style={s.field}>
                          {draft.type === 'amount' && <Text style={s.adorn}>₹</Text>}
                          <TextInput
                            style={s.fieldInput}
                            keyboardType="decimal-pad"
                            editable={!saving}
                            value={draft.markup}
                            onChangeText={v => change('markup', v)}
                            placeholder="Enter markup"
                            placeholderTextColor={colors.faint}
                          />
                          <Text style={s.adorn}>{draft.type === 'percent' ? '%' : 'per kg'}</Text>
                        </View>
                      </View>

                      {/* 3 · PRICE SUMMARY */}

                      <View style={s.section}>
                        <Text style={s.step}>3 · SELLING PRICE</Text>

                        <View style={s.summary}>
                          <LinearGradient
                            colors={[colors.forest950, colors.forest800, colors.forest900]}
                            style={StyleSheet.absoluteFill}
                          />
                          <View style={s.sumRow}>
                            <View style={s.sumCol}>
                              <Text style={s.sumLabel}>BASE</Text>
                              <Text style={s.sumVal}>{money(base)}</Text>
                            </View>
                            <Text style={s.sumOp}>+</Text>
                            <View style={s.sumCol}>
                              <Text style={s.sumLabel}>MARKUP</Text>
                              <Text style={s.sumVal}>{money(markupAmount)}</Text>
                            </View>
                            {desktop && <Text style={s.sumOp}>=</Text>}
                            <View style={[s.sumCol, desktop ? { flex: 1.3 } : { flexBasis: '100%', paddingTop: 6 }]}>
                              <Text style={[s.sumLabel, { color: colors.mintOnDark }]}>YOU SELL AT</Text>
                              <Text style={s.sumBig}>
                                {money(proposed)}
                                <Text style={s.sumUnit}> /kg</Text>
                              </Text>
                            </View>
                          </View>
                          {markupPct != null && (
                            <Text style={s.sumFoot}>
                              {markupPct.toFixed(1)}% above base price
                            </Text>
                          )}
                        </View>

                        <Text style={s.note}>
                          {draft.source === 'government'
                            ? 'The selling price moves when the government reference is updated — only your markup rule is saved.'
                            : 'Government updates do not affect this manual base price.'}
                        </Text>
                      </View>

                      {!!message && (
                        <View
                          accessibilityRole="alert"
                          style={[s.banner, messageGood ? s.bannerOk : s.bannerBad]}
                        >
                          <Text style={[s.bannerTxt, { color: messageGood ? colors.green600 : colors.pinkDeep }]}>
                            {messageGood ? '✓  ' : '⚠  '}{message}
                          </Text>
                        </View>
                      )}

                    </View>
                  </PanelScroll>

                  {/* SAVE BAR */}

                  <View style={[s.saveBar, !desktop && s.saveBarSticky]}>
                    <View style={s.saveState}>
                      <View style={[s.stateDot, { backgroundColor: dirty ? colors.orange : colors.green500 }]} />
                      <Text style={s.stateTxt}>
                        {saving ? 'Saving…' : dirty ? 'Unsaved changes' : isNew ? 'Not saved yet' : 'All changes saved'}
                      </Text>
                    </View>

                    <View style={s.saveActions}>
                      {saved[selected]?.is_active && (
                        <Pressable
                          disabled={saving}
                          onPress={hide}
                          accessibilityRole="button"
                          style={({ hovered }) => [s.ghostBtn, hovered && { opacity: 0.85 }]}
                        >
                          <Text style={s.ghostTxt}>Hide now</Text>
                        </Pressable>
                      )}
                      <Pressable
                        accessibilityRole="button"
                        disabled={!canSave}
                        onPress={save}
                        style={({ hovered }) => [
                          s.save,
                          hovered && canSave && { opacity: 0.92 },
                          !canSave && { opacity: 0.45 }
                        ]}
                      >
                        <Text style={s.saveText}>
                          {saving ? 'Saving…' : 'Save changes'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                </>

              )}

            </View>)}

          </View>

        </>

      )}

      {confirmNode}

    </View>

  );

}


// ============================================
// STYLES
// ============================================

const s = StyleSheet.create({

  outer: { width: '100%', maxWidth: MAX_W, alignSelf: 'center', padding: 12, gap: 14 },

  note: { fontFamily: font.family, fontSize: 13, color: colors.muted, lineHeight: 19 },

  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  statCell: {
    flexGrow: 1, flexBasis: 150, backgroundColor: colors.card, borderRadius: 18, borderWidth: 1,
    borderColor: colors.line, paddingVertical: 12, paddingHorizontal: 16, gap: 10, boxShadow: shadow.card,
    flexDirection: 'row', alignItems: 'center'
  },
  statDot: { width: 8, height: 8, borderRadius: 4 },
  statN: { fontFamily: fontDisplay.family, fontSize: 26, fontWeight: '600', color: colors.forest800 },
  statL: { fontFamily: font.family, fontSize: 12, color: colors.muted, fontWeight: '600' },

  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  leftColumn: { flex: 1, minWidth: 0, minHeight: 0 },
  rightColumn: { flex: 1.6, minWidth: 0, minHeight: 0 },
  mobileColumn: { width: '100%' },

  card: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 24,
    overflow: 'hidden', boxShadow: shadow.card
  },

  /* list */
  listHead: { padding: 16, paddingBottom: 12, gap: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  search: {
    backgroundColor: colors.cream, borderColor: colors.line, borderWidth: 1, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: colors.ink, fontFamily: font.family,
    outlineStyle: 'none'
  },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.cream,
    borderWidth: 1, borderColor: colors.line
  },
  fChipOn: { backgroundColor: colors.forest800, borderColor: colors.forest800 },
  fTxt: { fontSize: 12, fontWeight: '700', color: colors.forest800, fontFamily: font.family },
  noMatch: { padding: 24, alignItems: 'center' },

  pRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: '#F4F0DF'
  },
  pRowOn: { backgroundColor: colors.mintSoft },
  pAccent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: colors.green500 },
  avatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarLg: { width: 48, height: 48, borderRadius: 15 },
  avatarTxt: { fontFamily: font.family, fontWeight: '800', fontSize: 15 },
  pName: { fontFamily: font.family, fontSize: 14.5, fontWeight: '700', color: colors.ink },
  pSub: { fontFamily: font.family, fontSize: 12, color: colors.muted },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green500 },

  /* editor */
  emptyEditor: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 40, minHeight: 280 },
  emptyTitle: { fontFamily: fontDisplay.family, fontSize: 22, fontWeight: '600', color: colors.forest800 },
  editHead: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 14, padding: 18,
    borderBottomWidth: 1, borderBottomColor: colors.line
  },
  editTitle: { fontFamily: fontDisplay.family, fontSize: 24, fontWeight: '600', color: colors.forest800, letterSpacing: -0.4 },
  editBody: { padding: 18, gap: 26 },
  section: { gap: 10 },
  step: { fontFamily: font.family, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, color: colors.green600 },
  subLabel: { fontFamily: font.family, fontSize: 12.5, fontWeight: '700', color: colors.muted },
  link: { fontFamily: font.family, fontSize: 13, fontWeight: '700', color: colors.green600, paddingVertical: 4 },

  seg: { flexDirection: 'row', backgroundColor: colors.cream, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: colors.line, alignSelf: 'flex-start' },
  segBtn: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 10 },
  segOn: { backgroundColor: colors.forest800, boxShadow: '0 4px 10px rgba(12,76,0,0.25)' },
  segTxt: { fontFamily: font.family, fontSize: 13, fontWeight: '700', color: colors.forest800 },

  radioCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 16,
    borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card
  },
  radioCardOn: { borderColor: colors.green500, backgroundColor: colors.mintSoft },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  radioOn: { borderColor: colors.green500 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.green500 },
  radioTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  radioTitle: { fontFamily: font.family, fontSize: 14.5, fontWeight: '800', color: colors.ink, flexShrink: 1 },
  badge: { backgroundColor: colors.forest800, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeTxt: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5, fontFamily: font.family },

  field: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.cream, borderRadius: 14,
    borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, maxWidth: 360
  },
  fieldInput: { flex: 1, paddingVertical: 14, fontSize: 18, fontWeight: '700', color: colors.ink, fontFamily: font.family, outlineStyle: 'none', minWidth: 0 },
  adorn: { fontFamily: font.family, fontSize: 14, fontWeight: '700', color: colors.muted },

  warn: { backgroundColor: colors.orangeSoft, borderRadius: 12, padding: 12 },
  warnTxt: { color: '#8A4B00', fontSize: 13, fontWeight: '600', fontFamily: font.family, lineHeight: 19 },

  summary: { borderRadius: 20, padding: 20, gap: 12, overflow: 'hidden', boxShadow: '0 14px 30px rgba(12,76,0,0.25)' },
  sumRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  sumCol: { flex: 1, minWidth: 80, gap: 4 },
  sumLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, fontFamily: font.family },
  sumVal: { color: '#fff', fontSize: 20, fontWeight: '600', fontFamily: fontDisplay.family },
  sumOp: { color: 'rgba(255,255,255,0.45)', fontSize: 20, fontWeight: '300' },
  sumBig: { color: '#fff', fontSize: 32, fontWeight: '600', fontFamily: fontDisplay.family, letterSpacing: -0.6 },
  sumUnit: { fontSize: 14, fontWeight: '500', color: 'rgba(255,255,255,0.7)' },
  sumFoot: { color: colors.mintOnDark, fontSize: 12.5, fontWeight: '700', fontFamily: font.family },

  banner: { borderRadius: 14, padding: 12, paddingHorizontal: 16 },
  bannerOk: { backgroundColor: colors.mintSoft },
  bannerBad: { backgroundColor: colors.pinkSoft },
  bannerTxt: { fontSize: 13.5, fontWeight: '700', fontFamily: font.family },

  saveBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12,
    padding: 14, paddingHorizontal: 18, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.cream
  },
  saveBarSticky: {
    position: 'sticky', bottom: 0, zIndex: 20, borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
    boxShadow: '0 -8px 20px rgba(12,76,0,0.10)'
  },
  back: { paddingHorizontal: 18, paddingTop: 14 },
  backTxt: { fontFamily: font.family, fontSize: 14, fontWeight: '800', color: colors.green600 },
  saveState: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stateDot: { width: 8, height: 8, borderRadius: 4 },
  stateTxt: { fontFamily: font.family, fontSize: 13, fontWeight: '700', color: colors.muted },
  saveActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  save: { paddingHorizontal: 24, paddingVertical: 13, borderRadius: 14, backgroundColor: colors.forest800, alignItems: 'center', boxShadow: '0 6px 14px rgba(12,76,0,0.28)' },
  saveText: { color: '#fff', fontFamily: font.family, fontWeight: '800', fontSize: 14 },
  ghostBtn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: colors.pinkSoft },
  ghostTxt: { color: colors.pinkDeep, fontFamily: font.family, fontWeight: '800', fontSize: 13.5 },

  errorCard: { backgroundColor: colors.pinkSoft, borderRadius: 18, padding: 18, gap: 12 },
  errorTxt: { color: colors.pinkDeep, fontWeight: '700', fontFamily: font.family },

  /* used by the shared chip() helper */
  chip: { padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.line, alignSelf: 'flex-start', backgroundColor: colors.card },
  chipActive: { borderColor: colors.forest800, backgroundColor: colors.forest800 },
  chipText: { color: colors.ink, fontFamily: font.family, fontWeight: '600' },
  chipTextActive: { color: '#fff' }

});
