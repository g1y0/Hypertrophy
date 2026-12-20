
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
    LayoutAnimation,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    UIManager,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../context/WorkoutContext';

const RED = '#EF4444';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function WorkoutHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { workoutHistory } = useWorkouts();

  const [expandedWorkout, setExpandedWorkout] = useState<string | null>(null);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }

    return `${minutes}m ${remainingSeconds}s`;
  };

  const formatVolume = (volume: number) =>
    volume.toLocaleString(undefined, {
      maximumFractionDigits: 1,
    });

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

  const toggleWorkout = (id: string) => {
    LayoutAnimation.configureNext(
      LayoutAnimation.Presets.easeInEaseOut
    );

    setExpandedWorkout(current =>
      current === id ? null : id
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top + 15,
        paddingBottom: insets.bottom + 25,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.title}>WORKOUT HISTORY</Text>
          <Text style={styles.subtitle}>YOUR TRAINING RECORD</Text>
        </View>
      </View>

      {/* SUMMARY */}
      <View style={styles.section}>
        <View style={styles.overviewCard}>
          <Text style={styles.cardLabel}>TOTAL COMPLETED WORKOUTS</Text>
          <Text style={styles.totalCount}>{workoutHistory.length}</Text>
        </View>
      </View>

      {/* HISTORY LIST */}
      <View style={styles.section}>
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>ALL WORKOUTS</Text>
          <Text style={styles.countText}>
            {workoutHistory.length} RECORDS
          </Text>
        </View>

        {workoutHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No workouts yet</Text>
            <Text style={styles.emptyDescription}>
              Completed workouts will appear here.
            </Text>
          </View>
        ) : (
          workoutHistory.map((workout, index) => {
            const stats = getWorkoutStats(workout);
            const isExpanded = expandedWorkout === workout.id;

            return (
              <View key={workout.id} style={styles.historyCard}>
                <View style={styles.historyTopRow}>
                  <Text style={styles.cardLabel}>
                    WORKOUT {String(index + 1).padStart(2, '0')}
                  </Text>

                  <View style={styles.completedBadge}>
                    <View style={styles.completedDot} />
                    <Text style={styles.completedText}>COMPLETED</Text>
                  </View>
                </View>

                <Text style={styles.workoutName}>
                  {workout.routineName}
                </Text>

                <Text style={styles.workoutDate}>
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

                <Pressable
                  onPress={() => toggleWorkout(workout.id)}
                  style={({ pressed }) => [
                    styles.detailsButton,
                    pressed && styles.detailsPressed,
                  ]}
                >
                  <Text style={styles.detailsButtonText}>
                    {isExpanded ? 'HIDE DETAILS' : 'VIEW DETAILS'}
                  </Text>

                  <Text style={styles.detailsArrow}>
                    {isExpanded ? '−' : '+'}
                  </Text>
                </Pressable>

                {isExpanded && (
                  <View style={styles.expandedContent}>
                    {workout.exercises.map(exercise => (
                      <View
                        key={exercise.id}
                        style={styles.exerciseHistory}
                      >
                        <Text style={styles.exerciseName}>
                          {exercise.name}
                        </Text>

                        {exercise.sets.map((set, setIndex) => (
                          <Text
                            key={set.id}
                            style={[
                              styles.setText,
                              !set.completed && styles.incompleteSet,
                            ]}
                          >
                            Set {setIndex + 1}: {set.weight} kg × {set.reps} reps
                            {!set.completed ? ' · Not completed' : ''}
                          </Text>
                        ))}
                      </View>
                    ))}
                  </View>
                )}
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
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 25,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 5,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    color: '#F2F4F4',
    fontSize: 29,
    lineHeight: 32,
    marginTop: -3,
  },
  headerText: {
    marginLeft: 13,
  },
  title: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  pressed: {
    opacity: 0.65,
  },

  section: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  overviewCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 7,
    padding: 20,
  },
  cardLabel: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  totalCount: {
    color: '#F2F4F4',
    fontSize: 34,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  overviewDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 2,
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
    borderRadius: 7,
    padding: 22,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  emptyDescription: {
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
  workoutName: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  workoutDate: {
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

  detailsButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  detailsPressed: {
    opacity: 0.6,
  },
  detailsButtonText: {
    color: '#D5DADA',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    fontFamily: 'Roboto',
  },
  detailsArrow: {
    color: RED,
    fontSize: 20,
    fontWeight: '300',
    fontFamily: 'Roboto',
  },
  expandedContent: {
    marginTop: 5,
  },
  exerciseHistory: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 13,
    paddingTop: 12,
  },
  exerciseName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 6,
    fontFamily: 'Roboto',
  },
  setText: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  incompleteSet: {
    color: '#697374',
  },
});
