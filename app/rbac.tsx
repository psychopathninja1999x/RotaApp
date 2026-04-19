import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Switch,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';

import { useAuth } from '@/contexts/auth-context';
import { getAllProfiles, type UserProfile } from '@/lib/profile';
import {
  getUserPermissions,
  setUserPermissions,
  PERMISSION_KEYS,
  PERMISSION_LABELS,
  DEFAULT_PERMISSIONS,
  type UserPermissions,
} from '@/lib/permissions';

type UserWithPerms = {
  profile: UserProfile;
  permissions: UserPermissions;
};

function initials(name: string): string {
  return (name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function RBACScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [users, setUsers] = useState<UserWithPerms[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const profiles = await getAllProfiles();
      const withPerms = await Promise.all(
        profiles.map(async (profile) => {
          const permissions = await getUserPermissions(profile.uid);
          return { profile, permissions };
        }),
      );
      withPerms.sort((a, b) =>
        (a.profile.displayName || a.profile.email || '').localeCompare(
          b.profile.displayName || b.profile.email || '',
        ),
      );
      setUsers(withPerms);
    } catch (e) {
      Alert.alert('Error', 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleToggle = async (
    uid: string,
    key: keyof UserPermissions,
    newValue: boolean,
  ) => {
    setSaving(uid);
    setUsers((prev) =>
      prev.map((u) =>
        u.profile.uid === uid
          ? { ...u, permissions: { ...u.permissions, [key]: newValue } }
          : u,
      ),
    );
    try {
      const target = users.find((u) => u.profile.uid === uid);
      if (!target) return;
      const updated = { ...target.permissions, [key]: newValue };
      await setUserPermissions(uid, updated);
    } catch {
      setUsers((prev) =>
        prev.map((u) =>
          u.profile.uid === uid
            ? { ...u, permissions: { ...u.permissions, [key]: !newValue } }
            : u,
        ),
      );
      Alert.alert('Error', 'Failed to save permission.');
    } finally {
      setSaving(null);
    }
  };

  const handleGrantAll = async (uid: string) => {
    const allTrue = PERMISSION_KEYS.reduce(
      (acc, k) => ({ ...acc, [k]: true }),
      {} as UserPermissions,
    );
    setSaving(uid);
    setUsers((prev) =>
      prev.map((u) =>
        u.profile.uid === uid ? { ...u, permissions: allTrue } : u,
      ),
    );
    try {
      await setUserPermissions(uid, allTrue);
    } catch {
      Alert.alert('Error', 'Failed to save permissions.');
      void loadUsers();
    } finally {
      setSaving(null);
    }
  };

  const handleRevokeAll = async (uid: string) => {
    const allFalse = PERMISSION_KEYS.reduce(
      (acc, k) => ({ ...acc, [k]: false }),
      {} as UserPermissions,
    );
    setSaving(uid);
    setUsers((prev) =>
      prev.map((u) =>
        u.profile.uid === uid ? { ...u, permissions: allFalse } : u,
      ),
    );
    try {
      await setUserPermissions(uid, allFalse);
    } catch {
      Alert.alert('Error', 'Failed to save permissions.');
      void loadUsers();
    } finally {
      setSaving(null);
    }
  };

  const filtered = search.trim()
    ? users.filter((u) => {
        const q = search.toLowerCase();
        const name = (u.profile.displayName || '').toLowerCase();
        const email = (u.profile.email || '').toLowerCase();
        return name.includes(q) || email.includes(q);
      })
    : users;

  const renderUser = ({ item }: { item: UserWithPerms }) => {
    const { profile, permissions } = item;
    const expanded = expandedUid === profile.uid;
    const isSelf = user?.uid === profile.uid;
    const enabledCount = PERMISSION_KEYS.filter((k) => permissions[k]).length;

    return (
      <View style={s.userCard}>
        <Pressable
          style={s.userHeader}
          onPress={() => setExpandedUid(expanded ? null : profile.uid)}
        >
          <View style={s.avatarWrap}>
            {profile.photoUrl ? (
              <Image
                source={{ uri: profile.photoUrl }}
                style={s.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={s.avatarFallback}>
                <Text style={s.avatarInitials}>
                  {initials(profile.displayName || profile.email || 'U')}
                </Text>
              </View>
            )}
          </View>
          <View style={s.userInfo}>
            <Text style={s.userName} numberOfLines={1}>
              {profile.displayName || profile.email?.split('@')[0] || 'Member'}
              {isSelf ? ' (You)' : ''}
            </Text>
            {!!profile.email && (
              <Text style={s.userEmail} numberOfLines={1}>
                {profile.email}
              </Text>
            )}
            <Text style={s.permCount}>
              {enabledCount}/{PERMISSION_KEYS.length} permissions enabled
            </Text>
          </View>
          <View style={s.chevronWrap}>
            {saving === profile.uid && (
              <ActivityIndicator size="small" color="#be185d" style={{ marginRight: 8 }} />
            )}
            <MaterialIcons
              name={expanded ? 'expand-less' : 'expand-more'}
              size={24}
              color="#94a3b8"
            />
          </View>
        </Pressable>

        {expanded && (
          <View style={s.permissionsBody}>
            <View style={s.bulkRow}>
              <Pressable
                style={s.bulkBtn}
                onPress={() => handleGrantAll(profile.uid)}
              >
                <MaterialIcons name="check-circle" size={16} color="#16a34a" />
                <Text style={[s.bulkBtnText, { color: '#16a34a' }]}>Grant All</Text>
              </Pressable>
              <Pressable
                style={s.bulkBtn}
                onPress={() => handleRevokeAll(profile.uid)}
              >
                <MaterialIcons name="cancel" size={16} color="#dc2626" />
                <Text style={[s.bulkBtnText, { color: '#dc2626' }]}>Revoke All</Text>
              </Pressable>
            </View>

            <Text style={s.sectionLabel}>Menu Access</Text>
            {PERMISSION_KEYS.filter((k) => k !== 'canPostProject').map((key) => (
              <View key={key} style={s.permRow}>
                <Text style={s.permLabel}>{PERMISSION_LABELS[key]}</Text>
                <Switch
                  value={permissions[key]}
                  onValueChange={(v) => handleToggle(profile.uid, key, v)}
                  trackColor={{ false: '#e2e8f0', true: '#fda4af' }}
                  thumbColor={permissions[key] ? '#be185d' : '#f4f4f5'}
                />
              </View>
            ))}

            <Text style={[s.sectionLabel, { marginTop: 16 }]}>Actions</Text>
            <View style={s.permRow}>
              <Text style={s.permLabel}>{PERMISSION_LABELS.canPostProject}</Text>
              <Switch
                value={permissions.canPostProject}
                onValueChange={(v) => handleToggle(profile.uid, 'canPostProject', v)}
                trackColor={{ false: '#e2e8f0', true: '#fda4af' }}
                thumbColor={permissions.canPostProject ? '#be185d' : '#f4f4f5'}
              />
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      <View style={s.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={22} color="#0f172a" />
        </Pressable>
        <Text style={s.topBarTitle}>Access Control</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={s.searchWrap}>
        <MaterialIcons name="search" size={20} color="#94a3b8" />
        <TextInput
          style={s.searchInput}
          placeholder="Search members..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <MaterialIcons name="close" size={18} color="#94a3b8" />
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color="#be185d" />
          <Text style={s.loadingText}>Loading members...</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.profile.uid}
          renderItem={renderUser}
          contentContainerStyle={{ paddingBottom: 30, paddingHorizontal: 12 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={s.emptyWrap}>
              <MaterialIcons name="person-search" size={52} color="#cbd5e1" />
              <Text style={s.emptyText}>
                {search ? 'No members match your search' : 'No members found'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  backBtn: { padding: 4 },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 16,
    color: '#0f172a',
  },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    paddingVertical: 0,
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: { fontSize: 14, color: '#94a3b8' },

  emptyWrap: {
    alignItems: 'center',
    paddingTop: 80,
    gap: 12,
  },
  emptyText: { fontSize: 15, color: '#94a3b8', textAlign: 'center' },

  userCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  avatarWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    backgroundColor: '#be185d',
  },
  avatar: { width: '100%', height: '100%' },
  avatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { color: '#fff', fontWeight: '700', fontSize: 16 },
  userInfo: { flex: 1 },
  userName: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  userEmail: { fontSize: 12, color: '#94a3b8', marginTop: 1 },
  permCount: { fontSize: 11, color: '#64748b', marginTop: 3 },
  chevronWrap: { flexDirection: 'row', alignItems: 'center' },

  permissionsBody: {
    paddingHorizontal: 14,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },

  bulkRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  bulkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bulkBtnText: { fontSize: 13, fontWeight: '600' },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 4,
  },

  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#f8fafc',
  },
  permLabel: { fontSize: 14, color: '#334155', flex: 1 },
});
