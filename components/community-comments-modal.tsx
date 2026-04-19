import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/auth-context';
import { getProfile } from '@/lib/profile';
import {
  subscribeToCommunityComments,
  addCommunityComment,
  type CommunityComment,
} from '@/lib/community';

type Props = {
  postId: string | null;
  postTitle: string;
  onClose: () => void;
};

function timeAgo(ts: CommunityComment['createdAt']): string {
  if (!ts) return '';
  try {
    const diff = Date.now() - ts.toDate().getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return ts.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function CommunityCommentsModal({ postId, postTitle, onClose }: Props) {
  const { user, profileDesignation, profilePhotoUrl, reloadPhotoUrl } = useAuth();
  const insets = useSafeAreaInsets();
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!postId) {
      setComments([]);
      return;
    }
    void reloadPhotoUrl(); // refresh auth context so profilePhotoUrl is current when adding comments
    const unsub = subscribeToCommunityComments(postId, (data) => {
      setComments(data);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    });
    return () => unsub?.();
  }, [postId, reloadPhotoUrl]);

  const handleSend = async () => {
    if (!text.trim() || !user || !postId) return;
    setSending(true);
    const profile = await getProfile(user.uid);
    const userName =
      profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
    const photoUrl = profile?.photoUrl || profilePhotoUrl || undefined;
    const designation = profile?.designation || profileDesignation || undefined;
    await addCommunityComment(
      postId,
      user.uid,
      userName,
      text.trim(),
      designation,
      photoUrl ?? undefined
    );
    setText('');
    setSending(false);
  };

  return (
    <Modal
      visible={!!postId}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Comments</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <MaterialIcons name="close" size={24} color="#0f172a" />
          </Pressable>
        </View>
        <Text style={styles.postTitle} numberOfLines={1}>
          {postTitle}
        </Text>
        <View style={styles.divider} />

        {/* List */}
        <FlatList
          ref={listRef}
          data={comments}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialIcons name="chat-bubble-outline" size={44} color="#cbd5e1" />
              <Text style={styles.emptyText}>No comments yet. Be the first!</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.commentRow}>
              <View style={styles.commentAvatar}>
                {item.userPhotoUrl ? (
                  <Image
                    source={{ uri: item.userPhotoUrl }}
                    style={styles.commentAvatarImg}
                    contentFit="cover"
                  />
                ) : (
                  <Text style={styles.commentAvatarText}>
                    {(item.userName || 'U')
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </Text>
                )}
              </View>
              <View style={styles.bubble}>
                <View style={styles.bubbleHeader}>
                  <Text style={styles.bubbleAuthor}>
                    {item.userName}
                    {item.userDesignation ? ` · ${item.userDesignation}` : ''}
                  </Text>
                  <Text style={styles.bubbleTime}>{timeAgo(item.createdAt)}</Text>
                </View>
                <Text style={styles.bubbleText}>{item.text}</Text>
              </View>
            </View>
          )}
        />

        {/* Input */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={insets.bottom + 8}
        >
          <View style={[styles.inputRow, { paddingBottom: insets.bottom + 10 }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Write a comment…"
              placeholderTextColor="#94a3b8"
              multiline
              style={styles.input}
            />
            <Pressable
              onPress={handleSend}
              disabled={!text.trim() || sending}
              style={[
                styles.sendBtn,
                (!text.trim() || sending) && styles.sendBtnDisabled,
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <MaterialIcons name="send" size={18} color="#fff" />
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: '#0f172a' },
  closeBtn: { padding: 4 },
  postTitle: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    color: '#64748b',
    fontSize: 13,
  },
  divider: { height: 1, backgroundColor: '#e2e8f0' },
  listContent: { padding: 16, flexGrow: 1 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
  },
  emptyText: { color: '#94a3b8', marginTop: 12, fontSize: 14 },
  commentRow: { flexDirection: 'row', marginBottom: 16 },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#be185d',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    overflow: 'hidden',
  },
  commentAvatarImg: { width: 36, height: 36, borderRadius: 18 },
  commentAvatarText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  bubble: {
    flex: 1,
    marginLeft: 10,
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 10,
  },
  bubbleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  bubbleAuthor: { fontWeight: '600', color: '#0f172a', fontSize: 13 },
  bubbleTime: { color: '#94a3b8', fontSize: 12 },
  bubbleText: { color: '#334155', fontSize: 14, lineHeight: 20 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  input: {
    flex: 1,
    maxHeight: 110,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
    marginRight: 8,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#be185d',
  },
  sendBtnDisabled: { backgroundColor: '#e2e8f0' },
});

