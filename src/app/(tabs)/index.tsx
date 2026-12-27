
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Modal,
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
const GOLD = '#76501E';
const STREAK_STORAGE_KEY = '@hypertrophy/app_streak';

const getDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const getRecordDateKey = (date: string | Date) => {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return getDateKey(parsed);
};

const formatDuration = (duration: number) => {
  const totalSeconds = Math.max(0, Math.floor(Number(duration) || 0));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }

  return `${minutes}m ${seconds}s`;
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [streak, setStreak] = useState(0);
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const {
    completedDates,
    activeWorkout,
    workoutHistory,
    dayStatuses,
    setDayStatus,
    clearDayStatus,
    weightUnit,
  } = useWorkouts();

  const today = new Date();
  const todayKey = getDateKey(today);

  // Automatic Skip only begins on or after account creation.
  // If the account creation date is unavailable, automatic Skip is disabled.
  const accountCreatedDate = user?.created_at
    ? getDateKey(new Date(user.created_at))
    : null;

  const currentYear = visibleMonth.getFullYear();
  const currentMonth = visibleMonth.getMonth();

  const daysInMonth = new Date(
    currentYear,
    currentMonth + 1,
    0
  ).getDate();

  const firstDay = new Date(
    currentYear,
    currentMonth,
    1
  ).getDay();

  const monthName = visibleMonth.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });

  const selectedWorkout = selectedDate
    ? workoutHistory.find(
        record => getRecordDateKey(record.date) === selectedDate
      )
    : null;

  // This is the manually saved status, not the automatic Skip status.
  const selectedStatus = selectedDate
    ? dayStatuses?.[selectedDate] ?? null
    : null;

  // Completed workouts take priority, followed by manual statuses.
  // Automatic Skip only applies to eligible past dates.
  const selectedDisplayStatus = selectedDate
    ? selectedWorkout || completedDates.includes(selectedDate)
      ? 'workout'
      : selectedStatus ??
        (accountCreatedDate &&
        selectedDate >= accountCreatedDate &&
        selectedDate < todayKey
          ? 'skip'
          : null)
    : null;

  const selectedDateLabel = selectedDate
    ? new Date(`${selectedDate}T12:00:00`).toLocaleDateString(
        'default',
        {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        }
      )
    : '';

  const changeMonth = (amount: number) => {
    setVisibleMonth(previous =>
      new Date(
        previous.getFullYear(),
        previous.getMonth() + amount,
        1
      )
    );
  };

  const goToCurrentMonth = () => {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const displayWeight = (weight: number) => {
    const unit = weightUnit ?? 'kg';
    const value =
      unit === 'lbs' ? weight * 2.2046226218 : weight;

    return `${Number(value.toFixed(1))} ${unit}`;
  };

  const handleTodayStatus = (
    status: 'workout' | 'rest' | 'skip'
  ) => {
    const todayStatus = dayStatuses?.[todayKey] ?? null;

    if (todayStatus === status) {
      clearDayStatus(todayKey);
    } else {
      setDayStatus(todayKey, status);
    }
  };

  // MARK A PAST DATE
  const handleSelectedDateStatus = (
    status: 'workout' | 'rest' | 'skip'
  ) => {
    if (!selectedDate || selectedDate >= todayKey) return;

    if (selectedStatus === status) {
      clearDayStatus(selectedDate);
    } else {
      setDayStatus(selectedDate, status);
    }
  };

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

  useEffect(() => {
    if (!showStreakInfo) return;

    const timeout = setTimeout(() => {
      setShowStreakInfo(false);
    }, 3000);

    return () => clearTimeout(timeout);
  }, [showStreakInfo]);

  useEffect(() => {
    let isMounted = true;

    const updateStreak = async () => {
      try {
        const now = new Date();
        const currentDateKey = getDateKey(now);

        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = getDateKey(yesterday);

        const savedData = await AsyncStorage.getItem(STREAK_STORAGE_KEY);

        let newStreak = 1;
        let lastOpenedDate = '';

        if (savedData) {
          const parsed = JSON.parse(savedData);
          const previousStreak = Number(parsed.streak) || 0;
          lastOpenedDate = parsed.lastOpenedDate;

          if (lastOpenedDate === currentDateKey) {
            newStreak = previousStreak;
          } else if (lastOpenedDate === yesterdayKey) {
            newStreak = previousStreak + 1;
          }
        }

        if (lastOpenedDate !== currentDateKey) {
          await AsyncStorage.setItem(
            STREAK_STORAGE_KEY,
            JSON.stringify({
              lastOpenedDate: currentDateKey,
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

    void updateStreak();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: insets.top + (activeWorkout ? 67 : 0),
          paddingBottom: 25,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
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
                source={{ uri: avatarUrl }}
                style={styles.profileImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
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

        {/* TODAY'S STATUS */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>TODAY'S STATUS</Text>

          <View style={styles.sectionCard}>
            <Text style={styles.cardLabel}>SELECT YOUR DAY</Text>

            <Text style={styles.statusDescription}>
              Choose how today should appear on your workout calendar.
              You can change or clear your selection anytime.
            </Text>

            <View style={styles.statusActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.statusButton,
                  dayStatuses?.[todayKey] === 'workout' &&
                    styles.workoutSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => handleTodayStatus('workout')}
              >
                <Ionicons name="barbell-outline" size={18} color="#FFFFFF" />
                <Text style={styles.statusButtonText}>WORKOUT</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.statusButton,
                  dayStatuses?.[todayKey] === 'rest' && styles.restSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => handleTodayStatus('rest')}
              >
                <Ionicons name="moon-outline" size={18} color="#FFFFFF" />
                <Text style={styles.statusButtonText}>REST</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.statusButton,
                  dayStatuses?.[todayKey] === 'skip' && styles.skipSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => handleTodayStatus('skip')}
              >
                <Ionicons
                  name="remove-circle-outline"
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.statusButtonText}>SKIP</Text>
              </Pressable>
            </View>

            {dayStatuses?.[todayKey] && (
              <>
                <Pressable
                  style={styles.clearStatusButton}
                  onPress={() => clearDayStatus(todayKey)}
                >
                  <Text style={styles.clearStatusText}>
                    CLEAR SELECTION
                  </Text>
                </Pressable>

                <Text style={styles.statusConfirmation}>
                  Today is marked as a{' '}
                  {dayStatuses[todayKey] === 'workout'
                    ? 'workout day'
                    : dayStatuses[todayKey] === 'rest'
                      ? 'rest day'
                      : 'skip day'}.
                </Text>
              </>
            )}
          </View>
        </View>

        {/* WORKOUT CALENDAR */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>WORKOUT CALENDAR</Text>

          <View style={styles.sectionCard}>
            <Text style={styles.cardLabel}>MONTHLY ACTIVITY</Text>

            <View style={styles.monthNavigation}>
              <Pressable
                style={({ pressed }) => [
                  styles.monthArrow,
                  pressed && styles.pressed,
                ]}
                onPress={() => changeMonth(-1)}
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color="#F2F4F4"
                />
              </Pressable>

              <Text style={styles.month}>{monthName}</Text>

              <Pressable
                style={({ pressed }) => [
                  styles.monthArrow,
                  pressed && styles.pressed,
                ]}
                onPress={() => changeMonth(1)}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color="#F2F4F4"
                />
              </Pressable>
            </View>

            {(currentYear !== today.getFullYear() ||
              currentMonth !== today.getMonth()) && (
              <Pressable
                style={styles.currentMonthButton}
                onPress={goToCurrentMonth}
              >
                <Ionicons name="today-outline" size={13} color={RED} />
                <Text style={styles.currentMonthText}>
                  BACK TO CURRENT MONTH
                </Text>
              </Pressable>
            )}

            <View style={styles.calendar}>
              {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
                <View key={day} style={styles.calendarCell}>
                  <Text style={styles.weekday}>{day}</Text>
                </View>
              ))}

              {Array.from({ length: firstDay }).map((_, index) => (
                <View
                  key={`empty-${index}`}
                  style={styles.calendarCell}
                />
              ))}

              {Array.from(
                { length: daysInMonth },
                (_, index) => index + 1
              ).map(day => {
                const key = getDateKey(
                  new Date(currentYear, currentMonth, day)
                );

                const isWorkout = completedDates.includes(key);
                const isToday = key === todayKey;

                // Workout takes priority, followed by manual status.
                // Automatic Skip applies only after account creation
                // and strictly before today.
                const status = isWorkout
                  ? 'workout'
                  : dayStatuses?.[key] ??
                    (accountCreatedDate &&
                    key >= accountCreatedDate &&
                    key < todayKey
                      ? 'skip'
                      : null);

                return (
                  <View key={key} style={styles.calendarCell}>
                    <Pressable
                      onPress={() => setSelectedDate(key)}
                      style={({ pressed }) => [
                        styles.day,

                        status === 'workout' && styles.workoutDay,
                        status === 'rest' && styles.restDay,
                        status === 'skip' && styles.skipDay,

                        isToday && styles.today,
                        pressed && styles.dayPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          status === 'workout' && styles.workoutDayText,
                        ]}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            {/* CALENDAR LEGEND */}
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View
                  style={[styles.legendDot, { backgroundColor: RED }]}
                />
                <Text style={styles.legendText}>Workout</Text>
              </View>

              <View style={styles.legendItem}>
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: '#444444' },
                  ]}
                />
                <Text style={styles.legendText}>Rest day</Text>
              </View>

              <View style={styles.legendItem}>
                <View
                  style={[styles.legendDot, { backgroundColor: GOLD }]}
                />
                <Text style={styles.legendText}>Skip day</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={styles.todayLegendDot} />
                <Text style={styles.legendText}>Today</Text>
              </View>
            </View>

            <Text style={styles.calendarHint}>
              Past dates from your account creation date without a recorded
              workout or status are automatically marked as Skip. Earlier
              dates remain unmarked. Tap a date to view its activity.
            </Text>
          </View>
        </View>

        <View style={{ height: 25 }} />
      </ScrollView>

      {/* CALENDAR DATE DETAILS */}
      <Modal
        visible={selectedDate !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDate(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.detailsModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalEyebrow}>
                  CALENDAR ACTIVITY
                </Text>
                <Text style={styles.modalTitle}>
                  {selectedDateLabel}
                </Text>
              </View>

              <Pressable
                style={styles.closeButton}
                onPress={() => setSelectedDate(null)}
              >
                <Ionicons name="close" size={22} color="#F2F4F4" />
              </Pressable>
            </View>

            {selectedWorkout ? (
              <ScrollView
                style={styles.detailsScroll}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.workoutSummary}>
                  <View style={styles.summaryIcon}>
                    <Ionicons
                      name="barbell-outline"
                      size={22}
                      color={RED}
                    />
                  </View>

                  <View style={styles.summaryText}>
                    <Text style={styles.summaryLabel}>
                      COMPLETED WORKOUT
                    </Text>
                    <Text style={styles.summaryTitle}>
                      {selectedWorkout.routineName}
                    </Text>
                  </View>
                </View>

                <View style={styles.durationRow}>
                  <Ionicons
                    name="time-outline"
                    size={16}
                    color="#929B9C"
                  />
                  <Text style={styles.durationText}>
                    Duration: {formatDuration(selectedWorkout.duration)}
                  </Text>
                </View>

                <Text style={styles.detailsSectionTitle}>EXERCISES</Text>

                {selectedWorkout.exercises.map((exercise, index) => (
                  <View key={exercise.id} style={styles.exerciseDetail}>
                    <Text style={styles.exerciseDetailName}>
                      {index + 1}. {exercise.name}
                    </Text>

                    {exercise.sets.map((set, setIndex) => (
                      <View key={set.id} style={styles.setDetailRow}>
                        <Text style={styles.setDetailLabel}>
                          Set {setIndex + 1}
                        </Text>

                        <Text style={styles.setDetailValue}>
                          {displayWeight(set.weight)} × {set.reps} reps
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </ScrollView>
            ) : selectedDisplayStatus ? (
              <View style={styles.emptyActivity}>
                <Ionicons
                  name={
                    selectedDisplayStatus === 'workout'
                      ? 'barbell-outline'
                      : selectedDisplayStatus === 'rest'
                        ? 'moon-outline'
                        : 'remove-circle-outline'
                  }
                  size={30}
                  color="#929B9C"
                />

                <Text style={styles.emptyActivityTitle}>
                  {selectedDisplayStatus === 'workout'
                    ? 'Workout Day'
                    : selectedDisplayStatus === 'rest'
                      ? 'Rest Day'
                      : 'Skip Day'}
                </Text>

                <Text style={styles.emptyActivityText}>
                  {selectedDisplayStatus === 'skip' && !selectedStatus
                    ? 'No workout or day status was recorded. This date was automatically marked as a skip day.'
                    : selectedDisplayStatus === 'workout' &&
                        !selectedWorkout
                      ? 'A completed workout is recorded for this date.'
                      : `This date was marked as a ${
                          selectedDisplayStatus === 'workout'
                            ? 'workout day'
                            : selectedDisplayStatus === 'rest'
                              ? 'rest day'
                              : 'skip day'
                        }.`}
                </Text>
              </View>
            ) : (
              <View style={styles.emptyActivity}>
                <Ionicons
                  name="calendar-outline"
                  size={30}
                  color="#929B9C"
                />

                <Text style={styles.emptyActivityTitle}>No Activity</Text>

                <Text style={styles.emptyActivityText}>
                  There is no recorded workout or day status for this date.
                </Text>
              </View>
            )}

            {/* PAST DATE STATUS OPTIONS */}
            {selectedDate && selectedDate < todayKey && (
              <View style={styles.pastDateStatus}>
                <Text style={styles.pastDateStatusTitle}>
                  MARK THIS DAY
                </Text>

                <View style={styles.statusActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.statusButton,
                      selectedStatus === 'workout' &&
                        styles.workoutSelected,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      handleSelectedDateStatus('workout')
                    }
                  >
                    <Ionicons
                      name="barbell-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.statusButtonText}>
                      WORKOUT
                    </Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.statusButton,
                      selectedStatus === 'rest' &&
                        styles.restSelected,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      handleSelectedDateStatus('rest')
                    }
                  >
                    <Ionicons
                      name="moon-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.statusButtonText}>
                      REST
                    </Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.statusButton,
                      selectedStatus === 'skip' &&
                        styles.skipSelected,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      handleSelectedDateStatus('skip')
                    }
                  >
                    <Ionicons
                      name="remove-circle-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.statusButtonText}>
                      SKIP
                    </Text>
                  </Pressable>
                </View>

                {selectedStatus && (
                  <Pressable
                    style={styles.clearStatusButton}
                    onPress={() => clearDayStatus(selectedDate)}
                  >
                    <Text style={styles.clearStatusText}>
                      CLEAR SELECTION
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.modalDoneButton,
                pressed && styles.pressed,
              ]}
              onPress={() => setSelectedDate(null)}
            >
              <Text style={styles.modalDoneText}>CLOSE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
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

  statusDescription: {
    color: '#929B9C',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
    fontFamily: 'Roboto',
  },
  statusActions: {
    flexDirection: 'row',
    gap: 8,
  },
  statusButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  statusButtonText: {
    color: '#B7C0C0',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  workoutSelected: {
    backgroundColor: RED,
    borderColor: RED,
  },
  restSelected: {
    backgroundColor: '#444444',
    borderColor: '#777777',
  },
  skipSelected: {
    backgroundColor: GOLD,
    borderColor: '#B7791F',
  },
  clearStatusButton: {
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    marginTop: 5,
  },
  clearStatusText: {
    color: RED,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  statusConfirmation: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 2,
    fontFamily: 'Roboto',
  },

  monthNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthArrow: {
    width: 34,
    height: 34,
    borderRadius: 5,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: {
    color: '#AAB2B2',
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  currentMonthButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginBottom: 8,
  },
  currentMonthText: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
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
    backgroundColor: '#444444',
  },
  skipDay: {
    backgroundColor: GOLD,
  },
  today: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  dayPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.92 }],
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
  todayLegendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  legendText: {
    color: '#AAAAAA',
    fontSize: 11,
    fontFamily: 'Roboto',
  },
  calendarHint: {
    color: '#777F80',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 15,
    lineHeight: 15,
    fontFamily: 'Roboto',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  detailsModal: {
    width: '100%',
    maxHeight: '82%',
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 7,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  modalTitleContainer: {
    flex: 1,
    paddingRight: 10,
  },
  modalEyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    marginBottom: 6,
    fontFamily: 'Roboto',
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 5,
    backgroundColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsScroll: {
    flexGrow: 0,
  },
  workoutSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#202829',
    borderRadius: 5,
    padding: 13,
  },
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: 5,
    backgroundColor: '#352729',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryText: {
    flex: 1,
  },
  summaryLabel: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    marginBottom: 5,
    fontFamily: 'Roboto',
  },
  summaryTitle: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 13,
    marginBottom: 20,
  },
  durationText: {
    color: '#B7C0C0',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  detailsSectionTitle: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1.3,
    marginBottom: 10,
    fontFamily: 'Roboto',
  },
  exerciseDetail: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#394344',
    borderRadius: 5,
    padding: 12,
    marginBottom: 9,
  },
  exerciseDetailName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 10,
    fontFamily: 'Roboto',
  },
  setDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: '#303839',
  },
  setDetailLabel: {
    color: '#929B9C',
    fontSize: 11,
    fontFamily: 'Roboto',
  },
  setDetailValue: {
    color: '#DCE0E0',
    fontSize: 11,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 25,
  },
  emptyActivityTitle: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  emptyActivityText: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 6,
    fontFamily: 'Roboto',
  },

  // PAST DATE STATUS OPTIONS
  pastDateStatus: {
    marginTop: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  pastDateStatusTitle: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.3,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },

  modalDoneButton: {
    backgroundColor: RED,
    borderRadius: 5,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  modalDoneText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
