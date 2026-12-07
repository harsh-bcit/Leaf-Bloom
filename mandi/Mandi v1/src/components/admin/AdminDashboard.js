import HistoryAudit from '../common/HistoryAudit';
import Skeleton, { Reveal } from '../common/Skeleton';
import React, { useEffect, useState } from 'react';

import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';

import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const PAGE_SIZE = 50;

const TABLES = [
  {
    label: 'Registered Users',
    table: 'users',
    order: 'created_at',
    tie: 'id',
  },
  {
    label: 'Historical Records',
    table: 'admin_historical_records',
    order: 'price_date',
    tie: 'record_type',
  },
  {
    label: 'Live Records',
    table: 'admin_live_records',
    order: 'price_date',
    tie: 'id',
  },
  {
    label: 'Commodity Catalog',
    table: 'commodity_catalog',
    order: 'commodity_key',
  },
  {
    label: 'Pricing Settings',
    table: 'pricing_settings',
    order: 'id',
  },
  {
    label: 'Sync Logs',
    table: 'mandi_sync_logs',
    order: 'started_at',
    tie: 'id',
  },
  {
    label: 'User Roles',
    table: 'user_roles',
    order: 'user_id',
  },
  {
    label: 'Retail Orders',
    table: 'retail_orders',
    order: 'created_at',
    tie: 'id',
  },
  {
    label: 'Retail Order Items',
    table: 'retail_order_items',
    order: 'id',
  },
];

function formatValue(value) {
  if (value === null || value === undefined) {
    return '—';
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

export default function AdminDashboard() {
  const { user, role, signOut, accessToken } = useAuth();

  const [selected, setSelected] = useState(TABLES[0]);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [fields, setFields] = useState([]);
  const [field, setField] = useState('');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState(null);
  const requestPage = search ? 0 : page;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const [stats, setStats] = useState({
    historical: null,
    live: null,
    commodities: null,
  });

  // Load database counts
  useEffect(() => {
    if (role !== 'admin' || !accessToken || !supabase) return;

    let active = true;

    setStats({
      historical: null,
      live: null,
      commodities: null,
    });

    async function loadStats() {
      try {
        const [historical, live, commodities] =
          await Promise.all([
            supabase
              .from('admin_historical_records')
              .select('*', { count: 'exact', head: true }),

            supabase
              .from('admin_live_records')
              .select('*', { count: 'exact', head: true }),

            supabase
              .from('commodity_catalog')
              .select('*', { count: 'exact', head: true }),
          ]);

        if (!active) return;

        setStats({
          historical: historical.error
            ? null
            : historical.count,

          live: live.error
            ? null
            : live.count,

          commodities: commodities.error
            ? null
            : commodities.count,
        });
      } catch {
        // Unavailable counts remain blank.
      }
    }

    loadStats();

    return () => {
      active = false;
    };

  }, [role, accessToken, revision]);

  // Load selected table
  useEffect(() => {
    if (role !== 'admin' || !accessToken || !supabase) return;

    let active = true;
    const controller = new AbortController();

    setLoading(true);
    setError('');
    setRows([]);
    setTotal(0);

    async function loadData() {
      try {
        let query;

        if (selected.table === 'users') {
          query = supabase.rpc(
            'admin_list_users',
            {},
            { count: 'exact' }
          );
        } else {
          query = supabase
            .from(selected.table)
            .select('*', { count: 'exact' });
        }

        query = query.order(selected.order, {
          ascending: false,
        });

        if (selected.tie) {
          query = query.order(selected.tie, {
            ascending: false,
          });
        }

        if (selected.table === 'admin_historical_records') {
          query = query.order('id', { ascending: false });
        }

        query = query.abortSignal(controller.signal);
        let offset = requestPage * PAGE_SIZE;
        const matches = [];
        while (active) {
          const { data, error, count } = await query.range(offset, offset + PAGE_SIZE - 1);
          if (!active) return;
          if (error) throw error;
          if (data?.length && !offset) setFields(Object.keys(data[0]));
          if (!search) {
            setRows(data || []);
            setTotal(count ?? 0);
            return;
          }
          for (const row of data || []) {
            const values = search.field ? [row[search.field]] : Object.values(row);
            if (values.some(value => formatValue(value).toLowerCase().includes(search.term))) {
              matches.push(row);
            }
          }
          offset += data?.length || 0;
          if (!data?.length || (count != null && offset >= count)) break;
        }
        setRows(matches);
        setTotal(matches.length);

      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load data');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      active = false;
      controller.abort();
    };

  }, [selected, requestPage, search, revision, role, accessToken]);

  function openTable(table) {
    if (table === selected) return;
    setFields([]);
    setDraft('');
    setField('');
    setSearch(null);
    setPage(0);
    setRows([]);
    setSelected(table);
  }

  function applySearch() {
    const term = draft.trim().toLowerCase();
    setPage(0);
    setSearch(term ? { term, field } : null);
  }

  function clearSearch() {
    setPage(0);
    setDraft('');
    setField('');
    setSearch(null);
  }

  function refresh() {
    setRevision(value => value + 1);
  }

  async function logout() {
    await signOut();

    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  }

  if (role !== 'admin') {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>
          Admin access required.
        </Text>
      </View>
    );
  }

  const columns = rows.length
    ? Object.keys(rows[0])
    : [];

  const totalPages = Math.max(
    1,
    Math.ceil(total / PAGE_SIZE)
  );

  return (
    <ScrollView style={styles.root}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>
            Leaf & Bloom Admin
          </Text>

          <Text style={styles.muted}>
            {user?.email}
          </Text>
        </View>

        <Pressable
          style={styles.button}
          onPress={logout}
        >
          <Text style={styles.buttonText}>
            Logout
          </Text>
        </Pressable>
      </View>

      <View style={styles.body}>

        <Text style={styles.sectionTitle}>
          Database Overview
        </Text>

        <View style={styles.stats}>
          {[
            ['Historical Records', stats.historical],
            ['Live Records', stats.live],
            ['Commodities', stats.commodities],
            ['Sync Interval', '30 min'],
          ].map(([label, value]) => (
            <View key={label} style={styles.statCard}>
              <Text style={styles.muted}>{label}</Text>

              <Text style={styles.statValue}>
                {value ?? '—'}
              </Text>
            </View>
          ))}
        </View>

        <HistoryAudit accessToken={accessToken} />
        {/* Database navigation */}
        <Text style={styles.sectionTitle}>
          Database Explorer
        </Text>

        <View style={styles.tabs}>
          {TABLES.map(table => (
            <Pressable
              key={table.table}
              onPress={() => openTable(table)}
              style={[
                styles.tab,
                selected.table === table.table &&
                  styles.activeTab,
              ]}
            >
              <Text style={styles.buttonText}>
                {table.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Table title */}
        <View style={styles.tableToolbar}>
          <View>
            <Text style={styles.sectionTitle}>
              {selected.label}
            </Text>

            <Text style={styles.muted}>
              Total records: {total}
            </Text>
          </View>

          <Pressable
            onPress={refresh}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              Refresh
            </Text>
          </Pressable>
        </View>

        <View style={styles.tabs}>
          {['', ...fields].map(key => (
            <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: field === key }}
              onPress={() => setField(key)} style={[styles.tab, field === key && styles.activeTab]}>
              <Text style={styles.buttonText}>{key || 'All columns'}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.tabs}>
          <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={applySearch}
            accessibilityLabel="Search records" placeholder="Search records" placeholderTextColor="#A8B3C2"
            style={styles.searchInput} />
          <Pressable style={styles.button} onPress={applySearch}><Text style={styles.buttonText}>Search</Text></Pressable>
          <Pressable style={styles.tab} onPress={clearSearch}><Text style={styles.buttonText}>Clear</Text></Pressable>
        </View>

        {loading ? (
          <Skeleton type="table" />
        ) : error ? (
          <Text style={styles.error}>
            {error}
          </Text>
        ) : rows.length === 0 ? (
          <Text style={styles.muted}>
            {search ? 'No matching records.' : 'No records available.'}
          </Text>
        ) : (
          <Reveal><ScrollView horizontal>
            <View>

              {/* Column headings */}
              <View style={styles.tableHeader}>
                {columns.map(column => (
                  <Text
                    key={column}
                    style={styles.headerCell}
                  >
                    {column}
                  </Text>
                ))}
              </View>

              {/* Database records */}
              {(search ? rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) : rows).map((row, index) => (
                <View
                  key={index}
                  style={[
                    styles.tableRow,
                    index % 2 === 0 &&
                      styles.alternateRow,
                  ]}
                >
                  {columns.map(column => (
                    <Text
                      key={column}
                      selectable
                      style={styles.cell}
                    >
                      {formatValue(row[column])}
                    </Text>
                  ))}
                </View>
              ))}

            </View>
          </ScrollView></Reveal>
        )}

        {/* Pagination */}
        <View style={styles.pagination}>
          <Pressable
            disabled={page === 0 || loading}
            onPress={() => setPage(p => p - 1)}
            style={[
              styles.button,
              (page === 0 || loading) &&
                styles.disabled,
            ]}
          >
            <Text style={styles.buttonText}>
              Previous
            </Text>
          </Pressable>

          <Text style={styles.muted}>
            Page {page + 1} of {totalPages}
          </Text>

          <Pressable
            disabled={page + 1 >= totalPages || loading}
            onPress={() => setPage(p => p + 1)}
            style={[
              styles.button,
              (page + 1 >= totalPages || loading) &&
                styles.disabled,
            ]}
          >
            <Text style={styles.buttonText}>
              Next
            </Text>
          </Pressable>
        </View>

      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  searchInput: { flexGrow: 1, minWidth: 160, color: '#FFFFFF', backgroundColor: '#1B2430', padding: 12, borderRadius: 8 },
  root: {
    flex: 1,
    backgroundColor: '#10151D',
  },

  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  header: {
    backgroundColor: '#18212D',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },

  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },

  muted: {
    color: '#A8B3C2',
    fontSize: 13,
  },

  body: {
    padding: 20,
    gap: 20,
  },

  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },

  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  statCard: {
    backgroundColor: '#1B2430',
    padding: 20,
    borderRadius: 12,
    minWidth: 160,
    flexGrow: 1,
  },

  statValue: {
    fontSize: 30,
    fontWeight: '800',
    color: '#65D6AC',
    marginTop: 8,
  },

  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  tab: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#263241',
  },

  activeTab: {
    backgroundColor: '#167A57',
  },

  tableToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },

  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#263241',
  },

  headerCell: {
    color: '#65D6AC',
    width: 200,
    padding: 12,
    fontWeight: '700',
    fontSize: 13,
  },

  tableRow: {
    flexDirection: 'row',
    backgroundColor: '#18212D',
    borderBottomWidth: 1,
    borderBottomColor: '#303944',
  },

  alternateRow: {
    backgroundColor: '#1D2835',
  },

  cell: {
    width: 200,
    padding: 12,
    color: '#E4E9EF',
    fontSize: 13,
  },

  button: {
    backgroundColor: '#167A57',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },

  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  disabled: {
    opacity: 0.4,
  },

  error: {
    color: '#FF7070',
    padding: 12,
  },

  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
});
