import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type AppTheme = 'light' | 'dark';

type Settings = {
  theme: AppTheme;
  notificationsEnabled: boolean;
  soundsEnabled: boolean;
  notificationSound: string;
};

type SettingsContextType = Settings & {
  setTheme: (theme: AppTheme) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setSoundsEnabled: (enabled: boolean) => void;
  setNotificationSound: (sound: string) => void;
};

const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  notificationsEnabled: true,
  soundsEnabled: true,
  notificationSound: 'default',
};

const STORAGE_KEY = 'rotaapp_settings_v1';

const SettingsContext = createContext<SettingsContextType>({
  ...DEFAULT_SETTINGS,
  setTheme: () => {},
  setNotificationsEnabled: () => {},
  setSoundsEnabled: () => {},
  setNotificationSound: () => {},
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  // Load from storage
  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Settings>;
          setSettings((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore and use defaults
      }
    })();
  }, []);

  const persist = (next: Settings) => {
    setSettings(next);
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  const setTheme = (theme: AppTheme) =>
    persist({
      ...settings,
      theme,
    });

  const setNotificationsEnabled = (enabled: boolean) =>
    persist({
      ...settings,
      notificationsEnabled: enabled,
    });

  const setSoundsEnabled = (enabled: boolean) =>
    persist({
      ...settings,
      soundsEnabled: enabled,
    });

  const setNotificationSound = (sound: string) =>
    persist({
      ...settings,
      notificationSound: sound,
    });

  return (
    <SettingsContext.Provider
      value={{
        ...settings,
        setTheme,
        setNotificationsEnabled,
        setSoundsEnabled,
        setNotificationSound,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}

