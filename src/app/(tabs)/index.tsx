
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
  const { completedDates, workoutHistory } = useWorkouts();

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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top,
        paddingBottom: 25,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>HYPERTROPHY</Text>
          <Text style={styles.subtitle}>WORKOUT TRACKER</Text>
        </View>

        <Pressable
          style={({ pressed }) => pressed && styles.pressed}
          onPress={() => router.push('/explore')}
        >
          <Text style={styles.settings}>SETTINGS</Text>
        </Pressable>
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
              <Text style={styles.actionDescription}>Build a new routine</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.pressed,
              ]}
              onPress={() => router.push('/timer')}
            >
              <Text style={styles.actionTitle}>Rest Timer</Text>
              <Text style={styles.actionDescription}>Manage rest periods</Text>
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
        <Text style={styles.sectionTitle}>RECENT WORKOUTS</Text>

        {workoutHistory.length === 0 ? (
          <View style={styles.sectionCard}>
            <Text style={styles.cardLabel}>HISTORY</Text>
            <Text style={styles.emptyText}>No completed workouts yet.</Text>
          </View>
        ) : (
          workoutHistory.slice(0, 5).map(workout => (
            <View key={workout.id} style={styles.historyCard}>
              <Text style={styles.cardLabel}>WORKOUT HISTORY</Text>

              <View style={styles.historyHeader}>
                <View>
                  <Text style={styles.historyText}>
                    {workout.routineName}
                  </Text>
                  <Text style={styles.historyDate}>
                    {workout.date} · {formatDuration(workout.duration)}
                  </Text>
                </View>
                <View style={styles.historyIndicator} />
              </View>

              {workout.exercises.map(exercise => (
                <View key={exercise.id} style={styles.exerciseHistory}>
                  <Text style={styles.exerciseName}>{exercise.name}</Text>

                  {exercise.sets.map((set, index) => (
                    <Text key={set.id} style={styles.setText}>
                      Set {index + 1}: {set.weight} kg × {set.reps} reps
                    </Text>
                  ))}
                </View>
              ))}
            </View>
          ))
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
  settings: {
    color: '#B9C0C0',
    fontSize: 11,
    letterSpacing: 1,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },

  welcome: {
    paddingHorizontal: 22,
    marginTop: 12,
    marginBottom: 28,
  },
  eyebrow: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  pageTitle: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  welcomeSubtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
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
  historyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
    borderRadius: 5,
    marginBottom: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyText: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  historyDate: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  historyIndicator: {
    width: 5,
    height: 30,
    backgroundColor: RED,
    borderRadius: 2,
  },
  exerciseHistory: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 13,
    paddingTop: 10,
  },
  exerciseName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 5,
    fontFamily: 'Roboto',
  },
  setText: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 3,
    fontFamily: 'Roboto',
  },
});
