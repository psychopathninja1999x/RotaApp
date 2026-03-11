import React from 'react';
import {
  View,
  Text,
  Switch,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { useSettings } from '@/contexts/settings-context';

const SOUND_OPTIONS = ['default', 'chime', 'silent'];

export default function SettingsScreen() {
  const router = useRouter();
  const {
    theme,
    notificationsEnabled,
    soundsEnabled,
    notificationSound,
    setTheme,
    setNotificationsEnabled,
    setSoundsEnabled,
    setNotificationSound,
  } = useSettings();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={22} color="#0f172a" />
        </Pressable>
        <Text style={styles.topBarTitle}>Settings</Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.body}>
        {/* Appearance */}
        <Text style={styles.sectionLabel}>Appearance</Text>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Dark Mode</Text>
            <Text style={styles.rowSubtitle}>
              Switch between light and dark theme.
            </Text>
          </View>
          <Switch
            value={theme === 'dark'}
            onValueChange={(value) => setTheme(value ? 'dark' : 'light')}
          />
        </View>

        {/* Notifications */}
        <Text style={[styles.sectionLabel, { marginTop: 24 }]}>Notifications</Text>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Enable Notifications</Text>
            <Text style={styles.rowSubtitle}>
              Allow the app to send reminders and alerts.
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Notification Sounds</Text>
            <Text style={styles.rowSubtitle}>
              Play a sound when a notification arrives.
            </Text>
          </View>
          <Switch
            value={soundsEnabled}
            onValueChange={setSoundsEnabled}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Sound Style</Text>
            <Text style={styles.rowSubtitle}>
              Choose which sound to use (device must have the sound installed).
            </Text>
          </View>
        </View>

        <View style={styles.soundList}>
          {SOUND_OPTIONS.map((opt) => (
            <Pressable
              key={opt}
              style={[
                styles.soundOption,
                notificationSound === opt && styles.soundOptionSelected,
              ]}
              onPress={() => setNotificationSound(opt)}
            >
              <Text
                style={[
                  styles.soundOptionText,
                  notificationSound === opt && styles.soundOptionTextSelected,
                ]}
              >
                {opt === 'default'
                  ? 'Default'
                  : opt === 'chime'
                  ? 'Chime'
                  : 'Silent'}
              </Text>
              {notificationSound === opt && (
                <MaterialIcons name="check" size={16} color="#be185d" />
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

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
  body: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  rowText: { flex: 1, paddingRight: 12 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  rowSubtitle: { fontSize: 12, color: '#64748b', marginTop: 2 },
  soundList: {
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
  },
  soundOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  soundOptionSelected: {
    backgroundColor: '#fff0f6',
  },
  soundOptionText: { fontSize: 14, color: '#0f172a' },
  soundOptionTextSelected: { color: '#be185d', fontWeight: '700' },
});

