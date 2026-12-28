import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decode } from 'base64-arraybuffer';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { supabase } from '../../../lib/supabase';
import CustomAlert from '../../components/CustomAlert';
import { useAuth } from '../../context/AuthContext';

const RED = '#EF4444';

type Huddle = {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  photo_path: string | null;
};

type Member = {
  id: string;
  user_id: string;
  role: string;
  joined_at: string;
};

type Profile = {
  id: string;
  display_name: string;
  avatar_path: string | null;
};

type HuddleMember = Member & {
  display_name: string;
  avatar_url: string | null;
  avatar_path: string | null;
};

type CachedHuddleDetails = {
  huddle: Huddle;
  members: Array<Omit<HuddleMember, 'avatar_url'>>;
};

type LeaveHuddleResult = {
  action: 'left' | 'transferred' | 'deleted';
  new_owner_id?: string;
};

type Notification = {
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function HuddleDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();

  const [huddle, setHuddle] = useState<Huddle | null>(null);
  const [members, setMembers] = useState<HuddleMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [kickingMemberId, setKickingMemberId] = useState<string | null>(null);

  const [huddlePhotoUrl, setHuddlePhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [notification, setNotification] = useState<Notification | null>(null);

  const isOwner = huddle?.owner_id === user?.id;

  const cacheKey =
    user && id
      ? `@hypertrophy_huddle_details:${user.id}:${id}`
      : null;

  const showAlert = (
    title: string,
    message: string,
    buttonText = 'OK',
    onConfirm?: () => void
  ) => {
    setNotification({
      title,
      message,
      buttonText,
      onConfirm,
    });
  };

  const showConfirmation = (
    title: string,
    message: string,
    buttonText: string,
    onConfirm: () => void
  ) => {
    setNotification({
      title,
      message,
      buttonText,
      secondaryButtonText: 'CANCEL',
      onConfirm,
    });
  };

  const saveCachedDetails = useCallback(
    async (
      huddleData: Huddle,
      memberData: HuddleMember[]
    ) => {
      if (!cacheKey) return;

      try {
        const cachedData: CachedHuddleDetails = {
          huddle: huddleData,
          members: memberData.map(
            ({ avatar_url, ...member }) => member
          ),
        };

        await AsyncStorage.setItem(
          cacheKey,
          JSON.stringify(cachedData)
        );
      } catch (error) {
        console.error('Failed to cache Huddle details:', error);
      }
    },
    [cacheKey]
  );

  const fetchDetails = useCallback(
    async (showLoader = true) => {
      if (!user || !id) return;

      if (showLoader) {
        setLoading(true);
      }

      try {
        const { data: huddleData, error: huddleError } =
          await supabase
            .from('huddles')
            .select('id, name, owner_id, created_at, photo_path')
            .eq('id', id)
            .single();

        if (huddleError || !huddleData) {
          console.error('Huddle details error:', huddleError?.message);
          setHuddle(null);
          setMembers([]);
          setHuddlePhotoUrl(null);

          if (cacheKey) {
            await AsyncStorage.removeItem(cacheKey);
          }

          return;
        }

        const fetchedHuddle = huddleData as Huddle;

        setHuddle(fetchedHuddle);

        if (fetchedHuddle.photo_path) {
          const { data: photoData, error: photoError } =
            await supabase.storage
              .from('huddle-photos')
              .createSignedUrl(fetchedHuddle.photo_path, 3600);

          if (photoError) {
            console.error(
              'Huddle photo loading failed:',
              photoError.message
            );
            setHuddlePhotoUrl(null);
          } else {
            setHuddlePhotoUrl(photoData.signedUrl);
          }
        } else {
          setHuddlePhotoUrl(null);
        }

        const { data: memberData, error: memberError } =
          await supabase
            .from('huddle_members')
            .select('id, user_id, role, joined_at')
            .eq('huddle_id', id)
            .order('joined_at', { ascending: true });

        if (memberError) throw memberError;

        const memberRows = (memberData ?? []) as Member[];
        const userIds = memberRows.map(member => member.user_id);

        if (userIds.length === 0) {
          setMembers([]);
          await saveCachedDetails(fetchedHuddle, []);
          return;
        }

        const { data: profileData, error: profileError } =
          await supabase
            .from('profiles')
            .select('id, display_name, avatar_path')
            .in('id', userIds);

        if (profileError) {
          console.error(
            'Huddle profiles error:',
            profileError.message
          );

          const fallbackMembers: HuddleMember[] = memberRows.map(
            member => ({
              ...member,
              display_name: 'Athlete',
              avatar_url: null,
              avatar_path: null,
            })
          );

          setMembers(fallbackMembers);
          await saveCachedDetails(fetchedHuddle, fallbackMembers);
          return;
        }

        const profiles = (profileData ?? []) as Profile[];

        const profileMap = new Map(
          profiles.map(profile => [profile.id, profile])
        );

        const memberResults = await Promise.all(
          memberRows.map(async member => {
            const profile = profileMap.get(member.user_id);
            let avatarUrl: string | null = null;

            if (profile?.avatar_path) {
              const { data: imageData, error: imageError } =
                await supabase.storage
                  .from('profile-photos')
                  .createSignedUrl(profile.avatar_path, 3600);

              if (imageError) {
                console.error(
                  'Member avatar loading failed:',
                  imageError.message
                );
              } else {
                avatarUrl = imageData.signedUrl;
              }
            }

            return {
              ...member,
              display_name: profile?.display_name || 'Athlete',
              avatar_url: avatarUrl,
              avatar_path: profile?.avatar_path ?? null,
            };
          })
        );

        setMembers(memberResults);
        await saveCachedDetails(fetchedHuddle, memberResults);
      } catch (error) {
        console.error('Huddle fetch error:', error);

        if (showLoader) {
          showAlert(
            'UNABLE TO LOAD HUDDLE',
            error instanceof Error
              ? error.message
              : 'Something went wrong.'
          );
        }
      } finally {
        if (showLoader) {
          setLoading(false);
        }
      }
    },
    [user, id, cacheKey, saveCachedDetails]
  );

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    const initialize = async () => {
      if (!user || !id || !cacheKey) {
        setLoading(false);
        return;
      }

      let hasCache = false;

      try {
        const savedData = await AsyncStorage.getItem(cacheKey);

        if (savedData) {
          const parsed = JSON.parse(savedData) as CachedHuddleDetails;

          if (
            parsed?.huddle?.id === id &&
            Array.isArray(parsed.members)
          ) {
            hasCache = true;

            if (!cancelled) {
              setHuddle(parsed.huddle);

              setMembers(
                parsed.members.map(member => ({
                  ...member,
                  avatar_url: null,
                }))
              );

              setLoading(false);
            }
          }
        }
      } catch (error) {
        console.error('Failed to load cached Huddle details:', error);
      }

      if (cancelled) return;

      await fetchDetails(!hasCache);
    };

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [authLoading, user, id, cacheKey, fetchDetails]);

  const uploadHuddlePhoto = async () => {
    if (!huddle || !user || !isOwner || uploadingPhoto) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        showAlert(
          'PERMISSION REQUIRED',
          'Please allow photo library access to upload a Huddle picture.'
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

      if (!asset.base64) {
        showAlert('UPLOAD FAILED', 'Unable to read the selected image.');
        return;
      }

      const mimeType = asset.mimeType || 'image/jpeg';

      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        showAlert(
          'UNSUPPORTED IMAGE',
          'Please select a JPEG, PNG, or WebP image.'
        );
        return;
      }

      setUploadingPhoto(true);

      const extension =
        mimeType === 'image/jpeg'
          ? 'jpg'
          : mimeType === 'image/png'
            ? 'png'
            : 'webp';

      const filePath = `${huddle.id}/${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from('huddle-photos')
        .upload(filePath, decode(asset.base64), {
          contentType: mimeType,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase
        .from('huddles')
        .update({ photo_path: filePath })
        .eq('id', huddle.id)
        .eq('owner_id', user.id);

      if (updateError) {
        await supabase.storage
          .from('huddle-photos')
          .remove([filePath]);

        throw updateError;
      }

      const oldPhotoPath = huddle.photo_path;

      const updatedHuddle = {
        ...huddle,
        photo_path: filePath,
      };

      setHuddle(updatedHuddle);

      const { data: signedData, error: signedError } =
        await supabase.storage
          .from('huddle-photos')
          .createSignedUrl(filePath, 3600);

      if (signedError) {
        console.error(
          'Signed URL creation failed:',
          signedError.message
        );
        setHuddlePhotoUrl(null);
      } else {
        setHuddlePhotoUrl(signedData.signedUrl);
      }

      await saveCachedDetails(updatedHuddle, members);

      if (oldPhotoPath) {
        const { error: removeError } = await supabase.storage
          .from('huddle-photos')
          .remove([oldPhotoPath]);

        if (removeError) {
          console.error(
            'Old Huddle photo cleanup failed:',
            removeError.message
          );
        }
      }

      showAlert(
        'PICTURE UPDATED',
        'Your Huddle picture has been updated.'
      );
    } catch (error) {
      console.error('Huddle photo upload failed:', error);

      showAlert(
        'UPLOAD FAILED',
        error instanceof Error
          ? error.message
          : 'Something went wrong.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const leaveHuddle = () => {
    if (!huddle || !user || leaving) return;

    const remainingMembers = members.filter(
      member => member.user_id !== user.id
    );

    let confirmationMessage = '';

    if (isOwner && remainingMembers.length > 0) {
      const nextOwner = remainingMembers[0];

      confirmationMessage =
        `You are the owner of "${huddle.name}". ` +
        `Ownership will be transferred to ${nextOwner.display_name}, ` +
        'the longest-standing remaining member. ' +
        'The Huddle and its shared content will remain available to everyone else. ' +
        'Are you sure you want to leave?';
    } else if (isOwner) {
      confirmationMessage =
        `You are the only member of "${huddle.name}". ` +
        'Leaving will permanently delete this Huddle, including its shared workouts and routines. ' +
        'This cannot be undone. Are you sure you want to continue?';
    } else {
      confirmationMessage =
        `Are you sure you want to leave "${huddle.name}"? ` +
        'You will lose access to its shared workouts and routines.';
    }

    showConfirmation(
      isOwner ? 'LEAVE HUDDLE AS OWNER?' : 'LEAVE HUDDLE?',
      confirmationMessage,
      'LEAVE HUDDLE',
      async () => {
        setLeaving(true);

        try {
          const { data, error } = await supabase.rpc('leave_huddle', {
            p_huddle_id: huddle.id,
          });

          if (error) throw error;

          const result = data as LeaveHuddleResult;

          if (!result || !result.action) {
            throw new Error('The server returned an unexpected response.');
          }

          if (cacheKey) {
            await AsyncStorage.removeItem(cacheKey);
          }

          if (result.action === 'transferred') {
            showAlert(
              'OWNERSHIP TRANSFERRED',
              `You have left "${huddle.name}". Ownership has been transferred to ${remainingMembers[0]?.display_name || 'the oldest remaining member'}.`,
              'OK',
              () => router.replace('/(tabs)/huddle')
            );
          } else if (result.action === 'deleted') {
            const { error: cleanupError } =
              await supabase.functions.invoke('cleanup-huddle-storage');

            if (cleanupError) {
              console.error(
                'Huddle photo cleanup failed:',
                cleanupError
              );
            }

            showAlert(
              'HUDDLE DELETED',
              cleanupError
                ? `"${huddle.name}" and its shared content have been deleted. Its photo is still queued for storage cleanup.`
                : `"${huddle.name}" and its shared content have been deleted. Its photo has also been cleaned up.`,
              'OK',
              () => router.replace('/(tabs)/huddle')
            );
          } else {
            showAlert(
              'HUDDLE LEFT',
              `You have left "${huddle.name}".`,
              'OK',
              () => router.replace('/(tabs)/huddle')
            );
          }
        } catch (error) {
          console.error('Leave Huddle error:', error);

          showAlert(
            'UNABLE TO LEAVE HUDDLE',
            error instanceof Error
              ? error.message
              : 'Something went wrong. Please try again.'
          );
        } finally {
          setLeaving(false);
        }
      }
    );
  };

  const kickMember = (member: HuddleMember) => {
    if (
      !huddle ||
      !isOwner ||
      member.role === 'owner' ||
      member.user_id === user?.id ||
      kickingMemberId
    ) {
      return;
    }

    showConfirmation(
      'REMOVE MEMBER?',
      `Are you sure you want to remove ${member.display_name} from "${huddle.name}"? They will lose access to this Huddle's shared content.`,
      'REMOVE',
      async () => {
        setKickingMemberId(member.user_id);

        try {
          const { error } = await supabase.rpc('kick_huddle_member', {
            p_huddle_id: huddle.id,
            p_user_id: member.user_id,
          });

          if (error) throw error;

          const updatedMembers = members.filter(
            item => item.user_id !== member.user_id
          );

          setMembers(updatedMembers);

          await saveCachedDetails(huddle, updatedMembers);

          showAlert(
            'MEMBER REMOVED',
            `${member.display_name} has been removed from the Huddle.`
          );
        } catch (error) {
          console.error('Kick Huddle member error:', error);

          showAlert(
            'UNABLE TO REMOVE MEMBER',
            error instanceof Error
              ? error.message
              : 'Something went wrong. Please try again.'
          );
        } finally {
          setKickingMemberId(null);
        }
      }
    );
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={RED} size="large" />
      </View>
    );
  }

  if (!user || !huddle) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorTitle}>Huddle unavailable</Text>

        <Text style={styles.errorDescription}>
          This Huddle could not be found or you don't have access to it.
        </Text>

        <Pressable
          style={styles.errorBackButton}
          onPress={() => router.back()}
        >
          <Text style={styles.errorBackButtonText}>GO BACK</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <Pressable
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={17} color="#929B9C" />
          <Text style={styles.backButtonText}>BACK TO HUDDLES</Text>
        </Pressable>

        <View style={styles.header}>
          <View style={styles.huddleIconWrapper}>
            <View style={styles.huddleIcon}>
              {huddlePhotoUrl ? (
                <Image
                  source={{ uri: huddlePhotoUrl }}
                  style={styles.huddlePhoto}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={150}
                />
              ) : (
                <Text style={styles.huddleIconText}>
                  {huddle.name.charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            {isOwner && (
              <Pressable
                style={({ pressed }) => [
                  styles.cameraButton,
                  pressed && styles.pressed,
                  uploadingPhoto && styles.disabledButton,
                ]}
                onPress={uploadHuddlePhoto}
                disabled={uploadingPhoto}
                accessibilityRole="button"
                accessibilityLabel={
                  huddlePhotoUrl
                    ? 'Change Huddle picture'
                    : 'Add Huddle picture'
                }
              >
                {uploadingPhoto ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Ionicons
                    name="camera-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                )}
              </Pressable>
            )}
          </View>

          <Text style={styles.title}>{huddle.name}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>HUDDLE CONTENT</Text>

          <Text style={styles.sectionDescription}>
            Explore workouts and routines shared by your ka-huddles.
          </Text>

          <View style={styles.navigationList}>
            <Pressable
              style={({ pressed }) => [
                styles.navigationCard,
                pressed && styles.pressed,
              ]}
              onPress={() =>
                router.push({
                  pathname: '/huddle/[id]/activity',
                  params: { id: huddle.id },
                })
              }
            >
              <View style={styles.navigationIcon}>
                <Ionicons
                  name="barbell-outline"
                  size={19}
                  color={RED}
                />
              </View>

              <View style={styles.navigationInfo}>
                <Text style={styles.navigationTitle}>SHARED ACTIVITY</Text>
                <Text style={styles.navigationDescription}>
                  View completed workouts from Huddle members.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color="#929B9C"
              />
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.navigationCard,
                pressed && styles.pressed,
              ]}
              onPress={() =>
                router.push({
                  pathname: '/huddle/[id]/routines',
                  params: { id: huddle.id },
                })
              }
            >
              <View style={styles.navigationIcon}>
                <Ionicons
                  name="list-outline"
                  size={19}
                  color={RED}
                />
              </View>

              <View style={styles.navigationInfo}>
                <Text style={styles.navigationTitle}>SHARED ROUTINES</Text>
                <Text style={styles.navigationDescription}>
                  Browse and copy routines shared by members.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color="#929B9C"
              />
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.navigationCard,
                pressed && styles.pressed,
              ]}
              onPress={() =>
                router.push({
                  pathname: '/huddle/[id]/calendar',
                  params: { id: huddle.id },
                })
              }
            >
              <View style={styles.navigationIcon}>
                <Ionicons
                  name="calendar-outline"
                  size={19}
                  color={RED}
                />
              </View>

              <View style={styles.navigationInfo}>
                <Text style={styles.navigationTitle}>HUDDLE CALENDAR</Text>
                <Text style={styles.navigationDescription}>
                  View workout, rest, and skip days for every member.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color="#929B9C"
              />
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>MEMBERS</Text>

              <Text style={styles.memberCount}>
                {members.length} {members.length === 1 ? 'MEMBER' : 'MEMBERS'}
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.refreshButton,
                pressed && styles.pressed,
              ]}
              onPress={() => fetchDetails(true)}
            >
              <Ionicons name="refresh-outline" size={14} color={RED} />
              <Text style={styles.refreshText}>REFRESH</Text>
            </Pressable>
          </View>

          {members.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No members found.</Text>
            </View>
          ) : (
            <View style={styles.memberList}>
              {members.map(member => {
                const isCurrentUser = member.user_id === user.id;
                const memberIsOwner = member.role === 'owner';

                return (
                  <View key={member.id} style={styles.memberCard}>
                    <View style={styles.memberAvatar}>
                      {member.avatar_url ? (
                        <Image
                          source={{ uri: member.avatar_url }}
                          style={styles.memberAvatarImage}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={150}
                        />
                      ) : (
                        <Text style={styles.memberAvatarText}>
                          {member.display_name.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>

                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {member.display_name}
                        {isCurrentUser ? ' (YOU)' : ''}
                      </Text>

                      <Text style={styles.memberJoined}>
                        Joined {new Date(member.joined_at).toLocaleDateString()}
                      </Text>
                    </View>

                    <View style={styles.memberActions}>
                      <View
                        style={[
                          styles.roleBadge,
                          memberIsOwner && styles.ownerBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleText,
                            memberIsOwner && styles.ownerText,
                          ]}
                        >
                          {memberIsOwner ? 'OWNER' : 'MEMBER'}
                        </Text>
                      </View>

                      {isOwner && !memberIsOwner && (
                        <Pressable
                          style={({ pressed }) => [
                            styles.removeMemberButton,
                            pressed && styles.pressed,
                            kickingMemberId === member.user_id &&
                              styles.disabledButton,
                          ]}
                          onPress={() => kickMember(member)}
                          disabled={kickingMemberId !== null}
                        >
                          {kickingMemberId === member.user_id ? (
                            <ActivityIndicator size="small" color={RED} />
                          ) : (
                            <Text style={styles.removeMemberText}>
                              REMOVE
                            </Text>
                          )}
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.leaveSection}>
          <Text style={styles.dangerLabel}>LEAVE HUDDLE</Text>

          <View style={styles.leaveCard}>
            <Text style={styles.leaveDescription}>
              {isOwner
                ? members.length > 1
                  ? 'Ownership will transfer to the oldest remaining member. The Huddle and its shared content will stay available.'
                  : 'You are the only member. Leaving will permanently delete this Huddle and its shared content.'
                : "You will lose access to this Huddle's shared content."}
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.leaveButton,
                pressed && styles.pressed,
                (leaving || uploadingPhoto || kickingMemberId !== null) &&
                  styles.disabledButton,
              ]}
              onPress={leaveHuddle}
              disabled={
                leaving ||
                uploadingPhoto ||
                kickingMemberId !== null
              }
            >
              {leaving ? (
                <ActivityIndicator color={RED} />
              ) : (
                <>
                  <Ionicons
                    name="exit-outline"
                    size={17}
                    color={RED}
                  />
                  <Text style={styles.leaveButtonText}>
                    {isOwner ? 'LEAVE HUDDLE AS OWNER' : 'LEAVE HUDDLE'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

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
        secondaryButtonText={notification?.secondaryButtonText}
        onClose={() => setNotification(null)}
        onConfirm={notification?.onConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 40,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  disabledButton: {
    opacity: 0.5,
  },

  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 35,
    marginBottom: 25,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  backButtonText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  header: {
    alignItems: 'center',
    marginBottom: 34,
  },
  huddleIconWrapper: {
    width: 94,
    height: 94,
    marginBottom: 18,
    position: 'relative',
    overflow: 'visible',
  },
  huddleIcon: {
    width: 94,
    height: 94,
    borderRadius: 19,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  huddleIconText: {
    color: RED,
    fontSize: 40,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  huddlePhoto: {
    width: '100%',
    height: '100%',
  },
  cameraButton: {
    position: 'absolute',
    right: -5,
    bottom: -5,
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: RED,
    borderWidth: 3,
    borderColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    fontFamily: 'Roboto',
    letterSpacing: -0.5,
  },

  section: {
    marginBottom: 29,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  sectionDescription: {
    color: '#929B9C',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 6,
    marginBottom: 14,
    fontFamily: 'Roboto',
  },

  navigationList: {
    gap: 10,
  },
  navigationCard: {
    minHeight: 78,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  navigationIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  navigationInfo: {
    flex: 1,
    paddingRight: 8,
  },
  navigationTitle: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  navigationDescription: {
    color: '#929B9C',
    fontSize: 9,
    lineHeight: 14,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  memberCount: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 5,
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingLeft: 8,
  },
  refreshText: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },

  memberList: {
    gap: 9,
  },
  memberCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#354041',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  memberAvatarImage: {
    width: '100%',
    height: '100%',
  },
  memberAvatarText: {
    color: RED,
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  memberInfo: {
    flex: 1,
    paddingRight: 5,
  },
  memberName: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  memberJoined: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  memberActions: {
    alignItems: 'flex-end',
    gap: 7,
  },
  roleBadge: {
    backgroundColor: '#354041',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  ownerBadge: {
    backgroundColor: 'rgba(239,68,68,0.13)',
  },
  roleText: {
    color: '#929B9C',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },
  ownerText: {
    color: RED,
  },
  removeMemberButton: {
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.5)',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    minWidth: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeMemberText: {
    color: RED,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    fontFamily: 'Roboto',
  },

  dangerLabel: {
    color: RED,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  leaveSection: {
    marginTop: 5,
    marginBottom: 15,
  },
  leaveCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#704040',
    borderRadius: 12,
    padding: 16,
  },
  leaveDescription: {
    color: '#929B9C',
    fontSize: 10,
    lineHeight: 16,
    marginBottom: 15,
    fontFamily: 'Roboto',
  },
  leaveButton: {
    height: 45,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.65)',
    backgroundColor: 'rgba(239,68,68,0.08)',
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  leaveButtonText: {
    color: RED,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    fontFamily: 'Roboto',
  },

  footer: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 15,
  },
  footerTitle: {
    color: '#465051',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  footerSubtitle: {
    color: '#465051',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 4,
    fontFamily: 'Roboto',
  },

  errorTitle: {
    color: '#F2F4F4',
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  errorDescription: {
    color: '#929B9C',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 8,
    maxWidth: 270,
    fontFamily: 'Roboto',
  },
  errorBackButton: {
    backgroundColor: RED,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20,
  },
  errorBackButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});