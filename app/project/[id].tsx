import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

import { useAuth } from '@/contexts/auth-context';
import { getProfile } from '@/lib/profile';
import {
  subscribeToProject,
  subscribeToJoinedUsers,
  subscribeToComments,
  toggleJoin,
  deleteProject,
  type Project,
  type JoinedUser,
  type Comment,
} from '@/lib/projects';

function formatDate(ts: Project['createdAt']): string {
  if (!ts) return '';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function initials(name: string): string {
  return (name || 'U')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, profilePhotoUrl, profileDesignation } = useAuth();

  const [project, setProject] = useState<Project | null>(null);
  const [joinedUsers, setJoinedUsers] = useState<JoinedUser[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [hasJoined, setHasJoined] = useState(false);
  const [loadingProject, setLoadingProject] = useState(true);
  const optimisticJoinRef = useRef(false);

  // Subscribe to live project
  useEffect(() => {
    if (!id) return;
    const unsub = subscribeToProject(id, (p) => {
      setProject(p);
      setLoadingProject(false);
    });
    return () => unsub?.();
  }, [id]);

  // Subscribe to joined users list
  useEffect(() => {
    if (!id) return;
    const unsub = subscribeToJoinedUsers(id, setJoinedUsers);
    return () => unsub?.();
  }, [id]);

  // Subscribe to comments
  useEffect(() => {
    if (!id) return;
    const unsub = subscribeToComments(id, setComments);
    return () => unsub?.();
  }, [id]);

  // Track whether current user has joined (don't overwrite optimistic join until server confirms)
  useEffect(() => {
    if (!user || !id) return;
    const serverSaysJoined = joinedUsers.some((u) => u.userId === user.uid);
    if (serverSaysJoined) {
      optimisticJoinRef.current = false;
      setHasJoined(true);
    } else if (!optimisticJoinRef.current) {
      setHasJoined(false);
    }
  }, [joinedUsers, user?.uid]);

  const handleToggleJoin = async () => {
    if (!user || !id) return;
    const willJoin = !hasJoined;
    setHasJoined(willJoin);
    if (willJoin) optimisticJoinRef.current = true;
    try {
      const profile = await getProfile(user.uid);
      const userName =
        profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
      const designation = profile?.designation || profileDesignation || undefined;
      await toggleJoin(
        id,
        user.uid,
        userName,
        profilePhotoUrl ?? undefined,
        designation
      );
    } finally {
      optimisticJoinRef.current = false;
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete Project', 'Are you sure? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteProject(id);
          router.back();
        },
      },
    ]);
  };

  if (loadingProject) {
    return (
      <View style={styles.loading}>
        <StatusBar style="dark" backgroundColor="#ffffff" />
        <ActivityIndicator size="large" color="#be185d" />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.loading}>
        <StatusBar style="dark" backgroundColor="#ffffff" />
        <Text style={{ color: '#94a3b8', fontSize: 15 }}>Project not found.</Text>
      </View>
    );
  }

  const isOwner = !!user && user.uid === project.createdBy;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={22} color="#0f172a" />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Project Details
        </Text>
        {isOwner ? (
          <Pressable onPress={handleDelete} hitSlop={10} style={styles.deleteBtn}>
            <MaterialIcons name="delete-outline" size={22} color="#ef4444" />
          </Pressable>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* ── Photo ── */}
        {!!project.photoUrl && (
          <Image
            source={{ uri: project.photoUrl }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
          />
        )}

        <View style={styles.body}>
          {/* Author */}
            <Pressable
              onPress={() => router.push(`/user/${project.createdBy}`)}
              style={({ pressed }) => [styles.authorRow, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.avatar}>
                {project.createdByPhotoUrl ? (
                  <Image
                    source={{ uri: project.createdByPhotoUrl }}
                    style={styles.avatarImg}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={styles.avatarText}>{initials(project.createdByName)}</Text>
                )}
              </View>
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.authorName} numberOfLines={1}>
                  {project.createdByName}
                  {project.createdByDesignation ? ` · ${project.createdByDesignation}` : ''}
                </Text>
                <Text style={styles.postedText}>Posted {formatDate(project.createdAt)}</Text>
              </View>
            </Pressable>

          {/* Title */}
          <Text style={styles.title}>{project.title}</Text>

          {/* Date + Location chips */}
          {(!!project.eventDate || !!project.location) && (
            <View style={styles.metaRow}>
              {!!project.eventDate && (
                <View style={styles.metaChip}>
                  <MaterialIcons name="event" size={15} color="#be185d" />
                  <Text style={styles.metaText}>{project.eventDate}</Text>
                </View>
              )}
              {!!project.location && (
                <View style={styles.metaChip}>
                  <MaterialIcons name="location-on" size={15} color="#be185d" />
                  <Text style={styles.metaText}>{project.location}</Text>
                </View>
              )}
            </View>
          )}

          {/* Description */}
          {!!project.description && (
            <Text style={styles.description}>{project.description}</Text>
          )}

          {/* ── Join button ── */}
          <Pressable
            onPress={handleToggleJoin}
            style={({ pressed }) => [
              styles.joinBtn,
              hasJoined ? styles.joinBtnActive : styles.joinBtnInactive,
              pressed && { opacity: 0.8 },
            ]}
          >
            <MaterialIcons
              name={hasJoined ? 'check-circle' : 'check-circle-outline'}
              size={22}
              color={hasJoined ? '#fff' : '#be185d'}
            />
            <Text style={[styles.joinBtnText, hasJoined ? styles.joinBtnTextActive : styles.joinBtnTextInactive]}>
              {hasJoined ? 'You will join this project' : 'I will join this project'}
            </Text>
          </Pressable>

          {/* ── People going ── */}
          <View style={styles.sectionHeader}>
            <MaterialIcons name="people" size={18} color="#be185d" />
            <Text style={styles.sectionTitle}>
              {joinedUsers.length}{' '}
              {joinedUsers.length === 1 ? 'Person' : 'People'} Going
            </Text>
          </View>

          {joinedUsers.length === 0 ? (
            <Text style={styles.emptyText}>No one has joined yet. Be the first!</Text>
          ) : (
            <View style={styles.usersList}>
              {joinedUsers.map((u, i) => (
                <View key={u.userId + i} style={styles.userRow}>
                  <View style={styles.userAvatar}>
                    {u.userPhotoUrl ? (
                      <Image
                        source={{ uri: u.userPhotoUrl }}
                        style={styles.userAvatarImg}
                        contentFit="cover"
                      />
                    ) : (
                      <Text style={styles.userAvatarText}>{initials(u.userName || 'U')}</Text>
                    )}
                  </View>
                  <Text style={styles.userName} numberOfLines={1}>
                    {u.userName || 'Unknown Member'}
                    {u.userDesignation ? ` · ${u.userDesignation}` : ''}
                  </Text>
                  <MaterialIcons name="check-circle" size={18} color="#16a34a" />
                </View>
              ))}
            </View>
          )}

          {/* ── Comments ── */}
          <View style={styles.sectionHeader}>
            <MaterialIcons name="chat-bubble-outline" size={18} color="#be185d" />
            <Text style={styles.sectionTitle}>
              {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
            </Text>
          </View>

          {comments.length === 0 ? (
            <Text style={styles.emptyText}>No comments yet.</Text>
          ) : (
            <View style={styles.commentsList}>
              {comments.map((c) => (
                <View key={c.id} style={styles.commentRow}>
                  <View style={styles.commentAvatar}>
                    {c.userPhotoUrl ? (
                      <Image
                        source={{ uri: c.userPhotoUrl }}
                        style={styles.commentAvatarImg}
                        contentFit="cover"
                      />
                    ) : (
                      <Text style={styles.commentAvatarText}>{initials(c.userName)}</Text>
                    )}
                  </View>
                  <View style={styles.commentBubble}>
                    <Text style={styles.commentAuthor}>{c.userName}</Text>
                    <Text style={styles.commentText}>{c.text}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  deleteBtn: { padding: 4 },

  photo: { width: '100%', aspectRatio: 16 / 9 },

  body: { padding: 16, gap: 14 },

  authorRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 44, height: 44, borderRadius: 22 },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  authorName: { fontWeight: '600', color: '#0f172a', fontSize: 15 },
  postedText: { color: '#94a3b8', fontSize: 12, marginTop: 2 },

  title: { fontWeight: '800', fontSize: 22, color: '#0f172a' },

  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff0f6',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  metaText: { color: '#be185d', fontSize: 13, fontWeight: '600' },

  description: {
    color: '#475569',
    fontSize: 15,
    lineHeight: 24,
  },

  joinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 999,
    borderWidth: 2,
  },
  joinBtnActive: { backgroundColor: '#be185d', borderColor: '#be185d' },
  joinBtnInactive: { backgroundColor: '#fff', borderColor: '#be185d' },
  joinBtnText: { fontWeight: '700', fontSize: 15 },
  joinBtnTextActive: { color: '#fff' },
  joinBtnTextInactive: { color: '#be185d' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
    paddingTop: 14,
  },
  sectionTitle: { fontWeight: '700', fontSize: 15, color: '#0f172a' },

  emptyText: { color: '#94a3b8', fontSize: 14 },

  usersList: { gap: 10 },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  userAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  userAvatarImg: { width: 38, height: 38, borderRadius: 19 },
  userAvatarText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  userName: { flex: 1, fontWeight: '600', color: '#0f172a', fontSize: 14 },

  commentsList: { gap: 10 },
  commentRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: 'hidden',
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  commentAvatarImg: { width: 34, height: 34, borderRadius: 17 },
  commentAvatarText: { color: '#475569', fontWeight: '700', fontSize: 12 },
  commentBubble: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 10,
  },
  commentAuthor: { fontWeight: '700', color: '#0f172a', fontSize: 13, marginBottom: 2 },
  commentText: { color: '#475569', fontSize: 14, lineHeight: 20 },
});
