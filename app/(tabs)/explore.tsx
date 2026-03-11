import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { SideMenu } from '@/components/side-menu';
import { SwipeToOpenMenu } from '@/components/swipe-to-open-menu';
import { useAuth } from '@/contexts/auth-context';
import { signOut } from '@/lib/auth';
import { subscribeToUserDues, subscribeToAllDues, type DuesContribution } from '@/lib/dues';
import { subscribeToFundExpenses, type FundExpense } from '@/lib/fund';
import { Asset } from 'expo-asset';
import * as MediaLibrary from 'expo-media-library';

// Category colour map for the transparency report badges
const CATEGORY_COLORS: Record<string, { bg: string; text: string }> = {
  'Project':               { bg: '#eff6ff', text: '#1d4ed8' },
  'Administrative':        { bg: '#f0fdf4', text: '#15803d' },
  'Events & Activities':   { bg: '#faf5ff', text: '#7c3aed' },
  'District Obligations':  { bg: '#fff7ed', text: '#c2410c' },
  'Membership':            { bg: '#fdf2f8', text: '#9d174d' },
  'Materials & Supplies':  { bg: '#ecfeff', text: '#0e7490' },
  'Food & Catering':       { bg: '#fefce8', text: '#a16207' },
  'Transportation':        { bg: '#f0fdfa', text: '#0f766e' },
  'Miscellaneous':         { bg: '#f8fafc', text: '#475569' },
};

function catColor(cat: string) {
  return CATEGORY_COLORS[cat] ?? { bg: '#f1f5f9', text: '#64748b' };
}

// Format a Firestore timestamp or null to a readable date string
function fmtDate(ts: unknown): string {
  const seconds = (ts as { seconds?: number } | null)?.seconds;
  if (!seconds) return '';
  return new Date(seconds * 1000).toLocaleDateString('en-PH', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

export default function ClubDuesScreen() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [statementVisible, setStatementVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  // My dues
  const [myDues, setMyDues] = useState<DuesContribution[]>([]);
  const [loadingMyDues, setLoadingMyDues] = useState(true);

  // All dues (for club-wide total)
  const [allDues, setAllDues] = useState<DuesContribution[]>([]);

  // All expenses (for transparency report + balance)
  const [expenses, setExpenses] = useState<FundExpense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);

  useEffect(() => {
    if (!user?.uid) { setLoadingMyDues(false); return; }
    const unsub = subscribeToUserDues(user.uid, (items) => {
      setMyDues(items);
      setLoadingMyDues(false);
    });
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    const unsub = subscribeToAllDues(setAllDues);
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeToFundExpenses((items) => {
      setExpenses(items);
      setLoadingExpenses(false);
    });
    return () => unsub();
  }, []);

  const loading = loadingMyDues || loadingExpenses;

  // Totals
  const myTotal = useMemo(() => myDues.reduce((s, d) => s + d.amount, 0), [myDues]);

  const thisYear = new Date().getFullYear().toString();

  const myThisYear = useMemo(
    () => myDues.filter((d) => d.monthKey?.startsWith(thisYear)).reduce((s, d) => s + d.amount, 0),
    [myDues, thisYear],
  );

  const clubTotalContribs = useMemo(
    () => allDues.reduce((s, d) => s + d.amount, 0),
    [allDues],
  );

  const clubTotalExpenses = useMemo(
    () => expenses.reduce((s, e) => s + e.amount, 0),
    [expenses],
  );

  const clubFundBalance = clubTotalContribs - clubTotalExpenses;
  const balancePositive = clubFundBalance >= 0;

  // Months paid tracker (this year, for MY dues)
  const paidMonthKeys = useMemo(
    () => new Set(myDues.filter((d) => d.monthKey?.startsWith(thisYear)).map((d) => d.monthKey)),
    [myDues, thisYear],
  );

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: async () => { await signOut(); } },
    ]);
  };

  const handleSaveQr = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('Not available', 'Saving to photos is only available on mobile devices.');
      return;
    }
    setSavingQr(true);
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please allow access to save the QR code to your photos.');
        return;
      }
      const asset = Asset.fromModule(require('@/assets/images/qr.jpg'));
      await asset.downloadAsync();
      if (asset.localUri) {
        await MediaLibrary.saveToLibraryAsync(asset.localUri);
        Alert.alert('Saved', 'QR code has been saved to your photos.');
      } else {
        Alert.alert('Error', 'Could not save the QR code.');
      }
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not save QR code.');
    } finally {
      setSavingQr(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <SwipeToOpenMenu onOpen={() => setMenuOpen(true)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>

          {/* ── Top bar ── */}
          <View style={st.topBar}>
            <Pressable onPress={() => setMenuOpen(true)} style={st.hamburger}>
              <View style={st.bar} />
              <View style={st.bar} />
              <View style={st.bar} />
            </Pressable>
            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 160, height: 44 }}
              contentFit="contain"
            />
            <View style={{ width: 40 }} />
          </View>

          {loading ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator size="large" color="#be185d" />
            </View>
          ) : (
            <>
            <ScrollView
              style={{ flex: 1, backgroundColor: '#f8fafc' }}
              contentContainerStyle={{ paddingBottom: 100 }}
              showsVerticalScrollIndicator={false}
            >
              {/* ── Total Club Fund balance card ── */}
              <View style={st.section}>
                <View style={[st.walletCard, { backgroundColor: balancePositive ? '#0f172a' : '#7f1d1d' }]}>
                  <Text style={st.walletEyebrow}>Total Club Fund Balance</Text>
                  <Text style={st.walletAmount}>
                    ₱ {Math.abs(clubFundBalance).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    {!balancePositive && <Text style={{ fontSize: 16, color: '#fca5a5' }}> (deficit)</Text>}
                  </Text>

                  {/* Contributions vs Expenses row */}
                  <View style={st.walletStatsRow}>
                    <View style={st.walletStat}>
                      <MaterialIcons name="arrow-downward" size={14} color="#34d399" />
                      <View>
                        <Text style={st.walletStatLabel}>Total Contributions</Text>
                        <Text style={st.walletStatValue}>
                          ₱{clubTotalContribs.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                        </Text>
                      </View>
                    </View>
                    <View style={st.walletStatDivider} />
                    <View style={st.walletStat}>
                      <MaterialIcons name="arrow-upward" size={14} color="#fca5a5" />
                      <View>
                        <Text style={st.walletStatLabel}>Total Expenses</Text>
                        <Text style={[st.walletStatValue, { color: '#fca5a5' }]}>
                          ₱{clubTotalExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </View>

              {/* ── My contributions summary card ── */}
              <View style={[st.section, { marginTop: 10 }]}>
                <View style={st.myCard}>
                  <View style={st.myCardRow}>
                    <View>
                      <Text style={st.myCardEyebrow}>Your Total Contributions</Text>
                      <Text style={st.myCardAmount}>
                        ₱{myTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Text>
                    </View>
                    <View style={st.myCardBadge}>
                      <Text style={st.myCardBadgeTxt}>
                        +₱{myThisYear.toLocaleString('en-PH')} this year
                      </Text>
                    </View>
                  </View>
                  <Text style={st.myCardSub}>
                    Last payment:{' '}
                    {myDues[0]
                      ? `${myDues[0].monthLabel} · ₱${myDues[0].amount.toLocaleString('en-PH')}`
                      : 'No payments yet'}
                  </Text>
                </View>
              </View>

              {/* ── Statement button ── */}
              <View style={[st.section, { marginTop: 10 }]}>
                <Pressable
                  style={st.statementBtn}
                  onPress={() => setStatementVisible(true)}
                >
                  <View style={st.statementBtnLeft}>
                    <View style={st.statementBtnIcon}>
                      <MaterialIcons name="receipt-long" size={22} color="#7c3aed" />
                    </View>
                    <View>
                      <Text style={st.statementBtnLabel}>Club Financial Statement</Text>
                      <Text style={st.statementBtnSub}>View full contributions & expenses breakdown</Text>
                    </View>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color="#94a3b8" />
                </Pressable>
              </View>

              {/* ── Monthly payment tracker (my dues) ── */}
              <View style={st.section}>
                <View style={st.sectionHeader}>
                  <Text style={st.sectionTitle}>My Monthly Tracker — {thisYear}</Text>
                  <Text style={st.sectionSub}>{paidMonthKeys.size}/12 paid</Text>
                </View>
                <View style={st.monthGrid}>
                  {MONTHS.map((m, idx) => {
                    const key = `${thisYear}-${String(idx + 1).padStart(2, '0')}`;
                    const paid = paidMonthKeys.has(key);
                    const future = idx + 1 > new Date().getMonth() + 1;
                    return (
                      <View
                        key={key}
                        style={[st.monthCell, paid && st.monthCellPaid, !paid && future && st.monthCellFuture]}
                      >
                        {paid && <MaterialIcons name="check" size={11} color="#fff" style={{ marginBottom: 1 }} />}
                        <Text style={[st.monthCellTxt, paid && st.monthCellTxtPaid, !paid && future && st.monthCellTxtFuture]}>
                          {m}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* ── Transparency Report ── */}
              <View style={st.section}>
                <View style={st.sectionHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialIcons name="verified" size={16} color="#7c3aed" />
                    <Text style={st.sectionTitle}>Transparency Report</Text>
                  </View>
                  <Text style={st.sectionSub}>{expenses.length} expense{expenses.length !== 1 ? 's' : ''}</Text>
                </View>

                {expenses.length === 0 ? (
                  <View style={st.emptyCard}>
                    <MaterialIcons name="account-balance" size={42} color="#cbd5e1" />
                    <Text style={st.emptyTitle}>No expenses recorded yet</Text>
                    <Text style={st.emptySub}>Fund usage will appear here once the Finance Officer records them.</Text>
                  </View>
                ) : (
                  <>
                    {/* Summary bar */}
                    <View style={st.reportSummary}>
                      <View style={st.reportSummaryItem}>
                        <Text style={st.reportSummaryValue}>
                          ₱{clubTotalExpenses.toLocaleString('en-PH')}
                        </Text>
                        <Text style={st.reportSummaryLabel}>Total spent</Text>
                      </View>
                      <View style={st.reportSummaryDivider} />
                      <View style={st.reportSummaryItem}>
                        <Text style={[st.reportSummaryValue, { color: balancePositive ? '#16a34a' : '#dc2626' }]}>
                          ₱{Math.abs(clubFundBalance).toLocaleString('en-PH')}
                        </Text>
                        <Text style={st.reportSummaryLabel}>{balancePositive ? 'Remaining balance' : 'Deficit'}</Text>
                      </View>
                      <View style={st.reportSummaryDivider} />
                      <View style={st.reportSummaryItem}>
                        <Text style={st.reportSummaryValue}>{expenses.length}</Text>
                        <Text style={st.reportSummaryLabel}>Transactions</Text>
                      </View>
                    </View>

                    {/* Expense rows */}
                    <View style={st.reportCard}>
                      {expenses.map((item, idx) => {
                        const cc = catColor(item.category);
                        return (
                          <View
                            key={item.id}
                            style={[st.reportRow, idx < expenses.length - 1 && { borderBottomWidth: 1, borderColor: '#f1f5f9' }]}
                          >
                            <View style={[st.expenseIconWrap, { backgroundColor: cc.bg }]}>
                              <MaterialIcons name="receipt" size={18} color={cc.text} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={st.expenseDesc} numberOfLines={2}>{item.description}</Text>
                              <View style={st.expenseMeta}>
                                <View style={[st.catBadge, { backgroundColor: cc.bg }]}>
                                  <Text style={[st.catBadgeTxt, { color: cc.text }]}>{item.category}</Text>
                                </View>
                                {item.recordedAt ? (
                                  <Text style={st.expenseDate}>{fmtDate(item.recordedAt)}</Text>
                                ) : null}
                              </View>
                            </View>
                            <View style={st.expenseRight}>
                              <Text style={st.expenseAmount}>
                                −₱{item.amount.toLocaleString('en-PH')}
                              </Text>
                              <Text style={st.expenseBy} numberOfLines={1}>
                                {item.recordedByName}
                              </Text>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  </>
                )}
              </View>

              {/* ── My recent dues activity ── */}
              <View style={st.section}>
                <View style={st.sectionHeader}>
                  <Text style={st.sectionTitle}>My Dues Activity</Text>
                  <Text style={st.sectionSub}>{myDues.length} record{myDues.length !== 1 ? 's' : ''}</Text>
                </View>

                {myDues.length === 0 ? (
                  <View style={st.emptyCard}>
                    <MaterialIcons name="account-balance-wallet" size={42} color="#cbd5e1" />
                    <Text style={st.emptyTitle}>No contributions yet</Text>
                    <Text style={st.emptySub}>Ask your Finance Officer to record your monthly dues.</Text>
                  </View>
                ) : (
                  <View style={st.reportCard}>
                    {myDues.map((tx, idx) => (
                      <View
                        key={tx.id}
                        style={[st.reportRow, idx < myDues.length - 1 && { borderBottomWidth: 1, borderColor: '#f1f5f9' }]}
                      >
                        <View style={[st.expenseIconWrap, { backgroundColor: '#e0f2fe' }]}>
                          <MaterialIcons name="account-balance-wallet" size={18} color="#0369a1" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={st.expenseDesc}>Club Dues — {tx.monthLabel}</Text>
                          <Text style={[st.expenseDate, { marginTop: 2 }]}>By {tx.recordedByName}</Text>
                        </View>
                        <View style={st.expenseRight}>
                          <Text style={[st.expenseAmount, { color: '#16a34a' }]}>
                            +₱{tx.amount.toLocaleString('en-PH')}
                          </Text>
                          <View style={st.postedBadge}>
                            <Text style={st.postedBadgeTxt}>Posted</Text>
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            </ScrollView>

            {/* ── Pay my club dues (fixed at bottom) ── */}
            <View style={[st.payDuesBottomBar, { paddingBottom: insets.bottom }]}>
              <Pressable
                style={st.payDuesBtn}
                onPress={() => setQrModalVisible(true)}
              >
                <MaterialIcons name="payments" size={20} color="#fff" />
                <Text style={st.payDuesBtnLabel}>Pay my club dues</Text>
              </Pressable>
            </View>
            </>
          )}
        </SafeAreaView>
      </SwipeToOpenMenu>

      {/* ── Pay Club Dues (QR) modal ── */}
      <Modal
        visible={qrModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setQrModalVisible(false)}
      >
        <Pressable style={st.backdrop} onPress={() => setQrModalVisible(false)} />
        <View style={st.qrSheet}>
          <View style={st.stmtDragHandle} />
          <View style={st.qrSheetHeader}>
            <Text style={st.qrSheetTitle}>Pay Club Dues</Text>
            <Pressable onPress={() => setQrModalVisible(false)} hitSlop={12} style={st.stmtClose}>
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={st.qrSheetContent} showsVerticalScrollIndicator={false}>
            <Text style={st.qrSheetSubtitle}>Scan to pay via GCash, Maya, or GoTyme</Text>
            <View style={st.qrImageWrap}>
              <Image
                source={require('@/assets/images/qr.jpg')}
                style={st.qrImage}
                contentFit="contain"
              />
            </View>
            <View style={st.qrDetailsCard}>
              <Text style={st.qrDetailName}>Jessa Mae Dello</Text>
              <Text style={st.qrDetailPhone}>0969 597 6786</Text>
              <View style={st.qrDetailPayments}>
                <Text style={st.qrDetailPaymentsTxt}>GCASH / MAYA / GoTyme</Text>
              </View>
              <Text style={st.qrDetailNote}>Charges may vary</Text>
            </View>
            <Pressable
              onPress={() => void handleSaveQr()}
              disabled={savingQr}
              style={[st.saveQrBtn, savingQr && { opacity: 0.6 }]}
            >
              {savingQr ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <MaterialIcons name="save-alt" size={20} color="#fff" />
                  <Text style={st.saveQrBtnTxt}>Save this QR code</Text>
                </>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Financial Statement modal ── */}
      <Modal
        visible={statementVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setStatementVisible(false)}
      >
        <Pressable style={st.backdrop} onPress={() => setStatementVisible(false)} />
        <View style={st.stmtSheet}>
          <View style={st.stmtDragHandle} />

          {/* Sheet header */}
          <View style={st.stmtHeader}>
            <View style={{ flex: 1 }}>
              <Text style={st.stmtTitle}>Club Financial Statement</Text>
              <Text style={st.stmtSubtitle}>As of {new Date().toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}</Text>
            </View>
            <Pressable onPress={() => setStatementVisible(false)} hitSlop={12} style={st.stmtClose}>
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 40 }}>

            {/* Balance summary */}
            <View style={[st.stmtBalanceCard, { backgroundColor: balancePositive ? '#0f172a' : '#7f1d1d' }]}>
              <Text style={st.stmtBalanceLabel}>Net Club Fund Balance</Text>
              <Text style={st.stmtBalanceAmount}>
                ₱ {Math.abs(clubFundBalance).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                {!balancePositive ? '  (deficit)' : ''}
              </Text>
              <View style={st.stmtBalanceRow}>
                <View style={{ flex: 1 }}>
                  <Text style={st.stmtBalanceRowLabel}>Total In (Contributions)</Text>
                  <Text style={[st.stmtBalanceRowVal, { color: '#34d399' }]}>
                    + ₱{clubTotalContribs.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </Text>
                </View>
                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                  <Text style={st.stmtBalanceRowLabel}>Total Out (Expenses)</Text>
                  <Text style={[st.stmtBalanceRowVal, { color: '#fca5a5' }]}>
                    − ₱{clubTotalExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </Text>
                </View>
              </View>
            </View>

            {/* Contributions section */}
            <View style={st.stmtSection}>
              <View style={st.stmtSectionHeader}>
                <MaterialIcons name="arrow-downward" size={15} color="#16a34a" />
                <Text style={st.stmtSectionTitle}>Contributions</Text>
                <Text style={st.stmtSectionCount}>{allDues.length} record{allDues.length !== 1 ? 's' : ''}</Text>
                <View style={{ flex: 1 }} />
                <Text style={[st.stmtSectionTotal, { color: '#16a34a' }]}>
                  ₱{clubTotalContribs.toLocaleString('en-PH')}
                </Text>
              </View>

              {allDues.length === 0 ? (
                <Text style={st.stmtEmpty}>No contributions recorded yet.</Text>
              ) : (
                <View style={st.stmtTable}>
                  {/* Table header */}
                  <View style={[st.stmtTableRow, st.stmtTableHead]}>
                    <Text style={[st.stmtTableCell, { flex: 2 }]}>Member</Text>
                    <Text style={[st.stmtTableCell, { flex: 1.5 }]}>Month</Text>
                    <Text style={[st.stmtTableCell, { flex: 1, textAlign: 'right' }]}>Amount</Text>
                  </View>
                  {allDues.map((item, idx) => (
                    <View
                      key={item.id}
                      style={[st.stmtTableRow, idx % 2 === 1 && st.stmtTableRowAlt]}
                    >
                      <Text style={[st.stmtTableVal, { flex: 2 }]} numberOfLines={1}>{item.displayName}</Text>
                      <Text style={[st.stmtTableVal, { flex: 1.5, color: '#64748b' }]} numberOfLines={1}>{item.monthLabel}</Text>
                      <Text style={[st.stmtTableVal, { flex: 1, textAlign: 'right', color: '#16a34a', fontWeight: '700' }]}>
                        ₱{item.amount.toLocaleString('en-PH')}
                      </Text>
                    </View>
                  ))}
                  {/* Subtotal row */}
                  <View style={st.stmtTableSubtotal}>
                    <Text style={[st.stmtTableVal, { flex: 1, fontWeight: '700', color: '#0f172a' }]}>Subtotal</Text>
                    <Text style={[st.stmtTableVal, { textAlign: 'right', fontWeight: '800', color: '#16a34a' }]}>
                      ₱{clubTotalContribs.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Expenses section */}
            <View style={st.stmtSection}>
              <View style={st.stmtSectionHeader}>
                <MaterialIcons name="arrow-upward" size={15} color="#dc2626" />
                <Text style={[st.stmtSectionTitle, { color: '#dc2626' }]}>Expenses</Text>
                <Text style={st.stmtSectionCount}>{expenses.length} record{expenses.length !== 1 ? 's' : ''}</Text>
                <View style={{ flex: 1 }} />
                <Text style={[st.stmtSectionTotal, { color: '#dc2626' }]}>
                  ₱{clubTotalExpenses.toLocaleString('en-PH')}
                </Text>
              </View>

              {expenses.length === 0 ? (
                <Text style={st.stmtEmpty}>No expenses recorded yet.</Text>
              ) : (
                <View style={st.stmtTable}>
                  <View style={[st.stmtTableRow, st.stmtTableHead]}>
                    <Text style={[st.stmtTableCell, { flex: 2.5 }]}>Description</Text>
                    <Text style={[st.stmtTableCell, { flex: 1.5 }]}>Category</Text>
                    <Text style={[st.stmtTableCell, { flex: 1, textAlign: 'right' }]}>Amount</Text>
                  </View>
                  {expenses.map((item, idx) => {
                    const cc = catColor(item.category);
                    return (
                      <View
                        key={item.id}
                        style={[st.stmtTableRow, idx % 2 === 1 && st.stmtTableRowAlt]}
                      >
                        <Text style={[st.stmtTableVal, { flex: 2.5 }]} numberOfLines={2}>{item.description}</Text>
                        <View style={{ flex: 1.5, justifyContent: 'center' }}>
                          <View style={[st.catBadge, { backgroundColor: cc.bg, alignSelf: 'flex-start' }]}>
                            <Text style={[st.catBadgeTxt, { color: cc.text }]} numberOfLines={1}>{item.category}</Text>
                          </View>
                        </View>
                        <Text style={[st.stmtTableVal, { flex: 1, textAlign: 'right', color: '#dc2626', fontWeight: '700' }]}>
                          ₱{item.amount.toLocaleString('en-PH')}
                        </Text>
                      </View>
                    );
                  })}
                  <View style={st.stmtTableSubtotal}>
                    <Text style={[st.stmtTableVal, { flex: 1, fontWeight: '700', color: '#0f172a' }]}>Subtotal</Text>
                    <Text style={[st.stmtTableVal, { textAlign: 'right', fontWeight: '800', color: '#dc2626' }]}>
                      ₱{clubTotalExpenses.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                    </Text>
                  </View>
                </View>
              )}
            </View>

            {/* Net balance row */}
            <View style={[st.stmtNetRow, { borderColor: balancePositive ? '#16a34a' : '#dc2626' }]}>
              <Text style={st.stmtNetLabel}>Net Balance</Text>
              <Text style={[st.stmtNetValue, { color: balancePositive ? '#16a34a' : '#dc2626' }]}>
                {balancePositive ? '+' : '−'} ₱{Math.abs(clubFundBalance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}
              </Text>
            </View>

          </ScrollView>
        </View>
      </Modal>

      {/* ── Side menu ── */}
      <SideMenu visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {(requestClose) => (
          <View style={{ flex: 1 }}>
            <Text style={mn.title}>Menu</Text>
            {user?.email && <Text style={mn.email} numberOfLines={1}>{user.email}</Text>}
            <View style={{ flex: 1 }}>
              {[
                { label: 'Home', route: '/(tabs)' as const },
                { label: 'Community', route: '/(tabs)/community' as const },
                { label: 'Club Dues', route: '/(tabs)/explore' as const },
                { label: 'Finance', route: '/finance' as const },
                { label: 'Calendar of Activities', route: '/calendar' as const },
                { label: 'Settings', route: '/settings' as const },
                { label: 'Profile', route: '/(tabs)/third' as const },
              ].map((item) => (
                <Pressable key={item.route} style={mn.item} onPress={() => { router.push(item.route); requestClose(); }}>
                  <Text style={mn.itemText}>{item.label}</Text>
                </Pressable>
              ))}
              <Pressable style={mn.newMemberBtn} onPress={() => { router.push('/member/new'); requestClose(); }}>
                <MaterialIcons name="person-add" size={16} color="#be185d" />
                <Text style={mn.newMemberText}>New Member Account</Text>
              </Pressable>
              <Pressable style={mn.viewMembersBtn} onPress={() => { router.push('/member/list'); requestClose(); }}>
                <MaterialIcons name="group" size={16} color="#0369a1" />
                <Text style={mn.viewMembersText}>View Members</Text>
              </Pressable>
              <Pressable style={mn.viewMembersBtn} onPress={() => { router.push('/member/directory'); requestClose(); }}>
                <MaterialIcons name="folder" size={16} color="#0f172a" />
                <Text style={mn.directoryText}>Members Directory</Text>
              </Pressable>
            </View>
            <Pressable style={mn.signOut} onPress={() => { requestClose(); setTimeout(handleSignOut, 300); }}>
              <Text style={mn.signOutText}>Sign Out</Text>
            </Pressable>
          </View>
        )}
      </SideMenu>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const st = StyleSheet.create({
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e2e8f0',
  },
  hamburger: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', gap: 5 },
  bar: { width: 22, height: 2, backgroundColor: '#475569' },

  section: { marginHorizontal: 14, marginTop: 16 },

  // Club fund balance card
  walletCard: { borderRadius: 20, padding: 20 },
  walletEyebrow: { color: '#94a3b8', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  walletAmount: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 6, letterSpacing: -0.5 },
  walletStatsRow: {
    flexDirection: 'row', marginTop: 16, paddingTop: 14,
    borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  walletStat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  walletStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 12 },
  walletStatLabel: { color: '#94a3b8', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  walletStatValue: { color: '#e2e8f0', fontSize: 13, fontWeight: '700', marginTop: 2 },

  // My contributions card
  myCard: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e2e8f0', padding: 16,
  },
  myCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  myCardEyebrow: { fontSize: 11, color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  myCardAmount: { fontSize: 24, fontWeight: '800', color: '#0f172a', marginTop: 2 },
  myCardBadge: { backgroundColor: '#dcfce7', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  myCardBadgeTxt: { fontSize: 11, fontWeight: '700', color: '#166534' },
  myCardSub: { fontSize: 12, color: '#94a3b8', marginTop: 8 },

  // Pay my club dues (bottom bar)
  payDuesBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingTop: 12,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  payDuesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16a34a',
    borderRadius: 14,
    paddingVertical: 14,
  },
  payDuesBtnLabel: { fontSize: 16, fontWeight: '700', color: '#fff' },

  // Statement button
  statementBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e2e8f0',
    paddingHorizontal: 14, paddingVertical: 14,
  },
  statementBtnLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  statementBtnIcon: {
    width: 48, height: 48, borderRadius: 14,
    backgroundColor: '#faf5ff', alignItems: 'center', justifyContent: 'center',
  },
  statementBtnLabel: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  statementBtnSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },

  // Statement modal (bottom sheet)
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },

  // QR payment modal
  qrSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '90%',
    backgroundColor: '#f8fafc', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14, shadowRadius: 20, elevation: 24,
  },
  qrSheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingBottom: 14,
    borderBottomWidth: 1, borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  qrSheetTitle: { fontWeight: '800', fontSize: 18, color: '#0f172a' },
  qrSheetContent: {
    paddingHorizontal: 18, paddingTop: 16, paddingBottom: 40,
  },
  qrSheetSubtitle: {
    fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 16,
  },
  qrImageWrap: {
    alignItems: 'center', marginBottom: 20,
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  qrImage: { width: 220, height: 220 },
  qrDetailsCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 20,
  },
  qrDetailName: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  qrDetailPhone: { fontSize: 16, fontWeight: '600', color: '#0369a1', marginBottom: 8 },
  qrDetailPayments: { marginBottom: 6 },
  qrDetailPaymentsTxt: { fontSize: 14, fontWeight: '600', color: '#475569' },
  qrDetailNote: { fontSize: 12, color: '#94a3b8', fontStyle: 'italic' },
  saveQrBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: '#16a34a', borderRadius: 14,
    paddingVertical: 16,
  },
  saveQrBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 16 },

  stmtSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: '92%',
    backgroundColor: '#f8fafc', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14, shadowRadius: 20, elevation: 24,
  },
  stmtDragHandle: {
    width: 40, height: 5, borderRadius: 3, backgroundColor: '#e2e8f0',
    alignSelf: 'center', marginBottom: 12,
  },
  stmtHeader: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingHorizontal: 18, paddingBottom: 14,
    borderBottomWidth: 1, borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  stmtTitle: { fontWeight: '800', fontSize: 18, color: '#0f172a' },
  stmtSubtitle: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  stmtClose: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: '#f1f5f9',
    alignItems: 'center', justifyContent: 'center', marginTop: 2,
  },

  // Balance card inside modal
  stmtBalanceCard: { borderRadius: 18, padding: 18, marginTop: 16, marginBottom: 4 },
  stmtBalanceLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  stmtBalanceAmount: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4, marginBottom: 14 },
  stmtBalanceRow: {
    flexDirection: 'row', paddingTop: 12,
    borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  stmtBalanceRowLabel: { color: '#94a3b8', fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  stmtBalanceRowVal: { fontSize: 14, fontWeight: '700', marginTop: 3 },

  // Sections inside modal
  stmtSection: { marginTop: 18 },
  stmtSectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginBottom: 8,
  },
  stmtSectionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  stmtSectionCount: { fontSize: 11, color: '#94a3b8', marginLeft: 2 },
  stmtSectionTotal: { fontSize: 14, fontWeight: '800' },
  stmtEmpty: { fontSize: 13, color: '#94a3b8', textAlign: 'center', paddingVertical: 18 },

  // Table inside modal
  stmtTable: {
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden',
  },
  stmtTableRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10,
  },
  stmtTableHead: { backgroundColor: '#f8fafc', borderBottomWidth: 1, borderColor: '#e2e8f0' },
  stmtTableRowAlt: { backgroundColor: '#fafafa' },
  stmtTableCell: { fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.3 },
  stmtTableVal: { fontSize: 13, color: '#0f172a' },
  stmtTableSubtotal: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 11,
    borderTopWidth: 1.5, borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },

  // Net balance row
  stmtNetRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 16, paddingVertical: 14, paddingHorizontal: 16,
    backgroundColor: '#fff', borderRadius: 14,
    borderWidth: 2,
  },
  stmtNetLabel: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  stmtNetValue: { fontSize: 20, fontWeight: '900' },

  // Section header
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontWeight: '700', fontSize: 14, color: '#0f172a' },
  sectionSub: { fontSize: 11, color: '#94a3b8' },

  // Month tracker grid
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthCell: {
    width: '13%', aspectRatio: 1.1, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0',
  },
  monthCellPaid: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  monthCellFuture: { backgroundColor: '#f8fafc', borderColor: '#f1f5f9' },
  monthCellTxt: { fontSize: 11, fontWeight: '600', color: '#475569' },
  monthCellTxtPaid: { color: '#fff' },
  monthCellTxtFuture: { color: '#cbd5e1' },

  // Transparency report
  reportSummary: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0',
    padding: 14, marginBottom: 10,
  },
  reportSummaryItem: { flex: 1, alignItems: 'center' },
  reportSummaryDivider: { width: 1, backgroundColor: '#e2e8f0' },
  reportSummaryValue: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  reportSummaryLabel: { fontSize: 10, color: '#94a3b8', marginTop: 3, textAlign: 'center' },

  reportCard: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden',
  },
  reportRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
  },
  expenseIconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  expenseDesc: { fontSize: 14, fontWeight: '600', color: '#0f172a', lineHeight: 19 },
  expenseMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  catBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  catBadgeTxt: { fontSize: 10, fontWeight: '700' },
  expenseDate: { fontSize: 10, color: '#94a3b8' },
  expenseRight: { alignItems: 'flex-end', gap: 3 },
  expenseAmount: { fontSize: 14, fontWeight: '700', color: '#dc2626' },
  expenseBy: { fontSize: 10, color: '#94a3b8', maxWidth: 80 },

  // My dues activity
  postedBadge: { backgroundColor: '#dcfce7', borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  postedBadgeTxt: { fontSize: 10, fontWeight: '700', color: '#166534' },

  // Empty state
  emptyCard: {
    backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0',
    alignItems: 'center', paddingVertical: 32, paddingHorizontal: 20, gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '600', color: '#94a3b8' },
  emptySub: { fontSize: 12, color: '#cbd5e1', textAlign: 'center' },
});

const mn = StyleSheet.create({
  title: { fontWeight: '700', fontSize: 18, color: '#0f172a', marginBottom: 2 },
  email: { color: '#94a3b8', fontSize: 12, marginBottom: 20 },
  item: { paddingVertical: 13, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  itemText: { color: '#0f172a', fontSize: 15 },
  signOut: { paddingVertical: 12, marginBottom: 6 },
  signOutText: { color: '#be185d', fontSize: 15, fontWeight: '500' },
  newMemberBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingVertical: 12, borderTopWidth: 1, borderColor: '#f1f5f9' },
  newMemberText: { color: '#be185d', fontSize: 15, fontWeight: '600' },
  viewMembersBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderTopWidth: 1, borderColor: '#f1f5f9' },
  viewMembersText: { color: '#0369a1', fontSize: 15, fontWeight: '600' },
  directoryText: { color: '#0f172a', fontSize: 15, fontWeight: '600' },
});
