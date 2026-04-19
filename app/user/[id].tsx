import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Linking,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import { getProfile, type UserProfile } from '@/lib/profile';

function initials(name: string): string {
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
      <MaterialIcons name={icon} size={18} color="#be185d" style={{ width: 28 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue} numberOfLines={2}>{value}</Text>
      </View>
    </View>
  );
}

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
  Linking.openURL(`tel:${number}`).catch(() =>
    Alert.alert('Error', 'Could not open the phone app.'),
  );
}

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    getProfile(id).then((p) => {
      setProfile(p);
      setLoading(false);
    });
  }, [id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" backgroundColor="#ffffff" />
        <ActivityIndicator size="large" color="#be185d" />
      </View>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" backgroundColor="#ffffff" />
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
            <MaterialIcons name="arrow-back-ios" size={20} color="#0f172a" />
          </Pressable>
          <Text style={styles.title}>Profile</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.center}>
          <MaterialIcons name="person-off" size={56} color="#cbd5e1" />
          <Text style={styles.emptyText}>Profile not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const name = profile.displayName || profile.email?.split('@')[0] || 'Member';

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={20} color="#0f172a" />
        </Pressable>
        <Text style={styles.title}>Profile</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Hero: avatar + name */}
        <View style={styles.hero}>
          <View style={styles.avatarWrap}>
            {profile.photoUrl ? (
              <Image
                source={{ uri: profile.photoUrl }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitials}>{initials(name)}</Text>
              </View>
            )}
          </View>
          <Text style={styles.heroName}>{name}</Text>
          {profile.designation ? (
            <Text style={styles.heroDesignation}>{profile.designation}</Text>
          ) : null}
        </View>

        {/* Details card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <MaterialIcons name="person" size={20} color="#be185d" />
            <Text style={styles.cardTitle}>Member Details</Text>
          </View>
          <View style={styles.cardBody}>
            <DetailRow icon="email" label="Email" value={profile.email || '—'} />
            <DetailRow icon="card-membership" label="Membership ID" value={profile.membershipId || '—'} />
            <DetailRow icon="phone" label="Contact Number" value={profile.contactNumber || '—'} />
            <DetailRow icon="event" label="Date of Birth" value={profile.dateOfBirth || '—'} />
            <DetailRow icon="work" label="Designation" value={profile.designation || '—'} />
          </View>
        </View>

        {/* Call button */}
        {profile.contactNumber && (
          <Pressable
            onPress={() => openDialer(profile.contactNumber!, name)}
            style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.8 }]}
          >
            <MaterialIcons name="phone" size={22} color="#fff" />
            <Text style={styles.callBtnText}>Call</Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  title: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 16,
    color: '#0f172a',
  },
  emptyText: { color: '#94a3b8', marginTop: 12, fontSize: 15 },

  scroll: { padding: 20, paddingBottom: 40 },

  hero: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarWrap: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
    marginBottom: 12,
  },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { color: '#fff', fontWeight: '800', fontSize: 32 },
  heroName: { fontWeight: '700', fontSize: 22, color: '#0f172a' },
  heroDesignation: { fontSize: 14, color: '#be185d', fontWeight: '600', marginTop: 4 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  cardTitle: { fontWeight: '700', fontSize: 15, color: '#0f172a' },
  cardBody: { padding: 16 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '500',
  },

  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
    backgroundColor: '#16a34a',
    borderRadius: 12,
    paddingVertical: 14,
  },
  callBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
