import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  TextInput,
  Alert,
  Modal,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { getAllProfiles, type UserProfile } from '@/lib/profile';
import {
  addContribution,
  deleteContribution,
  subscribeToMonthDues,
  subscribeToAllDues,
  type DuesContribution,
} from '@/lib/dues';
import {
  addFundExpense,
  deleteFundExpense,
  subscribeToFundExpenses,
  EXPENSE_CATEGORIES,
  type FundExpense,
} from '@/lib/fund';
import { useAuth } from '@/contexts/auth-context';

// ─── Types ────────────────────────────────────────────────────────────────────

type MonthOption = { value: string; label: string };
type TabId = 'contributions' | 'expenses' | 'invoice';

const MONTHLY_DUES = 150;

const DEFAULT_AMOUNT = 150;

function buildMonths(): MonthOption[] {
  const today = new Date();
  const out: MonthOption[] = [];
  for (let i = -6; i <= 12; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    out.push({ value, label });
  }
  return out;
}

function initials(name: string) {
  return (name || '?')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function FinanceScreen() {
  const router = useRouter();
  const { user } = useAuth();

  // Active tab
  const [activeTab, setActiveTab] = useState<TabId>('contributions');

  // ── Month picker ──────────────────────────────────────────────────────────
  const months = useMemo(buildMonths, []);
  const todayKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);
  const [selectedMonth, setSelectedMonth] = useState<MonthOption>(
    () => months.find((m) => m.value === todayKey) ?? months[6],
  );
  const monthListRef = useRef<FlatList<MonthOption>>(null);
  useEffect(() => {
    const idx = months.findIndex((m) => m.value === todayKey);
    if (idx < 0) return;
    setTimeout(() => {
      monthListRef.current?.scrollToIndex({ index: idx, viewPosition: 0.5, animated: false });
    }, 120);
  }, []);

  // ── Members ───────────────────────────────────────────────────────────────
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  useEffect(() => {
    getAllProfiles()
      .then((all) => {
        all.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
        setMembers(all);
      })
      .finally(() => setLoadingMembers(false));
  }, []);

  // ── Contribution form ─────────────────────────────────────────────────────
  const [selectedMember, setSelectedMember] = useState<UserProfile | null>(null);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [contribAmount, setContribAmount] = useState(String(DEFAULT_AMOUNT));
  const [savingContrib, setSavingContrib] = useState(false);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.toLowerCase().trim();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.displayName?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q) ||
        m.membershipId?.toLowerCase().includes(q),
    );
  }, [members, memberSearch]);

  // Live contributions for selected month
  const [monthContribs, setMonthContribs] = useState<DuesContribution[]>([]);
  useEffect(() => {
    const unsub = subscribeToMonthDues(selectedMonth.value, setMonthContribs);
    return () => unsub();
  }, [selectedMonth.value]);

  const monthContribTotal = useMemo(
    () => monthContribs.reduce((s, c) => s + c.amount, 0),
    [monthContribs],
  );

  const handleSaveContrib = useCallback(async () => {
    if (!selectedMember) { Alert.alert('Select member', 'Please choose a member first.'); return; }
    const numeric = Number(contribAmount);
    if (!numeric || numeric <= 0) { Alert.alert('Invalid amount', 'Enter a valid amount.'); return; }

    Alert.alert(
      'Record Contribution',
      `Save ₱${numeric.toLocaleString('en-PH')} for ${selectedMember.displayName || selectedMember.email || 'member'} — ${selectedMonth.label}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            setSavingContrib(true);
            try {
              await addContribution({
                uid: selectedMember.uid,
                displayName: selectedMember.displayName || selectedMember.email || 'Member',
                monthKey: selectedMonth.value,
                monthLabel: selectedMonth.label,
                amount: numeric,
                recordedBy: user?.uid ?? '',
                recordedByName: user?.displayName || user?.email || 'Finance Officer',
              });
              setSelectedMember(null);
              setContribAmount(String(DEFAULT_AMOUNT));
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Could not save.');
            } finally {
              setSavingContrib(false);
            }
          },
        },
      ],
    );
  }, [selectedMember, contribAmount, selectedMonth, user]);

  // ── Expense form ──────────────────────────────────────────────────────────
  const [expenseDesc, setExpenseDesc] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenses, setExpenses] = useState<FundExpense[]>([]);

  useEffect(() => {
    const unsub = subscribeToFundExpenses(setExpenses);
    return () => unsub();
  }, []);

  const totalExpenses = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);

  // ── All-time dues (for Invoice tab totals) ────────────────────────────────
  const [allDues, setAllDues] = useState<DuesContribution[]>([]);
  useEffect(() => {
    const unsub = subscribeToAllDues(setAllDues);
    return () => unsub();
  }, []);

  const totalAllContribs = useMemo(() => allDues.reduce((s, c) => s + c.amount, 0), [allDues]);
  const clubFundBalance = totalAllContribs - totalExpenses;

  /** uid → sum of all their contributions (all time) */
  const memberTotalMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of allDues) {
      map[d.uid] = (map[d.uid] ?? 0) + d.amount;
    }
    return map;
  }, [allDues]);

  /** uid → Set of monthKeys they paid */
  const memberPaidMonthsMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const d of allDues) {
      if (!map[d.uid]) map[d.uid] = new Set();
      map[d.uid].add(d.monthKey);
    }
    return map;
  }, [allDues]);

  const handleSendInvoice = useCallback((member: UserProfile) => {
    const email = member.email?.trim();
    if (!email) {
      Alert.alert('No email', `${member.displayName || 'This member'} has no email address saved.`);
      return;
    }

    const paidThisMonth = memberPaidMonthsMap[member.uid]?.has(selectedMonth.value) ?? false;
    const memberTotal = memberTotalMap[member.uid] ?? 0;
    const status = paidThisMonth ? 'PAID ✓' : 'UNPAID – please settle immediately';

    const subject = `[Rotaract] Monthly Dues Invoice – ${selectedMonth.label}`;
    const body = [
      `Dear ${member.displayName || 'Member'},`,
      '',
      `This is your official monthly dues invoice from Rotaract Club of Zamboanga City West.`,
      '',
      '─────────────────────────────',
      `  INVOICE FOR: ${selectedMonth.label}`,
      `  Monthly Dues:   ₱${MONTHLY_DUES.toLocaleString('en-PH')}`,
      `  Status:         ${status}`,
      '─────────────────────────────',
      '',
      '  YOUR CONTRIBUTION SUMMARY',
      `  This month paid:     ₱${paidThisMonth ? MONTHLY_DUES.toLocaleString('en-PH') : '0'}`,
      `  Overall total paid:  ₱${memberTotal.toLocaleString('en-PH')}`,
      '',
      '  CLUB FUND SUMMARY',
      `  Total contributions: ₱${totalAllContribs.toLocaleString('en-PH')}`,
      `  Total expenses:      ₱${totalExpenses.toLocaleString('en-PH')}`,
      `  Net club fund:       ₱${clubFundBalance.toLocaleString('en-PH')}`,
      '─────────────────────────────',
      '',
      paidThisMonth
        ? 'Thank you for paying your dues on time! Your contribution helps sustain club activities.'
        : `Please pay ₱${MONTHLY_DUES.toLocaleString('en-PH')} for ${selectedMonth.label} at your earliest convenience. Kindly coordinate with our Finance Officer.`,
      '',
      'For inquiries, please reply to this email.',
      '',
      'Yours in service,',
      'Finance Officer',
      'Rotaract Club of Zamboanga City West',
    ].join('\n');

    const url = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).catch(() =>
      Alert.alert('Error', 'Could not open the email app on this device.'),
    );
  }, [selectedMonth, memberPaidMonthsMap, memberTotalMap, totalAllContribs, totalExpenses, clubFundBalance]);

  const handleSaveExpense = useCallback(async () => {
    if (!expenseDesc.trim()) { Alert.alert('Description required', 'Enter what the fund was used for.'); return; }
    const numeric = Number(expenseAmount);
    if (!numeric || numeric <= 0) { Alert.alert('Invalid amount', 'Enter a valid expense amount.'); return; }

    Alert.alert(
      'Record Expense',
      `Record ₱${numeric.toLocaleString('en-PH')} for "${expenseDesc.trim()}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: async () => {
            setSavingExpense(true);
            try {
              await addFundExpense({
                description: expenseDesc.trim(),
                amount: numeric,
                category: expenseCategory,
                recordedBy: user?.uid ?? '',
                recordedByName: user?.displayName || user?.email || 'Finance Officer',
              });
              setExpenseDesc('');
              setExpenseAmount('');
              setExpenseCategory(EXPENSE_CATEGORIES[0]);
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Could not save expense.');
            } finally {
              setSavingExpense(false);
            }
          },
        },
      ],
    );
  }, [expenseDesc, expenseAmount, expenseCategory, user]);

  const handleDeleteExpense = (item: FundExpense) => {
    Alert.alert(
      'Delete expense',
      `Remove "${item.description}" (₱${item.amount.toLocaleString('en-PH')})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void deleteFundExpense(item.id).catch(() => Alert.alert('Error', 'Could not delete.')),
        },
      ],
    );
  };

  const handleDeleteContrib = (item: DuesContribution) => {
    Alert.alert(
      'Delete entry',
      `Remove ₱${item.amount.toLocaleString('en-PH')} for ${item.displayName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete', style: 'destructive',
          onPress: () => void deleteContribution(item.id).catch(() => Alert.alert('Error', 'Could not delete.')),
        },
      ],
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={s.screen}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* Top bar */}
      <View style={s.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={20} color="#0f172a" />
        </Pressable>
        <Text style={s.title}>Finance • Club Dues</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Tab switcher */}
      <View style={s.tabBar}>
        <Pressable
          onPress={() => setActiveTab('contributions')}
          style={[s.tab, activeTab === 'contributions' && s.tabActive]}
        >
          <MaterialIcons
            name="payments"
            size={16}
            color={activeTab === 'contributions' ? '#fff' : '#64748b'}
          />
          <Text style={[s.tabTxt, activeTab === 'contributions' && s.tabTxtActive]}>
            Contributions
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('expenses')}
          style={[s.tab, activeTab === 'expenses' && s.tabActiveRed]}
        >
          <MaterialIcons
            name="remove-circle-outline"
            size={16}
            color={activeTab === 'expenses' ? '#fff' : '#64748b'}
          />
          <Text style={[s.tabTxt, activeTab === 'expenses' && s.tabTxtActive]}>
            Fund Expenses
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('invoice')}
          style={[s.tab, activeTab === 'invoice' && s.tabActiveBlue]}
        >
          <MaterialIcons
            name="mail"
            size={16}
            color={activeTab === 'invoice' ? '#fff' : '#64748b'}
          />
          <Text style={[s.tabTxt, activeTab === 'invoice' && s.tabTxtActive]}>
            Invoice
          </Text>
        </Pressable>
      </View>

      {/* ── CONTRIBUTIONS TAB ── */}
      {activeTab === 'contributions' && (
        <>
          {/* Month picker */}
          <View style={s.monthBarWrap}>
            <FlatList
              ref={monthListRef}
              horizontal
              data={months}
              keyExtractor={(m) => m.value}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item }) => {
                const sel = item.value === selectedMonth.value;
                return (
                  <Pressable
                    onPress={() => setSelectedMonth(item)}
                    style={[s.monthChip, sel && s.monthChipSel]}
                  >
                    <Text style={[s.monthChipTxt, sel && s.monthChipTxtSel]}>{item.label}</Text>
                  </Pressable>
                );
              }}
            />
          </View>

          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Add contribution card */}
              <View style={s.card}>
                <View style={s.cardHeader}>
                  <MaterialIcons name="add-circle-outline" size={20} color="#16a34a" />
                  <Text style={s.cardTitle}>Add Contribution</Text>
                </View>

                <View style={s.infoRow}>
                  <MaterialIcons name="calendar-today" size={15} color="#64748b" />
                  <Text style={s.infoRowTxt}>{selectedMonth.label}</Text>
                </View>

                <Text style={s.fieldLabel}>Member</Text>
                <Pressable
                  onPress={() => { setMemberSearch(''); setMemberModalOpen(true); }}
                  style={[s.pickerBtn, selectedMember && s.pickerBtnFilled]}
                >
                  {selectedMember ? (
                    <View style={s.pickerSel}>
                      <View style={s.avatarSm}>
                        <Text style={s.avatarSmTxt}>{initials(selectedMember.displayName || selectedMember.email || '?')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.pickerSelName} numberOfLines={1}>{selectedMember.displayName || '(no name)'}</Text>
                        <Text style={s.pickerSelMeta} numberOfLines={1}>{selectedMember.membershipId || selectedMember.email || ''}</Text>
                      </View>
                      <MaterialIcons name="swap-horiz" size={18} color="#be185d" />
                    </View>
                  ) : (
                    <View style={s.pickerPh}>
                      <MaterialIcons name="person-search" size={18} color="#94a3b8" />
                      <Text style={s.pickerPhTxt}>Tap to select a member…</Text>
                    </View>
                  )}
                </Pressable>

                <Text style={[s.fieldLabel, { marginTop: 14 }]}>Contribution amount (₱)</Text>
                <View style={s.amountRow}>
                  <MaterialIcons name="payments" size={20} color="#be185d" />
                  <TextInput
                    value={contribAmount}
                    onChangeText={setContribAmount}
                    keyboardType="numeric"
                    placeholder="150"
                    placeholderTextColor="#94a3b8"
                    style={s.amountInput}
                  />
                </View>
                <View style={s.quickRow}>
                  {[{ l: '₱150 (default)', v: 150 }, { l: '₱300', v: 300 }, { l: '₱500', v: 500 }, { l: '₱1,000', v: 1000 }].map(({ l, v }) => (
                    <Pressable
                      key={v}
                      onPress={() => setContribAmount(String(v))}
                      style={[s.quickChip, contribAmount === String(v) && s.quickChipActive]}
                    >
                      <Text style={[s.quickChipTxt, contribAmount === String(v) && s.quickChipTxtActive]}>{l}</Text>
                    </Pressable>
                  ))}
                </View>

                <Pressable
                  onPress={() => void handleSaveContrib()}
                  disabled={savingContrib}
                  style={[s.saveBtn, { backgroundColor: '#16a34a' }, savingContrib && { opacity: 0.6 }]}
                >
                  {savingContrib ? <ActivityIndicator size="small" color="#fff" /> : (
                    <>
                      <MaterialIcons name="check-circle" size={18} color="#fff" />
                      <Text style={s.saveBtnTxt}>Save contribution</Text>
                    </>
                  )}
                </Pressable>
              </View>

              {/* Month contributions list */}
              <View style={s.listHeader}>
                <Text style={s.listTitle}>{selectedMonth.label} — {monthContribs.length} record{monthContribs.length !== 1 ? 's' : ''}</Text>
                {monthContribs.length > 0 && (
                  <View style={s.greenPill}>
                    <Text style={s.greenPillTxt}>Total ₱{monthContribTotal.toLocaleString('en-PH')}</Text>
                  </View>
                )}
              </View>

              {monthContribs.length === 0 ? (
                <View style={s.emptyBox}>
                  <MaterialIcons name="receipt-long" size={38} color="#cbd5e1" />
                  <Text style={s.emptyTxt}>No contributions for this month yet.</Text>
                </View>
              ) : (
                <View style={s.card}>
                  {monthContribs.map((item, idx) => (
                    <View key={item.id} style={[s.row, idx < monthContribs.length - 1 && s.rowBorder]}>
                      <View style={s.avatarMd}><Text style={s.avatarMdTxt}>{initials(item.displayName)}</Text></View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.rowName} numberOfLines={1}>{item.displayName}</Text>
                        <Text style={s.rowMeta}>By {item.recordedByName}</Text>
                      </View>
                      <View style={s.rowRight}>
                        <Text style={s.rowAmount}>₱{item.amount.toLocaleString('en-PH')}</Text>
                        <Pressable onPress={() => handleDeleteContrib(item)} hitSlop={8} style={s.delBtn}>
                          <MaterialIcons name="delete-outline" size={15} color="#ef4444" />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </>
      )}

      {/* ── EXPENSES TAB ── */}
      {activeTab === 'expenses' && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Add expense card */}
            <View style={s.card}>
              <View style={s.cardHeader}>
                <MaterialIcons name="remove-circle-outline" size={20} color="#dc2626" />
                <Text style={s.cardTitle}>Record Fund Expense</Text>
              </View>

              <Text style={s.fieldLabel}>Category</Text>
              <Pressable
                onPress={() => setCategoryModalOpen(true)}
                style={[s.pickerBtn, s.pickerBtnFilled, { borderColor: '#fecaca', backgroundColor: '#fff5f5' }]}
              >
                <View style={s.pickerSel}>
                  <MaterialIcons name="label-outline" size={18} color="#dc2626" />
                  <Text style={[s.pickerSelName, { color: '#dc2626', flex: 1 }]}>{expenseCategory}</Text>
                  <MaterialIcons name="expand-more" size={18} color="#dc2626" />
                </View>
              </Pressable>

              <Text style={[s.fieldLabel, { marginTop: 14 }]}>Description</Text>
              <View style={[s.amountRow, { height: 'auto', paddingVertical: 10 }]}>
                <MaterialIcons name="description" size={20} color="#dc2626" />
                <TextInput
                  value={expenseDesc}
                  onChangeText={setExpenseDesc}
                  placeholder="What was the fund used for?"
                  placeholderTextColor="#94a3b8"
                  style={[s.amountInput, { fontSize: 14 }]}
                  multiline
                />
              </View>

              <Text style={[s.fieldLabel, { marginTop: 14 }]}>Amount (₱)</Text>
              <View style={s.amountRow}>
                <MaterialIcons name="money-off" size={20} color="#dc2626" />
                <TextInput
                  value={expenseAmount}
                  onChangeText={setExpenseAmount}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#94a3b8"
                  style={s.amountInput}
                />
              </View>

              <Pressable
                onPress={() => void handleSaveExpense()}
                disabled={savingExpense}
                style={[s.saveBtn, { backgroundColor: '#dc2626' }, savingExpense && { opacity: 0.6 }]}
              >
                {savingExpense ? <ActivityIndicator size="small" color="#fff" /> : (
                  <>
                    <MaterialIcons name="save" size={18} color="#fff" />
                    <Text style={s.saveBtnTxt}>Record expense</Text>
                  </>
                )}
              </Pressable>
            </View>

            {/* Expenses list */}
            <View style={s.listHeader}>
              <Text style={s.listTitle}>All Expenses — {expenses.length} record{expenses.length !== 1 ? 's' : ''}</Text>
              {expenses.length > 0 && (
                <View style={[s.greenPill, { backgroundColor: '#fee2e2' }]}>
                  <Text style={[s.greenPillTxt, { color: '#b91c1c' }]}>Total ₱{totalExpenses.toLocaleString('en-PH')}</Text>
                </View>
              )}
            </View>

            {expenses.length === 0 ? (
              <View style={s.emptyBox}>
                <MaterialIcons name="account-balance" size={38} color="#cbd5e1" />
                <Text style={s.emptyTxt}>No fund expenses recorded yet.</Text>
              </View>
            ) : (
              <View style={s.card}>
                {expenses.map((item, idx) => (
                  <View key={item.id} style={[s.row, idx < expenses.length - 1 && s.rowBorder]}>
                    <View style={[s.avatarMd, { backgroundColor: '#fee2e2' }]}>
                      <MaterialIcons name="receipt" size={18} color="#dc2626" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowName} numberOfLines={2}>{item.description}</Text>
                      <Text style={s.rowMeta}>{item.category} · By {item.recordedByName}</Text>
                    </View>
                    <View style={s.rowRight}>
                      <Text style={[s.rowAmount, { color: '#dc2626' }]}>−₱{item.amount.toLocaleString('en-PH')}</Text>
                      <Pressable onPress={() => handleDeleteExpense(item)} hitSlop={8} style={s.delBtn}>
                        <MaterialIcons name="delete-outline" size={15} color="#ef4444" />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* ── INVOICE TAB ── */}
      {activeTab === 'invoice' && (
        <>
          {/* Month picker (reused) */}
          <View style={s.monthBarWrap}>
            <FlatList
              ref={monthListRef}
              horizontal
              data={months}
              keyExtractor={(m) => m.value}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 10 }}
              onScrollToIndexFailed={() => {}}
              renderItem={({ item }) => {
                const sel = item.value === selectedMonth.value;
                return (
                  <Pressable
                    onPress={() => setSelectedMonth(item)}
                    style={[s.monthChip, sel && s.monthChipSel]}
                  >
                    <Text style={[s.monthChipTxt, sel && s.monthChipTxtSel]}>{item.label}</Text>
                  </Pressable>
                );
              }}
            />
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Club fund summary card */}
            <View style={s.fundSummaryCard}>
              <View style={s.fundSummaryRow}>
                <MaterialIcons name="account-balance-wallet" size={20} color="#fff" />
                <Text style={s.fundSummaryTitle}>Club Fund Balance</Text>
              </View>
              <Text style={s.fundSummaryBalance}>
                ₱{clubFundBalance.toLocaleString('en-PH')}
              </Text>
              <View style={s.fundSummaryStats}>
                <View style={s.fundStat}>
                  <Text style={s.fundStatLabel}>Total Contributions</Text>
                  <Text style={s.fundStatValue}>₱{totalAllContribs.toLocaleString('en-PH')}</Text>
                </View>
                <View style={s.fundStatDivider} />
                <View style={s.fundStat}>
                  <Text style={s.fundStatLabel}>Total Expenses</Text>
                  <Text style={[s.fundStatValue, { color: '#fca5a5' }]}>₱{totalExpenses.toLocaleString('en-PH')}</Text>
                </View>
              </View>
            </View>

            {/* Invoice hint */}
            <View style={s.invoiceHint}>
              <MaterialIcons name="info-outline" size={16} color="#0369a1" />
              <Text style={s.invoiceHintText}>
                Monthly dues: <Text style={{ fontWeight: '700' }}>₱{MONTHLY_DUES}/member</Text>.{' '}
                Tap the mail icon to send an invoice to a member's email.
              </Text>
            </View>

            {/* Month heading */}
            <Text style={s.invoiceMonthLabel}>{selectedMonth.label} — Payment Status</Text>

            {/* Member invoice rows */}
            {loadingMembers ? (
              <ActivityIndicator color="#0369a1" style={{ marginTop: 30 }} />
            ) : members.length === 0 ? (
              <View style={s.emptyBox}>
                <MaterialIcons name="group" size={38} color="#cbd5e1" />
                <Text style={s.emptyTxt}>No members found.</Text>
              </View>
            ) : (
              members.map((member) => {
                const paid = memberPaidMonthsMap[member.uid]?.has(selectedMonth.value) ?? false;
                const memberTotal = memberTotalMap[member.uid] ?? 0;
                const hasEmail = !!(member.email?.trim());
                return (
                  <View key={member.uid} style={s.invoiceMemberCard}>
                    {/* Header row: avatar + name + status */}
                    <View style={s.invoiceCardTop}>
                      <View style={[s.avatarMd, !paid && { backgroundColor: '#94a3b8' }]}>
                        <Text style={s.avatarMdTxt}>{initials(member.displayName || member.email || '?')}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={s.rowName} numberOfLines={1}>
                          {member.displayName || '(no name)'}
                        </Text>
                        <Text style={s.rowMeta} numberOfLines={1}>
                          {member.email || 'No email address'}
                        </Text>
                      </View>
                      <View style={[s.statusBadge, paid ? s.statusPaid : s.statusUnpaid]}>
                        <MaterialIcons
                          name={paid ? 'check-circle' : 'cancel'}
                          size={13}
                          color={paid ? '#166534' : '#991b1b'}
                        />
                        <Text style={[s.statusBadgeTxt, paid ? s.statusPaidTxt : s.statusUnpaidTxt]}>
                          {paid ? 'PAID' : 'UNPAID'}
                        </Text>
                      </View>
                    </View>

                    {/* Stats row */}
                    <View style={s.invoiceStatsRow}>
                      <View style={s.invoiceStat}>
                        <Text style={s.invoiceStatLabel}>This Month</Text>
                        <Text style={[s.invoiceStatValue, { color: paid ? '#16a34a' : '#dc2626' }]}>
                          {paid ? `₱${MONTHLY_DUES.toLocaleString('en-PH')}` : '₱0'}
                        </Text>
                      </View>
                      <View style={s.invoiceStatDivider} />
                      <View style={s.invoiceStat}>
                        <Text style={s.invoiceStatLabel}>Overall Total</Text>
                        <Text style={s.invoiceStatValue}>₱{memberTotal.toLocaleString('en-PH')}</Text>
                      </View>
                      <View style={s.invoiceStatDivider} />
                      <View style={s.invoiceStat}>
                        <Text style={s.invoiceStatLabel}>Amount Due</Text>
                        <Text style={[s.invoiceStatValue, { color: paid ? '#16a34a' : '#dc2626' }]}>
                          {paid ? 'Settled' : `₱${MONTHLY_DUES.toLocaleString('en-PH')}`}
                        </Text>
                      </View>
                    </View>

                    {/* Send Invoice button */}
                    <Pressable
                      onPress={() => handleSendInvoice(member)}
                      style={({ pressed }) => [
                        s.sendInvoiceBtn,
                        !hasEmail && s.sendInvoiceBtnDisabled,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <MaterialIcons name="email" size={18} color="#fff" />
                      <Text style={s.sendInvoiceBtnTxt}>
                        {hasEmail ? 'Send Invoice via Email' : 'No Email Address'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })
            )}
          </ScrollView>
        </>
      )}

      {/* ── Member picker modal ── */}
      <Modal visible={memberModalOpen} animationType="slide" transparent onRequestClose={() => setMemberModalOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setMemberModalOpen(false)} />
        <View style={s.sheet}>
          <View style={s.dragHandle} />
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>Select Member</Text>
            <Pressable onPress={() => setMemberModalOpen(false)} hitSlop={12} style={s.sheetClose}>
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>
          <View style={s.sheetSearch}>
            <MaterialIcons name="search" size={18} color="#94a3b8" />
            <TextInput
              value={memberSearch}
              onChangeText={setMemberSearch}
              placeholder="Search by name, ID or email…"
              placeholderTextColor="#94a3b8"
              style={s.sheetSearchInput}
              autoFocus
            />
          </View>
          {loadingMembers ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator color="#be185d" />
            </View>
          ) : (
            <FlatList
              data={filteredMembers}
              keyExtractor={(m) => m.uid}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={{ alignItems: 'center', paddingTop: 30 }}>
                  <MaterialIcons name="group" size={40} color="#cbd5e1" />
                  <Text style={{ color: '#94a3b8', marginTop: 8 }}>No members found</Text>
                </View>
              }
              renderItem={({ item }) => {
                const sel = selectedMember?.uid === item.uid;
                return (
                  <Pressable
                    onPress={() => { setSelectedMember(item); setMemberModalOpen(false); }}
                    style={({ pressed }) => [s.sheetMemberRow, sel && s.sheetMemberRowSel, pressed && { opacity: 0.8 }]}
                  >
                    <View style={s.avatarMd}><Text style={s.avatarMdTxt}>{initials(item.displayName || item.email || '?')}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowName} numberOfLines={1}>{item.displayName || '(no name)'}</Text>
                      <Text style={s.rowMeta} numberOfLines={1}>{item.membershipId || item.email || ''}</Text>
                    </View>
                    {sel && <MaterialIcons name="check-circle" size={20} color="#be185d" />}
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </Modal>

      {/* ── Category picker modal ── */}
      <Modal visible={categoryModalOpen} animationType="slide" transparent onRequestClose={() => setCategoryModalOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setCategoryModalOpen(false)} />
        <View style={[s.sheet, { height: '55%' }]}>
          <View style={s.dragHandle} />
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>Select Category</Text>
            <Pressable onPress={() => setCategoryModalOpen(false)} hitSlop={12} style={s.sheetClose}>
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>
          <FlatList
            data={[...EXPENSE_CATEGORIES]}
            keyExtractor={(item) => item}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const sel = item === expenseCategory;
              return (
                <Pressable
                  onPress={() => { setExpenseCategory(item); setCategoryModalOpen(false); }}
                  style={({ pressed }) => [s.sheetMemberRow, sel && s.sheetMemberRowSel, pressed && { opacity: 0.8 }]}
                >
                  <MaterialIcons name="label" size={18} color={sel ? '#dc2626' : '#94a3b8'} />
                  <Text style={[s.rowName, { flex: 1, marginLeft: 10 }, sel && { color: '#dc2626' }]}>{item}</Text>
                  {sel && <MaterialIcons name="check-circle" size={20} color="#dc2626" />}
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0',
  },
  backBtn: { marginRight: 8 },
  title: { flex: 1, fontWeight: '700', fontSize: 17, color: '#0f172a' },

  // Tabs
  tabBar: {
    flexDirection: 'row', padding: 8, gap: 8,
    backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0',
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 9, borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  tabActive: { backgroundColor: '#0f172a' },
  tabActiveRed: { backgroundColor: '#dc2626' },
  tabTxt: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  tabTxtActive: { color: '#fff' },

  // Month picker
  monthBarWrap: { backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  monthChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999,
    borderWidth: 1, borderColor: '#e2e8f0', marginHorizontal: 4, backgroundColor: '#f8fafc',
  },
  monthChipSel: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  monthChipTxt: { fontSize: 13, color: '#64748b', fontWeight: '500' },
  monthChipTxtSel: { color: '#fff', fontWeight: '700' },

  // Card
  card: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e2e8f0', padding: 16, marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  cardTitle: { fontWeight: '700', fontSize: 16, color: '#0f172a' },

  infoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#f1f5f9', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, marginBottom: 14,
  },
  infoRowTxt: { fontSize: 14, color: '#475569', fontWeight: '600' },

  fieldLabel: {
    fontSize: 11, fontWeight: '700', color: '#64748b',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6,
  },

  pickerBtn: {
    borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12,
    borderStyle: 'dashed', backgroundColor: '#f8fafc', padding: 12,
  },
  pickerBtnFilled: { borderStyle: 'solid', borderColor: '#fecdd3', backgroundColor: '#fff1f2' },
  pickerPh: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pickerPhTxt: { color: '#94a3b8', fontSize: 14 },
  pickerSel: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pickerSelName: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  pickerSelMeta: { fontSize: 12, color: '#64748b', marginTop: 1 },

  avatarSm: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#be185d', alignItems: 'center', justifyContent: 'center',
  },
  avatarSmTxt: { color: '#fff', fontWeight: '700', fontSize: 13 },

  amountRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc', paddingHorizontal: 12, height: 48, gap: 8,
  },
  amountInput: { flex: 1, fontSize: 22, fontWeight: '700', color: '#0f172a' },

  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 4 },
  quickChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
    backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0',
  },
  quickChipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  quickChipTxt: { fontSize: 12, fontWeight: '600', color: '#475569' },
  quickChipTxtActive: { color: '#fff' },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 999, paddingVertical: 14, marginTop: 14,
  },
  saveBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },

  listHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 8,
  },
  listTitle: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  greenPill: {
    backgroundColor: '#dcfce7', borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  greenPillTxt: { fontSize: 12, fontWeight: '700', color: '#166534' },

  emptyBox: {
    alignItems: 'center', paddingVertical: 30, backgroundColor: '#fff',
    borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', gap: 8,
  },
  emptyTxt: { fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 20 },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  rowBorder: { borderBottomWidth: 1, borderColor: '#f1f5f9' },
  avatarMd: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#be185d',
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  avatarMdTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  rowName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  rowMeta: { fontSize: 11, color: '#94a3b8', marginTop: 1 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  rowAmount: { fontSize: 15, fontWeight: '700', color: '#16a34a' },
  delBtn: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: '#fff1f2',
    alignItems: 'center', justifyContent: 'center',
  },

  // Modals
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '80%',
    backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 10, shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 20,
  },
  dragHandle: {
    width: 40, height: 5, borderRadius: 3, backgroundColor: '#e2e8f0',
    alignSelf: 'center', marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 12,
    borderBottomWidth: 1, borderColor: '#f1f5f9',
  },
  sheetTitle: { fontWeight: '700', fontSize: 17, color: '#0f172a' },
  sheetClose: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: '#f1f5f9',
    alignItems: 'center', justifyContent: 'center',
  },
  sheetSearch: {
    flexDirection: 'row', alignItems: 'center', margin: 14,
    borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0',
    paddingHorizontal: 12, height: 44, backgroundColor: '#f8fafc', gap: 8,
  },
  sheetSearchInput: { flex: 1, fontSize: 14, color: '#0f172a' },
  sheetMemberRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, paddingHorizontal: 4, borderRadius: 12, gap: 10,
  },
  sheetMemberRowSel: { backgroundColor: '#fff1f2' },

  // Invoice tab extras
  tabActiveBlue: { backgroundColor: '#0369a1' },

  fundSummaryCard: {
    borderRadius: 18,
    backgroundColor: '#0369a1',
    padding: 18,
    marginBottom: 12,
  },
  fundSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  fundSummaryTitle: { color: '#e0f2fe', fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 },
  fundSummaryBalance: { color: '#fff', fontWeight: '800', fontSize: 30, letterSpacing: -0.5, marginBottom: 14 },
  fundSummaryStats: {
    flexDirection: 'row', paddingTop: 12,
    borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  fundStat: { flex: 1 },
  fundStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 12 },
  fundStatLabel: { color: '#bae6fd', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  fundStatValue: { color: '#fff', fontWeight: '700', fontSize: 14, marginTop: 2 },

  invoiceHint: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#e0f2fe', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14,
    borderWidth: 1, borderColor: '#bae6fd',
  },
  invoiceHintText: { flex: 1, fontSize: 12, color: '#0c4a6e', lineHeight: 18 },

  invoiceMonthLabel: {
    fontSize: 13, fontWeight: '700', color: '#64748b',
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
  },

  statusBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, flexShrink: 0,
  },
  statusPaid: { backgroundColor: '#dcfce7' },
  statusUnpaid: { backgroundColor: '#fee2e2' },
  statusBadgeTxt: { fontSize: 10, fontWeight: '700' },
  statusPaidTxt: { color: '#166534' },
  statusUnpaidTxt: { color: '#991b1b' },

  /* Invoice member card */
  invoiceMemberCard: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e2e8f0',
    padding: 14, marginBottom: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05, shadowRadius: 4, elevation: 2,
  },
  invoiceCardTop: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12,
  },
  invoiceStatsRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#f8fafc', borderRadius: 12,
    paddingVertical: 10, paddingHorizontal: 6, marginBottom: 12,
  },
  invoiceStat: { flex: 1, alignItems: 'center' },
  invoiceStatDivider: { width: 1, height: 28, backgroundColor: '#e2e8f0' },
  invoiceStatLabel: { fontSize: 9, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.4 },
  invoiceStatValue: { fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 },

  sendInvoiceBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#0369a1', borderRadius: 12,
    paddingVertical: 13,
  },
  sendInvoiceBtnDisabled: { backgroundColor: '#94a3b8' },
  sendInvoiceBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
