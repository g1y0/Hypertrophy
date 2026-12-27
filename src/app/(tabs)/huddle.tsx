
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

      // Ignore an outdated request.
      if (requestId !== fetchRequestRef.current) return;

      const fetchedHuddles = (data ?? []) as Huddle[];

      // Update the screen immediately.
      setHuddles(fetchedHuddles);

      // Save the latest Huddle list for this account.
      try {
        await AsyncStorage.setItem(
          `@hypertrophy_huddles_${user.id}`,
          JSON.stringify(fetchedHuddles)
        );
      } catch (cacheError) {
        console.error('Failed to cache Huddles:', cacheError);
      }

      // Generate fresh signed photo URLs.
      // Signed URLs expire, so we do not store them in AsyncStorage.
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

      // Clear the previous account's content while loading this account.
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

      // Cached content can now be displayed.
      hasInitialHuddlesRef.current = true;
      setHasInitialHuddles(true);
      setLoadingHuddles(false);

      // Refresh from Supabase in the background.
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
        <View style={styles.header}>
          <Text style={styles.title}>Huddle</Text>
          <Text style={styles.subtitle}>
            Train together to be the best version of yourselves.
          </Text>
        </View>

        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>+</Text>
          </View>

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
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Huddle</Text>
          <Text style={styles.subtitle}>
            Train together to be the best version of yourselves.
          </Text>
        </View>

        <View style={styles.actionContainer}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setModalType('create')}
          >
            <Text style={styles.primaryButtonText}>+ CREATE HUDDLE</Text>
            <Text style={styles.buttonDescription}>
              Start a private group with friends
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
            onPress={() => setModalType('join')}
          >
            <Text style={styles.secondaryButtonText}>JOIN HUDDLE</Text>
            <Text style={styles.buttonDescription}>
              Enter an invite code to join a group
            </Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>YOUR HUDDLES</Text>

            <Pressable onPress={fetchHuddles}>
              <Text style={styles.refreshText}>REFRESH</Text>
            </Pressable>
          </View>

          {loadingHuddles && !hasInitialHuddles ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator color={RED} />
            </View>
          ) : huddles.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Text style={styles.emptyIconText}>+</Text>
              </View>

              <Text style={styles.emptyTitle}>No huddles yet</Text>

              <Text style={styles.emptyDescription}>
                Create a Huddle or join your friends using an invite code.
              </Text>
            </View>
          ) : (
            <View style={styles.huddleList}>
              {huddles.map((huddle) => (
                <View key={huddle.id} style={styles.huddleCard}>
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
                      <Text style={styles.huddleName}>{huddle.name}</Text>
                      <Text style={styles.huddleRole}>
                        {huddle.owner_id === user.id ? 'OWNER' : 'MEMBER'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.inviteCodeContainer}>
                    <View style={{ flex: 1 }}>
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
                      <Text style={styles.copyButtonText}>COPY CODE</Text>
                    </Pressable>
                  </View>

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
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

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
              placeholderTextColor="#858D8E"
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
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 57,
    marginBottom: 28,
  },
  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  actionContainer: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: RED,
    borderRadius: 12,
    padding: 18,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  secondaryButton: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 18,
  },
  secondaryButtonText: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  buttonDescription: {
    color: '#D0D5D5',
    fontSize: 11,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  section: {
    marginTop: 32,
    marginBottom: 35,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  refreshText: {
    color: RED,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 25,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  emptyIconText: {
    color: RED,
    fontSize: 25,
    fontWeight: '400',
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '700',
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
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
  },
  huddleList: {
    gap: 12,
  },
  huddleCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 17,
  },
  huddleTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  huddleIcon: {
    width: 42,
    height: 42,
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
  },
  huddleInfo: {
    flex: 1,
  },
  huddleName: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  huddleRole: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  inviteCodeContainer: {
    backgroundColor: '#202829',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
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
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 2,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  copyButton: {
    backgroundColor: RED,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 7,
    marginLeft: 10,
    alignSelf: 'center',
  },
  copyButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  viewHuddleButton: {
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  viewHuddleButtonText: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  authButton: {
    backgroundColor: RED,
    color: '#FFFFFF',
    textAlign: 'center',
    overflow: 'hidden',
    borderRadius: 9,
    padding: 14,
    marginTop: 22,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  authLink: {
    color: RED,
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 20,
    fontFamily: 'Roboto',
  },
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
    padding: 22,
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  modalDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 9,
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
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 12,
    marginTop: 4,
  },
  cancelText: {
    color: '#929B9C',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
});
