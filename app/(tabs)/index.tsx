import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  SectionList,
  Pressable,
  Text,
  View,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { SideMenu } from '@/components/side-menu';
import { SwipeToOpenMenu } from '@/components/swipe-to-open-menu';
import { ProjectCard } from '@/components/project-card';
import { CommentsModal } from '@/components/comments-modal';
import { UploadProjectModal } from '@/components/upload-project-modal';
import { useAuth } from '@/contexts/auth-context';
import { signOut } from '@/lib/auth';
import { subscribeToProjects, fetchProjectsOnce, type Project } from '@/lib/projects';
import { scheduleProjectReminders, sendLocalNotification } from '@/lib/notifications';
import { useSettings } from '@/contexts/settings-context';
import { usePermissions } from '@/contexts/permissions-context';
import type { UserPermissions } from '@/lib/permissions';

type ProjectSection = {
  title: string;
  data: Project[];
};

function initials(name: string): string {
  return (name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function parseEventDateString(eventDate: string): Date | null {
  if (!eventDate) return null;
  const direct = new Date(eventDate);
  if (!Number.isNaN(direct.getTime())) return direct;
  const match = eventDate.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (!match) return null;
  const [, monthName, dayStr, yearStr] = match;
  const monthIndex = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ].indexOf(monthName.toLowerCase());
  if (monthIndex === -1) return null;
  const y = Number(yearStr);
  const d = Number(dayStr);
  if (!y || !d) return null;
  const parsed = new Date(y, monthIndex, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getProjectDate(project: Project): Date | null {
  if (project.eventDateKey && project.eventDateKey.length === 10) {
    const [y, m, d] = project.eventDateKey.split('-').map(Number);
    if (y && m && d) {
      const parsed = new Date(y, m - 1, d);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
  }
  return parseEventDateString(project.eventDate);
}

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

export default function HomeScreen() {
  const { user, profilePhotoUrl } = useAuth();
  const { notificationsEnabled, soundsEnabled, notificationSound } = useSettings();
  const { permissions } = usePermissions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [commentsProjectId, setCommentsProjectId] = useState<string | null>(null);
  const [commentsTitle, setCommentsTitle] = useState('');
  const [uploadVisible, setUploadVisible] = useState(false);

  // Subscribe to live feed
  useEffect(() => {
    let first = true;
    const unsub = subscribeToProjects((list) => {
      if (!first) {
        // Detect newly added projects and show a lightweight notification
        if (notificationsEnabled) {
          const existingIds = new Set(projects.map((p) => p.id));
          const newOnes = list.filter((p) => !existingIds.has(p.id));
          newOnes.forEach((p) => {
            void sendLocalNotification('New Project Posted', p.title || 'New project', {
              playSound: soundsEnabled,
              sound: notificationSound === 'silent' ? null : notificationSound,
            }).catch(() => {});
          });
        }
      }
      first = false;
      setProjects(list);
    });
    return () => unsub?.();
  }, [notificationsEnabled, soundsEnabled, notificationSound, projects]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await fetchProjectsOnce();
      setProjects(fresh);
    } catch (error) {
      console.error('Failed to refresh projects', error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSignOut = () =>
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: signOut },
    ]);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const { upcomingProjects, pastProjects, sections } = useMemo(() => {
    const upcoming: { project: Project; date: Date | null }[] = [];
    const past: { project: Project; date: Date | null }[] = [];

    for (const project of projects) {
      const date = getProjectDate(project);
      if (date && date < today) {
        past.push({ project, date });
      } else {
        upcoming.push({ project, date });
      }
    }

    // Sort upcoming by date ascending (earlier first), undated last
    upcoming.sort((a, b) => {
      if (!a.date && !b.date) return 0;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return a.date.getTime() - b.date.getTime();
    });

    // Sort past by date descending (most recent first)
    past.sort((a, b) => {
      if (!a.date && !b.date) return 0;
      if (!a.date) return 1;
      if (!b.date) return -1;
      return b.date.getTime() - a.date.getTime();
    });

    const upcomingProjectsOnly = upcoming.map((x) => x.project);
    const pastProjectsOnly = past.map((x) => x.project);

    const s: ProjectSection[] = [];
    if (upcomingProjectsOnly.length > 0) {
      s.push({ title: 'Upcoming Projects', data: upcomingProjectsOnly });
    }
    if (pastProjectsOnly.length > 0) {
      s.push({ title: 'Completed Projects', data: pastProjectsOnly });
    }

    return {
      upcomingProjects: upcomingProjectsOnly,
      pastProjects: pastProjectsOnly,
      sections: s,
    };
  }, [projects, today]);

  // Whenever the projects list changes, refresh scheduled reminders.
  useEffect(() => {
    if (!notificationsEnabled) return;
    void scheduleProjectReminders(projects, {
      playSound: soundsEnabled,
      sound: notificationSound === 'silent' ? null : notificationSound,
    }).catch((e) => {
      console.error('Failed to schedule project reminders', e);
    });
  }, [projects, notificationsEnabled, soundsEnabled, notificationSound]);

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <SwipeToOpenMenu onOpen={() => setMenuOpen(true)}>
        <SafeAreaView style={styles.screen}>
          {/* ── Header ── */}
          <View style={styles.header}>
            <Pressable
              onPress={() => setMenuOpen(true)}
              style={styles.hamburger}
            >
              <View style={styles.bar} />
              <View style={styles.bar} />
              <View style={styles.bar} />
            </Pressable>

            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 160, height: 44 }}
              contentFit="contain"
            />

            {permissions.canPostProject ? (
              <Pressable
                onPress={() => setUploadVisible(true)}
                style={styles.addBtn}
                hitSlop={6}
              >
                <MaterialIcons name="add-circle-outline" size={30} color="#be185d" />
              </Pressable>
            ) : (
              <View style={{ width: 40 }} />
            )}
          </View>

          {/* ── Feed ── */}
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: '#f1f5f9' }}
            contentContainerStyle={{ paddingBottom: 20 }}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            ListEmptyComponent={
              <View style={styles.empty}>
                <MaterialIcons name="dynamic-feed" size={60} color="#cbd5e1" />
                <Text style={styles.emptyTitle}>No projects yet</Text>
                {permissions.canPostProject && (
                  <Text style={styles.emptySubtitle}>
                    Tap <Text style={{ color: '#be185d', fontWeight: '600' }}>+</Text> to post the first project
                  </Text>
                )}
              </View>
            }
            renderSectionHeader={({ section }) => (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionHeaderText}>{section.title}</Text>
              </View>
            )}
            renderItem={({ item }) => (
              <ProjectCard
                project={item}
                currentUserId={user?.uid}
                onOpenComments={() => {
                  setCommentsTitle(item.title);
                  setCommentsProjectId(item.id);
                }}
              />
            )}
          />
        </SafeAreaView>
      </SwipeToOpenMenu>

      {/* ── Side menu ── */}
      <SideMenu visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {(requestClose) => (
          <View style={{ flex: 1 }}>
            {user && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
                <View style={styles.heroAvatarWrap}>
                  {profilePhotoUrl ? (
                    <Image
                      source={{ uri: profilePhotoUrl }}
                      style={styles.heroAvatar}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.heroAvatarFallback}>
                      <Text style={styles.heroAvatarInitials}>
                        {initials(user.displayName || user.email || 'Member')}
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.heroName} numberOfLines={1}>
                    {user.displayName || user.email?.split('@')[0] || 'Member'}
                  </Text>
                  {user.email && (
                    <Text style={styles.menuEmail} numberOfLines={1}>
                      {user.email}
                    </Text>
                  )}
                </View>
              </View>
            )}
            <Text style={styles.menuTitle}>Menu</Text>
            <View style={{ flex: 1 }}>
              {ALL_MENU_ITEMS
                .filter((item) => !item.permKey || permissions[item.permKey])
                .map((item) => (
                  <Pressable
                    key={item.route}
                    style={styles.menuItem}
                    onPress={() => { router.push(item.route as any); requestClose(); }}
                  >
                    <Text style={styles.menuItemText}>{item.label}</Text>
                  </Pressable>
                ))}
              {permissions.canCreateMember && (
                <Pressable
                  style={[styles.menuItem, styles.menuItemHighlight]}
                  onPress={() => { router.push('/member/new'); requestClose(); }}
                >
                  <MaterialIcons name="person-add" size={16} color="#be185d" style={{ marginRight: 8 }} />
                  <Text style={[styles.menuItemText, { color: '#be185d', fontWeight: '600' }]}>New Member Account</Text>
                </Pressable>
              )}
              {permissions.canViewMembers && (
                <Pressable
                  style={[styles.menuItem, styles.menuItemHighlight]}
                  onPress={() => { router.push('/member/list'); requestClose(); }}
                >
                  <MaterialIcons name="group" size={16} color="#0369a1" style={{ marginRight: 8 }} />
                  <Text style={[styles.menuItemText, { color: '#0369a1', fontWeight: '600' }]}>View Members</Text>
                </Pressable>
              )}
              {permissions.canViewMemberDirectory && (
                <Pressable
                  style={[styles.menuItem, styles.menuItemHighlight]}
                  onPress={() => { router.push('/member/directory'); requestClose(); }}
                >
                  <MaterialIcons name="folder" size={16} color="#0f172a" style={{ marginRight: 8 }} />
                  <Text style={[styles.menuItemText, { fontWeight: '600' }]}>Members Directory</Text>
                </Pressable>
              )}
            </View>
            <Pressable
              style={styles.signOutBtn}
              onPress={() => { requestClose(); setTimeout(handleSignOut, 300); }}
            >
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </View>
        )}
      </SideMenu>

      {/* ── Comments modal ── */}
      <CommentsModal
        projectId={commentsProjectId}
        projectTitle={commentsTitle}
        onClose={() => setCommentsProjectId(null)}
      />

      {/* ── Upload modal ── */}
      {permissions.canPostProject && (
        <UploadProjectModal
          visible={uploadVisible}
          onClose={() => setUploadVisible(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  header: {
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
  addBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: '#f1f5f9',
  },
  heroAvatarWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 3,
    borderColor: '#fecaca',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
    overflow: 'hidden',
    backgroundColor: '#be185d',
  },
  heroAvatar: {
    width: '100%',
    height: '100%',
  },
  heroAvatarFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAvatarInitials: {
    color: '#fff',
    fontSize: 26,
    fontWeight: '800',
  },
  heroGreeting: {
    fontSize: 12,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  heroName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  empty: {
    alignItems: 'center',
    paddingTop: 100,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#94a3b8',
    marginTop: 14,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#cbd5e1',
    marginTop: 6,
    textAlign: 'center',
  },
  sectionHeader: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: '#f1f5f9',
  },
  sectionHeaderText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  menuTitle: { fontWeight: '700', fontSize: 18, color: '#0f172a', marginBottom: 2 },
  menuEmail: { color: '#94a3b8', fontSize: 12, marginBottom: 20 },
  menuItem: { paddingVertical: 13, borderBottomWidth: 1, borderColor: '#f1f5f9', flexDirection: 'row', alignItems: 'center' },
  menuItemHighlight: { marginTop: 8, borderBottomWidth: 0 },
  menuItemText: { color: '#0f172a', fontSize: 15 },
  signOutBtn: { paddingVertical: 12, marginBottom: 6 },
  signOutText: { color: '#be185d', fontSize: 15, fontWeight: '500' },
});
