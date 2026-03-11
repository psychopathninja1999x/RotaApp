import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  Modal,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import {
  getAllProfiles,
  saveProfile,
  deleteProfile,
  setProfileDisabled,
  type UserProfile,
} from '@/lib/profile';

const DESIGNATIONS = [
  'Club Adviser',
  'Rotaract Learning Facilitator',
  'President',
  'President-Elect',
  'Immediate Past President',
  'Past President',
  'Secretary',
  'Asst. Secretary',
  'Finance',
  'Asst. Finance',
  'Auditor',
  'Public Image Chair',
  'Public Image Assistant',
  'Club Service Director',
  'Asst. Club Service Director',
  'International Service Director',
  'Asst. International Service Director',
  'Membership Chairperson',
  'Asst. Membership Chairperson',
  'Professional Development Director',
  'Asst. Professional Service Director',
  'Community Service Director',
  'Asst. Community Service Director',
  'The Rotary Foundation',
  'Asst. TRF',
  'Volunteer Member',
  'Club Member',
  'Honorary Member',
];

function initials(name: string) {
  return (name || '?')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function ViewMembersScreen() {
  const router = useRouter();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [filtered, setFiltered] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Designation picker state
  const [pickerVisible, setPickerVisible] = useState(false);
  const [editingMember, setEditingMember] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await getAllProfiles();
      all.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));
      setMembers(all);
      setFiltered(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const q = search.toLowerCase().trim();
    if (!q) { setFiltered(members); return; }
    setFiltered(
      members.filter(
        (m) =>
          m.displayName?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q) ||
          m.membershipId?.toLowerCase().includes(q) ||
          m.designation?.toLowerCase().includes(q),
      ),
    );
  }, [search, members]);

  const openDesignationPicker = (member: UserProfile) => {
    setEditingMember(member);
    setPickerVisible(true);
  };

  const handleSelectDesignation = async (designation: string) => {
    if (!editingMember) return;
    setSaving(true);
    try {
      await saveProfile(editingMember.uid, { designation });
      setMembers((prev) =>
        prev.map((m) => (m.uid === editingMember.uid ? { ...m, designation } : m)),
      );
    } catch {
      Alert.alert('Error', 'Could not update designation.');
    } finally {
      setSaving(false);
      setPickerVisible(false);
      setEditingMember(null);
    }
  };

  const handleToggleDisable = (member: UserProfile) => {
    const next = !member.disabled;
    const label = next ? 'Disable' : 'Enable';
    Alert.alert(
      `${label} Account`,
      `${label} ${member.displayName || member.email || 'this member'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: label,
          style: next ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await setProfileDisabled(member.uid, next);
              setMembers((prev) =>
                prev.map((m) => (m.uid === member.uid ? { ...m, disabled: next } : m)),
              );
            } catch {
              Alert.alert('Error', 'Could not update account status.');
            }
          },
        },
      ],
    );
  };

  const handleDelete = (member: UserProfile) => {
    Alert.alert(
      'Remove Member',
      `Remove ${member.displayName || member.email || 'this member'} from the directory? Their login account will remain but their profile will be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProfile(member.uid);
              await load();
            } catch {
              Alert.alert('Error', 'Could not delete member.');
            }
          },
        },
      ],
    );
  };

  const renderMember = ({ item }: { item: UserProfile }) => (
    <View style={[styles.card, item.disabled && styles.cardDisabled]}>
      {/* Avatar + info */}
      <View style={styles.cardLeft}>
        <View style={[styles.avatar, item.disabled && styles.avatarDisabled]}>
          <Text style={styles.avatarText}>{initials(item.displayName)}</Text>
        </View>
        <View style={styles.cardInfo}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, item.disabled && styles.nameDisabled]} numberOfLines={1}>
              {item.displayName || '(no name)'}
            </Text>
            {item.disabled && (
              <View style={styles.disabledBadge}>
                <Text style={styles.disabledBadgeText}>Disabled</Text>
              </View>
            )}
          </View>
          {item.membershipId ? (
            <Text style={styles.meta} numberOfLines={1}>ID: {item.membershipId}</Text>
          ) : null}
          {item.email ? (
            <Text style={styles.meta} numberOfLines={1}>{item.email}</Text>
          ) : null}

          {/* Designation chip — tappable to edit */}
          <Pressable
            onPress={() => openDesignationPicker(item)}
            style={({ pressed }) => [styles.desBadge, pressed && { opacity: 0.7 }]}
            hitSlop={4}
          >
            <Text style={styles.desBadgeText} numberOfLines={1}>
              {item.designation || 'No designation'}
            </Text>
            <MaterialIcons name="edit" size={11} color="#be185d" style={{ marginLeft: 4 }} />
          </Pressable>
        </View>
      </View>

      {/* Action buttons */}
      <View style={styles.cardActions}>
        <Pressable
          onPress={() => handleToggleDisable(item)}
          hitSlop={8}
          style={[styles.actionBtn, item.disabled ? styles.actionBtnEnable : styles.actionBtnDisable]}
        >
          <MaterialIcons
            name={item.disabled ? 'lock-open' : 'block'}
            size={16}
            color={item.disabled ? '#16a34a' : '#f59e0b'}
          />
        </Pressable>
        <Pressable
          onPress={() => handleDelete(item)}
          hitSlop={8}
          style={[styles.actionBtn, styles.actionBtnDelete]}
        >
          <MaterialIcons name="delete-outline" size={16} color="#ef4444" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={20} color="#0f172a" />
        </Pressable>
        <Text style={styles.title}>View Members</Text>
        <Pressable onPress={load} hitSlop={10} style={styles.refreshBtn}>
          <MaterialIcons name="refresh" size={22} color="#be185d" />
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <MaterialIcons name="search" size={18} color="#94a3b8" style={{ marginLeft: 12 }} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, ID, designation…"
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
          clearButtonMode="while-editing"
        />
      </View>

      {/* Member count */}
      {!loading && (
        <Text style={styles.countLabel}>
          {filtered.length} member{filtered.length !== 1 ? 's' : ''}
        </Text>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#be185d" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.uid}
          renderItem={renderMember}
          contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.center}>
              <MaterialIcons name="group" size={56} color="#cbd5e1" />
              <Text style={styles.emptyText}>No members found</Text>
            </View>
          }
        />
      )}

      {/* ── Designation bottom sheet ── */}
      <Modal
        visible={pickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerVisible(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPickerVisible(false)} />

        <View style={styles.sheet}>
          <View style={styles.dragHandle} />
          <View style={styles.sheetHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>Edit Designation</Text>
              {editingMember && (
                <Text style={styles.sheetSub} numberOfLines={1}>
                  {editingMember.displayName || editingMember.email}
                </Text>
              )}
            </View>
            <Pressable
              onPress={() => setPickerVisible(false)}
              hitSlop={12}
              style={styles.sheetCloseBtn}
            >
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>

          {saving ? (
            <View style={styles.center}>
              <ActivityIndicator color="#be185d" />
            </View>
          ) : (
            <FlatList
              data={DESIGNATIONS}
              keyExtractor={(item) => item}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
              renderItem={({ item }) => {
                const selected = item === editingMember?.designation;
                return (
                  <Pressable
                    onPress={() => handleSelectDesignation(item)}
                    style={({ pressed }) => [
                      styles.optionRow,
                      selected && styles.optionRowSelected,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                      {item}
                    </Text>
                    {selected && (
                      <View style={styles.checkCircle}>
                        <MaterialIcons name="check" size={13} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f8fafc' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  backBtn: { marginRight: 8 },
  title: { flex: 1, fontWeight: '700', fontSize: 18, color: '#0f172a' },
  refreshBtn: { marginLeft: 8 },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingHorizontal: 10,
    height: '100%',
  },

  countLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
    paddingHorizontal: 14,
    marginBottom: 2,
  },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { color: '#94a3b8', fontSize: 15, marginTop: 12 },

  // Member card
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardDisabled: { opacity: 0.55 },
  cardLeft: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  avatarDisabled: { backgroundColor: '#94a3b8' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },

  cardInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontWeight: '700', fontSize: 15, color: '#0f172a', flexShrink: 1 },
  nameDisabled: { color: '#94a3b8' },
  disabledBadge: {
    backgroundColor: '#fef3c7',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  disabledBadgeText: { fontSize: 10, color: '#d97706', fontWeight: '700' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 1 },
  desBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 5,
    backgroundColor: '#fff0f6',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  desBadgeText: { fontSize: 11, color: '#be185d', fontWeight: '600', flexShrink: 1 },

  // Action buttons
  cardActions: { flexDirection: 'column', gap: 8, marginLeft: 8 },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDisable: { backgroundColor: '#fffbeb' },
  actionBtnEnable: { backgroundColor: '#f0fdf4' },
  actionBtnDelete: { backgroundColor: '#fff1f2' },

  // Bottom sheet
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '75%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 20,
  },
  dragHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#e2e8f0',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 8,
  },
  sheetTitle: { fontWeight: '700', fontSize: 17, color: '#0f172a' },
  sheetSub: { fontSize: 13, color: '#64748b', marginTop: 2 },
  sheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 4,
    backgroundColor: '#f8fafc',
    minHeight: 52,
  },
  optionRowSelected: {
    backgroundColor: '#fff0f6',
    borderWidth: 1.5,
    borderColor: '#fecdd3',
  },
  optionText: { flex: 1, fontSize: 15, color: '#334155', fontWeight: '500' },
  optionTextSelected: { color: '#be185d', fontWeight: '700' },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    flexShrink: 0,
  },
});
