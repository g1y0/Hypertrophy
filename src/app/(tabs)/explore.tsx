
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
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
import { useWorkouts, WeightUnit } from '../../context/WorkoutContext';

const RED = '#EF4444';

type Notification = {
  title: string;
  message: string;
  buttonText?: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function SettingsScreen() {
  const {
    weightUnit,
    updateWeightUnit,
    resetWorkoutData,
  } = useWorkouts();

  const { user } = useAuth();
  const router = useRouter();

  const [deletingAccount, setDeletingAccount] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);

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
    onConfirm: () => void,
    secondaryButtonText = 'CANCEL'
  ) => {
    setNotification({
      title,
      message,
      buttonText,
      secondaryButtonText,
      onConfirm,
    });
  };

  const closeNotification = () => {
    setNotification(null);
  };

  const renderUnitOption = (
    unit: WeightUnit,
    title: string,
    description: string
  ) => {
    const selected = weightUnit === unit;

    return (
      <Pressable
        style={styles.option}
        onPress={() => updateWeightUnit(unit)}
      >
        <View style={styles.optionTextContainer}>
          <Text style={styles.optionTitle}>{title}</Text>
          <Text style={styles.optionDescription}>{description}</Text>
        </View>

        <View style={[styles.radio, selected && styles.radioSelected]}>
          {selected && <View style={styles.radioInner} />}
        </View>
      </Pressable>
    );
  };

  const handleLogout = () => {
    showConfirmation(
      'LOG OUT',
      'Are you sure you want to log out of your Hypertrophy account?',
      'LOG OUT',
      async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
          showAlert('LOGOUT FAILED', error.message);
          return;
        }

        router.replace('/(tabs)/huddle');
      }
    );
  };

  const handleDeleteAccount = () => {
    showConfirmation(
      'DELETE ACCOUNT?',
      'This action is permanent. Your account and personal data will be deleted. Any Huddles you own will be transferred to their oldest remaining member.',
      'CONTINUE',
      () => {
        showConfirmation(
          'FINAL CONFIRMATION',
          'Are you absolutely sure you want to permanently delete your Hypertrophy account? This cannot be undone.',
          'DELETE ACCOUNT',
          confirmAccountDeletion,
          'GO BACK'
        );
      }
    );
  };

  const confirmAccountDeletion = async () => {
    if (deletingAccount) return;

    setDeletingAccount(true);

    let accountDeleted = false;
    let localDataCleared = false;

    try {
      // Delete the account and server-side data first.
      const { error } = await supabase.functions.invoke('delete-account');

      if (error) {
        throw error;
      }

      accountDeleted = true;

      // Clear locally stored workout information.
      try {
        await resetWorkoutData();
        localDataCleared = true;
      } catch (storageError) {
        console.error('Failed to clear local workout data:', storageError);
      }

      // The server has already deleted the account.
      // Clear the session locally without another server request.
      await supabase.auth.signOut({ scope: 'local' });

      if (!localDataCleared) {
        showAlert(
          'ACCOUNT DELETED',
          'Your account was deleted, but local workout data could not be cleared. Please clear the app storage before using the app again.',
          'DONE',
          () => router.replace('/(tabs)/huddle')
        );

        return;
      }

      showAlert(
        'ACCOUNT DELETED',
        'Your Hypertrophy account and personal data have been permanently deleted.',
        'DONE',
        () => router.replace('/(tabs)/huddle')
      );
    } catch (error) {
      console.error('Account deletion error:', error);

      if (accountDeleted) {
        // The server deletion succeeded, even if a later step failed.
        await supabase.auth.signOut({ scope: 'local' }).catch(console.error);

        showAlert(
          'ACCOUNT DELETED',
          'Your account was deleted, but an issue occurred while clearing local data. Please clear the app storage before using the app again.',
          'DONE',
          () => router.replace('/(tabs)/huddle')
        );
      } else {
        showAlert(
          'DELETION FAILED',
          error instanceof Error
            ? error.message
            : 'Something went wrong while deleting your account. Please try again.'
        );
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Settings</Text>
          <Text style={styles.subtitle}>Customize your experience.</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PREFERENCES</Text>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.iconContainer}>
                <Ionicons name="barbell-outline" size={19} color={RED} />
              </View>

              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle}>WEIGHT UNIT</Text>
                <Text style={styles.cardSubtitle}>
                  Choose your preferred weight measurement.
                </Text>
              </View>
            </View>

            <View style={styles.options}>
              {renderUnitOption(
                'kg',
                'Kilograms (kg)',
                'Use kilograms for workout weights.'
              )}

              <View style={styles.separator} />

              {renderUnitOption(
                'lbs',
                'Pounds (lbs)',
                'Use pounds for workout weights.'
              )}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>

          <View style={styles.card}>
            <Pressable
              style={({ pressed }) => [
                styles.profileButton,
                pressed && styles.profileButtonPressed,
              ]}
              onPress={() => router.push('/profile')}
            >
              <View style={styles.iconContainer}>
                <Ionicons name="person-outline" size={19} color={RED} />
              </View>

              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle}>MY PROFILE</Text>
                <Text style={styles.cardSubtitle}>
                  Change your name and profile picture.
                </Text>
              </View>

              <Ionicons
                name="chevron-forward"
                size={19}
                color="#929B9C"
              />
            </Pressable>

            <View style={styles.accountDivider} />

            <View style={styles.cardHeader}>
              <View style={styles.iconContainer}>
                <Ionicons name="mail-outline" size={19} color={RED} />
              </View>

              <View style={styles.cardHeading}>
                <Text style={styles.cardTitle}>SIGNED IN AS</Text>
                <Text style={styles.cardSubtitle}>
                  {user?.email ?? 'Not signed in'}
                </Text>
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.logoutButton,
                pressed && styles.logoutButtonPressed,
              ]}
              onPress={handleLogout}
            >
              <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
              <Text style={styles.logoutText}>LOG OUT</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.dangerSectionTitle}>DANGER ZONE</Text>

          <View style={styles.dangerCard}>
            <View style={styles.dangerHeader}>
              <View style={styles.dangerIconContainer}>
                <Ionicons
                  name="trash-outline"
                  size={19}
                  color={RED}
                />
              </View>

              <View style={styles.cardHeading}>
                <Text style={styles.dangerTitle}>DELETE ACCOUNT</Text>
                <Text style={styles.cardSubtitle}>
                  Permanently delete your account and personal data.
                </Text>
              </View>
            </View>

            <Text style={styles.dangerDescription}>
              Your owned Huddles will be preserved and transferred to their
              oldest remaining members. Huddles without other members will
              be deleted. This action cannot be undone.
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.deleteAccountButton,
                pressed && styles.deleteAccountButtonPressed,
                deletingAccount && styles.disabledButton,
              ]}
              onPress={handleDeleteAccount}
              disabled={deletingAccount}
            >
              {deletingAccount ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name="trash-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.deleteAccountText}>
                    DELETE MY ACCOUNT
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
        onClose={closeNotification}
        onConfirm={notification?.onConfirm}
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
    paddingBottom: 35,
  },
  header: {
    paddingTop: 70,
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardHeading: {
    flex: 1,
  },
  cardTitle: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  cardSubtitle: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  profileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 55,
    marginBottom: 15,
  },
  profileButtonPressed: {
    opacity: 0.7,
  },
  accountDivider: {
    height: 1,
    backgroundColor: '#465051',
    marginBottom: 17,
  },
  options: {
    backgroundColor: '#202829',
    borderRadius: 9,
    paddingHorizontal: 13,
  },
  option: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  optionTitle: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  optionDescription: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  radio: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#697475',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: RED,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: RED,
  },
  separator: {
    height: 1,
    backgroundColor: '#354041',
  },
  logoutButton: {
    height: 46,
    backgroundColor: RED,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  logoutButtonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  logoutText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  dangerSectionTitle: {
    color: RED,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  dangerCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#704040',
    borderRadius: 12,
    padding: 17,
  },
  dangerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dangerIconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#432E30',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  dangerTitle: {
    color: '#F08080',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  dangerDescription: {
    color: '#929B9C',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 14,
    marginBottom: 16,
    fontFamily: 'Roboto',
  },
  deleteAccountButton: {
    height: 46,
    backgroundColor: '#A83232',
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  deleteAccountButtonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  disabledButton: {
    opacity: 0.6,
  },
  deleteAccountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  footer: {
    alignItems: 'center',
    marginTop: 30,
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
});
