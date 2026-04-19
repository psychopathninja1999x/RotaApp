import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/auth-context';
import { getProfile } from '@/lib/profile';
import { createCommunityPost } from '@/lib/community';

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function UploadCommunityPostModal({ visible, onClose }: Props) {
  const { user, profilePhotoUrl, profileDesignation } = useAuth();
  const [text, setText] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photo library.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      const manipulated = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: 1280 } }],
        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG }
      );
      setImageUri(manipulated.uri);
    }
  };

  const reset = () => {
    setText('');
    setImageUri(null);
  };

  const handleSubmit = async () => {
    if (!text.trim() && !imageUri) {
      Alert.alert('Nothing to post', 'Write something or attach a photo first.');
      return;
    }
    if (!user) return;
    setUploading(true);
    try {
      const profile = await getProfile(user.uid);
      const userName =
        profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
      const photoUrl = profile?.photoUrl || profilePhotoUrl || undefined;
      const designation = profile?.designation || profileDesignation || undefined;
      await createCommunityPost(
        text.trim(),
        imageUri,
        user.uid,
        userName,
        photoUrl,
        designation
      );
      reset();
      onClose();
    } catch (err: unknown) {
      Alert.alert(
        'Post failed',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={() => {
        if (!uploading) {
          reset();
          onClose();
        }
      }}
    >
      <View style={styles.backdrop} />
      <View style={styles.sheet}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.header}>
            <Text style={styles.title}>New Community Post</Text>
            <Pressable
              onPress={() => {
                if (!uploading) {
                  reset();
                  onClose();
                }
              }}
              hitSlop={10}
            >
              <MaterialIcons name="close" size={22} color="#0f172a" />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="What's on your mind?"
              placeholderTextColor="#94a3b8"
              multiline
              style={styles.input}
            />

            {imageUri ? (
              <View style={styles.photoWrap}>
                <Image source={{ uri: imageUri }} style={styles.photo} />
                <Pressable
                  onPress={() => setImageUri(null)}
                  style={styles.removePhotoBtn}
                  hitSlop={8}
                >
                  <MaterialIcons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                onPress={pickImage}
                style={styles.addPhotoBtn}
                hitSlop={6}
              >
                <MaterialIcons name="image" size={20} color="#0f172a" />
                <Text style={styles.addPhotoText}>Add photo</Text>
              </Pressable>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={handleSubmit}
              disabled={uploading || (!text.trim() && !imageUri)}
              style={[
                styles.postBtn,
                (uploading || (!text.trim() && !imageUri)) && { opacity: 0.5 },
              ]}
            >
              {uploading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.postBtnText}>Post</Text>
              )}
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: '25%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  content: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 12,
  },
  input: {
    minHeight: 80,
    maxHeight: 180,
    fontSize: 15,
    color: '#0f172a',
    textAlignVertical: 'top',
  },
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  addPhotoText: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '500',
  },
  photoWrap: {
    position: 'relative',
    borderRadius: 16,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(15,23,42,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  postBtn: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#be185d',
  },
  postBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
});

