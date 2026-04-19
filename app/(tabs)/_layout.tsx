import { Tabs } from 'expo-router';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/contexts/auth-context';

function initials(name: string): string {
  return (name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { user, profilePhotoUrl } = useAuth();
  const tint = Colors[colorScheme ?? 'light'].tint;

  const profileTabIcon = ({ color, focused }: { color: string; focused: boolean }) => {
    const inner = profilePhotoUrl ? (
      <View style={styles.avatarWrap}>
        <Image
          source={{ uri: profilePhotoUrl }}
          style={styles.tabAvatar}
          contentFit="cover"
        />
      </View>
    ) : (
      <View style={styles.avatarPlaceholderWrap}>
        <Text style={[styles.avatarInitials, { color: focused ? tint : color }]}>
          {initials(user?.displayName || user?.email || 'U')}
        </Text>
      </View>
    );
    return focused ? (
      <View style={[styles.avatarOuterRing, { borderColor: tint }]}>{inner}</View>
    ) : (
      inner
    );
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        tabBarInactiveTintColor: Colors[colorScheme ?? 'light'].tabIconDefault,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: '#e2e8f0' },
        headerShown: false,
        tabBarButton: HapticTab,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="person.3.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Club Dues',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="dollarsign.circle.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="third"
        options={{
          title: 'Profile',
          tabBarIcon: profileTabIcon,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  avatarOuterRing: {
    padding: 2,
    borderRadius: 16,
    borderWidth: 2,
  },
  avatarWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
  },
  tabAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  avatarPlaceholderWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 11,
    fontWeight: '700',
  },
});
