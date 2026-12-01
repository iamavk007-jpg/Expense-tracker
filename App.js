import React, { useState, useEffect, useContext, createContext, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView,
  Alert, SafeAreaView, Platform, Modal, StatusBar, KeyboardAvoidingView, Share, Switch,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const DEFAULT_CATEGORIES = [
  { id: '1', name: 'Food', icon: '🍔', color: '#F43F5E', budget: 5000 },
  { id: '2', name: 'Transport', icon: '🚌', color: '#14B8A6', budget: 3000 },
  { id: '3', name: 'Rent', icon: '🏠', color: '#3B82F6', budget: 15000 },
  { id: '4', name: 'Shopping', icon: '🛍️', color: '#10B981', budget: 4000 },
  { id: '5', name: 'Bills', icon: '💡', color: '#F59E0B', budget: 2000 },
  { id: '6', name: 'Entertainment', icon: '🎬', color: '#A855F7', budget: 2500 },
  { id: '7', name: 'Health', icon: '🏥', color: '#EF4444', budget: 2000 },
  { id: '8', name: 'Education', icon: '📚', color: '#0EA5E9', budget: 3000 },
  { id: '9', name: 'Subscriptions', icon: '📺', color: '#6366F1', budget: 1500 },
  { id: '10', name: 'Others', icon: '📦', color: '#64748B', budget: 2000 },
];

const DEFAULT_PLANNER = {
  salary: 25000,
  splits: { needs: 50, wants: 30, savings: 20 },
  items: { needs: [], wants: [], savings: [] },
};

const BUCKET_META = [
  { key: 'needs', label: 'Needs', icon: 'home-city-outline', color: '#3B82F6', placeholder: 'e.g. Rent, Groceries, Bills' },
  { key: 'wants', label: 'Wants', icon: 'shopping-outline', color: '#F59E0B', placeholder: 'e.g. New Gadgets, Dining Out' },
  { key: 'savings', label: 'Savings', icon: 'piggy-bank-outline', color: '#10B981', placeholder: 'e.g. Emergency Fund, SIP / Trading' },
];

const COLORS = [
  '#F43F5E', '#14B8A6', '#3B82F6', '#10B981', '#F59E0B', '#A855F7',
  '#EF4444', '#0EA5E9', '#6366F1', '#64748B', '#059669', '#06B6D4',
  '#2563EB', '#7C3AED', '#EC4899', '#D97706', '#EA580C', '#DC2626', '#4F46E5',
];

const EMOJIS = [
  '🍔', '🚌', '🏠', '🛍️', '💡', '🎬', '🏥', '📚', '📺', '📦',
  '☕', '🍕', '🚗', '✈️', '🏨', '👕', '💄', '🎮', '🎵', '🏋️',
  '🐶', '🌿', '💰', '💳', '📱', '💻', '🚲', '⛽', '🎁', '🍎',
];

const PAYMENT_METHODS = [
  { id: 'upi', name: 'UPI', icon: 'cellphone' },
  { id: 'cash', name: 'Cash', icon: 'cash' },
  { id: 'card', name: 'Debit Card', icon: 'credit-card' },
  { id: 'credit_card', name: 'Credit Card', icon: 'credit-card-outline' },
  { id: 'bank', name: 'Bank', icon: 'bank' },
];

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const getLocalISO = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const getCurMonth = () => getLocalISO().slice(0, 7);

const fmtMonth = (mk, short = false) => {
  if (!mk) return '';
  const [y, m] = mk.split('-');
  return `${(short ? SHORT_MONTHS : MONTHS)[parseInt(m, 10) - 1] || m} ${y}`;
};

const shiftMonth = (mk, delta) => {
  const [y, m] = (mk || getCurMonth()).split('-').map((n) => parseInt(n, 10));
  return getLocalISO(new Date(y, m - 1 + delta, 1)).slice(0, 7);
};

const pmLabel = (id) => PAYMENT_METHODS.find((p) => p.id === id)?.name || (id || 'Cash').toUpperCase();

const fmtCurrency = (val) => {
  const n = Number.isFinite(parseFloat(val)) ? parseFloat(val) : 0;
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency', currency: 'INR',
      minimumFractionDigits: n % 1 !== 0 ? 2 : 0, maximumFractionDigits: 2,
    }).format(n);
  } catch (e) {
    return `₹${n.toFixed(n % 1 !== 0 ? 2 : 0)}`;
  }
};

const toISO = (disp) => {
  const [d, m, y] = (disp || '').split('-');
  return d && m && y ? `${y}-${m}-${d}` : getLocalISO();
};
const toDisp = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}-${m}-${y}` : iso;
};
const dispToDate = (disp) => {
  const [d, m, y] = (disp || toDisp(getLocalISO())).split('-');
  const dt = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
  return Number.isNaN(dt.getTime()) ? new Date() : dt;
};
const genId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const sortNewest = (arr) => [...arr].sort((a, b) =>
  (b?.date || '') !== (a?.date || '')
    ? (b?.date || '').localeCompare(a?.date || '')
    : (b?.createdAt || '').localeCompare(a?.createdAt || '')
);

const buildCSV = (list, cats) => {
  const esc = (v) => (/[",\n\r]/.test(String(v ?? '')) ? `"${String(v ?? '').replace(/"/g, '""')}"` : String(v ?? ''));
  const rows = sortNewest(list).map((e) => {
    const cat = cats.find((c) => c.id === e.categoryId);
    return [toDisp(e.date), cat?.name || 'Unknown', (parseFloat(e.amount) || 0).toFixed(2), pmLabel(e.paymentMethod), e.notes || ''].map(esc).join(',');
  });
  return `Date,Category,Amount (INR),Payment Method,Notes\n${rows.join('\n')}`;
};

const shareOrDownload = async (filename, content, mime) => {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([mime === 'text/csv' ? `\uFEFF${content}` : content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return;
  }
  await Share.share({ title: filename, message: content });
};

const parseBackup = (raw) => {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.expenses)) {
    throw new Error('Backup JSON must contain an "expenses" list.');
  }
  const expenses = raw.expenses
    .filter((e) => e && typeof e.date === 'string' && Number.isFinite(parseFloat(e.amount)))
    .map((e) => ({
      id: String(e.id || genId()), amount: parseFloat(e.amount),
      categoryId: String(e.categoryId || '10'), date: e.date.slice(0, 10),
      notes: typeof e.notes === 'string' ? e.notes : '',
      paymentMethod: typeof e.paymentMethod === 'string' ? e.paymentMethod : 'cash',
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
    }));
  const categories = Array.isArray(raw.categories)
    ? raw.categories.filter((c) => c && c.id && c.name).map((c) => ({
        id: String(c.id), name: String(c.name), icon: c.icon || '📦',
        color: c.color || '#64748B', budget: Math.max(0, parseFloat(c.budget) || 0),
      }))
    : null;
  const planner = raw.planner && typeof raw.planner === 'object' ? {
    salary: Math.max(0, parseFloat(raw.planner.salary) || 0),
    splits: {
      needs: Number.isFinite(parseFloat(raw.planner.splits?.needs)) ? parseFloat(raw.planner.splits.needs) : 50,
      wants: Number.isFinite(parseFloat(raw.planner.splits?.wants)) ? parseFloat(raw.planner.splits.wants) : 30,
      savings: Number.isFinite(parseFloat(raw.planner.splits?.savings)) ? parseFloat(raw.planner.splits.savings) : 20,
    },
    items: {
      needs: Array.isArray(raw.planner.items?.needs) ? raw.planner.items.needs : [],
      wants: Array.isArray(raw.planner.items?.wants) ? raw.planner.items.wants : [],
      savings: Array.isArray(raw.planner.items?.savings) ? raw.planner.items.savings : [],
    },
  } : null;
  return {
    expenses,
    categories: categories?.length ? categories : null,
    monthlyBudget: raw.monthlyBudget != null ? Math.max(0, parseFloat(raw.monthlyBudget) || 0) : null,
    syncBudget: typeof raw.syncBudget === 'boolean' ? raw.syncBudget : null,
    creditCardLimit: raw.creditCardLimit != null ? Math.max(0, parseFloat(raw.creditCardLimit) || 0) : null,
    planner,
  };
};

const rebalanceSplits = (splits, key, rawPct) => {
  const val = Math.round(Math.max(0, Math.min(100, rawPct)) * 10) / 10;
  const others = ['needs', 'wants', 'savings'].filter((k) => k !== key);
  const rem = Math.round((100 - val) * 10) / 10;
  const otherSum = (splits[others[0]] || 0) + (splits[others[1]] || 0);
  const o0 = otherSum > 0
    ? Math.round(((splits[others[0]] / otherSum) * rem) * 10) / 10
    : Math.round((rem / 2) * 10) / 10;
  const o1 = Math.max(0, Math.round((rem - o0) * 10) / 10);
  return { ...splits, [key]: val, [others[0]]: o0, [others[1]]: o1 };
};

const AppCtx = createContext(null);
const useApp = () => useContext(AppCtx);

function AppProvider({ children }) {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [manualBudget, setManualBudget] = useState(50000);
  const [syncBudget, setSyncBudget] = useState(true);
  const [creditLimit, setCreditLimit] = useState(0);
  const [planner, setPlanner] = useState(DEFAULT_PLANNER);
  const [selectedMonth, setSelectedMonth] = useState(getCurMonth());
  const [screen, setScreen] = useState('dashboard');
  const [editing, setEditing] = useState(null);
  const [isDark, setIsDark] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const alertStatusRef = useRef('good');

  const plannerBudget = Math.round(
    ((planner.salary || 0) * ((planner.splits.needs || 0) + (planner.splits.wants || 0)) / 100) * 100
  ) / 100;
  const monthlyBudget = syncBudget ? plannerBudget : manualBudget;

  useEffect(() => {
    AsyncStorage.multiGet(['expenses', 'categories', 'monthlyBudget', 'syncBudget', 'creditCardLimit', 'planner', 'isDark'])
      .then(([ex, cat, bud, sb, cl, pl, dk]) => {
        if (ex[1]) { const v = JSON.parse(ex[1]); if (Array.isArray(v)) setExpenses(v); }
        if (cat[1]) { const v = JSON.parse(cat[1]); if (Array.isArray(v) && v.length) setCategories(v); }
        if (bud[1]) { const v = parseFloat(JSON.parse(bud[1])); if (Number.isFinite(v)) setManualBudget(v); }
        if (sb[1] !== null) setSyncBudget(Boolean(JSON.parse(sb[1])));
        if (cl[1]) { const v = parseFloat(JSON.parse(cl[1])); if (Number.isFinite(v)) setCreditLimit(v); }
        if (pl[1]) {
          const v = JSON.parse(pl[1]);
          if (v && typeof v === 'object') {
            setPlanner({
              salary: Number.isFinite(parseFloat(v.salary)) ? parseFloat(v.salary) : DEFAULT_PLANNER.salary,
              splits: { ...DEFAULT_PLANNER.splits, ...(v.splits || {}) },
              items: {
                needs: Array.isArray(v.items?.needs) ? v.items.needs : [],
                wants: Array.isArray(v.items?.wants) ? v.items.wants : [],
                savings: Array.isArray(v.items?.savings) ? v.items.savings : [],
              },
            });
          }
        }
        if (dk[1]) setIsDark(Boolean(JSON.parse(dk[1])));
      })
      .catch((e) => console.log('Load error', e))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.multiSet([
      ['expenses', JSON.stringify(expenses)],
      ['categories', JSON.stringify(categories)],
      ['monthlyBudget', JSON.stringify(manualBudget)],
      ['syncBudget', JSON.stringify(syncBudget)],
      ['creditCardLimit', JSON.stringify(creditLimit)],
      ['planner', JSON.stringify(planner)],
      ['isDark', JSON.stringify(isDark)],
    ]).catch((e) => console.log('Save error', e));
  }, [expenses, categories, manualBudget, syncBudget, creditLimit, planner, isDark, loaded]);

  const navigate = (s) => { setEditing(null); setScreen(s); };
  const editExpense = (item) => { setEditing(item); setScreen('add'); };
  const addExpense = (e) => setExpenses((p) => [{ ...e, id: genId(), createdAt: new Date().toISOString() }, ...p]);
  const updateExpense = (id, u) => setExpenses((p) => p.map((e) => (e.id === id ? { ...e, ...u } : e)));
  const deleteExpense = (id) => setExpenses((p) => p.filter((e) => e.id !== id));
  const duplicateExpense = ({ id, createdAt, ...rest }) => addExpense({ ...rest, date: getLocalISO() });

  const addCategory = (c) => {
    const nc = { ...c, id: genId() };
    setCategories((p) => [...p, nc]);
    return nc;
  };
  const updateCategory = (id, u) => setCategories((p) => p.map((c) => (c.id === id ? { ...c, ...u } : c)));
  const saveAllCatBudgets = (map) => setCategories((p) => p.map((c) => (
    Object.prototype.hasOwnProperty.call(map, c.id) ? { ...c, budget: Math.max(0, parseFloat(map[c.id]) || 0) } : c
  )));
  const deleteCategory = (id) => {
    if (expenses.some((e) => e.categoryId === id)) {
      Alert.alert('Cannot Delete', 'Move or delete expenses in this category first.');
      return false;
    }
    setCategories((p) => p.filter((c) => c.id !== id));
    return true;
  };

  const setSalary = (val) => setPlanner((p) => ({ ...p, salary: Math.max(0, parseFloat(val) || 0) }));
  const setBucketPct = (key, pct) => setPlanner((p) => ({ ...p, splits: rebalanceSplits(p.splits, key, pct) }));
  const resetSplits = () => setPlanner((p) => ({ ...p, splits: { needs: 50, wants: 30, savings: 20 } }));
  const savePlanItem = (bucket, item, editId) => setPlanner((p) => {
    const list = p.items[bucket] || [];
    const next = editId
      ? list.map((x) => (x.id === editId ? { ...x, ...item } : x))
      : [...list, { ...item, id: genId() }];
    return { ...p, items: { ...p.items, [bucket]: next } };
  });
  const deletePlanItem = (bucket, id) => setPlanner((p) => ({
    ...p,
    items: { ...p.items, [bucket]: (p.items[bucket] || []).filter((x) => x.id !== id) },
  }));

  const restoreBackup = (data, mode) => {
    if (mode === 'merge') {
      setExpenses((p) => {
        const ids = new Set(p.map((x) => x.id));
        return sortNewest([...p, ...data.expenses.filter((x) => !ids.has(x.id))]);
      });
      if (data.categories) {
        setCategories((p) => {
          const ids = new Set(p.map((x) => x.id));
          return [...p, ...data.categories.filter((x) => !ids.has(x.id))];
        });
      }
      return;
    }
    setExpenses(sortNewest(data.expenses));
    if (data.categories) setCategories(data.categories);
    if (data.monthlyBudget !== null) setManualBudget(data.monthlyBudget);
    if (data.syncBudget !== null) setSyncBudget(data.syncBudget);
    if (data.creditCardLimit !== null) setCreditLimit(data.creditCardLimit);
    if (data.planner) setPlanner(data.planner);
  };

  const monthExpenses = (mk = selectedMonth) => sortNewest(expenses.filter((e) => (e.date || '').startsWith(mk)));
  const todayExpenses = () => expenses.filter((e) => e.date === getLocalISO());
  const catSpend = (catId, mk = selectedMonth) =>
    expenses.filter((e) => e.categoryId === catId && (e.date || '').startsWith(mk))
      .reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const creditMonthExpenses = (mk = selectedMonth) =>
    expenses.filter((e) => e.paymentMethod === 'credit_card' && (e.date || '').startsWith(mk));

  const monthlySummaries = () => {
    const map = {};
    expenses.forEach((e) => {
      if (!e.date) return;
      const mk = e.date.slice(0, 7);
      if (!map[mk]) map[mk] = { month: mk, total: 0, credit: 0, count: 0 };
      const amt = parseFloat(e.amount) || 0;
      map[mk].total += amt;
      map[mk].count += 1;
      if (e.paymentMethod === 'credit_card') map[mk].credit += amt;
    });
    return Object.values(map).sort((a, b) => b.month.localeCompare(a.month));
  };

  const catAllTime = (catId) => {
    const mm = {};
    let total = 0;
    expenses.forEach((e) => {
      if (e.categoryId !== catId || !e.date) return;
      const amt = parseFloat(e.amount) || 0;
      const mk = e.date.slice(0, 7);
      total += amt;
      if (!mm[mk]) mm[mk] = { month: mk, amount: 0, count: 0 };
      mm[mk].amount += amt;
      mm[mk].count += 1;
    });
    const months = Object.values(mm).sort((a, b) => b.month.localeCompare(a.month));
    return { total, monthsCount: months.length, months };
  };

  const budgetStatus = (spent, budget) => {
    if (!budget || budget <= 0) return { status: 'none', pct: 0, rem: 0 };
    const pct = (spent / budget) * 100;
    const rem = budget - spent;
    return { status: pct >= 100 ? 'exceeded' : pct >= 80 ? 'warning' : 'good', pct, rem };
  };

  const theme = {
    primary: isDark ? '#818CF8' : '#4F46E5',
    bg: isDark ? '#0B0F19' : '#F6F8FB',
    surface: isDark ? '#131A2A' : '#FFFFFF',
    hero: isDark ? '#1A1F35' : '#1E1B4B',
    heroBorder: isDark ? '#2E3A59' : '#312E81',
    text: isDark ? '#F8FAFC' : '#0F172A',
    sub: isDark ? '#94A3B8' : '#64748B',
    border: isDark ? '#1F2A40' : '#E8EDF5',
    success: '#10B981',
    warning: '#F59E0B',
    danger: '#EF4444',
    credit: isDark ? '#38BDF8' : '#0284C7',
  };

  return (
    <AppCtx.Provider value={{
      expenses, categories, monthlyBudget, manualBudget, setManualBudget,
      syncBudget, setSyncBudget, plannerBudget, creditLimit, planner,
      selectedMonth, setSelectedMonth, screen, editing, isDark, setIsDark, theme, alertStatusRef,
      navigate, editExpense, addExpense, updateExpense, deleteExpense, duplicateExpense,
      addCategory, updateCategory, saveAllCatBudgets, deleteCategory, restoreBackup,
      setCreditLimit, setSalary, setBucketPct, resetSplits, savePlanItem, deletePlanItem,
      monthExpenses, todayExpenses, catSpend, creditMonthExpenses,
      monthlySummaries, catAllTime, budgetStatus,
    }}>
      {children}
    </AppCtx.Provider>
  );
}

function ProgressBar({ pct, color, trackColor, height = 7 }) {
  return (
    <View style={{ height, backgroundColor: trackColor, borderRadius: height / 2, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.min(pct, 100)}%`, backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

function MonthBar({ monthKey, onChange, theme, compact }) {
  const cur = getCurMonth();
  return (
    <View style={[
      S.monthBar,
      compact && S.monthBarCompact,
      { backgroundColor: theme.surface, borderColor: theme.border },
    ]}>
      <TouchableOpacity style={S.p6} onPress={() => onChange(shiftMonth(monthKey, -1))}>
        <MaterialCommunityIcons name="chevron-left" size={24} color={theme.primary} />
      </TouchableOpacity>
      <View style={S.center}>
        <Text style={[S.monthTxt, { color: theme.text }]}>{fmtMonth(monthKey)}</Text>
        {monthKey !== cur && (
          <TouchableOpacity onPress={() => onChange(cur)}>
            <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '600', marginTop: 2 }}>
              Back to Current Month
            </Text>
          </TouchableOpacity>
        )}
      </View>
      <TouchableOpacity style={S.p6} onPress={() => onChange(shiftMonth(monthKey, 1))}>
        <MaterialCommunityIcons name="chevron-right" size={24} color={theme.primary} />
      </TouchableOpacity>
    </View>
  );
}

function CreditCardCard({ spent, count, total, limit, label, onEditLimit }) {
  const { theme, budgetStatus } = useApp();
  const share = total > 0 ? (spent / total) * 100 : 0;
  const st = budgetStatus(spent, limit);
  const barColor = st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : theme.credit;

  return (
    <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={S.rowBetween}>
        <View style={S.rowCenter}>
          <View style={[S.squircle36, { backgroundColor: theme.credit + '1A', marginRight: 10 }]}>
            <MaterialCommunityIcons name="credit-card-outline" size={19} color={theme.credit} />
          </View>
          <Text style={[S.cardTitle, { color: theme.text, marginBottom: 0 }]}>{label}</Text>
        </View>
        {onEditLimit && (
          <TouchableOpacity onPress={onEditLimit}>
            <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>
              {limit > 0 ? 'Edit Limit' : 'Set Limit'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={[S.rowBetween, { marginTop: 12 }]}>
        <View>
          <Text style={[S.num, { fontSize: 24, fontWeight: '800', color: theme.credit }]}>{fmtCurrency(spent)}</Text>
          <Text style={{ fontSize: 12, color: theme.sub, marginTop: 2 }}>
            {count} txn{count === 1 ? '' : 's'} • {share.toFixed(0)}% of spend
          </Text>
        </View>
        {limit > 0 && (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 11, color: theme.sub }}>Available</Text>
            <Text style={[S.num, { fontSize: 16, fontWeight: '700', color: st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : theme.success }]}>
              {fmtCurrency(st.rem)}
            </Text>
          </View>
        )}
      </View>
      {limit > 0 && (
        <View style={{ marginTop: 12 }}>
          <ProgressBar pct={st.pct} color={barColor} trackColor={theme.border} />
          <View style={[S.rowBetween, { marginTop: 6 }]}>
            <Text style={{ fontSize: 11, color: theme.sub }}>{st.pct.toFixed(0)}% of limit</Text>
            <Text style={[S.num, { fontSize: 11, color: theme.sub }]}>Limit: {fmtCurrency(limit)}</Text>
          </View>
        </View>
      )}
    </View>
  );
}

function TxRow({ item, showNotes }) {
  const { categories, theme, editExpense } = useApp();
  const cat = categories.find((c) => c.id === item.categoryId);
  return (
    <TouchableOpacity style={[S.txRow, { borderBottomColor: theme.border }]} onPress={() => editExpense(item)}>
      <View style={[S.squircle42, { backgroundColor: (cat?.color || theme.primary) + '1F' }]}>
        <Text style={{ fontSize: 20 }}>{cat?.icon || '📦'}</Text>
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>{cat?.name || 'Unknown'}</Text>
        <Text style={{ fontSize: 12, color: theme.sub, marginTop: 2 }}>
          {toDisp(item.date)} • {pmLabel(item.paymentMethod)}
        </Text>
        {showNotes && !!item.notes && (
          <Text style={{ fontSize: 12, color: theme.sub, fontStyle: 'italic', marginTop: 2 }} numberOfLines={1}>
            {item.notes}
          </Text>
        )}
      </View>
      <Text style={[S.num, { fontSize: 15, fontWeight: '700', color: theme.text }]}>{fmtCurrency(item.amount)}</Text>
    </TouchableOpacity>
  );
}

function DatePickerModal({ visible, onClose, onSelect, initialDate }) {
  const { theme } = useApp();
  const [m, setM] = useState(new Date().getMonth());
  const [y, setY] = useState(new Date().getFullYear());
  const [sel, setSel] = useState(initialDate || new Date());

  useEffect(() => {
    if (visible && initialDate) {
      setSel(initialDate); setM(initialDate.getMonth()); setY(initialDate.getFullYear());
    }
  }, [visible, initialDate]);

  const totalDays = new Date(y, m + 1, 0).getDate();
  const firstDay = new Date(y, m, 1).getDay();
  const cells = [...Array(firstDay).fill(null), ...Array.from({ length: totalDays }, (_, i) => i + 1)];
  const now = new Date();

  const isSel = (d) => d && sel.getDate() === d && sel.getMonth() === m && sel.getFullYear() === y;
  const isNow = (d) => d && now.getDate() === d && now.getMonth() === m && now.getFullYear() === y;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={S.overlay}>
        <View style={[S.dateSheet, { backgroundColor: theme.surface }]}>
          <View style={S.sheetHead}>
            <Text style={[S.sheetTitle, { color: theme.text }]}>Select Date</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialCommunityIcons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>
          <View style={[S.rowBetween, { paddingHorizontal: 20, marginBottom: 4 }]}>
            <TouchableOpacity style={S.p6} onPress={() => (m === 0 ? (setM(11), setY(y - 1)) : setM(m - 1))}>
              <MaterialCommunityIcons name="chevron-left" size={26} color={theme.primary} />
            </TouchableOpacity>
            <View style={S.center}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }}>{MONTHS[m]}</Text>
              <Text style={{ fontSize: 13, color: theme.sub }}>{y}</Text>
            </View>
            <TouchableOpacity style={S.p6} onPress={() => (m === 11 ? (setM(0), setY(y + 1)) : setM(m + 1))}>
              <MaterialCommunityIcons name="chevron-right" size={26} color={theme.primary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={{ alignSelf: 'center', padding: 6 }} onPress={() => {
            const t = new Date(); setM(t.getMonth()); setY(t.getFullYear()); setSel(t);
          }}>
            <Text style={{ color: theme.primary, fontWeight: '600' }}>Go to Today</Text>
          </TouchableOpacity>
          <View style={[S.weekRow, { borderBottomColor: theme.border }]}>
            {WEEKDAYS.map((w) => <Text key={w} style={[S.weekTxt, { color: theme.sub }]}>{w}</Text>)}
          </View>
          <ScrollView style={{ maxHeight: 255 }}>
            <View style={S.calGrid}>
              {cells.map((d, i) => (
                <View key={i} style={S.dayWrap}>
                  <TouchableOpacity
                    disabled={!d}
                    onPress={() => d && setSel(new Date(y, m, d))}
                    style={[
                      S.dayCell,
                      isSel(d) && { backgroundColor: theme.primary },
                      isNow(d) && !isSel(d) && { backgroundColor: theme.primary + '25', borderWidth: 1, borderColor: theme.primary },
                    ]}
                  >
                    {!!d && (
                      <Text style={{
                        fontSize: 14,
                        color: isSel(d) ? '#FFF' : isNow(d) ? theme.primary : theme.text,
                        fontWeight: isNow(d) || isSel(d) ? '700' : '400',
                      }}>{d}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={[S.rowCenter, { justifyContent: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border }]}>
            <Text style={{ color: theme.sub, marginRight: 8 }}>Selected:</Text>
            <Text style={[S.num, { color: theme.primary, fontSize: 17, fontWeight: '700' }]}>{toDisp(getLocalISO(sel))}</Text>
          </View>
          <TouchableOpacity style={[S.primaryBtn, { backgroundColor: theme.primary, marginHorizontal: 16 }]} onPress={() => {
            onSelect(toDisp(getLocalISO(sel))); onClose();
          }}>
            <Text style={S.primaryBtnTxt}>Confirm Date</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function BudgetModal({ visible, onClose }) {
  const {
    theme, manualBudget, setManualBudget, syncBudget, setSyncBudget, plannerBudget,
    creditLimit, setCreditLimit, selectedMonth, categories, saveAllCatBudgets,
    updateCategory, addCategory, deleteCategory, catSpend, budgetStatus,
  } = useApp();

  const [overall, setOverall] = useState('0');
  const [localSync, setLocalSync] = useState(true);
  const [cLimit, setCLimit] = useState('');
  const [catBuds, setCatBuds] = useState({});
  const [showForm, setShowForm] = useState(false);
  const [editCat, setEditCat] = useState(null);
  const [cName, setCName] = useState('');
  const [cIcon, setCIcon] = useState('📦');
  const [cColor, setCColor] = useState(COLORS[0]);
  const [cBud, setCBud] = useState('');

  useEffect(() => {
    if (!visible) return;
    setLocalSync(syncBudget);
    setOverall(String(syncBudget ? Math.round(plannerBudget) : (manualBudget ?? 0)));
    setCLimit(creditLimit > 0 ? String(creditLimit) : '');
    const map = {};
    categories.forEach((c) => { map[c.id] = c.budget !== undefined ? String(c.budget) : '0'; });
    setCatBuds(map);
    resetForm();
  }, [visible]);

  const resetForm = () => {
    setCName(''); setCIcon('📦'); setCColor(COLORS[0]); setCBud('');
    setEditCat(null); setShowForm(false);
  };

  const submitCat = () => {
    if (!cName.trim()) return Alert.alert('Error', 'Please enter a category name');
    const b = Math.max(0, parseFloat(cBud) || 0);
    if (editCat) {
      updateCategory(editCat.id, { name: cName.trim(), icon: cIcon, color: cColor, budget: b });
      setCatBuds((p) => ({ ...p, [editCat.id]: String(b) }));
    } else {
      const created = addCategory({ name: cName.trim(), icon: cIcon, color: cColor, budget: b });
      setCatBuds((p) => ({ ...p, [created.id]: String(b) }));
    }
    resetForm();
  };

  const confirmDelete = (cat) => Alert.alert('Delete Category?', `Delete "${cat.name}"?`, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete', style: 'destructive',
      onPress: () => {
        if (deleteCategory(cat.id)) {
          setCatBuds((p) => { const n = { ...p }; delete n[cat.id]; return n; });
        }
      },
    },
  ]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={S.overlay}>
        <View style={[S.sheet85, { backgroundColor: theme.surface }]}>
          <View style={[S.sheetHead, { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
            <Text style={[S.sheetTitle, { color: theme.text }]}>Budgets & Credit Limit</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialCommunityIcons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1, padding: 16 }} keyboardShouldPersistTaps="handled">
            <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
              <View style={[S.rowBetween, { marginBottom: 8 }]}>
                <Text style={[S.secTitle, { color: theme.text, marginBottom: 0 }]}>Monthly Overall Budget</Text>
                <View style={S.rowCenter}>
                  <Text style={{ fontSize: 12, color: theme.sub, marginRight: 6 }}>Auto-sync</Text>
                  <Switch
                    value={localSync}
                    onValueChange={(val) => {
                      setLocalSync(val);
                      setOverall(String(val ? Math.round(plannerBudget) : (manualBudget ?? 0)));
                    }}
                    trackColor={{ false: theme.border, true: theme.primary + '80' }}
                    thumbColor={localSync ? theme.primary : '#f4f3f4'}
                  />
                </View>
              </View>
              <Text style={{ fontSize: 11, color: theme.sub, marginBottom: 8 }}>
                {localSync
                  ? `Synced with Planner (Needs + Wants = ${fmtCurrency(plannerBudget)}). Type below to override.`
                  : 'Manual mode active. Toggle Auto-sync ON to match Needs + Wants.'}
              </Text>
              <View style={S.rowCenter}>
                <Text style={[S.rupeeSm, { color: theme.primary }]}>₹</Text>
                <TextInput
                  style={[S.input, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
                  value={overall}
                  onChangeText={(t) => { setOverall(t); if (localSync) setLocalSync(false); }}
                  keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.sub}
                />
              </View>
            </View>

            <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
              <Text style={[S.secTitle, { color: theme.text }]}>Monthly Credit Card Limit (Optional)</Text>
              <View style={S.rowCenter}>
                <Text style={[S.rupeeSm, { color: theme.credit }]}>₹</Text>
                <TextInput
                  style={[S.input, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
                  value={cLimit} onChangeText={setCLimit} keyboardType="decimal-pad"
                  placeholder="No limit set" placeholderTextColor={theme.sub}
                />
              </View>
            </View>

            <View style={[S.rowBetween, { marginBottom: 12 }]}>
              <Text style={[S.secTitle, { color: theme.text, marginBottom: 0 }]}>Categories ({categories.length})</Text>
              <TouchableOpacity
                style={[S.pillBtn, { backgroundColor: theme.primary }]}
                onPress={() => { resetForm(); setShowForm(true); }}
              >
                <MaterialCommunityIcons name="plus" size={16} color="#FFF" />
                <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '600' }}>Add New</Text>
              </TouchableOpacity>
            </View>

            {showForm && (
              <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                <Text style={[S.secTitle, { color: theme.text }]}>{editCat ? 'Edit Category' : 'New Category'}</Text>
                <TextInput
                  style={[S.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 10 }]}
                  value={cName} onChangeText={setCName} placeholder="Category Name" placeholderTextColor={theme.sub}
                />
                <Text style={[S.microLabel, { color: theme.sub }]}>Icon</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  {EMOJIS.map((em) => (
                    <TouchableOpacity key={em} onPress={() => setCIcon(em)}
                      style={[S.squircle42, { marginRight: 8, backgroundColor: cIcon === em ? theme.primary : theme.surface }]}>
                      <Text style={{ fontSize: 21 }}>{em}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <Text style={[S.microLabel, { color: theme.sub }]}>Color</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {COLORS.map((col) => (
                    <TouchableOpacity key={col} onPress={() => setCColor(col)}
                      style={[S.colorDot, { backgroundColor: col }, cColor === col && S.colorDotSel]}>
                      {cColor === col && <MaterialCommunityIcons name="check" size={15} color="#FFF" />}
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[S.microLabel, { color: theme.sub }]}>Monthly Budget (₹)</Text>
                <TextInput
                  style={[S.input, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 12 }]}
                  value={cBud} onChangeText={setCBud} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.sub}
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]} onPress={resetForm}>
                    <Text style={{ color: theme.text }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[S.primaryBtn, { flex: 1, backgroundColor: theme.primary, padding: 12 }]} onPress={submitCat}>
                    <Text style={S.primaryBtnTxt}>{editCat ? 'Update' : 'Add'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {categories.map((cat) => {
              const spent = catSpend(cat.id, selectedMonth);
              const val = catBuds[cat.id] !== undefined ? catBuds[cat.id] : String(cat.budget ?? '');
              const bud = parseFloat(val) || 0;
              const st = budgetStatus(spent, bud);
              return (
                <View key={cat.id} style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <View style={[S.rowCenter, { marginBottom: 10 }]}>
                    <View style={[S.squircle42, { backgroundColor: cat.color + '22' }]}>
                      <Text style={{ fontSize: 20 }}>{cat.icon}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>{cat.name}</Text>
                      <Text style={[S.num, { fontSize: 12, color: theme.sub }]}>{fmtMonth(selectedMonth, true)}: {fmtCurrency(spent)}</Text>
                    </View>
                    <TouchableOpacity style={[S.iconSm, { backgroundColor: theme.primary + '1A', marginRight: 8 }]} onPress={() => {
                      setEditCat(cat); setCName(cat.name); setCIcon(cat.icon); setCColor(cat.color); setCBud(val); setShowForm(true);
                    }}>
                      <MaterialCommunityIcons name="pencil" size={16} color={theme.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[S.iconSm, { backgroundColor: theme.danger + '1A' }]} onPress={() => confirmDelete(cat)}>
                      <MaterialCommunityIcons name="delete" size={16} color={theme.danger} />
                    </TouchableOpacity>
                  </View>
                  <View style={S.rowCenter}>
                    <Text style={{ color: theme.sub, marginRight: 8 }}>Budget: ₹</Text>
                    <TextInput
                      style={[S.input, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, padding: 8 }]}
                      value={val} onChangeText={(v) => setCatBuds((p) => ({ ...p, [cat.id]: v }))}
                      keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.sub}
                    />
                  </View>
                  {bud > 0 && (
                    <View style={{ marginTop: 8 }}>
                      <ProgressBar
                        pct={st.pct} height={5} trackColor={theme.border}
                        color={st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : cat.color}
                      />
                      <View style={[S.rowBetween, { marginTop: 4 }]}>
                        <Text style={{ fontSize: 11, color: theme.sub }}>{st.pct.toFixed(0)}% used</Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : theme.success }}>
                          {st.status === 'exceeded' ? 'Exceeded' : st.status === 'warning' ? 'Warning' : 'On Track'}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
            <View style={{ height: 24 }} />
          </ScrollView>
          <TouchableOpacity style={[S.primaryBtn, { backgroundColor: theme.primary, margin: 16 }]} onPress={() => {
            setSyncBudget(localSync);
            if (!localSync) setManualBudget(Math.max(0, parseFloat(overall) || 0));
            setCreditLimit(Math.max(0, parseFloat(cLimit) || 0));
            saveAllCatBudgets(catBuds);
            onClose();
          }}>
            <Text style={S.primaryBtnTxt}>Save All Changes</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ExportModal({ visible, onClose }) {
  const {
    theme, expenses, categories, manualBudget, syncBudget, creditLimit, planner,
    selectedMonth, setSelectedMonth, monthExpenses, restoreBackup,
  } = useApp();
  const [restoreTxt, setRestoreTxt] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => { if (!visible) { setRestoreTxt(''); setPreview(null); } }, [visible]);

  const mList = monthExpenses(selectedMonth);

  const exportCSV = async (list, name) => {
    if (!list.length) return Alert.alert('Nothing to Export', 'No expenses found for this selection.');
    try {
      const csv = buildCSV(list, categories);
      setPreview({ name, text: csv });
      await shareOrDownload(name, csv, 'text/csv');
    } catch (e) { Alert.alert('Export Failed', e.message); }
  };

  const exportJSON = async () => {
    try {
      const json = JSON.stringify({
        app: 'ExpenseTracker', version: 2, exportedAt: new Date().toISOString(),
        monthlyBudget: manualBudget, syncBudget, creditCardLimit: creditLimit, planner, categories, expenses,
      }, null, 2);
      const name = `expense-backup-${getLocalISO()}.json`;
      setPreview({ name, text: json });
      await shareOrDownload(name, json, 'application/json');
    } catch (e) { Alert.alert('Backup Failed', e.message); }
  };

  const doRestore = () => {
    if (!restoreTxt.trim()) return Alert.alert('Empty', 'Paste your JSON backup text first.');
    try {
      const data = parseBackup(JSON.parse(restoreTxt.trim()));
      Alert.alert(
        'Restore Backup',
        `Found ${data.expenses.length} expenses. Choose how to restore:`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Merge', onPress: () => { restoreBackup(data, 'merge'); Alert.alert('Done', 'Backup merged.'); onClose(); } },
          { text: 'Replace All', style: 'destructive', onPress: () => { restoreBackup(data, 'replace'); Alert.alert('Done', 'Data restored.'); onClose(); } },
        ]
      );
    } catch (e) { Alert.alert('Invalid JSON', e.message); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={S.overlay}>
        <View style={[S.exportSheet, { backgroundColor: theme.surface }]}>
          <View style={[S.sheetHead, { borderBottomWidth: 1, borderBottomColor: theme.border }]}>
            <Text style={[S.sheetTitle, { color: theme.text }]}>Export & Backup</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialCommunityIcons name="close" size={24} color={theme.text} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1, padding: 16 }} keyboardShouldPersistTaps="handled">
            <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
              <Text style={[S.secTitle, { color: theme.text }]}>CSV Export (Excel / Sheets)</Text>
              <MonthBar monthKey={selectedMonth} onChange={setSelectedMonth} theme={theme} compact />
              <TouchableOpacity
                style={[S.actionRowBtn, { backgroundColor: theme.primary, marginBottom: 10 }]}
                onPress={() => exportCSV(mList, `expenses-${selectedMonth}.csv`)}
              >
                <MaterialCommunityIcons name="file-delimited-outline" size={20} color="#FFF" />
                <Text style={S.primaryBtnTxt}>Export {fmtMonth(selectedMonth, true)} CSV ({mList.length})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[S.outlineBtn, { borderColor: theme.primary }]}
                onPress={() => exportCSV(expenses, `expenses-all-${getLocalISO()}.csv`)}
              >
                <MaterialCommunityIcons name="file-table-outline" size={20} color={theme.primary} />
                <Text style={{ color: theme.primary, fontWeight: '600' }}>Export All Months CSV ({expenses.length})</Text>
              </TouchableOpacity>
            </View>

            <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
              <Text style={[S.secTitle, { color: theme.text }]}>Full JSON Backup</Text>
              <Text style={{ fontSize: 12, color: theme.sub, marginBottom: 10 }}>
                Saves expenses, categories, budgets, credit limit, and 50/30/20 planner data.
              </Text>
              <TouchableOpacity style={[S.actionRowBtn, { backgroundColor: theme.credit }]} onPress={exportJSON}>
                <MaterialCommunityIcons name="cloud-upload-outline" size={20} color="#FFF" />
                <Text style={S.primaryBtnTxt}>Share / Export JSON Backup</Text>
              </TouchableOpacity>
            </View>

            {preview && (
              <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                <View style={S.rowBetween}>
                  <Text style={[S.secTitle, { color: theme.text, marginBottom: 6 }]}>{preview.name}</Text>
                  <TouchableOpacity onPress={() => setPreview(null)}>
                    <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>Hide</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={[S.textArea, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface }]}
                  value={preview.text} multiline editable={false} selectTextOnFocus
                />
              </View>
            )}

            <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border }]}>
              <Text style={[S.secTitle, { color: theme.text }]}>Restore from JSON Backup</Text>
              <TextInput
                style={[S.textArea, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 10 }]}
                value={restoreTxt} onChangeText={setRestoreTxt}
                placeholder='Paste JSON backup here...' placeholderTextColor={theme.sub}
                multiline autoCapitalize="none" autoCorrect={false}
              />
              <TouchableOpacity style={[S.actionRowBtn, { backgroundColor: theme.success }]} onPress={doRestore}>
                <MaterialCommunityIcons name="cloud-download-outline" size={20} color="#FFF" />
                <Text style={S.primaryBtnTxt}>Restore Backup</Text>
              </TouchableOpacity>
            </View>
            <View style={{ height: 24 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function DashboardScreen({ onOpenExport }) {
  const {
    theme, isDark, setIsDark, selectedMonth, setSelectedMonth, navigate,
    monthExpenses, todayExpenses, creditMonthExpenses, monthlyBudget, syncBudget,
    creditLimit, categories, budgetStatus, alertStatusRef,
  } = useApp();
  const [showBud, setShowBud] = useState(false);

  const isCur = selectedMonth === getCurMonth();
  const list = monthExpenses(selectedMonth);
  const total = list.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const today = todayExpenses().reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const st = budgetStatus(total, monthlyBudget);
  const ccList = creditMonthExpenses(selectedMonth);
  const ccTotal = ccList.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);

  useEffect(() => {
    if (!isCur || monthlyBudget <= 0) return;
    const prev = alertStatusRef.current;
    let t;
    if (st.status === 'exceeded' && prev !== 'exceeded') {
      alertStatusRef.current = 'exceeded';
      t = setTimeout(() => Alert.alert('Budget Exceeded', `Spent ${fmtCurrency(total)} of ${fmtCurrency(monthlyBudget)}`), 400);
    } else if (st.status === 'warning' && prev === 'good') {
      alertStatusRef.current = 'warning';
      t = setTimeout(() => Alert.alert('Budget Warning', `Used ${st.pct.toFixed(0)}% of your monthly budget`), 400);
    } else if (st.status === 'good') {
      alertStatusRef.current = 'good';
    }
    return () => t && clearTimeout(t);
  }, [isCur, st.status, total, monthlyBudget]);

  const statusCol = st.status === 'exceeded' ? '#F87171' : st.status === 'warning' ? '#FBBF24' : '#34D399';
  const statusLabel = st.status === 'exceeded' ? 'Exceeded' : st.status === 'warning' ? 'Warning' : 'On Track';

  return (
    <ScrollView style={[S.flex, { backgroundColor: theme.bg }]} contentContainerStyle={S.padBot} showsVerticalScrollIndicator={false}>
      <View style={S.header}>
        <View>
          <Text style={{ fontSize: 13, color: theme.sub, fontWeight: '500' }}>Overview</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: theme.text, letterSpacing: -0.5 }}>Dashboard</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onOpenExport}>
            <MaterialCommunityIcons name="database-export-outline" size={20} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => setIsDark((d) => !d)}>
            <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={20} color={theme.text} />
          </TouchableOpacity>
          <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => setShowBud(true)}>
            <MaterialCommunityIcons name="wallet-outline" size={20} color={theme.primary} />
          </TouchableOpacity>
        </View>
      </View>

      <MonthBar monthKey={selectedMonth} onChange={setSelectedMonth} theme={theme} />

      {/* Hero Balance Card */}
      <View style={[S.heroCard, { backgroundColor: theme.hero, borderColor: theme.heroBorder }]}>
        <View style={S.rowBetween}>
          <Text style={{ fontSize: 12, color: '#C7D2FE', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 }}>
            {isCur ? 'This Month Spend' : fmtMonth(selectedMonth)}
          </Text>
          <View style={S.rowCenter}>
            {monthlyBudget > 0 && (
              <View style={[S.statusPill, { backgroundColor: statusCol + '26' }]}>
                <View style={[S.dot6, { backgroundColor: statusCol }]} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: statusCol }}>{statusLabel}</Text>
              </View>
            )}
            <TouchableOpacity style={{ marginLeft: 10 }} onPress={() => setShowBud(true)}>
              <MaterialCommunityIcons name="pencil-outline" size={18} color="#C7D2FE" />
            </TouchableOpacity>
          </View>
        </View>

        <Text style={[S.num, { fontSize: 36, fontWeight: '800', color: '#FFFFFF', marginVertical: 12, letterSpacing: -0.5 }]}>
          {fmtCurrency(total)}
        </Text>

        <View style={[S.rowBetween, { marginBottom: monthlyBudget > 0 ? 14 : 0 }]}>
          <View>
            <Text style={{ fontSize: 11, color: '#A5B4FC' }}>{isCur ? 'Today' : 'Transactions'}</Text>
            <Text style={[S.num, { fontSize: 17, fontWeight: '700', color: '#FFFFFF', marginTop: 2 }]}>
              {isCur ? fmtCurrency(today) : list.length}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ fontSize: 11, color: '#A5B4FC' }}>Remaining</Text>
            <Text style={[S.num, { fontSize: 17, fontWeight: '700', color: statusCol, marginTop: 2 }]}>
              {fmtCurrency(st.rem)}
            </Text>
          </View>
        </View>

        {monthlyBudget > 0 && (
          <View>
            <ProgressBar pct={st.pct} color={statusCol} trackColor="rgba(255,255,255,0.16)" height={7} />
            <View style={[S.rowBetween, { marginTop: 8 }]}>
              <Text style={[S.num, { fontSize: 11, color: '#C7D2FE' }]}>{st.pct.toFixed(0)}% used</Text>
              <Text style={[S.num, { fontSize: 11, color: '#C7D2FE' }]}>
                Budget: {fmtCurrency(monthlyBudget)} {syncBudget ? '• Synced' : '• Manual'}
              </Text>
            </View>
          </View>
        )}
      </View>

      <CreditCardCard
        spent={ccTotal} count={ccList.length} total={total} limit={creditLimit}
        label={`Credit Card (${fmtMonth(selectedMonth, true)})`} onEditLimit={() => setShowBud(true)}
      />

      <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[S.rowBetween, { marginBottom: 12 }]}>
          <Text style={[S.cardTitle, { color: theme.text, marginBottom: 0 }]}>Category Budgets</Text>
          <TouchableOpacity onPress={() => setShowBud(true)}>
            <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>Manage</Text>
          </TouchableOpacity>
        </View>
        {categories.filter((c) => c.budget > 0).slice(0, 4).map((cat) => {
          const sp = list.filter((e) => e.categoryId === cat.id).reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
          const cs = budgetStatus(sp, cat.budget);
          return (
            <View key={cat.id} style={{ marginBottom: 12 }}>
              <View style={[S.rowCenter, { marginBottom: 5 }]}>
                <Text style={{ marginRight: 8, fontSize: 15 }}>{cat.icon}</Text>
                <Text style={{ flex: 1, color: theme.text, fontSize: 14, fontWeight: '500' }}>{cat.name}</Text>
                <Text style={[S.num, { color: theme.sub, fontSize: 12 }]}>{fmtCurrency(sp)} / {fmtCurrency(cat.budget)}</Text>
              </View>
              <ProgressBar
                pct={cs.pct} height={5} trackColor={theme.border}
                color={cs.status === 'exceeded' ? theme.danger : cs.status === 'warning' ? theme.warning : cat.color}
              />
            </View>
          );
        })}
      </View>

      <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[S.rowBetween, { marginBottom: 8 }]}>
          <Text style={[S.cardTitle, { color: theme.text, marginBottom: 0 }]}>
            {isCur ? 'Recent Transactions' : `${fmtMonth(selectedMonth, true)} Expenses`}
          </Text>
          <TouchableOpacity onPress={() => navigate('transactions')}>
            <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>See All</Text>
          </TouchableOpacity>
        </View>
        {list.length === 0 ? (
          <Text style={[S.emptyTxt, { color: theme.sub }]}>No expenses in {fmtMonth(selectedMonth)}.</Text>
        ) : (
          list.slice(0, 5).map((item) => <TxRow key={item.id} item={item} />)
        )}
      </View>

      <BudgetModal visible={showBud} onClose={() => setShowBud(false)} />
    </ScrollView>
  );
}

function PlannerScreen({ onOpenExport }) {
  const {
    theme, isDark, setIsDark, planner, setSalary, setBucketPct, resetSplits,
    savePlanItem, deletePlanItem, selectedMonth, setSelectedMonth,
    monthExpenses, budgetStatus,
  } = useApp();

  const [salaryTxt, setSalaryTxt] = useState(String(planner.salary || ''));
  const [draft, setDraft] = useState(null);
  const [itemForm, setItemForm] = useState(null);

  useEffect(() => {
    setSalaryTxt(planner.salary > 0 ? String(planner.salary) : '');
  }, [planner.salary]);

  const salary = planner.salary || 0;
  const needsCap = Math.round(((salary * (planner.splits.needs || 0)) / 100) * 100) / 100;
  const monthList = monthExpenses(selectedMonth);
  const monthSpent = monthList.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const needsStatus = budgetStatus(monthSpent, needsCap);
  const needsCol = needsStatus.status === 'exceeded' ? theme.danger : needsStatus.status === 'warning' ? theme.warning : theme.success;

  const commitDraft = (bucket, mode, text) => {
    const num = parseFloat(text);
    if (!Number.isFinite(num) || num < 0) { setDraft(null); return; }
    if (mode === 'pct') {
      setBucketPct(bucket, num);
    } else if (salary > 0) {
      setBucketPct(bucket, (num / salary) * 100);
    }
    setDraft(null);
  };

  const handleSaveItem = () => {
    if (!itemForm) return;
    if (!itemForm.title.trim()) return Alert.alert('Error', 'Enter a title/description');
    const amt = parseFloat(itemForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) return Alert.alert('Error', 'Enter a valid amount');
    savePlanItem(itemForm.bucket, { title: itemForm.title.trim(), amount: amt }, itemForm.editId);
    setItemForm(null);
  };

  return (
    <KeyboardAvoidingView style={S.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={[S.flex, { backgroundColor: theme.bg }]} contentContainerStyle={S.padBot} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <View>
            <Text style={{ fontSize: 13, color: theme.sub, fontWeight: '500' }}>50 / 30 / 20 Rule</Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: theme.text, letterSpacing: -0.5 }}>Salary Planner</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onOpenExport}>
              <MaterialCommunityIcons name="database-export-outline" size={20} color={theme.text} />
            </TouchableOpacity>
            <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => setIsDark((d) => !d)}>
              <MaterialCommunityIcons name={isDark ? 'weather-sunny' : 'weather-night'} size={20} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        <MonthBar monthKey={selectedMonth} onChange={setSelectedMonth} theme={theme} />

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={S.rowBetween}>
            <Text style={[S.microLabel, { color: theme.sub, marginBottom: 4 }]}>Monthly Salary (After-Tax)</Text>
            <TouchableOpacity onPress={resetSplits}>
              <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600' }}>Reset 50/30/20</Text>
            </TouchableOpacity>
          </View>
          <View style={[S.rowCenter, { marginTop: 6 }]}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: theme.primary, marginRight: 8 }}>₹</Text>
            <TextInput
              style={[S.input, S.num, { fontSize: 22, fontWeight: '700', color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
              value={salaryTxt}
              onChangeText={(t) => { setSalaryTxt(t); setSalary(t); }}
              keyboardType="decimal-pad" placeholder="Enter monthly salary" placeholderTextColor={theme.sub}
            />
          </View>
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={S.rowBetween}>
            <Text style={[S.cardTitle, { color: theme.text, marginBottom: 4 }]}>
              Needs Monitor ({fmtMonth(selectedMonth, true)})
            </Text>
            <Text style={[S.num, { fontSize: 12, fontWeight: '700', color: needsCol }]}>
              {needsStatus.pct.toFixed(0)}%
            </Text>
          </View>
          <View style={[S.rowBetween, { marginVertical: 8 }]}>
            <View>
              <Text style={{ fontSize: 11, color: theme.sub }}>Spent ({monthList.length} txns)</Text>
              <Text style={[S.num, { fontSize: 20, fontWeight: '800', color: theme.text }]}>{fmtCurrency(monthSpent)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 11, color: theme.sub }}>Allowed ({planner.splits.needs}% Needs)</Text>
              <Text style={[S.num, { fontSize: 20, fontWeight: '800', color: theme.primary }]}>{fmtCurrency(needsCap)}</Text>
            </View>
          </View>
          <ProgressBar pct={needsStatus.pct} color={needsCol} trackColor={theme.border} height={7} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: needsCol, marginTop: 8 }}>
            {needsCap <= 0
              ? 'Set a monthly salary above to monitor spending'
              : needsStatus.status === 'exceeded'
              ? `Exceeded Needs cap by ${fmtCurrency(Math.abs(needsStatus.rem))}`
              : needsStatus.status === 'warning'
              ? `Approaching cap (${fmtCurrency(needsStatus.rem)} left)`
              : `On track (${fmtCurrency(needsStatus.rem)} remaining)`}
          </Text>
        </View>

        {BUCKET_META.map((b) => {
          const pct = planner.splits[b.key] || 0;
          const bucketAmt = Math.round(((salary * pct) / 100) * 100) / 100;
          const items = planner.items[b.key] || [];
          const allocated = items.reduce((s, it) => s + (parseFloat(it.amount) || 0), 0);
          const unallocated = bucketAmt - allocated;
          const isOverAlloc = unallocated < 0;

          const isEditingPct = draft?.bucket === b.key && draft?.mode === 'pct';
          const isEditingAmt = draft?.bucket === b.key && draft?.mode === 'amt';
          const showAddForm = itemForm?.bucket === b.key;

          return (
            <View key={b.key} style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border, borderLeftWidth: 4, borderLeftColor: b.color }]}>
              <View style={S.rowBetween}>
                <View style={S.rowCenter}>
                  <View style={[S.squircle36, { backgroundColor: b.color + '1A', marginRight: 10 }]}>
                    <MaterialCommunityIcons name={b.icon} size={19} color={b.color} />
                  </View>
                  <Text style={[S.cardTitle, { color: theme.text, marginBottom: 0 }]}>{b.label}</Text>
                </View>
                <TouchableOpacity
                  style={[S.pillBtn, { backgroundColor: b.color + '1A' }]}
                  onPress={() => setItemForm({ bucket: b.key, editId: null, title: '', amount: '' })}
                >
                  <MaterialCommunityIcons name="plus" size={15} color={b.color} />
                  <Text style={{ color: b.color, fontSize: 12, fontWeight: '700' }}>Add Item</Text>
                </TouchableOpacity>
              </View>

              <View style={[S.rowBetween, { marginTop: 12, gap: 10 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, color: theme.sub, marginBottom: 4 }}>Split (%)</Text>
                  <View style={S.rowCenter}>
                    <TextInput
                      style={[S.splitInput, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
                      value={isEditingPct ? draft.text : String(pct)}
                      onFocus={() => setDraft({ bucket: b.key, mode: 'pct', text: String(pct) })}
                      onChangeText={(t) => setDraft({ bucket: b.key, mode: 'pct', text: t })}
                      onEndEditing={(e) => commitDraft(b.key, 'pct', e.nativeEvent.text)}
                      keyboardType="decimal-pad"
                    />
                    <Text style={{ color: theme.sub, fontWeight: '700', marginLeft: 4 }}>%</Text>
                  </View>
                </View>
                <View style={{ flex: 1.6 }}>
                  <Text style={{ fontSize: 11, color: theme.sub, marginBottom: 4 }}>Budget Amount (₹)</Text>
                  <View style={S.rowCenter}>
                    <Text style={{ color: b.color, fontWeight: '700', marginRight: 4 }}>₹</Text>
                    <TextInput
                      style={[S.splitInput, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
                      value={isEditingAmt ? draft.text : String(Math.round(bucketAmt))}
                      onFocus={() => setDraft({ bucket: b.key, mode: 'amt', text: String(Math.round(bucketAmt)) })}
                      onChangeText={(t) => setDraft({ bucket: b.key, mode: 'amt', text: t })}
                      onEndEditing={(e) => commitDraft(b.key, 'amt', e.nativeEvent.text)}
                      keyboardType="decimal-pad"
                    />
                  </View>
                </View>
              </View>

              <View style={[S.unallocBar, { backgroundColor: theme.bg, borderColor: isOverAlloc ? theme.danger : theme.border }]}>
                <Text style={[S.num, { fontSize: 12, color: theme.sub }]}>
                  Allocated: <Text style={{ color: theme.text, fontWeight: '600' }}>{fmtCurrency(allocated)}</Text>
                </Text>
                <Text style={[S.num, { fontSize: 12, fontWeight: '700', color: isOverAlloc ? theme.danger : theme.success }]}>
                  {isOverAlloc ? `Over by ${fmtCurrency(Math.abs(unallocated))}` : `Unallocated: ${fmtCurrency(unallocated)}`}
                </Text>
              </View>

              {showAddForm && (
                <View style={[S.box, { backgroundColor: theme.bg, borderColor: theme.border, marginTop: 10, marginBottom: 4 }]}>
                  <Text style={[S.microLabel, { color: theme.sub }]}>
                    {itemForm.editId ? `Edit ${b.label} Item` : `New ${b.label} Item`}
                  </Text>
                  <TextInput
                    style={[S.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 8 }]}
                    value={itemForm.title}
                    onChangeText={(t) => setItemForm((f) => ({ ...f, title: t }))}
                    placeholder={b.placeholder} placeholderTextColor={theme.sub}
                  />
                  <TextInput
                    style={[S.input, S.num, { color: theme.text, borderColor: theme.border, backgroundColor: theme.surface, marginBottom: 10 }]}
                    value={itemForm.amount}
                    onChangeText={(t) => setItemForm((f) => ({ ...f, amount: t }))}
                    placeholder="Allocated amount (₹)" placeholderTextColor={theme.sub} keyboardType="decimal-pad"
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity style={[S.outlineBtn, { flex: 1, borderColor: theme.border, padding: 10 }]} onPress={() => setItemForm(null)}>
                      <Text style={{ color: theme.text, fontSize: 13 }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[S.primaryBtn, { flex: 1, backgroundColor: b.color, padding: 10 }]} onPress={handleSaveItem}>
                      <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>{itemForm.editId ? 'Update' : 'Save'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {items.length === 0 ? (
                <Text style={{ fontSize: 12, color: theme.sub, textAlign: 'center', paddingTop: 10 }}>
                  No items yet. Tap "+ Add Item" to plan {b.label.toLowerCase()}.
                </Text>
              ) : (
                items.map((it) => (
                  <View key={it.id} style={[S.planItemRow, { borderTopColor: theme.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }}>{it.title}</Text>
                    </View>
                    <Text style={[S.num, { fontSize: 14, fontWeight: '700', color: b.color, marginRight: 10 }]}>
                      {fmtCurrency(it.amount)}
                    </Text>
                    <TouchableOpacity
                      style={[S.iconSm, { backgroundColor: theme.primary + '1A', marginRight: 6 }]}
                      onPress={() => setItemForm({ bucket: b.key, editId: it.id, title: it.title, amount: String(it.amount) })}
                    >
                      <MaterialCommunityIcons name="pencil" size={15} color={theme.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[S.iconSm, { backgroundColor: theme.danger + '1A' }]}
                      onPress={() => Alert.alert('Delete Item?', `Remove "${it.title}"?`, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deletePlanItem(b.key, it.id) },
                      ])}
                    >
                      <MaterialCommunityIcons name="delete" size={15} color={theme.danger} />
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function TransactionsScreen({ onOpenExport }) {
  const { theme, expenses, categories, selectedMonth, setSelectedMonth } = useApp();
  const [q, setQ] = useState('');
  const [scope, setScope] = useState('month');
  const [ccOnly, setCcOnly] = useState(false);

  const base = scope === 'month' ? expenses.filter((e) => (e.date || '').startsWith(selectedMonth)) : expenses;
  const query = q.trim().toLowerCase();
  const list = sortNewest(base).filter((item) => {
    if (ccOnly && item.paymentMethod !== 'credit_card') return false;
    if (!query) return true;
    const cat = categories.find((c) => c.id === item.categoryId);
    return (
      (cat?.name || '').toLowerCase().includes(query) ||
      (item.notes || '').toLowerCase().includes(query) ||
      pmLabel(item.paymentMethod).toLowerCase().includes(query) ||
      toDisp(item.date).includes(query) ||
      String(item.amount).includes(query)
    );
  });
  const total = list.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);

  return (
    <ScrollView style={[S.flex, { backgroundColor: theme.bg }]} contentContainerStyle={S.padBot} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={S.header}>
        <View>
          <Text style={{ fontSize: 13, color: theme.sub, fontWeight: '500' }}>All Records</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: theme.text, letterSpacing: -0.5 }}>History</Text>
        </View>
        <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onOpenExport}>
          <MaterialCommunityIcons name="database-export-outline" size={20} color={theme.text} />
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 4 }}>
        {[['month', 'By Month'], ['all', 'All Months']].map(([k, lbl]) => (
          <TouchableOpacity key={k} onPress={() => setScope(k)}
            style={[S.pill, { backgroundColor: scope === k ? theme.primary : theme.surface, borderColor: scope === k ? theme.primary : theme.border }]}>
            <Text style={{ color: scope === k ? '#FFF' : theme.text, fontSize: 12, fontWeight: '600' }}>{lbl}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={() => setCcOnly((v) => !v)}
          style={[S.pill, { backgroundColor: ccOnly ? theme.credit : theme.surface, borderColor: ccOnly ? theme.credit : theme.border }]}>
          <MaterialCommunityIcons name="credit-card-outline" size={14} color={ccOnly ? '#FFF' : theme.text} />
          <Text style={{ color: ccOnly ? '#FFF' : theme.text, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>Credit Card</Text>
        </TouchableOpacity>
      </View>

      {scope === 'month' && <MonthBar monthKey={selectedMonth} onChange={setSelectedMonth} theme={theme} />}

      <View style={[S.searchBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <MaterialCommunityIcons name="magnify" size={20} color={theme.sub} />
        <TextInput
          style={{ flex: 1, color: theme.text, fontSize: 14, paddingVertical: 6 }}
          value={q} onChangeText={setQ} placeholder="Search category, note, method, date..." placeholderTextColor={theme.sub}
        />
        {!!q && <TouchableOpacity onPress={() => setQ('')}><MaterialCommunityIcons name="close-circle" size={18} color={theme.sub} /></TouchableOpacity>}
      </View>

      <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={[S.rowBetween, { marginBottom: 8 }]}>
          <Text style={[S.microLabel, { color: theme.sub, marginBottom: 0 }]}>{list.length} Transaction{list.length === 1 ? '' : 's'}</Text>
          <Text style={[S.num, { fontWeight: '700', color: theme.primary }]}>{fmtCurrency(total)}</Text>
        </View>
        {list.length === 0
          ? <Text style={[S.emptyTxt, { color: theme.sub }]}>No matching transactions.</Text>
          : list.map((item) => <TxRow key={item.id} item={item} showNotes />)}
      </View>
    </ScrollView>
  );
}

function AddExpenseScreen() {
  const {
    theme, navigate, addExpense, updateExpense, deleteExpense, duplicateExpense,
    editing, categories, catSpend, budgetStatus,
  } = useApp();

  const [amount, setAmount] = useState('');
  const [catId, setCatId] = useState('');
  const [dispDate, setDispDate] = useState(toDisp(getLocalISO()));
  const [notes, setNotes] = useState('');
  const [pm, setPm] = useState('upi');
  const [showCal, setShowCal] = useState(false);

  useEffect(() => {
    if (editing) {
      setAmount(String(editing.amount ?? ''));
      setCatId(editing.categoryId || '');
      setDispDate(toDisp(editing.date) || toDisp(getLocalISO()));
      setNotes(editing.notes || '');
      setPm(editing.paymentMethod || 'cash');
    } else {
      setAmount(''); setCatId(''); setDispDate(toDisp(getLocalISO())); setNotes(''); setPm('upi');
    }
  }, [editing]);

  const activeMk = toISO(dispDate).slice(0, 7);

  const commit = (iso, amt) => {
    const data = { amount: amt, categoryId: catId, date: iso, notes: notes.trim(), paymentMethod: pm };
    editing ? updateExpense(editing.id, data) : addExpense(data);
    navigate('dashboard');
  };

  const handleSave = () => {
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt <= 0) return Alert.alert('Error', 'Enter a valid amount');
    if (!catId) return Alert.alert('Error', 'Select a category');
    const iso = toISO(dispDate);
    const cat = categories.find((c) => c.id === catId);
    if (cat?.budget > 0 && !editing) {
      const st = budgetStatus(catSpend(catId, iso.slice(0, 7)) + amt, cat.budget);
      if (st.status === 'exceeded') {
        return Alert.alert('Budget Warning', `Exceeds ${cat.name} budget (${fmtCurrency(cat.budget)}). Continue?`, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', onPress: () => commit(iso, amt) },
        ]);
      }
    }
    commit(iso, amt);
  };

  return (
    <KeyboardAvoidingView style={S.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={[S.flex, { backgroundColor: theme.bg }]} contentContainerStyle={S.padBot} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={S.header}>
          <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={() => navigate('dashboard')}>
            <MaterialCommunityIcons name="arrow-left" size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={{ fontSize: 19, fontWeight: '800', color: theme.text }}>{editing ? 'Edit Expense' : 'Add Expense'}</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.microLabel, { color: theme.sub }]}>Amount (₹)</Text>
          <View style={S.rowCenter}>
            <Text style={{ fontSize: 34, fontWeight: '800', color: theme.primary, marginRight: 8 }}>₹</Text>
            <TextInput
              style={[S.num, { fontSize: 34, fontWeight: '800', flex: 1, color: theme.text }]}
              value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.sub}
            />
          </View>
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.microLabel, { color: theme.sub }]}>Category ({fmtMonth(activeMk, true)})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {categories.map((cat) => {
              const sp = catSpend(cat.id, activeMk);
              const st = budgetStatus(sp, cat.budget);
              const sel = catId === cat.id;
              return (
                <TouchableOpacity key={cat.id} onPress={() => setCatId(cat.id)} style={[S.catChip, {
                  backgroundColor: sel ? cat.color : theme.bg,
                  borderColor: st.status === 'exceeded' ? theme.danger : sel ? cat.color : theme.border,
                  borderWidth: st.status === 'exceeded' ? 2 : 1,
                }]}>
                  <Text style={{ fontSize: 18 }}>{cat.icon}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', marginTop: 4, color: sel ? '#FFF' : theme.text }}>{cat.name}</Text>
                  {cat.budget > 0 && (
                    <Text style={[S.num, { fontSize: 9, marginTop: 2, color: sel ? '#FFF' : st.status === 'exceeded' ? theme.danger : theme.sub }]}>
                      {fmtCurrency(sp)}/{fmtCurrency(cat.budget)}
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.microLabel, { color: theme.sub }]}>Date</Text>
          <TouchableOpacity style={[S.dateBtn, { borderColor: theme.border, backgroundColor: theme.bg }]} onPress={() => setShowCal(true)}>
            <MaterialCommunityIcons name="calendar-outline" size={22} color={theme.primary} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={[S.num, { fontSize: 16, fontWeight: '700', color: theme.text }]}>{dispDate}</Text>
              <Text style={{ fontSize: 11, color: theme.sub }}>DD-MM-YYYY</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={theme.sub} />
          </TouchableOpacity>
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.microLabel, { color: theme.sub }]}>Payment Method</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PAYMENT_METHODS.map((p) => {
              const sel = pm === p.id;
              const bg = p.id === 'credit_card' ? theme.credit : theme.primary;
              return (
                <TouchableOpacity key={p.id} onPress={() => setPm(p.id)}
                  style={[S.pill, { backgroundColor: sel ? bg : theme.bg, borderColor: sel ? bg : theme.border }]}>
                  <MaterialCommunityIcons name={p.icon} size={15} color={sel ? '#FFF' : theme.text} />
                  <Text style={{ color: sel ? '#FFF' : theme.text, fontSize: 12, fontWeight: '600', marginLeft: 5 }}>{p.name}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.microLabel, { color: theme.sub }]}>Notes (Optional)</Text>
          <TextInput
            style={[S.textArea, { color: theme.text, borderColor: theme.border, backgroundColor: theme.bg }]}
            value={notes} onChangeText={setNotes} placeholder="Add note..." placeholderTextColor={theme.sub} multiline
          />
        </View>

        <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
          <TouchableOpacity style={[S.primaryBtn, { backgroundColor: theme.primary }]} onPress={handleSave}>
            <Text style={S.primaryBtnTxt}>{editing ? 'Update Expense' : 'Add Expense'}</Text>
          </TouchableOpacity>
          {editing && (
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
              <TouchableOpacity style={[S.outlineBtn, { flex: 1, borderColor: theme.border }]} onPress={() => { duplicateExpense(editing); navigate('dashboard'); }}>
                <MaterialCommunityIcons name="content-copy" size={18} color={theme.primary} />
                <Text style={{ color: theme.primary, fontWeight: '600' }}>Duplicate</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[S.outlineBtn, { flex: 1, borderColor: theme.danger }]} onPress={() => Alert.alert('Delete?', 'Remove this expense?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => { deleteExpense(editing.id); navigate('dashboard'); } },
              ])}>
                <MaterialCommunityIcons name="delete" size={18} color={theme.danger} />
                <Text style={{ color: theme.danger, fontWeight: '600' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <DatePickerModal visible={showCal} onClose={() => setShowCal(false)} onSelect={setDispDate} initialDate={dispToDate(dispDate)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AnalyticsScreen({ onOpenExport }) {
  const {
    theme, expenses, categories, monthlyBudget, syncBudget, creditLimit,
    selectedMonth, setSelectedMonth, monthlySummaries, catAllTime, budgetStatus,
  } = useApp();
  const [period, setPeriod] = useState('month');
  const [expCat, setExpCat] = useState(null);

  const filtered = period === 'month'
    ? expenses.filter((e) => (e.date || '').startsWith(selectedMonth))
    : period === 'week'
    ? (() => {
        const end = getLocalISO();
        const s = new Date(); s.setDate(s.getDate() - 6);
        const start = getLocalISO(s);
        return expenses.filter((e) => (e.date || '') >= start && (e.date || '') <= end);
      })()
    : expenses;

  const total = filtered.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const st = budgetStatus(total, monthlyBudget);
  const ccList = filtered.filter((e) => e.paymentMethod === 'credit_card');
  const ccTotal = ccList.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
  const summaries = monthlySummaries();

  const pmMap = {};
  const catMap = {};
  filtered.forEach((e) => {
    const amt = parseFloat(e.amount) || 0;
    const p = e.paymentMethod || 'cash';
    pmMap[p] = (pmMap[p] || 0) + amt;
    catMap[e.categoryId] = (catMap[e.categoryId] || 0) + amt;
  });

  const pmRows = Object.entries(pmMap).map(([id, amt]) => ({
    id, amt, pct: total > 0 ? (amt / total) * 100 : 0,
    icon: PAYMENT_METHODS.find((p) => p.id === id)?.icon || 'cash',
  })).sort((a, b) => b.amt - a.amt);

  const catRows = Object.entries(catMap).map(([id, amt]) => ({
    id, amt, pct: total > 0 ? (amt / total) * 100 : 0,
    cat: categories.find((c) => c.id === id),
    all: catAllTime(id),
  })).sort((a, b) => b.amt - a.amt);

  return (
    <ScrollView style={[S.flex, { backgroundColor: theme.bg }]} contentContainerStyle={S.padBot} showsVerticalScrollIndicator={false}>
      <View style={S.header}>
        <View>
          <Text style={{ fontSize: 13, color: theme.sub, fontWeight: '500' }}>Insights</Text>
          <Text style={{ fontSize: 26, fontWeight: '800', color: theme.text, letterSpacing: -0.5 }}>Analytics</Text>
        </View>
        <TouchableOpacity style={[S.headerBtn, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onOpenExport}>
          <MaterialCommunityIcons name="database-export-outline" size={20} color={theme.text} />
        </TouchableOpacity>
      </View>

      <View style={[S.periodBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {[['month', 'By Month'], ['week', 'Last 7 Days'], ['all', 'All Months']].map(([k, lbl]) => (
          <TouchableOpacity key={k} onPress={() => setPeriod(k)}
            style={[S.periodBtn, period === k && { backgroundColor: theme.primary }]}>
            <Text style={{ color: period === k ? '#FFF' : theme.sub, fontWeight: '600', fontSize: 13 }}>{lbl}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {period === 'month' && <MonthBar monthKey={selectedMonth} onChange={setSelectedMonth} theme={theme} />}

      <View style={{ flexDirection: 'row', paddingHorizontal: 16, marginTop: 12, gap: 10 }}>
        <View style={[S.sumCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ fontSize: 12, color: theme.sub }}>
            {period === 'month' ? fmtMonth(selectedMonth, true) : period === 'week' ? 'Last 7 Days' : 'All-Time Total'}
          </Text>
          <Text style={[S.num, { fontSize: 20, fontWeight: '800', color: theme.primary, marginTop: 4 }]}>{fmtCurrency(total)}</Text>
        </View>
        <View style={[S.sumCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={{ fontSize: 12, color: theme.sub }}>{period === 'all' ? 'Months Tracked' : 'Transactions'}</Text>
          <Text style={[S.num, { fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 4 }]}>
            {period === 'all' ? summaries.length : filtered.length}
          </Text>
        </View>
      </View>

      <CreditCardCard
        spent={ccTotal} count={ccList.length} total={total} limit={period === 'month' ? creditLimit : 0}
        label={period === 'month' ? `Credit Card (${fmtMonth(selectedMonth, true)})` : period === 'week' ? 'Credit Card (7 Days)' : 'Credit Card (All Time)'}
      />

      {period === 'month' && monthlyBudget > 0 && (
        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.cardTitle, { color: theme.text }]}>
            Budget Status ({fmtMonth(selectedMonth, true)}) {syncBudget ? '• Synced' : '• Manual'}
          </Text>
          <Text style={[S.num, { color: theme.text, marginBottom: 8 }]}>Spent: {fmtCurrency(total)} / {fmtCurrency(monthlyBudget)}</Text>
          <ProgressBar
            pct={st.pct} height={7} trackColor={theme.border}
            color={st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : theme.success}
          />
          <Text style={{ marginTop: 8, fontWeight: '600', color: st.status === 'exceeded' ? theme.danger : st.status === 'warning' ? theme.warning : theme.success }}>
            {st.status === 'exceeded' ? 'Budget Exceeded' : st.status === 'warning' ? 'Approaching Limit' : 'On Track'}
          </Text>
        </View>
      )}

      {period === 'all' && (
        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.cardTitle, { color: theme.text }]}>All Months Individually</Text>
          <Text style={{ fontSize: 12, color: theme.sub, marginTop: -8, marginBottom: 8 }}>Tap any month to inspect its breakdown</Text>
          {summaries.length === 0 ? (
            <Text style={[S.emptyTxt, { color: theme.sub }]}>No monthly history yet.</Text>
          ) : summaries.map((m) => (
            <TouchableOpacity key={m.month} style={[S.txRow, { borderBottomColor: theme.border }]} onPress={() => { setSelectedMonth(m.month); setPeriod('month'); }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>{fmtMonth(m.month)}</Text>
                <Text style={{ fontSize: 12, color: theme.sub, marginTop: 2 }}>
                  {m.count} txn{m.count === 1 ? '' : 's'}{m.credit > 0 ? ` • Credit: ${fmtCurrency(m.credit)}` : ''}
                </Text>
              </View>
              <Text style={[S.num, { fontSize: 15, fontWeight: '700', color: theme.primary, marginRight: 4 }]}>{fmtCurrency(m.total)}</Text>
              <MaterialCommunityIcons name="chevron-right" size={20} color={theme.sub} />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {pmRows.length > 0 && (
        <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[S.cardTitle, { color: theme.text }]}>Payment Method Breakdown</Text>
          {pmRows.map((p) => (
            <View key={p.id} style={[S.rowBetween, { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: theme.border }]}>
              <View style={S.rowCenter}>
                <MaterialCommunityIcons name={p.icon} size={18} color={p.id === 'credit_card' ? theme.credit : theme.primary} />
                <Text style={{ color: theme.text, marginLeft: 8, fontWeight: '500' }}>{pmLabel(p.id)}</Text>
              </View>
              <Text style={[S.num, { color: theme.text, fontWeight: '600' }]}>
                {fmtCurrency(p.amt)} <Text style={{ color: theme.sub, fontWeight: '400', fontSize: 12 }}>({p.pct.toFixed(0)}%)</Text>
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={[S.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[S.cardTitle, { color: theme.text }]}>Category Breakdown</Text>
        <Text style={{ fontSize: 12, color: theme.sub, marginTop: -8, marginBottom: 8 }}>Tap a category for month-by-month history</Text>
        {catRows.length === 0 ? (
          <Text style={[S.emptyTxt, { color: theme.sub }]}>No expenses for this period.</Text>
        ) : catRows.map((row) => {
          const open = expCat === row.id;
          const bud = row.cat?.budget || 0;
          const cs = budgetStatus(row.amt, bud);
          const avg = row.all.monthsCount > 0 ? row.all.total / row.all.monthsCount : 0;
          return (
            <View key={row.id} style={{ borderBottomWidth: 1, borderBottomColor: theme.border, paddingVertical: 10 }}>
              <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'flex-start' }} onPress={() => setExpCat(open ? null : row.id)}>
                <View style={[S.squircle42, { backgroundColor: (row.cat?.color || theme.primary) + '22', marginRight: 12 }]}>
                  <Text style={{ fontSize: 18 }}>{row.cat?.icon || '📦'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={S.rowBetween}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: theme.text }}>{row.cat?.name || 'Unknown'}</Text>
                    <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.sub} />
                  </View>
                  <Text style={[S.num, { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 2 }]}>
                    {fmtCurrency(row.amt)} <Text style={{ color: theme.sub, fontWeight: '400' }}>({row.pct.toFixed(1)}%)</Text>
                  </Text>
                  <Text style={[S.num, { fontSize: 11, color: theme.sub, marginTop: 3 }]}>
                    All-time: {fmtCurrency(row.all.total)} across {row.all.monthsCount} {row.all.monthsCount === 1 ? 'month' : 'months'} (avg {fmtCurrency(avg)}/mo)
                  </Text>
                  {period === 'month' && bud > 0 && (
                    <View style={{ marginTop: 6 }}>
                      <Text style={[S.num, { fontSize: 11, marginBottom: 3, color: cs.status === 'exceeded' ? theme.danger : cs.status === 'warning' ? theme.warning : theme.sub }]}>
                        Budget: {fmtCurrency(row.amt)} / {fmtCurrency(bud)}
                      </Text>
                      <ProgressBar pct={cs.pct} height={5} trackColor={theme.border}
                        color={cs.status === 'exceeded' ? theme.danger : cs.status === 'warning' ? theme.warning : row.cat?.color || theme.primary} />
                    </View>
                  )}
                </View>
              </TouchableOpacity>
              {open && (
                <View style={[S.catHistBox, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                  <Text style={[S.microLabel, { color: theme.sub }]}>Monthly History ({row.all.monthsCount} mo)</Text>
                  {row.all.months.map((m) => (
                    <TouchableOpacity key={m.month} style={[S.rowBetween, { paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.border }]}
                      onPress={() => { setSelectedMonth(m.month); setPeriod('month'); }}>
                      <Text style={{ fontSize: 13, color: theme.text }}>{fmtMonth(m.month)}</Text>
                      <Text style={[S.num, { fontSize: 13, fontWeight: '600', color: theme.primary }]}>
                        {fmtCurrency(m.amount)} <Text style={{ color: theme.sub, fontSize: 11 }}>({m.count})</Text>
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function AppContent() {
  const { screen, navigate, theme, isDark } = useApp();
  const [showExport, setShowExport] = useState(false);

  const navItem = (sc, icon, label) => {
    const active = screen === sc;
    return (
      <TouchableOpacity
        key={sc}
        onPress={() => navigate(sc)}
        style={[S.dockItem, active && { backgroundColor: theme.primary + '1A' }]}
      >
        <MaterialCommunityIcons name={icon} size={22} color={active ? theme.primary : theme.sub} />
        <Text style={{ fontSize: 10, fontWeight: active ? '700' : '500', marginTop: 2, color: active ? theme.primary : theme.sub }}>
          {label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[S.flex, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={theme.bg} />
      {screen === 'dashboard' && <DashboardScreen onOpenExport={() => setShowExport(true)} />}
      {screen === 'transactions' && <TransactionsScreen onOpenExport={() => setShowExport(true)} />}
      {screen === 'add' && <AddExpenseScreen />}
      {screen === 'analytics' && <AnalyticsScreen onOpenExport={() => setShowExport(true)} />}
      {screen === 'planner' && <PlannerScreen onOpenExport={() => setShowExport(true)} />}

      {/* Symmetrical 5-Tab Floating Bottom Dock */}
      <View style={[S.floatingDock, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        {navItem('dashboard', 'view-dashboard-outline', 'Home')}
        {navItem('transactions', 'history', 'History')}
        <TouchableOpacity
          onPress={() => navigate('add')}
          style={[S.dockAddBtn, { backgroundColor: theme.primary, shadowColor: theme.primary }]}
          accessibilityLabel="Add Expense"
        >
          <MaterialCommunityIcons name="plus" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        {navItem('analytics', 'chart-pie', 'Stats')}
        {navItem('planner', 'scale-balance', 'Planner')}
      </View>

      <ExportModal visible={showExport} onClose={() => setShowExport(false)} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

const S = StyleSheet.create({
  flex: { flex: 1 },
  padBot: { paddingBottom: 118 },
  center: { alignItems: 'center' },
  p6: { padding: 6 },
  num: { fontVariant: ['tabular-nums'] },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingBottom: 10,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 10 : 12,
  },
  headerBtn: {
    width: 40, height: 40, borderRadius: 13, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },
  squircle42: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  squircle36: { width: 36, height: 36, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  iconSm: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },

  monthBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginHorizontal: 16, marginTop: 6, paddingHorizontal: 8, paddingVertical: 8,
    borderRadius: 16, borderWidth: 1,
  },
  monthBarCompact: { marginHorizontal: 0, marginTop: 0, marginBottom: 12 },
  monthTxt: { fontSize: 15, fontWeight: '700' },

  heroCard: {
    marginHorizontal: 16, marginTop: 12, marginBottom: 6, padding: 20,
    borderRadius: 22, borderWidth: 1,
    shadowColor: '#1E1B4B', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, gap: 5 },
  dot6: { width: 6, height: 6, borderRadius: 3 },

  card: {
    marginHorizontal: 16, marginVertical: 7, padding: 16,
    borderRadius: 20, borderWidth: 1,
    shadowColor: '#0F172A', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  },
  sumCard: { flex: 1, padding: 14, borderRadius: 16, borderWidth: 1 },
  box: { padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  secTitle: { fontSize: 15, fontWeight: '700', marginBottom: 10 },
  microLabel: { fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, fontWeight: '700' },
  emptyTxt: { textAlign: 'center', paddingVertical: 18, fontSize: 14 },

  splitInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, fontSize: 15, fontWeight: '700' },
  unallocBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 10, borderWidth: 1, marginTop: 12 },
  planItemRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth },

  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  pillBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, gap: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 10, marginBottom: 4, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, borderWidth: 1, gap: 8 },

  catChip: { alignItems: 'center', paddingHorizontal: 13, paddingVertical: 10, borderRadius: 14, marginRight: 8, minWidth: 82 },
  dateBtn: { flexDirection: 'row', alignItems: 'center', padding: 14, borderWidth: 1, borderRadius: 14 },
  rupeeSm: { fontSize: 20, fontWeight: '700', marginRight: 8 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, padding: 10, fontSize: 15 },
  textArea: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 14, minHeight: 80, maxHeight: 140, textAlignVertical: 'top' },

  primaryBtn: { padding: 15, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  primaryBtnTxt: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  actionRowBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 14, gap: 8 },
  outlineBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 14, borderWidth: 1.5, gap: 6 },

  periodBar: { flexDirection: 'row', marginHorizontal: 16, marginTop: 6, padding: 4, borderRadius: 14, borderWidth: 1 },
  periodBtn: { flex: 1, padding: 10, borderRadius: 10, alignItems: 'center' },
  catHistBox: { marginTop: 10, marginLeft: 54, padding: 10, borderRadius: 12, borderWidth: 1 },

  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.55)' },
  sheet85: { height: '85%', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 16 },
  exportSheet: { height: '72%', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 16, paddingBottom: Platform.OS === 'ios' ? 24 : 16 },
  dateSheet: { maxHeight: '80%', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 16, paddingBottom: Platform.OS === 'ios' ? 28 : 16 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 14 },
  sheetTitle: { fontSize: 19, fontWeight: '800' },

  weekRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 6, borderBottomWidth: 1 },
  weekTxt: { width: '14.285%', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', paddingHorizontal: 10, paddingTop: 4 },
  dayWrap: { width: '14.285%', alignItems: 'center', marginVertical: 3 },
  dayCell: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  colorDot: { width: 34, height: 34, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  colorDotSel: { borderWidth: 3, borderColor: '#FFF', elevation: 4 },

  floatingDock: {
    position: 'absolute', left: 16, right: 16, bottom: Platform.OS === 'ios' ? 24 : 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 26, borderWidth: 1,
    shadowColor: '#0F172A', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  dockItem: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 7, borderRadius: 18, marginHorizontal: 2,
  },
  dockAddBtn: {
    width: 50, height: 50, borderRadius: 18, justifyContent: 'center', alignItems: 'center',
    marginHorizontal: 6, elevation: 6, shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
  },
});