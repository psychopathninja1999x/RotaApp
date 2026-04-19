import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { Project } from '@/lib/projects';
import { deleteProject } from '@/lib/projects';

const DESCRIPTION_LIMIT = 150;

type Props = {
  project: Project;
  currentUserId?: string;
  onOpenComments: () => void;
};

function formatDate(ts: Project['createdAt']): string {
  if (!ts) return '';
  try {
    const d = ts.toDate();
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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

export function ProjectCard({
  project,
  currentUserId,
  onOpenComments,
}: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const desc = project.description ?? '';
  const isLong = desc.length > DESCRIPTION_LIMIT;
  const displayedDesc =
    isLong && !expanded ? desc.slice(0, DESCRIPTION_LIMIT).trimEnd() + '…' : desc;

  const isOwner = !!currentUserId && currentUserId === project.createdBy;

  const handleDelete = () => {
    Alert.alert(
      'Delete Project',
      'Are you sure you want to delete this project? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteProject(project.id);
            } catch {
              Alert.alert('Error', 'Failed to delete project. Please try again.');
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.card, deleting && { opacity: 0.4 }]}>
      {/* Author row */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push(`/user/${project.createdBy}`)}
          style={({ pressed }) => [styles.avatarWrap, pressed && { opacity: 0.8 }]}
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
        </Pressable>
        <Pressable
          onPress={() => router.push(`/user/${project.createdBy}`)}
          style={({ pressed }) => [{ flex: 1, marginLeft: 10 }, pressed && { opacity: 0.8 }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={styles.authorName} numberOfLines={1}>
              {project.createdByName}
            </Text>
            {project.createdByDesignation ? (
              <View style={styles.desBadge}>
                <MaterialIcons name="verified" size={12} color="#0ea5e9" />
                <Text style={styles.desBadgeText} numberOfLines={1}>
                  {project.createdByDesignation}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.postedText}>Posted {formatDate(project.createdAt)}</Text>
        </Pressable>
        {isOwner && (
          <Pressable
            onPress={handleDelete}
            disabled={deleting}
            hitSlop={8}
            style={({ pressed }) => [styles.deleteBtn, pressed && { opacity: 0.6 }]}
          >
            <MaterialIcons name="delete-outline" size={22} color="#ef4444" />
          </Pressable>
        )}
      </View>

      {/* Tappable content area → navigates to detail screen */}
      <Pressable
        onPress={() => router.push(`/project/${project.id}`)}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        {/* Title */}
        <View style={styles.body}>
          <Text style={styles.title}>{project.title}</Text>
        </View>

        {/* Event date + Location chips */}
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
        {!!desc && (
          <View style={styles.descBody}>
            <Text style={styles.description}>{displayedDesc}</Text>
            {isLong && (
              <Text style={styles.seeMore}>See more</Text>
            )}
          </View>
        )}
      </Pressable>

      {/* Photo */}
      {!!project.photoUrl && (
        <Pressable onPress={() => router.push(`/project/${project.id}`)}>
          <Image
            source={{ uri: project.photoUrl }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
          />
        </Pressable>
      )}

      {/* Summary + compact comment chip */}
      <View style={styles.rsvpSection}>
        <View style={styles.rsvpFooterRow}>
          <Text style={styles.rsvpSummary}>
            {project.joinCount ?? 0}{' '}
            {(project.joinCount ?? 0) === 1 ? 'person will join' : 'people will join'}
          </Text>
          <Pressable
            onPress={onOpenComments}
            hitSlop={8}
            style={({ pressed }) => [styles.commentChip, pressed && styles.rsvpPressed]}
          >
            <MaterialIcons name="chat-bubble-outline" size={16} color="#64748b" />
            <Text style={styles.commentChipText}>
              {project.commentCount ?? 0} comment
              {(project.commentCount ?? 0) === 1 ? '' : 's'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    marginBottom: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  avatarWrap: { width: 44, height: 44 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  avatarImg: { width: 44, height: 44, borderRadius: 22 },
  authorName: { fontWeight: '600', color: '#0f172a', fontSize: 15 },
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
  deleteBtn: { padding: 6 },

  body: { paddingHorizontal: 14, paddingBottom: 8 },
  title: { fontWeight: '700', fontSize: 17, color: '#0f172a' },

  /* Date + Location chips */
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fff0f6',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  metaText: { color: '#be185d', fontSize: 13, fontWeight: '600' },

  descBody: { paddingHorizontal: 14, paddingBottom: 10 },
  description: { color: '#475569', fontSize: 14, lineHeight: 21 },
  seeMore: { color: '#be185d', fontSize: 13, fontWeight: '600', marginTop: 4 },

  photo: { width: '100%', aspectRatio: 16 / 9 },

  rsvpSection: {
    borderTopWidth: 1,
    borderColor: '#f1f5f9',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
  },
  rsvpLabel: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  joinSingleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    marginBottom: 8,
  },
  rsvpBtnInner: {
    alignItems: 'flex-start',
  },
  rsvpBtnLabel: {
    fontWeight: '600',
    fontSize: 13,
  },
  rsvpCount: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  rsvpJoinActive: { backgroundColor: '#be185d', borderColor: '#be185d' },
  rsvpJoinInactive: { backgroundColor: '#fff', borderColor: '#be185d' },
  rsvpDeclineActive: { backgroundColor: '#ef4444', borderColor: '#ef4444' },
  rsvpDeclineInactive: { backgroundColor: '#fff1f2', borderColor: '#fca5a5' },
  rsvpFooterRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rsvpSummary: {
    fontSize: 12,
    color: '#94a3b8',
  },
  commentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  commentChipText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  rsvpPressed: { opacity: 0.75 },
  rsvpActiveTxt: { color: '#fff' },
  rsvpJoinTxt: { color: '#be185d' },
  rsvpDeclineTxt: { color: '#ef4444' },
});
