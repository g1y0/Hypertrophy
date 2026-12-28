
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

type DayStatus = 'workout' | 'rest' | 'skip';

const getDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const getRecordDateKey = (date: string | Date) => {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }

  const parsed = new Date(date);

  return Number.isNaN(parsed.getTime()) ? '' : getDateKey(parsed);
};

const formatDuration = (duration: number) => {
  const total = Math.max(0, Math.floor(Number(duration) || 0));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;

  if (minutes >= 60) {
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  }

  return `${minutes}m ${seconds}s`;
};

const formatDateLabel = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('default', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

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

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();

  const monthName = visibleMonth.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });

  const selectedWorkout = selectedDate
    ? workoutHistory.find(
        record => getRecordDateKey(record.date) === selectedDate
      )
    : null;

  const selectedStatus = selectedDate
    ? dayStatuses?.[selectedDate] ?? null
    : null;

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
    ? formatDateLabel(selectedDate)
    : '';

  const todayStatus = dayStatuses?.[todayKey] ?? null;

  const displayWeight = (weight: number) => {
    const unit = weightUnit ?? 'kg';
    const value = unit === 'lbs' ? weight * 2.2046226218 : weight;
    return `${Number(value.toFixed(1))} ${unit}`;
  };

  const changeMonth = (amount: number) => {
    setVisibleMonth(previous =>
      new Date(previous.getFullYear(), previous.getMonth() + amount, 1)
    );
  };

  const goToCurrentMonth = () => {
    const now = new Date();
    setVisibleMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const handleTodayStatus = (status: DayStatus) => {
    if (todayStatus === status) {
      clearDayStatus(todayKey);
    } else {
      setDayStatus(todayKey, status);
    }
  };

  const handleSelectedDateStatus = (status: DayStatus) => {
    if (!selectedDate || selectedDate >= todayKey) return;

    if (selectedStatus === status) {
      clearDayStatus(selectedDate);
    } else {
      setDayStatus(selectedDate, status);
    }
  };

  // Refresh the profile image whenever Home is focused.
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

  // Automatically hide the streak explanation.
  useEffect(() => {
    if (!showStreakInfo) return;

    const timeout = setTimeout(() => {
      setShowStreakInfo(false);
    }, 3000);

    return () => clearTimeout(timeout);
  }, [showStreakInfo]);

  // Daily app-opening streak.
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
          lastOpenedDate = parsed.lastOpenedDate ?? '';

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

        if (isMounted) setStreak(newStreak);
      } catch (error) {
        console.log('Unable to update app streak:', error);
      }
    };

    void updateStreak();

    return () => {
      isMounted = false;
    };
  }, []);

  const renderStatusButton = (
    status: DayStatus,
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    selected: boolean,
    onPress: () => void
  ) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
  styles.statusButton,
  selected &&
    (status === 'workout'
      ? styles.workoutSelected
      : status === 'rest'
        ? styles.restSelected
        : styles.skipSelected),
  pressed && styles.pressed,
]}
    >
      <Ionicons name={icon} size={17} color="#F2F4F4" />
      <Text style={[styles.statusButtonText, selected && styles.selectedStatusText]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{
          paddingTop: insets.top + (activeWorkout ? 67 : 0),
          paddingBottom: insets.bottom + 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* TOP BAR */}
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
                size={39}
                color="#F2F4F4"
              />
            )}
          </Pressable>

          <View style={styles.brand}>
            <Text style={styles.brandName}>HYPERTROPHY</Text>
            <Text style={styles.brandSubtitle}>WORKOUT TRACKER</Text>
          </View>

          <View style={styles.streakWrapper}>
            <Pressable
              style={({ pressed }) => [
                styles.streakPill,
                pressed && styles.pressed,
              ]}
              onPress={() => setShowStreakInfo(value => !value)}
            >
              <Ionicons name="flame" size={17} color={RED} />
              <Text style={styles.streakNumber}>{streak}</Text>
              <Ionicons
                name="chevron-down"
                size={12}
                color="#929B9C"
              />
            </Pressable>

            {showStreakInfo && (
              <View style={styles.streakTooltip}>
                <Text style={styles.streakTooltipTitle}>DAILY STREAK</Text>
                <Text style={styles.streakTooltipText}>
                  Consecutive days you've opened Hypertrophy. Open the app
                  daily to keep your streak.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* MAIN ACTION */}
        <View style={styles.mainSection}>

          <Pressable
            style={({ pressed }) => [
              styles.startCard,
              pressed && styles.startCardPressed,
            ]}
            onPress={() => router.push('/start-training')}
          >
            <View style={styles.startCardContent}>
              <View style={styles.startIcon}>
                <Ionicons name="barbell-outline" size={23} color="#FFFFFF" />
              </View>

              <View style={styles.startText}>
                <Text style={styles.startTitle}>Start Training</Text>
                <Text style={styles.startDescription}>
                  Choose a routine and begin your session.
                </Text>
              </View>
            </View>

            <View style={styles.startArrow}>
              <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
            </View>
          </Pressable>

          <View style={styles.quickActions}>
            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/create-routine')}
            >
              <Ionicons name="add-circle-outline" size={20} color={RED} />
              <View style={styles.quickActionText}>
                <Text style={styles.quickActionTitle}>Create Routine</Text>
                <Text style={styles.quickActionSubtitle}>Build a plan</Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color="#687273" />
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.quickAction,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/timer')}
            >
              <Ionicons name="timer-outline" size={20} color={RED} />
              <View style={styles.quickActionText}>
                <Text style={styles.quickActionTitle}>Rest Timer</Text>
                <Text style={styles.quickActionSubtitle}>Manage breaks</Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color="#687273" />
            </Pressable>
          </View>
        </View>

        {/* TODAY */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>TODAY</Text>
              <Text style={styles.sectionSubtitle}>
                {today.toLocaleDateString('default', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
            </View>

            {todayStatus && (
              <Pressable
                onPress={() => clearDayStatus(todayKey)}
                style={styles.clearTodayButton}
              >
                <Text style={styles.clearTodayText}>CLEAR</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.todayCard}>
            <Text style={styles.cardEyebrow}>HOW DOES TODAY LOOK?</Text>

            <View style={styles.statusActions}>
              {renderStatusButton(
                'workout',
                'WORKOUT',
                'barbell-outline',
                todayStatus === 'workout',
                () => handleTodayStatus('workout')
              )}

              {renderStatusButton(
                'rest',
                'REST',
                'moon-outline',
                todayStatus === 'rest',
                () => handleTodayStatus('rest')
              )}

              {renderStatusButton(
                'skip',
                'SKIP',
                'remove-circle-outline',
                todayStatus === 'skip',
                () => handleTodayStatus('skip')
              )}
            </View>

            <Text style={styles.todayHint}>
              {todayStatus
                ? `Today is marked as ${todayStatus === 'workout' ? 'a workout day' : todayStatus === 'rest' ? 'a rest day' : 'a skip day'}.`
                : 'Choose a status to update your calendar.'}
            </Text>
          </View>
        </View>

        {/* CALENDAR */}
        <View style={styles.section}>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>ACTIVITY</Text>
              <Text style={styles.sectionSubtitle}>Your workout calendar</Text>
            </View>
          </View>

          <View style={styles.calendarCard}>
            <View style={styles.monthNavigation}>
              <Pressable
                style={({ pressed }) => [
                  styles.monthArrow,
                  pressed && styles.pressed,
                ]}
                onPress={() => changeMonth(-1)}
              >
                <Ionicons name="chevron-back" size={19} color="#DCE0E0" />
              </Pressable>

              <Text style={styles.month}>{monthName}</Text>

              <Pressable
                style={({ pressed }) => [
                  styles.monthArrow,
                  pressed && styles.pressed,
                ]}
                onPress={() => changeMonth(1)}
              >
                <Ionicons name="chevron-forward" size={19} color="#DCE0E0" />
              </Pressable>
            </View>

            <View style={styles.calendar}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
                <View key={`${day}-${index}`} style={styles.calendarCell}>
                  <Text style={styles.weekday}>{day}</Text>
                </View>
              ))}

              {Array.from({ length: firstDay }).map((_, index) => (
                <View key={`empty-${index}`} style={styles.calendarCell} />
              ))}

              {Array.from({ length: daysInMonth }, (_, index) => index + 1).map(
                day => {
                  const key = getDateKey(
                    new Date(currentYear, currentMonth, day)
                  );

                  const isWorkout = completedDates.includes(key);
                  const isToday = key === todayKey;

                  const status = isWorkout
                    ? 'workout'
                    : dayStatuses?.[key] ??
                      (accountCreatedDate &&
                      key >= accountCreatedDate &&
                      key < todayKey
                        ? 'skip'
                        : null);

                  const isSelected = selectedDate === key;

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
                          isSelected && styles.selectedDay,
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
                }
              )}
            </View>

            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: RED }]} />
                <Text style={styles.legendText}>Workout</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#444B4C' }]} />
                <Text style={styles.legendText}>Rest</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: GOLD }]} />
                <Text style={styles.legendText}>Skip</Text>
              </View>

              <View style={styles.legendItem}>
                <View style={styles.todayLegendDot} />
                <Text style={styles.legendText}>Today</Text>
              </View>
            </View>

            <Text style={styles.calendarHint}>
              Tap a date to view its activity or update its status.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* DATE DETAILS */}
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
                <Text style={styles.modalEyebrow}>CALENDAR ACTIVITY</Text>
                <Text style={styles.modalTitle}>{selectedDateLabel}</Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => setSelectedDate(null)}
              >
                <Ionicons name="close" size={21} color="#F2F4F4" />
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
                      size={21}
                      color={RED}
                    />
                  </View>

                  <View style={styles.summaryText}>
                    <Text style={styles.summaryLabel}>COMPLETED WORKOUT</Text>
                    <Text style={styles.summaryTitle}>
                      {selectedWorkout.routineName}
                    </Text>
                  </View>
                </View>

                <View style={styles.durationRow}>
                  <Ionicons
                    name="time-outline"
                    size={15}
                    color="#929B9C"
                  />
                  <Text style={styles.durationText}>
                    {formatDuration(selectedWorkout.duration)}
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
                          {set.isBodyweight
                            ? 'BW'
                            : displayWeight(set.weight)}{' '}
                          × {set.reps} reps
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </ScrollView>
            ) : selectedDisplayStatus ? (
              <View style={styles.emptyActivity}>
                <View style={styles.emptyActivityIcon}>
                  <Ionicons
                    name={
                      selectedDisplayStatus === 'workout'
                        ? 'barbell-outline'
                        : selectedDisplayStatus === 'rest'
                          ? 'moon-outline'
                          : 'remove-circle-outline'
                    }
                    size={25}
                    color={
                      selectedDisplayStatus === 'workout'
                        ? RED
                        : '#929B9C'
                    }
                  />
                </View>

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
                <View style={styles.emptyActivityIcon}>
                  <Ionicons
                    name="calendar-outline"
                    size={25}
                    color="#929B9C"
                  />
                </View>

                <Text style={styles.emptyActivityTitle}>No Activity</Text>
                <Text style={styles.emptyActivityText}>
                  There is no recorded workout or day status for this date.
                </Text>
              </View>
            )}

            {selectedDate && selectedDate < todayKey && (
              <View style={styles.pastDateStatus}>
                <Text style={styles.pastDateStatusTitle}>UPDATE THIS DAY</Text>

                <View style={styles.statusActions}>
                  {renderStatusButton(
                    'workout',
                    'WORKOUT',
                    'barbell-outline',
                    selectedStatus === 'workout',
                    () => handleSelectedDateStatus('workout')
                  )}

                  {renderStatusButton(
                    'rest',
                    'REST',
                    'moon-outline',
                    selectedStatus === 'rest',
                    () => handleSelectedDateStatus('rest')
                  )}

                  {renderStatusButton(
                    'skip',
                    'SKIP',
                    'remove-circle-outline',
                    selectedStatus === 'skip',
                    () => handleSelectedDateStatus('skip')
                  )}
                </View>

                {selectedStatus && (
                  <Pressable
                    style={styles.clearStatusButton}
                    onPress={() => clearDayStatus(selectedDate)}
                  >
                    <Text style={styles.clearStatusText}>CLEAR SELECTION</Text>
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

  // Header
  header: {
    minHeight: 66,
    paddingHorizontal: 21,
    paddingTop: 9,
    paddingBottom: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 20,
    elevation: 20,
  },
  profileButton: {
    width: 39,
    height: 39,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileImage: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  brand: {
    flex: 1,
    gap: 2,
  },
  brandName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  brandSubtitle: {
    color: '#778182',
    fontSize: 8,
    letterSpacing: 1.8,
    fontFamily: 'Roboto',
  },
  streakWrapper: {
    zIndex: 30,
    elevation: 30,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#3B4647',
  },
  streakNumber: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  streakTooltip: {
    position: 'absolute',
    top: 43,
    right: 0,
    width: 195,
    padding: 12,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 6,
    zIndex: 100,
    elevation: 10,
  },
  streakTooltipTitle: {
    color: RED,
    fontSize: 9,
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

  // Main action
  mainSection: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 29,
  },
  intro: {
    marginBottom: 19,
  },
  eyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.8,
    marginBottom: 8,
    fontFamily: 'Roboto',
  },
  heading: {
    color: '#F2F4F4',
    fontSize: 25,
    fontWeight: 'bold',
    letterSpacing: -0.6,
    fontFamily: 'Roboto',
  },
  introDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  startCard: {
    minHeight: 116,
    paddingHorizontal: 18,
    paddingVertical: 19,
    backgroundColor: RED,
    borderRadius: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  startCardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  startCardContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  startIcon: {
    width: 43,
    height: 43,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startText: {
    flex: 1,
  },
  startTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  startDescription: {
    color: '#FFE4E4',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
    maxWidth: 205,
    fontFamily: 'Roboto',
  },
  startArrow: {
    width: 34,
    height: 34,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  quickAction: {
    flex: 1,
    minHeight: 66,
    paddingHorizontal: 11,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#3B4647',
    borderRadius: 6,
  },
  quickActionText: {
    flex: 1,
  },
  quickActionTitle: {
    color: '#E9EEEE',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  quickActionSubtitle: {
    color: '#858F90',
    fontSize: 9,
    marginTop: 4,
    fontFamily: 'Roboto',
  },

  // Sections
  section: {
    marginHorizontal: 20,
    marginBottom: 28,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#E6EAEA',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1.7,
    fontFamily: 'Roboto',
  },
  sectionSubtitle: {
    color: '#7F898A',
    fontSize: 10,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  cardEyebrow: {
    color: '#899394',
    fontSize: 9,
    letterSpacing: 1.2,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },

  // Today's status
  todayCard: {
    padding: 16,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#3B4647',
    borderRadius: 6,
  },
  statusActions: {
    flexDirection: 'row',
    gap: 8,
  },
  statusButton: {
    flex: 1,
    minHeight: 47,
    paddingHorizontal: 3,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
  },
  statusButtonText: {
    color: '#AAB3B3',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.4,
    fontFamily: 'Roboto',
  },
  selectedStatusText: {
    color: '#FFFFFF',
  },
  workoutSelected: {
    backgroundColor: RED,
    borderColor: RED,
  },
  restSelected: {
    backgroundColor: '#444B4C',
    borderColor: '#737D7E',
  },
  skipSelected: {
    backgroundColor: GOLD,
    borderColor: '#A97832',
  },
  todayHint: {
    color: '#778182',
    fontSize: 10,
    marginTop: 12,
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
  clearTodayButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  clearTodayText: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  calendarCard: {
    padding: 16,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#3B4647',
    borderRadius: 6,
  },
  monthNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  monthArrow: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
  },
  month: {
    color: '#E9EEEE',
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  calendar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  weekday: {
    color: '#707B7C',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  day: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    color: '#E3E8E8',
    fontSize: 11,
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
    backgroundColor: '#444B4C',
  },
  skipDay: {
    backgroundColor: GOLD,
  },
  today: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  selectedDay: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  dayPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.9 }],
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    marginTop: 17,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#3B4647',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  todayLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  legendText: {
    color: '#929B9C',
    fontSize: 10,
    fontFamily: 'Roboto',
  },
  calendarHint: {
    color: '#737E7F',
    fontSize: 9,
    lineHeight: 14,
    textAlign: 'center',
    marginTop: 14,
    fontFamily: 'Roboto',
  },

  // General press feedback
  pressed: {
    opacity: 0.72,
    transform: [{ scale: 0.97 }],
  },

  // Date modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  detailsModal: {
    width: '100%',
    maxHeight: '84%',
    padding: 18,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 7,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalTitleContainer: {
    flex: 1,
    paddingRight: 12,
  },
  modalEyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.4,
    marginBottom: 6,
    fontFamily: 'Roboto',
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  closeButton: {
    width: 31,
    height: 31,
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
    gap: 11,
    padding: 12,
    backgroundColor: '#202829',
    borderRadius: 5,
  },
  summaryIcon: {
    width: 39,
    height: 39,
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
    fontSize: 8,
    letterSpacing: 1,
    marginBottom: 5,
    fontFamily: 'Roboto',
  },
  summaryTitle: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 12,
    marginBottom: 18,
  },
  durationText: {
    color: '#B7C0C0',
    fontSize: 11,
    fontFamily: 'Roboto',
  },
  detailsSectionTitle: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1.2,
    marginBottom: 9,
    fontFamily: 'Roboto',
  },
  exerciseDetail: {
    padding: 11,
    marginBottom: 8,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#394344',
    borderRadius: 5,
  },
  exerciseDetailName: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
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
    fontSize: 10,
    fontFamily: 'Roboto',
  },
  setDetailValue: {
    color: '#DCE0E0',
    fontSize: 10,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 23,
  },
  emptyActivityIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActivityTitle: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 11,
    fontFamily: 'Roboto',
  },
  emptyActivityText: {
    color: '#929B9C',
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  pastDateStatus: {
    marginTop: 17,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  pastDateStatusTitle: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    marginBottom: 11,
    fontFamily: 'Roboto',
  },
  clearStatusButton: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  clearStatusText: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  modalDoneButton: {
    minHeight: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    backgroundColor: RED,
    borderRadius: 5,
  },
  modalDoneText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
