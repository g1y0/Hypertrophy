
import { useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../../context/WorkoutContext';

const RED = '#EF4444';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    completedDates,
    workoutHistory,
    activeWorkout,
  } = useWorkouts();

  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const dateKey = (day: number) =>
    `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const monthName = today.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const getWorkoutStats = (workout: typeof workoutHistory[number]) => {
    const completedExercises = workout.exercises.filter(exercise =>
      exercise.sets.some(set => set.completed)
    );

    const completedSets = workout.exercises.flatMap(exercise =>
      exercise.sets.filter(set => set.completed)
    );

    const totalVolume = completedSets.reduce(
      (total, set) => total + set.weight * set.reps,
      0
    );

    return {
      exercises: completedExercises.length,
      sets: completedSets.length,
      volume: totalVolume,
    };
  };

  const formatVolume = (volume: number) =>
    volume.toLocaleString(undefined, {
      maximumFractionDigits: 1,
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
        <View>
          <Text style={styles.logo}>HYPERTROPHY</Text>
          <Text style={styles.subtitle}>WORKOUT TRACKER</Text>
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

            {Array.from({ length: firstDay }).map((_, index) => (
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

      {/* RECENT WORKOUTS */}
      <View style={styles.section}>
        <View style={styles.historyHeader}>
          <Text style={styles.sectionTitle}>RECENT WORKOUTS</Text>

          {workoutHistory.length > 0 && (
            <Pressable
              onPress={() => router.push('/workout-history')}
              style={({ pressed }) => [
                styles.viewAllButton,
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.viewAllText}>VIEW ALL</Text>
              <Text style={styles.viewAllArrow}>›</Text>
            </Pressable>
          )}
        </View>

        {workoutHistory.length === 0 ? (
          <View style={styles.sectionCard}>
            <Text style={styles.cardLabel}>HISTORY</Text>
            <Text style={styles.emptyText}>
              No completed workouts yet.
            </Text>
          </View>
        ) : (
          workoutHistory.slice(0, 3).map(workout => {
            const stats = getWorkoutStats(workout);

            return (
              <View key={workout.id} style={styles.historyCard}>
                <View style={styles.historyTopRow}>
                  <Text style={styles.cardLabel}>WORKOUT SUMMARY</Text>

                  <View style={styles.completedBadge}>
                    <View style={styles.completedDot} />
                    <Text style={styles.completedText}>COMPLETED</Text>
                  </View>
                </View>

                <Text style={styles.historyText}>
                  {workout.routineName}
                </Text>

                <Text style={styles.historyDate}>
                  {workout.date}  ·  {formatDuration(workout.duration)}
                </Text>

                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{stats.exercises}</Text>
                    <Text style={styles.statLabel}>EXERCISES</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>{stats.sets}</Text>
                    <Text style={styles.statLabel}>SETS</Text>
                  </View>

                  <View style={styles.statDivider} />

                  <View style={styles.statItem}>
                    <Text style={styles.statValue}>
                      {formatVolume(stats.volume)}
                    </Text>
                    <Text style={styles.statLabel}>TOTAL KG</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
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
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    color: '#F2F4F4',
    fontSize: 19,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#899293',
    fontSize: 9,
    letterSpacing: 2.5,
    marginTop: 3,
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

  emptyText: {
    color: '#929B9C',
    fontSize: 13,
    fontFamily: 'Roboto',
  },

  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 14,
  },
  viewAllText: {
    color: RED,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  viewAllArrow: {
    color: RED,
    fontSize: 20,
    marginTop: -2,
  },

  historyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 18,
    borderRadius: 7,
    marginBottom: 12,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#382728',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 4,
    marginBottom: 14,
  },
  completedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: RED,
  },
  completedText: {
    color: '#F08080',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  historyText: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  historyDate: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 6,
    fontFamily: 'Roboto',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#202829',
    borderRadius: 5,
    paddingVertical: 14,
    paddingHorizontal: 8,
    marginTop: 17,
    marginBottom: 13,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  statLabel: {
    color: '#929B9C',
    fontSize: 8,
    letterSpacing: 0.8,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#465051',
  },
});
