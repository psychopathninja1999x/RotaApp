import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  Pressable,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import { getAllProfiles, type UserProfile } from '@/lib/profile';

function initials(name: string) {
  return (name || '?')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
}) {
  if (!value || value === '—') return null;
  return (
    <View style={styles.detailRow}>
      <MaterialIcons name={icon} size={16} color="#94a3b8" style={{ width: 22 }} />
      <View style={styles.detailContent}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue} numberOfLines={2}>{value}</Text>
      </View>
    </View>
  );
}

/** Strip non-dialable characters for tel: URL. */
function telNumber(raw: string): string {
  return raw.replace(/[^\d+]/g, '');
}

function openDialer(contactNumber: string, name: string) {
  const raw = (contactNumber || '').trim();
  if (!raw) {
    Alert.alert('No contact number', `${name || 'This member'} has no contact number saved.`);
    return;
  }
  const number = telNumber(raw);
  if (number.length < 7) {
    Alert.alert('Invalid number', 'The contact number saved is too short to dial.');
    return;
  }
  const url = `tel:${number}`;
  Linking.openURL(url).catch(() =>
    Alert.alert('Error', 'Could not open the phone app. Make sure this device supports calls.'),
  );
}

export default function MembersDirectoryScreen() {
  const router = useRouter();
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [filtered, setFiltered] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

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

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const q = search.toLowerCase().trim();
    if (!q) {
      setFiltered(members);
      return;
    }
    setFiltered(
      members.filter(
        (m) =>
          m.displayName?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q) ||
          m.membershipId?.toLowerCase().includes(q) ||
          m.contactNumber?.toLowerCase().includes(q) ||
          m.designation?.toLowerCase().includes(q),
      ),
    );
  }, [search, members]);

  const renderMember = ({ item }: { item: UserProfile }) => (
    <View style={[styles.card, item.disabled && styles.cardDisabled]}>
      {/* ── Card header: avatar · info · call button ── */}
      <View style={styles.cardHeader}>
        <View style={[styles.avatar, item.disabled && styles.avatarDisabled]}>
          <Text style={styles.avatarText}>{initials(item.displayName)}</Text>
        </View>

        <View style={styles.cardTitleWrap}>
          <Text style={[styles.cardName, item.disabled && styles.nameDisabled]} numberOfLines={1}>
            {item.displayName || '(no name)'}
          </Text>
          {item.designation ? (
            <Text style={styles.cardDesignation} numberOfLines={1}>{item.designation}</Text>
          ) : null}
          {item.contactNumber ? (
            <Text style={styles.cardContact} numberOfLines={1}>{item.contactNumber}</Text>
          ) : null}
          {item.disabled && (
            <View style={styles.disabledBadge}>
              <Text style={styles.disabledBadgeText}>Account disabled</Text>
            </View>
          )}
        </View>

        {/* ── CALL BUTTON ── always shown, green if number exists, grey if not ── */}
        <Pressable
          onPress={() => openDialer(item.contactNumber || '', item.displayName || '')}
          style={({ pressed }) => [
            styles.callFab,
            !item.contactNumber && styles.callFabNoNumber,
            pressed && styles.callFabPressed,
          ]}
          hitSlop={6}
        >
          <MaterialIcons name="phone" size={22} color="#fff" />
        </Pressable>
      </View>

      {/* ── Detail rows ── */}
      <View style={styles.details}>
        <DetailRow icon="email" label="Email" value={item.email || '—'} />
        <DetailRow icon="card-membership" label="Membership ID" value={item.membershipId || '—'} />
        <DetailRow icon="phone" label="Contact Number" value={item.contactNumber || '—'} />
        <DetailRow icon="event" label="Date of Birth" value={item.dateOfBirth || '—'} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={20} color="#0f172a" />
        </Pressable>
        <Text style={styles.title}>Members Directory</Text>
        <Pressable onPress={load} hitSlop={10} style={styles.refreshBtn}>
          <MaterialIcons name="refresh" size={22} color="#be185d" />
        </Pressable>
      </View>

      <View style={styles.searchWrap}>
        <MaterialIcons name="search" size={18} color="#94a3b8" style={{ marginLeft: 12 }} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, ID, contact, designation…"
          placeholderTextColor="#94a3b8"
          style={styles.searchInput}
          clearButtonMode="while-editing"
        />
      </View>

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
              <MaterialIcons name="folder-open" size={56} color="#cbd5e1" />
              <Text style={styles.emptyText}>No members found</Text>
            </View>
          }
        />
      )}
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

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardDisabled: { opacity: 0.7 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 12,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarDisabled: { backgroundColor: '#94a3b8' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 18 },
  cardTitleWrap: { flex: 1 },
  cardName: { fontWeight: '700', fontSize: 16, color: '#0f172a' },
  cardDesignation: { fontSize: 13, color: '#be185d', fontWeight: '600', marginTop: 2 },
  disabledBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#fef3c7',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 6,
  },
  disabledBadgeText: { fontSize: 10, color: '#d97706', fontWeight: '700' },
  nameDisabled: { color: '#94a3b8' },

  details: { gap: 2 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    gap: 8,
  },
  detailContent: { flex: 1 },
  detailLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  detailValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '500',
  },
  cardContact: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
  },

  /* Round green call button shown on every card */
  callFab: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    shadowColor: '#16a34a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
  },
  callFabNoNumber: {
    backgroundColor: '#94a3b8',
    shadowColor: '#000',
    shadowOpacity: 0.1,
  },
  callFabPressed: { opacity: 0.8 },
});
