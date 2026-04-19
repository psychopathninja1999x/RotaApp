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
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { MaterialIcons } from '@expo/vector-icons';
import { useAuth } from '@/contexts/auth-context';
import { getProfile } from '@/lib/profile';
import { createProject } from '@/lib/projects';

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function UploadProjectModal({ visible, onClose }: Props) {
  const { user, profilePhotoUrl, profileDesignation } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [location, setLocation] = useState('');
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
      aspect: [16, 9],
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

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a project title.');
      return;
    }
    if (!user) return;
    setUploading(true);
    try {
      const eventDateString = eventDate ? formatDate(eventDate) : '';
      const eventDateKey =
        eventDate != null
          ? `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}-${String(
              eventDate.getDate()
            ).padStart(2, '0')}`
          : '';
      const profile = await getProfile(user.uid);
      const userName =
        profile?.displayName || user.displayName || user.email?.split('@')[0] || 'Member';
      const photoUrl = profile?.photoUrl || profilePhotoUrl || undefined;
      const designation = profile?.designation || profileDesignation || undefined;
      await createProject(
        title.trim(),
        description.trim(),
        imageUri,
        user.uid,
        userName,
        eventDateString,
        location.trim(),
        photoUrl,
        designation,
        eventDateKey
      );
      reset();
      onClose();
    } catch (err: unknown) {
      Alert.alert(
        'Upload failed',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setTitle('');
    setDescription('');
    setEventDate(null);
    setShowDatePicker(false);
    setLocation('');
    setImageUri(null);
  };

  const onDateChange = (_event: DateTimePickerEvent, selected?: Date) => {
    // On Android the picker closes itself; on iOS keep it open until user taps away
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (selected) setEventDate(selected);
  };

  const handleClose = () => {
    if (uploading) return;
    reset();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={handleClose} disabled={uploading} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
          <Text style={styles.headerTitle}>New Project</Text>
          <Pressable
            onPress={handleSubmit}
            disabled={uploading || !title.trim()}
            style={[
              styles.postBtn,
              (uploading || !title.trim()) && styles.postBtnDisabled,
            ]}
          >
            {uploading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.postText}>Post</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Title */}
          <Text style={styles.label}>Project Title *</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Enter project title…"
            placeholderTextColor="#94a3b8"
            style={styles.input}
            maxLength={100}
          />

          {/* Event Date */}
          <Text style={styles.label}>Project Date</Text>
          <Pressable
            onPress={() => setShowDatePicker(true)}
            style={({ pressed }) => [styles.iconInput, pressed && { opacity: 0.7 }]}
          >
            <MaterialIcons name="event" size={18} color="#be185d" style={styles.inputIcon} />
            <Text style={[styles.iconInputText, !eventDate && { color: '#94a3b8' }]}>
              {eventDate ? formatDate(eventDate) : 'Select a date…'}
            </Text>
            {eventDate && (
              <Pressable
                onPress={() => setEventDate(null)}
                hitSlop={8}
                style={{ paddingRight: 12 }}
              >
                <MaterialIcons name="close" size={16} color="#94a3b8" />
              </Pressable>
            )}
          </Pressable>

          {/* Inline date picker (iOS shows inline, Android shows as dialog) */}
          {showDatePicker && (
            <View style={styles.datePickerWrap}>
              <DateTimePicker
                value={eventDate ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={onDateChange}
                themeVariant="light"
                accentColor="#be185d"
              />
              {Platform.OS === 'ios' && (
                <Pressable
                  onPress={() => setShowDatePicker(false)}
                  style={styles.doneBtn}
                >
                  <Text style={styles.doneTxt}>Done</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Location */}
          <Text style={styles.label}>Project Location</Text>
          <View style={styles.iconInput}>
            <MaterialIcons name="location-on" size={18} color="#be185d" style={styles.inputIcon} />
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="e.g. Zamboanga City"
              placeholderTextColor="#94a3b8"
              style={styles.iconInputText}
              maxLength={100}
            />
          </View>

          {/* Description */}
          <Text style={styles.label}>Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the project…"
            placeholderTextColor="#94a3b8"
            multiline
            style={[styles.input, styles.textArea]}
            maxLength={60000}
          />

          {/* Photo */}
          <Text style={styles.label}>Project Photo</Text>
          <Pressable onPress={pickImage} style={styles.imagePicker}>
            {imageUri ? (
              <>
                <Image
                  source={{ uri: imageUri }}
                  style={styles.preview}
                  resizeMode="cover"
                />
                <View style={styles.changeOverlay}>
                  <MaterialIcons name="edit" size={16} color="#fff" />
                  <Text style={styles.changeText}>Change</Text>
                </View>
              </>
            ) : (
              <View style={styles.placeholder}>
                <MaterialIcons name="add-photo-alternate" size={44} color="#94a3b8" />
                <Text style={styles.placeholderText}>Tap to add a photo</Text>
              </View>
            )}
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  cancelBtn: { paddingVertical: 6, paddingHorizontal: 4, minWidth: 64 },
  cancelText: { color: '#64748b', fontSize: 16 },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 17,
    color: '#0f172a',
  },
  postBtn: {
    backgroundColor: '#be185d',
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 20,
    minWidth: 64,
    alignItems: 'center',
  },
  postBtnDisabled: { backgroundColor: '#e2e8f0' },
  postText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  body: { padding: 18 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginTop: 16,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  textArea: { minHeight: 180, textAlignVertical: 'top', paddingTop: 12 },
  imagePicker: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  preview: { width: '100%', aspectRatio: 16 / 9 },
  changeOverlay: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
  },
  changeText: { color: '#fff', fontSize: 13 },
  placeholder: {
    aspectRatio: 16 / 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  placeholderText: { color: '#94a3b8', marginTop: 8, fontSize: 14 },
  iconInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#f8fafc',
  },
  inputIcon: { paddingHorizontal: 12 },
  iconInputText: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0f172a',
  },
  datePickerWrap: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  doneBtn: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderColor: '#e2e8f0',
  },
  doneTxt: { color: '#be185d', fontWeight: '700', fontSize: 15 },
});
