import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

import { SideMenu } from '@/components/side-menu';
import { SwipeToOpenMenu } from '@/components/swipe-to-open-menu';
import { useAuth } from '@/contexts/auth-context';
import { signOut, sendVerificationEmail } from '@/lib/auth';
import {
  getProfile,
  saveProfile,
  uploadAvatar,
  updateAuthEmail,
  updateAuthPassword,
  type UserProfile,
} from '@/lib/profile';
import { updateCreatorPhotoInProjects } from '@/lib/projects';
import { updateCreatorPhotoInCommunityPosts } from '@/lib/community';
import { usePermissions } from '@/contexts/permissions-context';
import type { UserPermissions } from '@/lib/permissions';

function initials(name: string): string {
  return (name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

type Section = 'email' | 'password';

type MenuItem = {
  label: string;
  route: string;
  permKey?: keyof UserPermissions;
};

const ALL_MENU_ITEMS: MenuItem[] = [
  { label: 'Home', route: '/(tabs)' },
  { label: 'Community', route: '/(tabs)/community', permKey: 'canViewCommunity' },
  { label: 'Club Dues', route: '/(tabs)/explore', permKey: 'canViewClubDues' },
  { label: 'Finance', route: '/finance', permKey: 'canViewFinance' },
  { label: 'Calendar of Activities', route: '/calendar', permKey: 'canViewCalendar' },
  { label: 'Settings', route: '/settings', permKey: 'canViewSettings' },
  { label: 'RBAC', route: '/rbac', permKey: 'canViewRBAC' },
  { label: 'Profile', route: '/(tabs)/third' },
];

export default function ProfileScreen() {
  const { user, reloadPhotoUrl } = useAuth();
  const { permissions } = usePermissions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [membershipId, setMembershipId] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState('');

  // Change email / password
  const [newEmail, setNewEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [openSection, setOpenSection] = useState<Section | null>(null);

  // Load profile from Firestore
  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setNewEmail(user.email || '');
    getProfile(user.uid).then((p) => {
      if (p) {
        if (p.displayName) setDisplayName(p.displayName);
        if (p.membershipId) setMembershipId(p.membershipId);
        if (p.contactNumber) setContactNumber(p.contactNumber);
        if (p.designation) setDesignation(p.designation);
        if (p.dateOfBirth) setDateOfBirth(p.dateOfBirth);
        if (p.photoUrl) setAvatarUri(p.photoUrl);
      }
      setLoadingProfile(false);
    });
  }, [user?.uid]);

  const pickAvatar = async () => {
    if (!user) return;
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    const manipulated = await ImageManipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 400 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
    );
    const localUri = manipulated.uri;
    setAvatarUri(localUri); // optimistic preview
    setUploadingAvatar(true);
    try {
      const downloadUrl = await uploadAvatar(user.uid, localUri);
      await saveProfile(user.uid, { photoUrl: downloadUrl });
      setAvatarUri(downloadUrl);
      // Update avatar on all projects and community posts created by this user (must run before reloadPhotoUrl so Firestore listeners get fresh data)
      await Promise.all([
        updateCreatorPhotoInProjects(user.uid, downloadUrl),
        updateCreatorPhotoInCommunityPosts(user.uid, downloadUrl),
      ]);
      await reloadPhotoUrl(); // update auth context for modals/other UI
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Could not save avatar.');
      setAvatarUri(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleUpdateEmail = async () => {
    if (!user) return;
    if (!newEmail.trim()) {
      Alert.alert('Email required', 'Please enter a new email.');
      return;
    }
    setSaving(true);
    try {
      await updateAuthEmail(user, newEmail.trim());
      Alert.alert(
        'Verification sent',
        'We\'ve sent a verification link to your new email address. Please open that email and tap the link to confirm the change before your sign-in email is updated.'
      );
      setOpenSection(null);
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : 'Could not update email. You may need to re-login.';

      // If backend or Firebase requires email verification first, show a clearer explanation.
      if (typeof message === 'string' && message.toLowerCase().includes('verify')) {
        Alert.alert(
          'Verify new email first',
          'Before we can change your sign-in email, you need to verify the new address. Tap "Update Email" to send a verification link, then open that email and confirm.'
        );
      } else {
        Alert.alert('Error', message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!user) return;
    if (newPassword.length < 6) {
      Alert.alert('Too short', 'Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await updateAuthPassword(user, newPassword);
      Alert.alert('Done', 'Password updated successfully.');
      setNewPassword('');
      setConfirmPassword('');
      setOpenSection(null);
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not update password. You may need to re-login.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    try {
      await sendVerificationEmail(user);
      Alert.alert(
        'Verification email sent',
        `We've sent a verification link to ${user.email}. Open that email and tap the link to verify your account.`,
      );
    } catch (e: unknown) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Could not send verification email.');
    }
  };

  const handleSignOut = () =>
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);

  const toggleSection = (s: Section) =>
    setOpenSection((prev) => (prev === s ? null : s));

  if (loadingProfile) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color="#be185d" />
      </View>
    );
  }

  const avatarSrc = avatarUri || null;

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <SwipeToOpenMenu onOpen={() => setMenuOpen(true)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
          {/* ── Top bar ── */}
          <View style={styles.topBar}>
            <Pressable onPress={() => setMenuOpen(true)} style={styles.hamburger}>
              <View style={styles.bar} />
              <View style={styles.bar} />
              <View style={styles.bar} />
            </Pressable>
            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 160, height: 44 }}
              contentFit="contain"
            />
            <View style={{ width: 40 }} />
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              {/* ── Cover photo area ── */}
              <View style={styles.cover}>
                <View style={styles.coverGradient} />
              </View>

              {/* ── Avatar + name area ── */}
              <View style={styles.heroSection}>
                <Pressable onPress={pickAvatar} disabled={uploadingAvatar} style={styles.avatarWrap}>
                  {avatarSrc ? (
                    <Image
                      source={{ uri: avatarSrc }}
                      style={styles.avatar}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitials}>
                        {initials(displayName || user?.email || 'U')}
                      </Text>
                    </View>
                  )}
                  {uploadingAvatar ? (
                    <View style={styles.cameraBtn}>
                      <ActivityIndicator size="small" color="#fff" />
                    </View>
                  ) : (
                    <View style={styles.cameraBtn}>
                      <MaterialIcons name="camera-alt" size={14} color="#fff" />
                    </View>
                  )}
                </Pressable>

                <Text style={styles.heroName}>
                  {displayName || user?.email?.split('@')[0] || 'Member'}
                </Text>
                {!!designation && (
                  <Text style={styles.heroDesignation}>{designation}</Text>
                )}
                <Text style={styles.heroEmail}>{user?.email}</Text>
              </View>

              {/* ── Info card (read-only) ── */}
              <View style={styles.card}>
                {/* Header always visible — no toggle needed */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardHeaderLeft}>
                    <MaterialIcons name="person" size={20} color="#be185d" />
                    <Text style={styles.cardTitle}>Profile Info</Text>
                  </View>
                </View>

                <View style={[styles.cardBody, { paddingTop: 4 }]}>
                  {/* ── Email not verified banner ── */}
                  {!!user && user.emailVerified === false && (
                    <Pressable
                      onPress={handleSendVerification}
                      style={styles.verifyBanner}
                    >
                      <MaterialIcons name="mark-email-unread" size={18} color="#b45309" />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.verifyBannerTitle}>Email not verified</Text>
                        <Text style={styles.verifyBannerSub}>Tap here to send a verification link to your inbox.</Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={20} color="#b45309" />
                    </Pressable>
                  )}

                  <InfoRow
                    icon="badge"
                    label="Full Name"
                    value={displayName || '—'}
                  />
                  <InfoRow
                    icon="email"
                    label="Email"
                    value={user?.email || '—'}
                  />
                  <InfoRow
                    icon="card-membership"
                    label="Club Membership ID"
                    value={membershipId || '—'}
                  />
                  <InfoRow
                    icon="phone"
                    label="Contact Number"
                    value={contactNumber || '—'}
                  />
                  <InfoRow
                    icon="event"
                    label="Date of Birth"
                    value={dateOfBirth || '—'}
                  />
                  <InfoRow
                    icon="work"
                    label="Designation / Role"
                    value={designation || '—'}
                  />
                </View>
              </View>

              {/* ── Update Email card ── */}
              <View style={styles.card}>
                <Pressable
                  onPress={() => toggleSection('email')}
                  style={styles.cardHeader}
                >
                  <View style={styles.cardHeaderLeft}>
                    <MaterialIcons name="email" size={20} color="#be185d" />
                    <Text style={styles.cardTitle}>Update Email</Text>
                  </View>
                  <MaterialIcons
                    name={openSection === 'email' ? 'expand-less' : 'expand-more'}
                    size={22}
                    color="#94a3b8"
                  />
                </Pressable>

                {openSection === 'email' && (
                  <View style={styles.cardBody}>
                    <Text style={styles.currentVal}>
                      Current: {user?.email}
                    </Text>
                    {!!user && user.email && user.emailVerified === false && (
                      <Pressable
                        onPress={handleSendVerification}
                        style={styles.verifyNoticeBtn}
                      >
                        <MaterialIcons name="warning-amber" size={16} color="#b45309" />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.verifyNoticeBtnText}>
                            Your email is not yet verified.
                          </Text>
                          <Text style={styles.verifyNoticeBtnLink}>
                            Click here to send a verification link →
                          </Text>
                        </View>
                      </Pressable>
                    )}
                    <Field
                      label="New Email"
                      icon="alternate-email"
                      value={newEmail}
                      onChangeText={setNewEmail}
                      placeholder="new@email.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                    <Pressable
                      onPress={handleUpdateEmail}
                      disabled={saving}
                      style={[styles.saveBtn, saving && { opacity: 0.5 }]}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.saveBtnText}>Update Email</Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </View>

              {/* ── Update Password card ── */}
              <View style={styles.card}>
                <Pressable
                  onPress={() => toggleSection('password')}
                  style={styles.cardHeader}
                >
                  <View style={styles.cardHeaderLeft}>
                    <MaterialIcons name="lock" size={20} color="#be185d" />
                    <Text style={styles.cardTitle}>Update Password</Text>
                  </View>
                  <MaterialIcons
                    name={openSection === 'password' ? 'expand-less' : 'expand-more'}
                    size={22}
                    color="#94a3b8"
                  />
                </Pressable>

                {openSection === 'password' && (
                  <View style={styles.cardBody}>
                    <Field
                      label="New Password"
                      icon="lock-outline"
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="Min. 6 characters"
                      secureTextEntry
                    />
                    <Field
                      label="Confirm New Password"
                      icon="lock-outline"
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Repeat new password"
                      secureTextEntry
                    />
                    <Pressable
                      onPress={handleUpdatePassword}
                      disabled={saving}
                      style={[styles.saveBtn, saving && { opacity: 0.5 }]}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text style={styles.saveBtnText}>Update Password</Text>
                      )}
                    </Pressable>
                  </View>
                )}
              </View>

              <View style={{ height: 40 }} />
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SwipeToOpenMenu>

      {/* ── Side menu ── */}
      <SideMenu visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {(requestClose) => (
          <View style={{ flex: 1 }}>
            <Text style={menuStyles.title}>Menu</Text>
            {user?.email && (
              <Text style={menuStyles.email} numberOfLines={1}>{user.email}</Text>
            )}
            <View style={{ flex: 1 }}>
              {ALL_MENU_ITEMS
                .filter((item) => !item.permKey || permissions[item.permKey])
                .map((item) => (
                  <Pressable
                    key={item.route}
                    style={menuStyles.item}
                    onPress={() => { router.push(item.route as any); requestClose(); }}
                  >
                    <Text style={menuStyles.itemText}>{item.label}</Text>
                  </Pressable>
                ))}
              {permissions.canCreateMember && (
                <Pressable
                  style={menuStyles.newMemberBtn}
                  onPress={() => { router.push('/member/new'); requestClose(); }}
                >
                  <MaterialIcons name="person-add" size={16} color="#be185d" />
                  <Text style={menuStyles.newMemberText}>New Member Account</Text>
                </Pressable>
              )}
              {permissions.canViewMembers && (
                <Pressable
                  style={menuStyles.viewMembersBtn}
                  onPress={() => { router.push('/member/list'); requestClose(); }}
                >
                  <MaterialIcons name="group" size={16} color="#0369a1" />
                  <Text style={menuStyles.viewMembersText}>View Members</Text>
                </Pressable>
              )}
              {permissions.canViewMemberDirectory && (
                <Pressable
                  style={menuStyles.viewMembersBtn}
                  onPress={() => { router.push('/member/directory'); requestClose(); }}
                >
                  <MaterialIcons name="folder" size={16} color="#0f172a" />
                  <Text style={menuStyles.directoryText}>Members Directory</Text>
                </Pressable>
              )}
            </View>
            <Pressable
              style={menuStyles.signOut}
              onPress={() => { requestClose(); setTimeout(handleSignOut, 300); }}
            >
              <Text style={menuStyles.signOutText}>Sign Out</Text>
            </Pressable>
          </View>
        )}
      </SideMenu>
    </View>
  );
}

// ── Read-only info row ────────────────────────────────────────────
type InfoRowProps = {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
};

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={18} color="#be185d" style={{ width: 28 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

// ── Reusable field component ──────────────────────────────────────
type FieldProps = {
  label: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: React.ComponentProps<typeof TextInput>['keyboardType'];
  autoCapitalize?: React.ComponentProps<typeof TextInput>['autoCapitalize'];
};

function Field({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
}: FieldProps) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldRow}>
        <MaterialIcons name={icon} size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? 'words'}
          style={styles.fieldInput}
        />
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  hamburger: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  bar: { width: 22, height: 2, backgroundColor: '#475569' },

  // Cover + avatar hero
  cover: {
    height: 140,
    backgroundColor: '#be185d',
    overflow: 'hidden',
  },
  coverGradient: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#be185d',
    opacity: 0.85,
  },
  heroSection: {
    alignItems: 'center',
    marginTop: -52,
    paddingBottom: 20,
    borderBottomWidth: 8,
    borderColor: '#f1f5f9',
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 10,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: '#fff',
    overflow: 'hidden',
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#be185d',
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { color: '#fff', fontWeight: '800', fontSize: 32 },
  cameraBtn: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#475569',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  heroName: { fontWeight: '800', fontSize: 22, color: '#0f172a', marginBottom: 2 },
  heroDesignation: { fontSize: 14, color: '#be185d', fontWeight: '600', marginBottom: 2 },
  heroEmail: { fontSize: 13, color: '#94a3b8' },

  // Cards
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 14,
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontWeight: '700', fontSize: 15, color: '#0f172a' },

  cardBody: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },

  currentVal: {
    fontSize: 13,
    color: '#64748b',
    paddingVertical: 10,
  },

  // Fields
  fieldWrap: { marginTop: 12 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#f8fafc',
  },
  fieldInput: {
    flex: 1,
    paddingVertical: 11,
    paddingRight: 14,
    fontSize: 15,
    color: '#0f172a',
  },

  // Save button
  saveBtn: {
    marginTop: 20,
    backgroundColor: '#be185d',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 48,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // Info rows
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    gap: 4,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '500',
  },

  /* ── Email verification banner (Profile Info card) ── */
  verifyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  verifyBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400e',
  },
  verifyBannerSub: {
    fontSize: 12,
    color: '#b45309',
    marginTop: 1,
  },

  /* ── Inline verification nudge inside Update Email section ── */
  verifyNoticeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  verifyNoticeBtnText: {
    fontSize: 12,
    color: '#92400e',
    fontWeight: '600',
  },
  verifyNoticeBtnLink: {
    fontSize: 12,
    color: '#b45309',
    marginTop: 2,
    textDecorationLine: 'underline',
  },

  // Sign out
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 14,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#fca5a5',
    backgroundColor: '#fff1f2',
  },
  signOutText: { color: '#ef4444', fontWeight: '700', fontSize: 15 },
});

const menuStyles = StyleSheet.create({
  title: { fontWeight: '700', fontSize: 18, color: '#0f172a', marginBottom: 2 },
  email: { color: '#94a3b8', fontSize: 12, marginBottom: 20 },
  item: { paddingVertical: 13, borderBottomWidth: 1, borderColor: '#f1f5f9' },
  itemText: { color: '#0f172a', fontSize: 15 },
  signOut: { paddingVertical: 12, marginBottom: 6 },
  signOutText: { color: '#be185d', fontSize: 15, fontWeight: '500' },
  newMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  newMemberText: { color: '#be185d', fontSize: 15, fontWeight: '600' },
  viewMembersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  viewMembersText: { color: '#0369a1', fontSize: 15, fontWeight: '600' },
  directoryText: { color: '#0f172a', fontSize: 15, fontWeight: '600' },
});
