
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useWorkouts } from '../../context/WorkoutContext';

const RED = '#EF4444';
const STREAK_STORAGE_KEY = '@hypertrophy/app_streak';

const getDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [streak, setStreak] = useState(0);
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const { completedDates, activeWorkout } = useWorkouts();

  // Refresh profile picture whenever Home becomes active.
  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadProfilePicture() {
        if (!user) {
          setAvatarUrl(null);
          return;
        }

        try {
          const { data, error } = await supabase
            .from('profiles')
            .select('avatar_path')
            .eq('id', user.id)
            .single();

          if (error) throw error;

          if (!isActive) return;

          if (!data.avatar_path) {
            setAvatarUrl(null);
            return;
          }

          const { data: imageData, error: imageError } =
            await supabase.storage
              .from('profile-photos')
              .createSignedUrl(data.avatar_path, 3600);

          if (imageError) throw imageError;

          if (isActive) {
            setAvatarUrl(imageData.signedUrl);
          }
        } catch (error) {
          console.error('Home profile picture loading failed:', error);
        }
      }

      void loadProfilePicture();

      return () => {
        isActive = false;
      };
    }, [user?.id])
  );

  // Automatically hide the streak explanation after 3 seconds.
  useEffect(() => {
    if (!showStreakInfo) return;

    const timeout = setTimeout(() => {
      setShowStreakInfo(false);
    }, 3000);

    return () => clearTimeout(timeout);
  }, [showStreakInfo]);

  // Update daily app-opening streak.
  useEffect(() => {
    let isMounted = true;

    const updateStreak = async () => {
      try {
        const today = new Date();
        const todayKey = getDateKey(today);

        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = getDateKey(yesterday);

        const savedData = await AsyncStorage.getItem(STREAK_STORAGE_KEY);

        let newStreak = 1;
        let lastOpenedDate = '';

        if (savedData) {
          const parsed = JSON.parse(savedData);
          const previousStreak = Number(parsed.streak) || 0;
          lastOpenedDate = parsed.lastOpenedDate;

          if (lastOpenedDate === todayKey) {
            newStreak = previousStreak;
          } else if (lastOpenedDate === yesterdayKey) {
            newStreak = previousStreak + 1;
          }
        }

        if (lastOpenedDate !== todayKey) {
          await AsyncStorage.setItem(
            STREAK_STORAGE_KEY,
            JSON.stringify({
              lastOpenedDate: todayKey,
              streak: newStreak,
            })
          );
        }

        if (isMounted) {
          setStreak(newStreak);
        }
      } catch (error) {
        console.log('Unable to update app streak:', error);
      }
    };

    updateStreak();

    return () => {
      isMounted = false;
    };
  }, []);

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1);

  const dateKey = (day: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const monthName = today.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top + (activeWorkout ? 67 : 0),
        paddingBottom: 25,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Pressable
          style={({ pressed }) => [
            styles.profileButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/profile')}
        >
          {avatarUrl ? (
            <Image
              key={avatarUrl}
              source={{ uri: avatarUrl, cache: 'reload' }}
              style={styles.profileImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons
              name="person-circle-outline"
              size={38}
              color="#F2F4F4"
            />
          )}
        </Pressable>

        <View style={styles.streakGroup}>
          <Pressable
            style={({ pressed }) => [
              styles.streakContainer,
              pressed && styles.pressed,
            ]}
            onPress={() => setShowStreakInfo(!showStreakInfo)}
          >
            <Ionicons name="flame" size={21} color={RED} />
            <Text style={styles.streakNumber}>{streak}</Text>
          </Pressable>

          {showStreakInfo && (
            <View style={styles.streakTooltip}>
              <Text style={styles.streakTooltipTitle}>
                DAILY STREAK
              </Text>
              <Text style={styles.streakTooltipText}>
                Consecutive days you've opened Hypertrophy. Open the app
                daily to keep your streak!
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* DASHBOARD */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>DASHBOARD</Text>

        <View style={styles.sectionCard}>
          <Text style={styles.cardLabel}>QUICK ACTIONS</Text>

          <Pressable
            style={({ pressed }) => [
              styles.primaryAction,
              pressed && styles.pressed,
            ]}
            onPress={() => router.push('/start-training')}
          >
            <Text style={styles.actionTitle}>Start Training</Text>
            <Text style={styles.actionDescription}>
              Choose a workout routine
            </Text>
          </Pressable>

          <View style={styles.secondaryActions}>
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/create-routine')}
            >
              <Text style={styles.actionTitle}>Create Routine</Text>
              <Text style={styles.actionDescription}>
                Build a new routine
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/timer')}
            >
              <Text style={styles.actionTitle}>Rest Timer</Text>
              <Text style={styles.actionDescription}>
                Manage rest periods
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* WORKOUT CALENDAR */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>WORKOUT CALENDAR</Text>

        <View style={styles.sectionCard}>
          <Text style={styles.cardLabel}>MONTHLY ACTIVITY</Text>
          <Text style={styles.month}>{monthName}</Text>

          <View style={styles.calendar}>
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
              <View key={day} style={styles.calendarCell}>
                <Text style={styles.weekday}>{day}</Text>
              </View>
            ))}

            {Array.from({ length: firstDay.getDay() }).map((_, index) => (
              <View key={`empty-${index}`} style={styles.calendarCell} />
            ))}

            {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(day => {
              const key = dateKey(day);
              const isWorkout = completedDates.includes(key);
              const isPast =
                new Date(year, month, day) <
                new Date(year, month, today.getDate());
              const isToday = day === today.getDate();

              return (
                <View key={day} style={styles.calendarCell}>
                  <View
                    style={[
                      styles.day,
                      isWorkout && styles.workoutDay,
                      isPast && !isWorkout && styles.restDay,
                      isToday && styles.today,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        isWorkout && styles.workoutDayText,
                      ]}
                    >
                      {day}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: RED }]} />
              <Text style={styles.legendText}>Workout</Text>
            </View>

            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#444444' }]} />
              <Text style={styles.legendText}>Rest day</Text>
            </View>

            <View style={styles.legendItem}>
              <View
                style={[
                  styles.legendDot,
                  { borderWidth: 1, borderColor: '#FFFFFF' },
                ]}
              />
              <Text style={styles.legendText}>Today</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={{ height: 25 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },

  header: {
    paddingHorizontal: 22,
    paddingTop: 15,
    paddingBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    zIndex: 20,
    elevation: 20,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  streakGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 30,
    elevation: 30,
  },
  streakContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakNumber: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  streakTooltip: {
    position: 'absolute',
    top: 42,
    left: 0,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 12,
    width: 190,
    zIndex: 100,
    elevation: 10,
  },
  streakTooltipTitle: {
    color: RED,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    marginBottom: 5,
    fontFamily: 'Roboto',
  },
  streakTooltipText: {
    color: '#B7C0C0',
    fontSize: 11,
    lineHeight: 16,
    fontFamily: 'Roboto',
  },

  section: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 14,
    fontFamily: 'Roboto',
  },
  sectionCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
    borderRadius: 5,
  },
  cardLabel: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 14,
    fontFamily: 'Roboto',
  },

  primaryAction: {
    backgroundColor: RED,
    padding: 18,
    borderRadius: 5,
    minHeight: 105,
    justifyContent: 'center',
  },
  actionTitle: {
    color: '#F4F6F6',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  actionDescription: {
    color: '#D4D8D8',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 13,
    borderRadius: 5,
    minHeight: 85,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },

  month: {
    color: '#AAB2B2',
    fontSize: 14,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 5,
  },
  weekday: {
    color: '#777777',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  day: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  workoutDay: {
    backgroundColor: RED,
  },
  workoutDayText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  restDay: {
    backgroundColor: '#292929',
  },
  today: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    marginTop: 18,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: '#AAAAAA',
    fontSize: 11,
    fontFamily: 'Roboto',
  },
});
