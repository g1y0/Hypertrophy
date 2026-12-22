
import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={21} color="#F2F4F4" />
          </Pressable>

          <Text style={styles.eyebrow}>ACCOUNT SETTINGS</Text>
          <Text style={styles.title}>My Profile</Text>
          <Text style={styles.subtitle}>
            Manage your personal information.
          </Text>
        </View>

        <View style={styles.photoSection}>
          <Pressable
            style={styles.avatarContainer}
            onPress={changePhoto}
            disabled={uploading}
          >
            {avatarUrl ? (
              <Image
                key={avatarUrl}
                source={{ uri: avatarUrl, cache: 'reload' }}
                style={styles.avatar}
                resizeMode="cover"
                onError={(event) => {
                  console.error(
                    'PROFILE IMAGE FAILED:',
                    event.nativeEvent.error
                  );
                  showAlert(
                    'Image Display Error',
                    'Your profile picture could not be displayed.'
                  );
                }}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={48} color="#929B9C" />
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
              {displayName.length}/24 characters
            </Text>

            <View style={styles.divider} />

            <Text style={styles.inputLabel}>EMAIL ADDRESS</Text>

            <View style={styles.emailContainer}>
              <Ionicons
                name="mail-outline"
                size={17}
                color="#929B9C"
              />
              <Text style={styles.emailText}>
                {user?.email ?? 'Not available'}
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.saveButtonPressed,
            saving && styles.disabledButton,
          ]}
          onPress={saveProfile}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="checkmark" size={19} color="#FFFFFF" />
              <Text style={styles.saveButtonText}>SAVE CHANGES</Text>
            </>
          )}
        </Pressable>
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
    paddingTop: 15,
    paddingBottom: 45,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    paddingTop: 45,
    marginBottom: 30,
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
    marginBottom: 24,
  },
  eyebrow: {
    color: RED,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    marginTop: 7,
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
    marginBottom: 36,
  },
  avatarContainer: {
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 2,
    borderColor: '#465051',
    marginBottom: 15,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 62,
  },
  avatarPlaceholder: {
    flex: 1,
    borderRadius: 62,
    backgroundColor: '#293233',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: RED,
    borderWidth: 3,
    borderColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  photoSubtitle: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 17,
  },
  inputLabel: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  input: {
    height: 48,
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
    marginTop: 6,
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
    gap: 10,
    marginTop: 11,
  },
  emailText: {
    color: '#F2F4F4',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  saveButton: {
    height: 50,
    backgroundColor: RED,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  saveButtonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  disabledButton: {
    opacity: 0.65,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
