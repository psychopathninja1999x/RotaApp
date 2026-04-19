import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, View, FlatList, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';

import { SideMenu } from '@/components/side-menu';
import { SwipeToOpenMenu } from '@/components/swipe-to-open-menu';
import { useAuth } from '@/contexts/auth-context';
import { signOut } from '@/lib/auth';
import {
  subscribeToCommunityPosts,
  toggleCommunityReaction,
  deleteCommunityPost,
  fetchCommunityPostsOnce,
  type CommunityPost,
} from '@/lib/community';
import { sendLocalNotification } from '@/lib/notifications';
import { useSettings } from '@/contexts/settings-context';
import { getAllProfiles, getProfile, type UserProfile } from '@/lib/profile';
import { CommunityPostCard } from '@/components/community-post-card';
import { CommunityCommentsModal } from '@/components/community-comments-modal';
import { UploadCommunityPostModal } from '@/components/upload-community-post-modal';

export default function CommunityScreen() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, profilePhotoUrl, profileDesignation } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [reactedIds, setReactedIds] = useState<Set<string>>(new Set());
  const [commentsPostId, setCommentsPostId] = useState<string | null>(null);
  const [commentsTitle, setCommentsTitle] = useState('');
  const [uploadVisible, setUploadVisible] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [birthdaysToday, setBirthdaysToday] = useState<UserProfile[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const { notificationsEnabled, soundsEnabled, notificationSound } = useSettings();

  const handleSignOut = async () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  // Subscribe to live community feed
  useEffect(() => {
    let first = true;
    const unsub = subscribeToCommunityPosts((data) => {
      if (!first) {
        if (notificationsEnabled) {
          const existingIds = new Set(posts.map((p) => p.id));
          const newOnes = data.filter((p) => !existingIds.has(p.id));
          newOnes.forEach((p) => {
            void sendLocalNotification('New Community Post', p.text || 'New post', {
              playSound: soundsEnabled,
              sound: notificationSound === 'silent' ? null : notificationSound,
            }).catch(() => {});
          });
        }
      }
      first = false;
      setPosts(data);
      setLoadingFeed(false);
    });
    return () => unsub?.();
  }, [notificationsEnabled, soundsEnabled, notificationSound, posts]);

  useEffect(() => {
    void getAllProfiles()
      .then((profiles) => {
        const today = new Date();
        const month = today.getMonth();
        const day = today.getDate();

        const todays = profiles.filter((p) => {
          if (p.dateOfBirthKey && p.dateOfBirthKey.length === 10) {
            const [, m, d] = p.dateOfBirthKey.split('-').map(Number);
            return m - 1 === month && d === day;
          }
          if (p.dateOfBirth) {
            const parsed = new Date(p.dateOfBirth);
            if (!Number.isNaN(parsed.getTime())) {
              return parsed.getMonth() === month && parsed.getDate() === day;
            }
          }
          return false;
        });

        setBirthdaysToday(todays);
      })
      .catch(() => {
        setBirthdaysToday([]);
      });
  }, []);

  const handleToggleReact = async (postId: string) => {
    if (!user) return;
    const already = reactedIds.has(postId);
    setReactedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(postId);
      else next.add(postId);
      return next;
    });
    const profile = await getProfile(user.uid);
    const userName =
      profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
    void toggleCommunityReaction(postId, user.uid, userName);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await fetchCommunityPostsOnce();
      setPosts(fresh);
    } catch (e) {
      console.error('Failed to refresh community posts', e);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <SwipeToOpenMenu onOpen={() => setMenuOpen(true)}>
        <SafeAreaView className="flex-1 bg-white">
          {/* Top bar with hamburger */}
          <View className="flex-row items-center justify-between px-4 py-3 border-b border-slate-200 bg-white">
            <Pressable
              onPress={() => setMenuOpen(true)}
              className="w-10 h-10 items-center justify-center"
            >
              <View className="w-6 h-[2px] bg-slate-600 mb-1.5" />
              <View className="w-6 h-[2px] bg-slate-600 mb-1.5" />
              <View className="w-6 h-[2px] bg-slate-600" />
            </Pressable>

            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 160, height: 44 }}
              contentFit="contain"
            />

            {/* New post button */}
            <Pressable
              onPress={() => setUploadVisible(true)}
              className="w-10 h-10 items-center justify-center"
              hitSlop={6}
            >
              <MaterialIcons name="add-circle-outline" size={30} color="#be185d" />
            </Pressable>
          </View>

          {/* Section title */}
          <View className="px-4 py-2 bg-white border-b border-slate-100">
            <Text className="text-slate-900 text-base font-semibold">Community Posts</Text>
          </View>

          {birthdaysToday.length > 0 && (
            <View className="px-4 pt-4 pb-5 bg-transparent">
              <View className="rounded-3xl bg-amber-50 border border-amber-200 px-4 py-4 shadow-sm">
                <View className="flex-row items-center justify-between mb-3">
                  <View className="flex-row items-center">
                    <MaterialIcons name="cake" size={24} color="#c2410c" />
                    <Text className="text-amber-900 text-base font-semibold ml-2">
                      Birthdays today
                    </Text>
                  </View>
                  <Text className="text-amber-800 text-xs font-medium">
                    {birthdaysToday.length} celebrant{birthdaysToday.length === 1 ? '' : 's'}
                  </Text>
                </View>

                {/* Big avatar card */}
                <View className="flex-row items-center">
                  <View
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 36,
                      borderWidth: 3,
                      borderColor: '#fed7aa',
                      overflow: 'hidden',
                      backgroundColor: '#c2410c',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 14,
                    }}
                  >
                    {birthdaysToday[0].photoUrl ? (
                      <Image
                        source={{ uri: birthdaysToday[0].photoUrl }}
                        style={{ width: '100%', height: '100%' }}
                        contentFit="cover"
                      />
                    ) : (
                      <Text
                        style={{
                          color: '#fff',
                          fontSize: 26,
                          fontWeight: '800',
                        }}
                      >
                        {(birthdaysToday[0].displayName || birthdaysToday[0].email || 'U')
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </Text>
                    )}
                  </View>

                  <View className="flex-1">
                    <Text className="text-amber-900 text-sm font-semibold">
                      {birthdaysToday.length === 1
                        ? birthdaysToday[0].displayName ||
                          birthdaysToday[0].email ||
                          'Member'
                        : (() => {
                            const names = birthdaysToday.map(
                              (p) => p.displayName || p.email || 'Member'
                            );
                            if (names.length === 2) return `${names[0]} and ${names[1]}`;
                            const head = names.slice(0, -1).join(', ');
                            const last = names[names.length - 1];
                            return `${head} and ${last}`;
                          })()}
                    </Text>
                    <Text className="text-amber-800 text-sm mt-1">
                      {birthdaysToday.length === 1
                        ? 'is celebrating a birthday today.'
                        : 'are celebrating their birthdays today.'}
                    </Text>

                    {birthdaysToday.length > 1 && (
                      <View className="flex-row items-center mt-3">
                        {birthdaysToday.slice(1, 5).map((m, idx) => (
                          <View
                            key={m.uid}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 17,
                              borderWidth: 2,
                              borderColor: '#fed7aa',
                              overflow: 'hidden',
                              backgroundColor: '#c2410c',
                              alignItems: 'center',
                              justifyContent: 'center',
                              marginLeft: idx === 0 ? 0 : -8,
                            }}
                          >
                            {m.photoUrl ? (
                              <Image
                                source={{ uri: m.photoUrl }}
                                style={{ width: '100%', height: '100%' }}
                                contentFit="cover"
                              />
                            ) : (
                              <Text
                                style={{
                                  color: '#fff',
                                  fontSize: 14,
                                  fontWeight: '800',
                                }}
                              >
                                {(m.displayName || m.email || 'U')
                                  .split(' ')
                                  .map((n) => n[0])
                                  .slice(0, 2)
                                  .join('')
                                  .toUpperCase()}
                              </Text>
                            )}
                          </View>
                        ))}
                        {birthdaysToday.length > 5 && (
                          <Text className="ml-3 text-amber-900 text-xs font-semibold">
                            +{birthdaysToday.length - 5} more
                          </Text>
                        )}
                      </View>
                    )}
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* Feed */}
          {loadingFeed ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator size="large" color="#be185d" />
            </View>
          ) : (
            <FlatList
              data={posts}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              style={{ backgroundColor: '#f1f5f9' }}
              contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 0, paddingBottom: 24 }}
              refreshing={refreshing}
              onRefresh={handleRefresh}
              ListEmptyComponent={
                <View className="flex-1 items-center justify-center pt-20 px-8">
                  <MaterialIcons name="dynamic-feed" size={60} color="#cbd5e1" />
                  <Text className="text-slate-400 text-base font-medium mt-4">
                    No community posts yet
                  </Text>
                  <Text className="text-slate-400 text-sm mt-2 text-center">
                    Tap the + button above to share the first post with everyone.
                  </Text>
                </View>
              }
              renderItem={({ item }) => (
                <CommunityPostCard
                  post={item}
                  hasReacted={reactedIds.has(item.id)}
                  onToggleReact={() => handleToggleReact(item.id)}
                  canDelete={!!user && item.createdBy === user.uid}
                  onDelete={() => {
                    if (!user || item.createdBy !== user.uid) return;
                    Alert.alert(
                      'Remove Post',
                      'Are you sure you want to delete this community post?',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: () => {
                            void deleteCommunityPost(item.id);
                          },
                        },
                      ]
                    );
                  }}
                  onOpenComments={() => {
                    setCommentsTitle(item.text.slice(0, 50) || 'Post');
                    setCommentsPostId(item.id);
                  }}
                />
              )}
            />
          )}
        </SafeAreaView>
      </SwipeToOpenMenu>

      <SideMenu visible={menuOpen} onClose={() => setMenuOpen(false)}>
        {(requestClose) => (
          <View className="flex-1">
            <Text className="text-slate-900 text-xl font-semibold mb-1">Menu</Text>
            {user?.email && (
              <Text className="text-slate-400 text-xs mb-6" numberOfLines={1}>
                {user.email}
              </Text>
            )}
            <View className="flex-1">
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/(tabs)');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Home</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/(tabs)/community');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Community</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/(tabs)/explore');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Club Dues</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/finance');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Finance</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/calendar');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Calendar of Activities</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/settings');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Settings</Text>
              </Pressable>
              <Pressable
                className="py-3 border-b border-slate-100"
                onPress={() => {
                  router.push('/(tabs)/third');
                  requestClose();
                }}
              >
                <Text className="text-slate-900 text-base">Profile</Text>
              </Pressable>
              <Pressable
                className="py-3 mt-2 flex-row items-center"
                onPress={() => {
                  router.push('/member/new');
                  requestClose();
                }}
              >
                <MaterialIcons
                  name="person-add"
                  size={16}
                  color="#be185d"
                  style={{ marginRight: 8 }}
                />
                <Text className="text-pink-700 text-base font-semibold">New Member Account</Text>
              </Pressable>
              <Pressable
                className="py-3 flex-row items-center"
                onPress={() => {
                  router.push('/member/list');
                  requestClose();
                }}
              >
                <MaterialIcons
                  name="group"
                  size={16}
                  color="#0369a1"
                  style={{ marginRight: 8 }}
                />
                <Text style={{ color: '#0369a1', fontSize: 15, fontWeight: '600' }}>
                  View Members
                </Text>
              </Pressable>
              <Pressable
                className="py-3 flex-row items-center"
                onPress={() => {
                  router.push('/member/directory');
                  requestClose();
                }}
              >
                <MaterialIcons
                  name="folder"
                  size={16}
                  color="#0f172a"
                  style={{ marginRight: 8 }}
                />
                <Text className="text-slate-900 text-base font-semibold">Members Directory</Text>
              </Pressable>
            </View>
            <Pressable
              className="py-3 mb-4"
              onPress={() => {
                requestClose();
                setTimeout(handleSignOut, 300);
              }}
            >
              <Text className="text-pink-700 text-base font-medium">Sign Out</Text>
            </Pressable>
          </View>
        )}
      </SideMenu>
      {/* Comments modal */}
      <CommunityCommentsModal
        postId={commentsPostId}
        postTitle={commentsTitle}
        onClose={() => setCommentsPostId(null)}
      />

      {/* New post modal */}
      <UploadCommunityPostModal
        visible={uploadVisible}
        onClose={() => setUploadVisible(false)}
      />
    </View>
  );
}

