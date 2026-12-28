import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase } from '../../../lib/supabase';
import CustomAlert from '../../components/CustomAlert';
import { useAuth } from '../../context/AuthContext';

const RED = '#EF4444';

type Huddle = {
  id: string;
  name: string;
  invite_code: string;
  owner_id: string;
  created_at: string;
  photo_path: string | null;
};

type Notification = {
  title: string;
  message: string;
  buttonText?: string;
};

export default function HuddleScreen() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const insets = useSafeAreaInsets();

  const [modalType, setModalType] = useState<'create' | 'join' | null>(null);
  const [huddleName, setHuddleName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const [huddles, setHuddles] = useState<Huddle[]>([]);
  const [huddlePhotoUrls, setHuddlePhotoUrls] = useState<Record<string, string>>({});
  const [loadingHuddles, setLoadingHuddles] = useState(false);
  const [hasInitialHuddles, setHasInitialHuddles] = useState(false);

  const hasInitialHuddlesRef = useRef(false);
  const fetchRequestRef = useRef(0);

  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  const [notification, setNotification] = useState<Notification | null>(null);

  const showAlert = useCallback(
    (title: string, message: string, buttonText = 'OK') => {
      setNotification({ title, message, buttonText });
    },
    []
  );

  // Fetch the latest Huddles from Supabase and update the local cache.
  const fetchHuddles = useCallback(async () => {
    if (!user) return;

    const requestId = ++fetchRequestRef.current;

    if (!hasInitialHuddlesRef.current) {
      setLoadingHuddles(true);
    }

    try {
      const { data, error } = await supabase
        .from('huddles')
        .select('id, name, invite_code, owner_id, created_at, photo_path')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (requestId !== fetchRequestRef.current) return;

      const fetchedHuddles = (data ?? []) as Huddle[];

      setHuddles(fetchedHuddles);

      try {
        await AsyncStorage.setItem(
          `@hypertrophy_huddles_${user.id}`,
          JSON.stringify(fetchedHuddles)
        );
      } catch (cacheError) {
        console.error('Failed to cache Huddles:', cacheError);
      }

      // Generate fresh signed photo URLs.
      const photoEntries = await Promise.all(
        fetchedHuddles.map(async huddle => {
          if (!huddle.photo_path) {
            return [huddle.id, ''] as const;
          }

          const { data: signedData, error: signedError } =
            await supabase.storage
              .from('huddle-photos')
              .createSignedUrl(huddle.photo_path, 3600);

          if (signedError) {
            console.error(
              `Unable to load photo for ${huddle.name}:`,
              signedError.message
            );

            return [huddle.id, ''] as const;
          }

          return [huddle.id, signedData.signedUrl] as const;
        })
      );

      if (requestId !== fetchRequestRef.current) return;

      setHuddlePhotoUrls(Object.fromEntries(photoEntries));
    } catch (error) {
      if (requestId !== fetchRequestRef.current) return;

      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong.';

      console.error('Fetch Huddles error:', message);
      showAlert('Unable to Load Huddles', message);
    } finally {
      if (requestId === fetchRequestRef.current) {
        hasInitialHuddlesRef.current = true;
        setHasInitialHuddles(true);
        setLoadingHuddles(false);
      }
    }
  }, [user, showAlert]);

  // Load cached Huddles first, then refresh from Supabase.
  useEffect(() => {
    let mounted = true;

    const loadCachedHuddles = async () => {
      if (!user) {
        hasInitialHuddlesRef.current = false;
        setHasInitialHuddles(false);
        setHuddles([]);
        setHuddlePhotoUrls({});
        setLoadingHuddles(false);
        return;
      }

      hasInitialHuddlesRef.current = false;
      setHasInitialHuddles(false);
      setLoadingHuddles(true);

      setHuddles([]);
      setHuddlePhotoUrls({});

      try {
        const cachedData = await AsyncStorage.getItem(
          `@hypertrophy_huddles_${user.id}`
        );

        if (!mounted) return;

        if (cachedData) {
          const parsedData = JSON.parse(cachedData);

          if (Array.isArray(parsedData)) {
            setHuddles(parsedData);
          }
        }
      } catch (error) {
        console.error('Failed to load cached Huddles:', error);
      }

      if (!mounted) return;

      hasInitialHuddlesRef.current = true;
      setHasInitialHuddles(true);
      setLoadingHuddles(false);

      void fetchHuddles();
    };

    void loadCachedHuddles();

    return () => {
      mounted = false;
      fetchRequestRef.current += 1;
    };
  }, [user?.id, fetchHuddles]);

  const resetModal = () => {
    setModalType(null);
    setHuddleName('');
    setInviteCode('');
  };

  const copyInviteCode = async (code: string) => {
    try {
      await Clipboard.setStringAsync(code);
      showAlert('Copied!', 'Invite code copied to your clipboard.');
    } catch {
      showAlert('Copy Failed', 'Unable to copy the invite code.');
    }
  };

  const handleCreateHuddle = async () => {
    const name = huddleName.trim();

    if (!name) {
      showAlert('Missing Name', 'Please enter a name for your Huddle.');
      return;
    }

    if (name.length > 40) {
      showAlert('Name Too Long', 'Huddle names must be 40 characters or less.');
      return;
    }

    setCreating(true);

    try {
      const { data, error } = await supabase.rpc('create_huddle', {
        p_name: name,
      });

      if (error) throw error;

      const created = data as Huddle;

      if (!created?.id || !created?.invite_code) {
        showAlert(
          'Creation Failed',
          'The Huddle was created, but its details could not be loaded.'
        );

        await fetchHuddles();
        resetModal();
        return;
      }

      resetModal();
      await fetchHuddles();

      showAlert(
        'Huddle Created',
        `${created.name} is ready!\n\nYour invite code:\n${created.invite_code}\n\nShare this code with your friends so they can join.`,
        'DONE'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Something went wrong.';

      showAlert('Creation Failed', message);
    } finally {
      setCreating(false);
    }
  };

  const handleJoinHuddle = async () => {
    const code = inviteCode.trim().toUpperCase();

    if (!code) {
      showAlert('Missing Code', 'Please enter an invite code.');
      return;
    }

    if (!/^[A-F0-9]{12}$/.test(code)) {
      showAlert(
        'Invalid Code',
        'Invite codes must contain 12 letters or numbers.'
      );
      return;
    }

    setJoining(true);

    try {
      const { data, error } = await supabase.rpc('join_huddle', {
        p_invite_code: code,
      });

      if (error) {
        console.error('Join Huddle error:', error.message);

        showAlert(
          'Unable to Join',
          error.message.includes('Invalid invite code')
            ? 'That invite code does not match an existing Huddle. Check the code and try again.'
            : error.message
        );

        return;
      }

      const joined = data as Huddle;

      resetModal();
      await fetchHuddles();

      showAlert(
        'Huddle Joined',
        `You're now part of ${joined?.name ?? 'the Huddle'}!`,
        'DONE'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Something went wrong.';

      showAlert('Unable to Join', message);
    } finally {
      setJoining(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="small" color={RED} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.container}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 30,
              paddingBottom: insets.bottom + 30,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Huddle</Text>
          </View>

          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Join the community</Text>

            <Text style={styles.emptyDescription}>
              Create an account or log in to create Huddles and connect with
              friends.
            </Text>

            <Link href="/auth/signup" style={styles.authButton}>
              CREATE ACCOUNT
            </Link>

            <Link href="/auth/login" style={styles.authLink}>
              ALREADY HAVE AN ACCOUNT? LOG IN
            </Link>
          </View>
        </ScrollView>

        <CustomAlert
          visible={notification !== null}
          title={notification?.title ?? ''}
          message={notification?.message ?? ''}
          buttonText={notification?.buttonText ?? 'OK'}
          onClose={() => setNotification(null)}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 30,
            paddingBottom: insets.bottom + 30,
          },
        ]}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.title}>Huddle</Text>
        </View>

        {/* HUDDLE ACTIONS */}
        <View style={styles.actionContainer}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setModalType('create')}
          >
            <View style={styles.actionButtonContent}>
              <View style={styles.actionTextContainer}>
                <Text style={styles.primaryButtonText}>CREATE HUDDLE</Text>
                <Text style={styles.buttonDescription}>
                  Start a private group with friends
                </Text>
              </View>

              <Ionicons name="add" size={21} color="#FFFFFF" />
            </View>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setModalType('join')}
          >
            <View style={styles.actionButtonContent}>
              <View style={styles.actionTextContainer}>
                <Text style={styles.secondaryButtonText}>JOIN HUDDLE</Text>
                <Text style={styles.buttonDescription}>
                  Enter an invite code to join a group
                </Text>
              </View>

              <Ionicons name="arrow-forward" size={18} color="#B7C0C0" />
            </View>
          </Pressable>
        </View>

        {/* YOUR HUDDLES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>YOUR HUDDLES</Text>

            <Pressable
              style={({ pressed }) => [
                styles.refreshButton,
                pressed && styles.pressed,
              ]}
              onPress={fetchHuddles}
            >
              <Text style={styles.refreshText}>REFRESH</Text>
              <Ionicons name="refresh" size={12} color={RED} />
            </Pressable>
          </View>

          {loadingHuddles && !hasInitialHuddles ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={RED} />
            </View>
          ) : huddles.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Huddles yet</Text>

              <Text style={styles.emptyDescription}>
                Create a Huddle or join your friends using an invite code.
              </Text>
            </View>
          ) : (
            <View style={styles.huddleList}>
              {huddles.map((huddle) => (
                <View key={huddle.id} style={styles.huddleCard}>
                  {/* HUDDLE INFORMATION */}
                  <View style={styles.huddleTop}>
                    <View style={styles.huddleIcon}>
                      {huddlePhotoUrls[huddle.id] ? (
                        <Image
                          source={{ uri: huddlePhotoUrls[huddle.id] }}
                          style={styles.huddleImage}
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

                    <View style={styles.huddleInfo}>
                      <Text style={styles.huddleName}>
                        {huddle.name}
                      </Text>

                      <Text style={styles.huddleRole}>
                        {huddle.owner_id === user.id ? 'OWNER' : 'MEMBER'}
                      </Text>
                    </View>

                    <Ionicons
                      name="people-outline"
                      size={18}
                      color="#758081"
                    />
                  </View>

                  {/* INVITE CODE */}
                  <View style={styles.inviteCodeContainer}>
                    <View style={styles.inviteInfo}>
                      <Text style={styles.inviteLabel}>INVITE CODE</Text>
                      <Text style={styles.inviteCode}>
                        {huddle.invite_code}
                      </Text>
                    </View>

                    <Pressable
                      style={({ pressed }) => [
                        styles.copyButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => copyInviteCode(huddle.invite_code)}
                    >
                      <Ionicons
                        name="copy-outline"
                        size={14}
                        color="#FFFFFF"
                      />
                      <Text style={styles.copyButtonText}>COPY</Text>
                    </Pressable>
                  </View>

                  {/* VIEW HUDDLE */}
                  <Pressable
                    style={({ pressed }) => [
                      styles.viewHuddleButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: '/huddle/[id]',
                        params: { id: huddle.id },
                      })
                    }
                  >
                    <Text style={styles.viewHuddleButtonText}>
                      VIEW HUDDLE
                    </Text>

                    <Ionicons
                      name="arrow-forward"
                      size={15}
                      color="#F2F4F4"
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>HYPERTROPHY</Text>
          <Text style={styles.footerSubtitle}>WORKOUT TRACKER</Text>
        </View>
      </ScrollView>

      {/* CREATE / JOIN MODAL */}
      <Modal
        visible={modalType !== null}
        transparent
        animationType="fade"
        onRequestClose={resetModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalType === 'create' ? 'CREATE HUDDLE' : 'JOIN HUDDLE'}
            </Text>

            <Text style={styles.modalDescription}>
              {modalType === 'create'
                ? 'Choose a name for your private group.'
                : 'Enter the invite code shared by your friend.'}
            </Text>

            <TextInput
              style={styles.input}
              placeholder={
                modalType === 'create' ? 'Huddle name' : 'Invite code'
              }
              placeholderTextColor="#758081"
              selectionColor={RED}
              value={modalType === 'create' ? huddleName : inviteCode}
              onChangeText={
                modalType === 'create'
                  ? setHuddleName
                  : (value) =>
                      setInviteCode(value.toUpperCase().replace(/\s/g, ''))
              }
              autoCapitalize={modalType === 'create' ? 'words' : 'characters'}
              autoCorrect={false}
              maxLength={modalType === 'create' ? 40 : 12}
              editable={!creating && !joining}
            />

            <Pressable
              style={[
                styles.modalButton,
                (creating || joining) && styles.disabledButton,
              ]}
              onPress={
                modalType === 'create'
                  ? handleCreateHuddle
                  : handleJoinHuddle
              }
              disabled={creating || joining}
            >
              {creating || joining ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.modalButtonText}>
                  {modalType === 'create' ? 'CREATE HUDDLE' : 'JOIN HUDDLE'}
                </Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={resetModal}
              disabled={creating || joining}
            >
              <Text style={styles.cancelText}>CANCEL</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ALERT */}
      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        onClose={() => setNotification(null)}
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
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  // HEADER
  header: {
    marginTop: 25,
    marginBottom: 30,
  },
  title: {
    color: '#F2F4F4',
    marginTop: 10,
    fontSize: 31,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },

  // ACTION BUTTONS
  actionContainer: {
    gap: 11,
  },
  actionButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  primaryButton: {
    minHeight: 76,
    backgroundColor: RED,
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 15,
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    fontFamily: 'Roboto',
  },
  secondaryButton: {
    minHeight: 76,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 11,
    paddingHorizontal: 16,
    paddingVertical: 15,
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    fontFamily: 'Roboto',
  },
  buttonDescription: {
    color: '#D0D5D5',
    fontSize: 11,
    marginTop: 6,
    fontFamily: 'Roboto',
  },

  // HUDDLE SECTION
  section: {
    marginTop: 30,
    marginBottom: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 8,
  },
  refreshText: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },

  // HUDDLE CARDS
  huddleList: {
    gap: 12,
  },
  huddleCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 15,
  },
  huddleTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  huddleIcon: {
    width: 43,
    height: 43,
    borderRadius: 11,
    backgroundColor: '#354041',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  huddleImage: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  huddleIconText: {
    color: RED,
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  huddleInfo: {
    flex: 1,
  },
  huddleName: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  huddleRole: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  // INVITE CODE
  inviteCodeContainer: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#3B4647',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inviteInfo: {
    flex: 1,
  },
  inviteLabel: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  inviteCode: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.7,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  copyButton: {
    backgroundColor: RED,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 7,
    marginLeft: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  copyButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },

  // VIEW BUTTON
  viewHuddleButton: {
    backgroundColor: '#354041',
    borderRadius: 8,
    paddingHorizontal: 13,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
  },
  viewHuddleButtonText: {
    color: '#F2F4F4',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.9,
    fontFamily: 'Roboto',
  },

  // EMPTY / LOADING STATES
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 23,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  emptyDescription: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  loadingCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 30,
    alignItems: 'center',
  },

  // AUTH LINKS
  authButton: {
    backgroundColor: RED,
    color: '#FFFFFF',
    textAlign: 'center',
    overflow: 'hidden',
    borderRadius: 9,
    padding: 14,
    marginTop: 22,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  authLink: {
    color: RED,
    textAlign: 'center',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginTop: 20,
    fontFamily: 'Roboto',
  },

  // FOOTER
  footer: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 12,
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

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#293233',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  modalDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 8,
    marginBottom: 17,
    fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 9,
    padding: 13,
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  modalButton: {
    backgroundColor: RED,
    borderRadius: 9,
    padding: 13,
    alignItems: 'center',
    marginTop: 20,
    minHeight: 44,
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.65,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 12,
    marginTop: 4,
  },
  cancelText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },

  // PRESS FEEDBACK
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.985 }],
  },
});