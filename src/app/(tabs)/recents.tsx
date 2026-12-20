
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../../context/WorkoutContext';

const RED = '#EF4444';
const KG_TO_LBS = 2.2046226218;

const convertWeight = (kg: number, unit: 'kg' | 'lbs') =>
  unit === 'lbs' ? kg * KG_TO_LBS : kg;

export default function RecentsScreen() {
  const insets = useSafeAreaInsets();

  const { workoutHistory, weightUnit } = useWorkouts();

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
    convertWeight(volume, weightUnit).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top,
        paddingBottom: 30,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Recents</Text>
        <Text style={styles.subtitle}>
          Your completed workouts, all in one place.
        </Text>
      </View>

      <View style={styles.historySection}>
        <View style={styles.historyHeader}>
          <Text style={styles.sectionTitle}>WORKOUT HISTORY</Text>
          <Text style={styles.countText}>
            {workoutHistory.length} WORKOUTS
          </Text>
        </View>

        {workoutHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyLine} />
            <Text style={styles.emptyTitle}>No workouts yet</Text>
            <Text style={styles.emptyText}>
              Your completed workouts will appear here.
            </Text>
          </View>
        ) : (
          workoutHistory.map(workout => {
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
                    <Text style={styles.statLabel}>
                      TOTAL {weightUnit.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
  },
  header: {
    marginTop: 15,
    marginBottom: 32,
  },
  eyebrow: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    marginTop: 30,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  historySection: {
    marginTop: 10,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  countText: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 22,
    borderRadius: 7,
  },
  emptyLine: {
    width: 30,
    height: 3,
    backgroundColor: RED,
    marginBottom: 18,
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  emptyText: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 7,
    fontFamily: 'Roboto',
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
  cardLabel: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 14,
    fontFamily: 'Roboto',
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
