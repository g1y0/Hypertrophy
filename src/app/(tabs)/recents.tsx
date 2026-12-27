
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomAlert from '../../components/CustomAlert';
import { useWorkouts } from '../../context/WorkoutContext';

const RED = '#EF4444';
const KG_TO_LBS = 2.2046226218;

const convertWeight = (kg: number, unit: 'kg' | 'lbs') =>
  unit === 'lbs' ? kg * KG_TO_LBS : kg;

type Notification = {
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function RecentsScreen() {
  const insets = useSafeAreaInsets();

  const {
    workoutHistory,
    weightUnit,
    deleteWorkout,
    clearWorkoutHistory,
  } = useWorkouts();

  const [expandedWorkout, setExpandedWorkout] = useState<string | null>(null);
  const [notification, setNotification] = useState<Notification | null>(null);

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  const formatWeight = (kg: number) =>
    convertWeight(kg, weightUnit).toLocaleString(undefined, {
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
      (total, set) =>
        total + (set.isBodyweight ? 0 : set.weight * set.reps),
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

  const confirmDelete = (workoutId: string) => {
    deleteWorkout(workoutId);
    setExpandedWorkout(null);
    setNotification(null);
  };

  const showDeleteConfirmation = (
    workoutId: string,
    routineName: string
  ) => {
    setNotification({
      title: 'Delete Workout',
      message: `Are you sure you want to delete "${routineName}"? This cannot be undone.`,
      buttonText: 'DELETE',
      secondaryButtonText: 'CANCEL',
      onConfirm: () => confirmDelete(workoutId),
    });
  };

  const showClearConfirmation = () => {
    setNotification({
      title: 'Clear Workout History',
      message:
        'This will permanently delete all your saved workout records. This action cannot be undone.',
      buttonText: 'CLEAR HISTORY',
      secondaryButtonText: 'CANCEL',
      onConfirm: () => {
        clearWorkoutHistory();
        setExpandedWorkout(null);
        setNotification(null);
      },
    });
  };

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

        {workoutHistory.length > 0 && (
          <View style={styles.clearSection}>
            <Pressable
              style={({ pressed }) => [
                styles.clearButton,
                pressed && styles.pressed,
              ]}
              onPress={showClearConfirmation}
            >
              <Text style={styles.clearButtonText}>CLEAR HISTORY</Text>
            </Pressable>
          </View>
        )}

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
            const completedExercises = workout.exercises
              .map(exercise => ({
                ...exercise,
                sets: exercise.sets.filter(set => set.completed),
              }))
              .filter(exercise => exercise.sets.length > 0);

            const stats = getWorkoutStats(workout);
            const isExpanded = expandedWorkout === workout.id;

            return (
              <View key={workout.id} style={styles.historyCard}>
                <Pressable
                  onPress={() => {
                    setExpandedWorkout(isExpanded ? null : workout.id);
                  }}
                  style={({ pressed }) => [
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.historyTopRow}>
                    <Text style={styles.cardLabel}>
                      WORKOUT SUMMARY
                    </Text>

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

                  <View style={styles.expandRow}>
                    <Text style={styles.expandText}>
                      {isExpanded ? 'HIDE DETAILS' : 'VIEW DETAILS'}
                    </Text>
                    <Text style={styles.expandArrow}>
                      {isExpanded ? '−' : '+'}
                    </Text>
                  </View>
                </Pressable>

                {isExpanded && (
                  <View style={styles.detailsContainer}>
                    <View style={styles.detailsDivider} />

                    <Text style={styles.detailsHeading}>
                      EXERCISE BREAKDOWN
                    </Text>

                    {completedExercises.map((exercise, index) => (
                      <View
                        key={exercise.id}
                        style={styles.exerciseCard}
                      >
                        <View style={styles.exerciseHeader}>
                          <Text style={styles.exerciseName}>
                            {index + 1}. {exercise.name}
                          </Text>

                          <Text style={styles.exerciseSetCount}>
                            {exercise.sets.length} COMPLETED SETS
                          </Text>
                        </View>

                        {exercise.sets.map((set, setIndex) => (
                          <View key={set.id} style={styles.setRow}>
                            <Text style={styles.setNumber}>
                              SET {setIndex + 1}
                            </Text>

                            {set.isBodyweight ? (
                              <Text style={styles.setValue}>
                                BW
                              </Text>
                            ) : (
                              <Text style={styles.setValue}>
                                {formatWeight(set.weight)}{' '}
                                {weightUnit.toUpperCase()}
                              </Text>
                            )}

                            <Text style={styles.setSeparator}>×</Text>

                            <Text style={styles.setValue}>
                              {set.reps} REPS
                            </Text>

                            <Text
                              style={[
                                styles.setStatus,
                                styles.setCompleted,
                              ]}
                            >
                              DONE
                            </Text>
                          </View>
                        ))}
                      </View>
                    ))}

                    <Pressable
                      style={styles.deleteButton}
                      onPress={() =>
                        showDeleteConfirmation(
                          workout.id,
                          workout.routineName
                        )
                      }
                    >
                      <Text style={styles.deleteButtonText}>
                        DELETE WORKOUT
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        secondaryButtonText={notification?.secondaryButtonText}
        onClose={() => setNotification(null)}
        onConfirm={notification?.onConfirm}
      />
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
  clearSection: {
    alignItems: 'flex-end',
    marginBottom: 14,
  },
  clearButton: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#8F3A3A',
    borderRadius: 4,
  },
  clearButtonText: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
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
  expandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  expandText: {
    color: RED,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  expandArrow: {
    color: RED,
    fontSize: 20,
  },
  detailsContainer: {
    marginTop: 14,
  },
  detailsDivider: {
    height: 1,
    backgroundColor: '#465051',
    marginBottom: 18,
  },
  detailsHeading: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    marginBottom: 14,
    fontFamily: 'Roboto',
  },
  exerciseCard: {
    backgroundColor: '#202829',
    borderRadius: 5,
    padding: 13,
    marginBottom: 10,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  exerciseName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: 'bold',
    flex: 1,
    fontFamily: 'Roboto',
  },
  exerciseSetCount: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 0.5,
    marginLeft: 8,
    fontFamily: 'Roboto',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: '#303839',
  },
  setNumber: {
    color: '#929B9C',
    fontSize: 10,
    width: 48,
    fontFamily: 'Roboto',
  },
  setValue: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  setSeparator: {
    color: '#929B9C',
    marginHorizontal: 7,
    fontSize: 11,
  },
  setStatus: {
    marginLeft: 'auto',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  setCompleted: {
    color: '#F08080',
  },
  deleteButton: {
    borderWidth: 1,
    borderColor: '#8F3A3A',
    borderRadius: 4,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  deleteButtonText: {
    color: RED,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  pressed: {
    opacity: 0.65,
  },
});
