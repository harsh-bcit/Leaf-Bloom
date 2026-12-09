import React, {
  useEffect,
  useMemo,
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

import { supabase } from '../../lib/supabase';
import { colors, font, MAX_W } from '../../theme';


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

  const [saved, setSaved] = useState({});
  const [selected, setSelected] = useState(null);
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState('');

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

        const { data, error } = await supabase
          .from('retail_products')
          .select('*');

        if (error) throw error;

        if (alive) {

          setSaved(
            Object.fromEntries(
              (data || []).map(r => [
                r.commodity_key,
                r
              ])
            )
          );

        }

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

  const products = useMemo(() => {

    const map = new Map(
      commodities.map(c => [c.key, c])
    );

    for (const r of Object.values(saved)) {

      if (!map.has(r.commodity_key)) {

        map.set(r.commodity_key, {

          key: r.commodity_key,
          commodity: r.product_name

        });

      }

    }

    return [...map.values()].sort(
      (a, b) =>
        String(a.commodity).localeCompare(
          String(b.commodity)
        )
    );

  }, [commodities, saved]);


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

  const refs = useMemo(
    () => referenceOptions(product),
    [product]
  );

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

  return (

    <View style={s.outer}>

      <Text style={s.title}>
        Products &amp; Pricing
      </Text>

      <Text style={s.note}>
        Select what you grow, choose a base price and set
        your retail markup. Saved rules will be used by
        the new storefront after integration.
      </Text>


      {loading ? (

        <Text style={s.note}>
          Loading product settings…
        </Text>

      ) : loadError ? (

        <View style={s.panel}>

          <Text
            accessibilityRole="alert"
            style={s.note}
          >
            {loadError}
          </Text>

          {chip(
            'Retry',
            false,
            () => setReload(v => v + 1)
          )}

        </View>

      ) : (

        <>

          <View style={[

            s.row,

            desktop ? { height: panelHeight, alignItems: 'stretch' } : { flexDirection: 'column' }

          ]}>


            {/* PRODUCT LIST */}

            <PanelScroll
              {...scrollProps}
              style={desktop ? s.leftColumn : s.mobileColumn}
            >
              <View style={s.panel}>

              <Text style={s.heading}>
                Products
              </Text>

              <Text style={s.note}>

                {
                  Object.values(saved)
                    .filter(r => r.is_active)
                    .length
                }

                {' enabled · '}

                {products.length} products

              </Text>


              <TextInput

                value={search}
                onChangeText={setSearch}
                placeholder="Search products"
                style={s.input}

              />


                {!list.length && (

                  <Text style={s.note}>
                    No matching products.
                  </Text>

                )}


                {list.map(p => (

                  <Pressable

                    key={p.key}
                    disabled={saving}
                    onPress={() => select(p)}

                    style={[
                      s.product,
                      p.key === selected && s.selected
                    ]}

                    accessibilityRole="button"

                  >

                    <Text style={s.label}>
                      {p.commodity || p.key}
                    </Text>

                    <Text style={s.note}>

                      {saved[p.key]?.is_active

                        ? 'Enabled'

                        : saved[p.key]

                          ? 'Hidden'

                          : 'Not configured'

                      }

                    </Text>

                  </Pressable>

                ))}
              </View>

            </PanelScroll>


            {/* PRODUCT CONFIGURATION */}

            <PanelScroll
              key={selected || 'empty'}
              {...scrollProps}
              style={desktop ? s.rightColumn : s.mobileColumn}
            >
              <View style={s.panel}>

                {!draft || !product ? (

                  <Text style={s.note}>
                    Select a product to configure its
                    price and visibility.
                  </Text>

                ) : (

                  <>

                    <Text style={s.heading}>
                      {product.commodity || product.key}
                    </Text>


                    {/* VISIBILITY */}

                    <Text style={s.label}>
                      Store visibility
                    </Text>

                    <View style={s.chips}>

                      {chip(

                        'Show',

                        draft.active,

                        () => change('active', true)

                      )}

                      {chip(

                        'Hide',

                        !draft.active,

                        () => change('active', false)

                      )}

                    </View>


                    {/* BASE PRICE SOURCE */}

                    <Text style={s.label}>
                      Base price source
                    </Text>

                    <View style={s.chips}>

                      {chip(

                        'Automatic government price',

                        draft.source === 'government',

                        () => change(
                          'source',
                          'government'
                        )

                      )}

                      {chip(

                        'Manual cost price',

                        draft.source === 'manual',

                        () => change(
                          'source',
                          'manual'
                        )

                      )}

                    </View>


                    {/* GOVERNMENT PRICE OPTIONS */}

                    {draft.source === 'government' ? (

                      <>

                        <Text style={s.note}>
                          Uses the latest reported modal price
                          of the selected source. A recommended
                          source is chosen by newest report date,
                          then Gurgaon APMC on a tie.
                          Once saved, the source stays fixed.
                        </Text>


                        {marketUnavailable && (

                          <Text style={s.note}>
                            Government data is currently
                            unavailable. Automatic prices cannot
                            be saved until it is refreshed.
                          </Text>

                        )}


                        {!!refs.length && chip(

                          'Use recommended source',

                          false,

                          () => change(
                            'referenceId',
                            refs[0].id
                          )

                        )}


                        {refs.map(r => (

                          <Pressable

                            key={r.id}
                            disabled={saving}

                            onPress={() => change(
                              'referenceId',
                              r.id
                            )}

                            style={[

                              s.product,

                              r.id === referenceId &&
                              s.selected

                            ]}

                          >

                            <Text style={s.label}>
                              {r.label || r.id}
                            </Text>

                            <Text style={s.note}>

                              {money(r.paise)}/kg

                              {' · Reported '}

                              {r.date}

                            </Text>

                          </Pressable>

                        ))}


                        {!ref && (

                          <Text style={s.note}>
                            No price available for this reference.
                            Select another source or use a
                            manual cost.
                          </Text>

                        )}

                      </>

                    ) : (

                      <>

                        <Text style={s.label}>
                          Manual cost (₹/kg)
                        </Text>

                        <TextInput

                          style={s.input}

                          keyboardType="decimal-pad"

                          editable={!saving}

                          value={draft.manual}

                          onChangeText={v => change(
                            'manual',
                            v
                          )}

                          placeholder="e.g. 25.00"

                        />

                      </>

                    )}


                    {/* MARKUP TYPE */}

                    <Text style={s.label}>
                      Markup method
                    </Text>

                    <View style={s.chips}>

                      {chip(

                        'Percentage (%)',

                        draft.type === 'percent',

                        () => change('type', 'percent')

                      )}

                      {chip(

                        'Fixed amount (₹/kg)',

                        draft.type === 'amount',

                        () => change('type', 'amount')

                      )}

                    </View>


                    <TextInput

                      style={s.input}

                      keyboardType="decimal-pad"

                      editable={!saving}

                      value={draft.markup}

                      onChangeText={v => change(
                        'markup',
                        v
                      )}

                      placeholder="Enter markup"

                    />


                    {/* SELLING PRICE PREVIEW */}

                    <View style={s.preview}>

                      <Text style={s.note}>
                        Base price: {money(base)}/kg
                      </Text>

                      <Text style={s.note}>

                        Markup: {

                          money(
                            proposed == null
                              ? null
                              : proposed - base
                          )

                        }/kg

                      </Text>

                      <Text style={s.heading}>
                        Proposed retail price:
                        {' '}{money(proposed)}/kg
                      </Text>

                    </View>


                    <Text style={s.note}>

                      {draft.source === 'government'

                        ? 'Price changes when the selected reference is updated. The saved rule is not a fixed selling price.'

                        : 'Government updates do not affect this manual base price.'

                      }

                    </Text>


                    {/* SAVE BUTTON */}

                    <Pressable

                      accessibilityRole="button"

                      disabled={
                        saving ||
                        proposed == null ||
                        proposed <= 0
                      }

                      onPress={save}

                      style={[

                        s.save,

                        (
                          saving ||
                          proposed == null ||
                          proposed <= 0
                        ) && {
                          opacity: 0.45
                        }

                      ]}

                    >

                      <Text style={s.saveText}>

                        {saving

                          ? 'Saving…'

                          : 'Save product settings'

                        }

                      </Text>

                    </Pressable>


                    {saved[selected]?.is_active && chip(

                      'Hide saved product now',

                      false,

                      hide

                    )}


                    {!!message && (

                      <Text

                        accessibilityRole="alert"

                        style={s.note}

                      >

                        {message}

                      </Text>

                    )}

                  </>

                )}

              </View>
            </PanelScroll>

          </View>

        </>

      )}

    </View>

  );

}


// ============================================
// STYLES
// ============================================

const s = StyleSheet.create({

  leftColumn: { flex: 1, minWidth: 0, minHeight: 0 },
  rightColumn: { flex: 1.5, minWidth: 0, minHeight: 0 },
  mobileColumn: { width: '100%' },

  outer: {

    width: '100%',
    maxWidth: MAX_W,
    alignSelf: 'center',
    padding: 12,
    gap: 12

  },

  title: {

    fontFamily: font.family,
    fontSize: 24,
    fontWeight: '800',
    color: colors.forest800

  },

  heading: {

    fontFamily: font.family,
    fontSize: 18,
    fontWeight: '800',
    color: colors.forest800

  },

  label: {

    fontFamily: font.family,
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink

  },

  note: {

    fontFamily: font.family,
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19

  },

  row: {

    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14

  },

  panel: {

    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    width: '100%',
    flexShrink: 0

  },

  input: {

    backgroundColor: colors.cream,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    color: colors.ink,
    fontFamily: font.family

  },

  product: {

    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    borderRadius: 10,
    gap: 3

  },

  selected: {

    borderColor: colors.green600,
    backgroundColor: colors.mintSoft

  },

  chips: {

    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8

  },

  chip: {

    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    alignSelf: 'flex-start'

  },

  chipActive: {

    borderColor: colors.forest800,
    backgroundColor: colors.forest800

  },

  chipText: {

    color: colors.ink,
    fontFamily: font.family,
    fontWeight: '600'

  },

  chipTextActive: {

    color: '#fff'

  },

  preview: {

    backgroundColor: colors.mintSoft,
    borderRadius: 12,
    padding: 14,
    gap: 6

  },

  save: {

    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.forest800,
    alignItems: 'center'

  },

  saveText: {

    color: '#fff',
    fontFamily: font.family,
    fontWeight: '800'

  }

});
