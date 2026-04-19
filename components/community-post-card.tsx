import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { CommunityPost } from '@/lib/community';

type Props = {
  post: CommunityPost;
  hasReacted: boolean;
  onToggleReact: () => void;
  onOpenComments: () => void;
  canDelete: boolean;
  onDelete?: () => void;
};

function timeAgo(ts: CommunityPost['createdAt']): string {
  if (!ts) return '';
  try {
    const d = ts.toDate();
    const diff = Date.now() - d.getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return d.toLocaleDateString('en-US', {
      month: 'short',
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

export function CommunityPostCard({
  post,
  hasReacted,
  onToggleReact,
  onOpenComments,
  canDelete,
  onDelete,
}: Props) {
  const router = useRouter();
  const reactionCount = post.reactionCount ?? 0;
  const commentCount = post.commentCount ?? 0;

  return (
    <View style={styles.card}>
      {/* Author row */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push(`/user/${post.createdBy}`)}
          style={({ pressed }) => [styles.avatarWrap, pressed && { opacity: 0.8 }]}
        >
          <View style={styles.avatar}>
            {post.createdByPhotoUrl ? (
              <Image
                source={{ uri: post.createdByPhotoUrl }}
                style={styles.avatarImg}
                contentFit="cover"
              />
            ) : (
              <Text style={styles.avatarText}>{initials(post.createdByName)}</Text>
            )}
          </View>
        </Pressable>
        <Pressable
          onPress={() => router.push(`/user/${post.createdBy}`)}
          style={({ pressed }) => [{ flex: 1, marginLeft: 10 }, pressed && { opacity: 0.8 }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.authorName} numberOfLines={1}>
              {post.createdByName}
            </Text>
            {post.createdByDesignation ? (
              <View style={styles.desBadge}>
                <MaterialIcons name="verified" size={12} color="#0ea5e9" />
                <Text style={styles.desBadgeText} numberOfLines={1}>
                  {post.createdByDesignation}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.postedText}>{timeAgo(post.createdAt)}</Text>
        </Pressable>
        {canDelete && (
          <Pressable
            onPress={onDelete}
            hitSlop={8}
            style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
          >
            <MaterialIcons name="delete-outline" size={20} color="#ef4444" />
          </Pressable>
        )}
      </View>

      {/* Body */}
      <View style={styles.body}>
        {!!post.text && <Text style={styles.text}>{post.text}</Text>}
      </View>

      {/* Photo */}
      {!!post.photoUrl && (
        <Image
          source={{ uri: post.photoUrl }}
          style={styles.photo}
          contentFit="cover"
          transition={200}
        />
      )}

      {/* Footer (reactions + comments) */}
      <View style={styles.footer}>
        <Pressable
          onPress={onToggleReact}
          style={({ pressed }) => [
            styles.actionBtn,
            hasReacted && styles.actionBtnActive,
            pressed && { opacity: 0.8 },
          ]}
        >
          <MaterialIcons
            name={hasReacted ? 'favorite' : 'favorite-border'}
            size={20}
            color={hasReacted ? '#be185d' : '#475569'}
          />
          <Text
            style={[
              styles.actionText,
              hasReacted && { color: '#be185d', fontWeight: '700' },
            ]}
          >
            {reactionCount > 0 ? `${reactionCount} React` : 'React'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenComments}
          style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.8 }]}
        >
          <MaterialIcons name="chat-bubble-outline" size={20} color="#475569" />
          <Text style={styles.actionText}>
            {commentCount > 0 ? `${commentCount} Comment${commentCount === 1 ? '' : 's'}` : 'Comment'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    marginBottom: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  avatarWrap: { width: 40, height: 40 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: 40, height: 40, borderRadius: 20 },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  authorName: { fontWeight: '600', color: '#0f172a', fontSize: 14 },
  desBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#e0f2fe',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  desBadgeText: {
    marginLeft: 3,
    fontSize: 10,
    color: '#0369a1',
    fontWeight: '600',
  },
  postedText: { color: '#94a3b8', fontSize: 12, marginTop: 2 },

  body: { paddingHorizontal: 14, paddingBottom: 8 },
  text: { color: '#0f172a', fontSize: 14, lineHeight: 20 },

  photo: { width: '100%', aspectRatio: 16 / 9 },

  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  actionBtnActive: {
    backgroundColor: '#fff1f2',
  },
  actionText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  deleteBtn: { padding: 4 },
});

