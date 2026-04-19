import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Modal,
  FlatList,
  ActivityIndicator,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { firebaseConfig, isFirebaseConfigured } from '@/lib/firebase.config';
import { saveProfile } from '@/lib/profile';
import { setUserPermissions, DEFAULT_PERMISSIONS } from '@/lib/permissions';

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

export default function NewMemberScreen() {
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [membershipId, setMembershipId] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [designation, setDesignation] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState<Date | null>(null);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const formatDate = (date: Date): string =>
    date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const onDobChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowDobPicker(false);
    if (selected) setDateOfBirth(selected);
  };

  const handleCreate = async () => {
    if (!fullName.trim()) return Alert.alert('Required', 'Please enter the full name.');
    if (!email.trim()) return Alert.alert('Required', 'Please enter an email address.');
    if (password.length < 6) return Alert.alert('Weak Password', 'Password must be at least 6 characters.');
    if (password !== confirmPassword) return Alert.alert('Mismatch', 'Passwords do not match.');
    if (!designation) return Alert.alert('Required', 'Please select a designation.');
    if (!isFirebaseConfigured) return Alert.alert('Error', 'Firebase is not configured.');

    setSaving(true);
    // Use a temporary secondary Firebase app so the admin's session is never affected.
    const secondaryApp = initializeApp(firebaseConfig, `member-create-${Date.now()}`);
    try {
      const secondaryAuth = getAuth(secondaryApp);
      const credential = await createUserWithEmailAndPassword(
        secondaryAuth,
        email.trim(),
        password,
      );
      const uid = credential.user.uid;

      const dobString = dateOfBirth ? formatDate(dateOfBirth) : '';
      const dobKey =
        dateOfBirth != null
          ? `${dateOfBirth.getFullYear()}-${String(dateOfBirth.getMonth() + 1).padStart(2, '0')}-${String(
              dateOfBirth.getDate()
            ).padStart(2, '0')}`
          : '';

      // Save profile to Firestore (uses the primary app's db)
      await saveProfile(uid, {
        uid,
        displayName: fullName.trim(),
        email: email.trim(),
        membershipId: membershipId.trim(),
        contactNumber: contactNumber.trim(),
        designation,
        dateOfBirth: dobString,
        dateOfBirthKey: dobKey,
        photoUrl: '',
      });

      await setUserPermissions(uid, DEFAULT_PERMISSIONS);

      Alert.alert(
        'Account Created',
        `${fullName.trim()} can now sign in with:\nEmail: ${email.trim()}`,
        [{ text: 'Done', onPress: () => router.back() }],
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not create account.';
      Alert.alert('Error', msg);
    } finally {
      // Always clean up the temporary app
      await deleteApp(secondaryApp).catch(() => {});
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={22} color="#0f172a" />
        </Pressable>
        <Text style={styles.topBarTitle}>New Member Account</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header hint */}
          <View style={styles.hintBox}>
            <MaterialIcons name="info-outline" size={18} color="#be185d" />
            <Text style={styles.hintText}>
              This will create a login account. The member can sign in using the email and password you set here.
            </Text>
          </View>

          {/* ── Personal Info ── */}
          <Text style={styles.sectionLabel}>Personal Info</Text>

          <Field
            label="Full Name *"
            icon="badge"
            value={fullName}
            onChangeText={setFullName}
            placeholder="e.g. Juan dela Cruz"
          />

          <Field
            label="Club Membership ID"
            icon="card-membership"
            value={membershipId}
            onChangeText={setMembershipId}
            placeholder="e.g. RC-ZCW-2024-001"
            autoCapitalize="characters"
          />

          <Field
            label="Contact Number"
            icon="phone"
            value={contactNumber}
            onChangeText={setContactNumber}
            placeholder="e.g. +63 912 345 6789"
            keyboardType="phone-pad"
          />

          {/* Date of Birth */}
          <Text style={styles.fieldLabel}>Date of Birth</Text>
          <Pressable
            onPress={() => setShowDobPicker(true)}
            style={styles.pickerBtn}
          >
            <MaterialIcons name="event" size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
            <Text style={[styles.pickerBtnText, !dateOfBirth && { color: '#94a3b8' }]}>
              {dateOfBirth ? formatDate(dateOfBirth) : 'Select date of birth…'}
            </Text>
            {dateOfBirth && (
              <Pressable
                onPress={() => setDateOfBirth(null)}
                hitSlop={8}
                style={{ paddingRight: 10 }}
              >
                <MaterialIcons name="close" size={18} color="#94a3b8" />
              </Pressable>
            )}
          </Pressable>

          {showDobPicker && (
            <View style={styles.datePickerWrap}>
              <DateTimePicker
                value={dateOfBirth ?? new Date(2000, 0, 1)}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                maximumDate={new Date()}
                onChange={onDobChange}
                themeVariant="light"
                accentColor="#be185d"
              />
              {Platform.OS === 'ios' && (
                <Pressable
                  onPress={() => setShowDobPicker(false)}
                  style={styles.doneBtn}
                >
                  <Text style={styles.doneTxt}>Done</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Designation picker */}
          <Text style={styles.fieldLabel}>Designation *</Text>
          <Pressable
            onPress={() => setPickerVisible(true)}
            style={styles.pickerBtn}
          >
            <MaterialIcons name="work" size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
            <Text style={[styles.pickerBtnText, !designation && { color: '#94a3b8' }]}>
              {designation || 'Select a designation…'}
            </Text>
            <MaterialIcons name="arrow-drop-down" size={22} color="#94a3b8" style={{ marginRight: 10 }} />
          </Pressable>

          {/* ── Account Credentials ── */}
          <Text style={[styles.sectionLabel, { marginTop: 24 }]}>Login Credentials</Text>

          <Field
            label="Email Address *"
            icon="email"
            value={email}
            onChangeText={setEmail}
            placeholder="member@rotaract.org"
            keyboardType="email-address"
            autoCapitalize="none"
          />

          {/* Password with eye toggle + suggest */}
          <Text style={styles.fieldLabel}>Password *</Text>
          <View style={styles.fieldRow}>
            <MaterialIcons name="lock-outline" size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Min. 6 characters"
              placeholderTextColor="#94a3b8"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              style={styles.fieldInput}
            />
            <Pressable
              onPress={() => {
                const suggested = Math.floor(100000 + Math.random() * 900000).toString();
                setPassword(suggested);
                setConfirmPassword(suggested);
                setShowPassword(true);
                setShowConfirm(true);
              }}
              hitSlop={6}
              style={styles.suggestBtn}
            >
              <MaterialIcons name="auto-awesome" size={13} color="#be185d" />
              <Text style={styles.suggestBtnText}>Suggest</Text>
            </Pressable>
            <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8} style={{ marginRight: 8 }}>
              <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={20} color="#94a3b8" />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Confirm Password *</Text>
          <View style={styles.fieldRow}>
            <MaterialIcons name="lock-outline" size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repeat password"
              placeholderTextColor="#94a3b8"
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              style={styles.fieldInput}
            />
            <Pressable onPress={() => setShowConfirm((v) => !v)} hitSlop={8} style={{ marginRight: 10 }}>
              <MaterialIcons name={showConfirm ? 'visibility-off' : 'visibility'} size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {/* Submit */}
          <Pressable
            onPress={handleCreate}
            disabled={saving}
            style={[styles.createBtn, saving && { opacity: 0.6 }]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialIcons name="person-add" size={20} color="#fff" />
                <Text style={styles.createBtnText}>Create Account</Text>
              </>
            )}
          </Pressable>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Designation bottom sheet ── */}
      <Modal
        visible={pickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerVisible(false)}
      >
        {/* Dimmed backdrop — tap to close */}
        <Pressable style={styles.backdrop} onPress={() => setPickerVisible(false)} />

        {/* Sheet */}
        <View style={styles.sheet}>
          {/* Drag handle */}
          <View style={styles.dragHandle} />

          {/* Sheet header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Select Designation</Text>
            <Pressable
              onPress={() => setPickerVisible(false)}
              hitSlop={12}
              style={styles.sheetCloseBtn}
            >
              <MaterialIcons name="close" size={18} color="#64748b" />
            </Pressable>
          </View>

          {/* List */}
          <FlatList
            data={DESIGNATIONS}
            keyExtractor={(item) => item}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
            renderItem={({ item }) => {
              const selected = item === designation;
              return (
                <Pressable
                  onPress={() => { setDesignation(item); setPickerVisible(false); }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    selected && styles.optionRowSelected,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <MaterialIcons
                    name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
                    size={20}
                    color={selected ? '#be185d' : '#cbd5e1'}
                    style={styles.optionIcon}
                  />
                  <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                    {item}
                  </Text>
                  <MaterialIcons name="chevron-right" size={18} color="#cbd5e1" />
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Reusable field ────────────────────────────────────────────────
type FieldProps = {
  label: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: React.ComponentProps<typeof TextInput>['keyboardType'];
  autoCapitalize?: React.ComponentProps<typeof TextInput>['autoCapitalize'];
  secureTextEntry?: boolean;
};

function Field({ label, icon, value, onChangeText, placeholder, keyboardType, autoCapitalize, secureTextEntry }: FieldProps) {
  return (
    <>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldRow}>
        <MaterialIcons name={icon} size={18} color="#be185d" style={{ marginHorizontal: 10 }} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94a3b8"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize ?? 'words'}
          secureTextEntry={secureTextEntry}
          style={styles.fieldInput}
        />
      </View>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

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

  body: { padding: 18 },

  hintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fff0f6',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  hintText: { flex: 1, color: '#9f1239', fontSize: 13, lineHeight: 19 },

  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 12,
  },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 6,
    marginTop: 14,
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
    minHeight: 48,
  },
  fieldInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },
  suggestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fff0f6',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  suggestBtnText: {
    fontSize: 11,
    color: '#be185d',
    fontWeight: '700',
  },

  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    minHeight: 48,
  },
  pickerBtnText: {
    flex: 1,
    fontSize: 15,
    color: '#0f172a',
    paddingVertical: 12,
  },

  datePickerWrap: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  doneBtn: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  doneTxt: { color: '#be185d', fontWeight: '700', fontSize: 15 },

  createBtn: {
    marginTop: 28,
    backgroundColor: '#be185d',
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
  },
  createBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },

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
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 8,
  },
  sheetTitle: {
    flex: 1,
    fontWeight: '700',
    fontSize: 17,
    color: '#0f172a',
  },
  sheetCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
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
  optionIcon: {
    marginRight: 10,
  },
  optionRowSelected: {
    backgroundColor: '#fff0f6',
    borderWidth: 1.5,
    borderColor: '#fecdd3',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    color: '#334155',
    fontWeight: '500',
  },
  optionTextSelected: { color: '#be185d', fontWeight: '700' },
});
