import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../../lib/supabase';
import CustomAlert from '../components/CustomAlert';
import { useAuth } from '../context/AuthContext';

const RED = '#EF4444';

type Notification = {
  title: string;
  message: string;
  buttonText?: string;
};

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [notification, setNotification] = useState<Notification | null>(null);

  function showAlert(title: string, message: string) {
    setNotification({ title, message, buttonText: 'OK' });
  }

  function closeAlert() {
    setNotification(null);
  }

  useEffect(() => {
    loadProfile();
  }, [user?.id]);

  async function loadProfile() {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('display_name, avatar_path')
        .eq('id', user.id)
        .single();

      if (error) throw error;

      setDisplayName(data.display_name ?? '');
      setAvatarPath(data.avatar_path ?? null);

      if (data.avatar_path) {
        await loadAvatar(data.avatar_path);
      } else {
        setAvatarUrl(null);
      }
    } catch (error) {
      console.error('Profile loading failed:', error);
      showAlert('Error', 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }

  async function loadAvatar(path: string) {
    const { data, error } = await supabase.storage
      .from('profile-photos')
      .createSignedUrl(path, 3600);

    if (error) throw error;

    setAvatarUrl(data.signedUrl);
  }

  async function changePhoto() {
    if (!user) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        showAlert(
          'Permission Required',
          'Allow photo library access to choose a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        showAlert(
          'Image Too Large',
          'Choose an image smaller than 5 MB.'
        );
        return;
      }

      const extension =
        asset.mimeType === 'image/png'
          ? 'png'
          : asset.mimeType === 'image/webp'
            ? 'webp'
            : 'jpg';

      const contentType = asset.mimeType ?? 'image/jpeg';
      const path = `${user.id}/avatar-${Date.now()}.${extension}`;

      if (!asset.base64) {
        throw new Error('Could not read the selected image.');
      }

      setUploading(true);

      const fileData = decode(asset.base64);

      const { error } = await supabase.storage
        .from('profile-photos')
        .upload(path, fileData, {
          contentType,
          upsert: true,
        });

      if (error) throw error;

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_path: path })
        .eq('id', user.id);

      if (updateError) throw updateError;

      setAvatarPath(path);
      await loadAvatar(path);

      showAlert(
        'Success',
        'Your profile picture has been updated.'
      );
    } catch (error) {
      console.error('Profile picture upload failed:', error);
      showAlert(
        'Upload Failed',
        'Could not update your profile picture.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile() {
    if (!user) return;

    const trimmedName = displayName.trim();

    if (trimmedName.length < 2 || trimmedName.length > 24) {
      showAlert(
        'Invalid Name',
        'Your display name must be between 2 and 24 characters.'
      );
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: trimmedName,
        })
        .eq('id', user.id);

      if (error) throw error;

      setDisplayName(trimmedName);

      showAlert(
        'Profile Updated',
        'Your changes have been saved.'
      );
    } catch (error) {
      console.error('Profile update failed:', error);
      showAlert(
        'Save Failed',
        'Could not save your profile.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={RED} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 20,
            paddingBottom: Math.max(insets.bottom, 25) + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Pressable
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={20} color="#F2F4F4" />
          </Pressable>

          <Text style={styles.title}>My Profile</Text>
          <Text style={styles.subtitle}>
            Manage your personal information.
          </Text>
        </View>

        {/* PROFILE PHOTO */}
        <View style={styles.photoSection}>
          <Pressable
            style={({ pressed }) => [
              styles.avatarContainer,
              pressed && styles.avatarPressed,
            ]}
            onPress={changePhoto}
            disabled={uploading}
          >
            {avatarUrl ? (
              <Image
                key={avatarUrl}
                source={{ uri: avatarUrl }}
                style={styles.avatar}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
                onError={(event) => {
                  console.error(
                    'PROFILE IMAGE FAILED:',
                    event.error
                  );
                  showAlert(
                    'Image Display Error',
                    'Your profile picture could not be displayed.'
                  );
                }}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={43} color="#929B9C" />
              </View>
            )}

            <View style={styles.cameraButton}>
              {uploading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Ionicons name="camera" size={17} color="#FFFFFF" />
              )}
            </View>
          </Pressable>

          <Text style={styles.photoTitle}>PROFILE PICTURE</Text>
          <Text style={styles.photoSubtitle}>
            Tap your picture to change it.
          </Text>
        </View>

        {/* PERSONAL INFORMATION */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>

          <View style={styles.card}>
            <Text style={styles.inputLabel}>DISPLAY NAME</Text>

            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Enter your display name"
              placeholderTextColor="#697475"
              maxLength={24}
              autoCapitalize="words"
              autoCorrect={false}
            />

            <Text style={styles.characterCount}>
              {displayName.length}/24 CHARACTERS
            </Text>

            <View style={styles.divider} />

            <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>

            <View style={styles.emailContainer}>
              <View style={styles.emailIcon}>
                <Ionicons
                  name="mail-outline"
                  size={17}
                  color="#929B9C"
                />
              </View>

              <Text style={styles.emailText}>
                {user?.email ?? 'Not available'}
              </Text>
            </View>
          </View>
        </View>

        {/* SAVE */}
        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.buttonPressed,
            saving && styles.disabledButton,
          ]}
          onPress={saveProfile}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>SAVE CHANGES</Text>
            </>
          )}
        </Pressable>

        <View style={styles.footer}>
          <Text style={styles.footerTitle}>HYPERTROPHY</Text>
          <Text style={styles.footerSubtitle}>WORKOUT TRACKER</Text>
        </View>
      </ScrollView>

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        onClose={closeAlert}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#202829',
  },

  container: {
    flex: 1,
    backgroundColor: '#202829',
  },

  content: {
    paddingHorizontal: 20,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },

  header: {
    marginBottom: 28,
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 23,
  },

  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontFamily: 'Roboto',
  },

  subtitle: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  photoSection: {
    alignItems: 'center',
    marginBottom: 32,
  },

  avatarContainer: {
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 2,
    borderColor: '#465051',
    marginBottom: 14,
  },

  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 58,
  },

  avatarPlaceholder: {
    flex: 1,
    borderRadius: 58,
    backgroundColor: '#293233',
    alignItems: 'center',
    justifyContent: 'center',
  },

  cameraButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: RED,
    borderWidth: 3,
    borderColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },

  photoTitle: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    fontFamily: 'Roboto',
  },

  photoSubtitle: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  section: {
    marginBottom: 24,
  },

  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },

  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 15,
  },

  inputLabel: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  input: {
    height: 47,
    marginTop: 9,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },

  characterCount: {
    color: '#697475',
    fontSize: 9,
    textAlign: 'right',
    marginTop: 7,
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },

  divider: {
    height: 1,
    backgroundColor: '#465051',
    marginVertical: 19,
  },

  emailContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 11,
    minHeight: 30,
  },

  emailIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  emailText: {
    color: '#F2F4F4',
    fontSize: 12,
    flex: 1,
    fontFamily: 'Roboto',
  },

  saveButton: {
    height: 47,
    backgroundColor: RED,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  disabledButton: {
    opacity: 0.6,
  },

  footer: {
    alignItems: 'center',
    marginTop: 30,
  },

  footerTitle: {
    color: '#465051',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },

  footerSubtitle: {
    color: '#465051',
    fontSize: 8,
    letterSpacing: 1,
    marginTop: 4,
    fontFamily: 'Roboto',
  },

  pressed: {
    opacity: 0.65,
  },

  avatarPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },

  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});