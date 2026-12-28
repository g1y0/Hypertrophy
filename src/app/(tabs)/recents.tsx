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

const getWorkoutDate = (dateString: string) => {
  const date = new Date(
    dateString.includes('T') ? dateString : `${dateString}T00:00:00`
  );

  return Number.isNaN(date.getTime()) ? null : date;
};

const getMonthKey = (dateString: string) => {
  const date = getWorkoutDate(dateString);

  if (!date) return 'unknown';

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, '0')}`;
};

const getMonthLabel = (dateString: string) => {
  const date = getWorkoutDate(dateString);

  if (!date) return 'UNKNOWN DATE';

  return date
    .toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    })
    .toUpperCase();
};

const formatWorkoutDate = (dateString: string) => {
  const date = getWorkoutDate(dateString);

  if (!date) return dateString;

  return date.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
  });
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
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }

    return `${minutes}m`;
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

  const groupedWorkouts = workoutHistory.reduce<
    Record<string, { label: string; workouts: typeof workoutHistory }>
  >((groups, workout) => {
    const key = getMonthKey(workout.date);

    if (!groups[key]) {
      groups[key] = {
        label: getMonthLabel(workout.date),
        workouts: [],
      };
    }

    groups[key].workouts.push(workout);

    return groups;
  }, {});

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
        paddingBottom: 35,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <Text style={styles.title}>Recents</Text>

        {workoutHistory.length > 0 && (
          <Pressable
            style={({ pressed }) => [
              styles.clearButton,
              pressed && styles.pressed,
            ]}
            onPress={showClearConfirmation}
          >
            <Text style={styles.clearButtonText}>CLEAR HISTORY</Text>
          </Pressable>
        )}
      </View>

      {/* MONTHLY WORKOUT HISTORY */}
      {workoutHistory.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyLine} />
          <Text style={styles.emptyTitle}>No workouts yet</Text>
          <Text style={styles.emptyText}>
            Your completed workouts will appear here.
          </Text>
        </View>
      ) : (
        Object.entries(groupedWorkouts).map(([monthKey, group]) => (
          <View key={monthKey} style={styles.monthSection}>
            <View style={styles.monthHeader}>
              <Text style={styles.monthTitle}>{group.label}</Text>
              <Text style={styles.monthCount}>
                {group.workouts.length}{' '}
                {group.workouts.length === 1 ? 'WORKOUT' : 'WORKOUTS'}
              </Text>
            </View>

            {group.workouts.map(workout => {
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
                      setExpandedWorkout(
                        isExpanded ? null : workout.id
                      );
                    }}
                    style={({ pressed }) => [
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.historyText}>
                      {workout.routineName}
                    </Text>

                    <Text style={styles.historyDate}>
                      {formatWorkoutDate(workout.date)}
                    </Text>

                    <View style={styles.statsRow}>
                      <View style={styles.statItem}>
                        <Text style={styles.statValue}>
                          {formatDuration(workout.duration)}
                        </Text>
                        <Text style={styles.statLabel}>DURATION</Text>
                      </View>

                      <View style={styles.statDivider} />

                      <View style={styles.statItem}>
                        <Text style={styles.statValue}>
                          {formatVolume(stats.volume)} {weightUnit}
                        </Text>
                        <Text style={styles.statLabel}>TOTAL WEIGHT</Text>
                      </View>

                      <View style={styles.statDivider} />

                      <View style={styles.statItem}>
                        <Text style={styles.statValue}>
                          {stats.exercises}
                        </Text>
                        <Text style={styles.statLabel}>EXERCISES</Text>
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

                  {/* EXPANDED EXERCISE BREAKDOWN */}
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
                              {exercise.sets.length} SETS
                            </Text>
                          </View>

                          {exercise.sets.map((set, setIndex) => (
                            <View key={set.id} style={styles.setRow}>
                              <Text style={styles.setNumber}>
                                SET {setIndex + 1}
                              </Text>

                              {set.isBodyweight ? (
                                <Text style={styles.setValue}>BW</Text>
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
                            </View>
                          ))}
                        </View>
                      ))}

                      <Pressable
                        style={({ pressed }) => [
                          styles.deleteButton,
                          pressed && styles.pressed,
                        ]}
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
            })}
          </View>
        ))
      )}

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
    paddingTop: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  title: {
    color: '#F2F4F4',
    marginTop: 20,
    fontSize: 31,
    fontWeight: '700',
    fontFamily: 'Roboto',
    letterSpacing: -0.5,
  },

  clearButton: {
    marginTop: 20,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#604044',
    backgroundColor: '#302729',
    borderRadius: 8,
  },

  clearButtonText: {
    color: RED,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },

  monthSection: {
    marginBottom: 22,
  },

  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },

  monthTitle: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },

  monthCount: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },

  historyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 15,
    borderRadius: 13,
    marginBottom: 12,
  },

  historyText: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },

  historyDate: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#202829',
    borderRadius: 9,
    paddingVertical: 13,
    paddingHorizontal: 7,
    marginTop: 15,
    borderWidth: 1,
    borderColor: '#354041',
  },

  statItem: {
    flex: 1,
    alignItems: 'center',
  },

  statValue: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Roboto',
    textAlign: 'center',
  },

  statLabel: {
    color: '#929B9C',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.7,
    marginTop: 5,
    fontFamily: 'Roboto',
  },

  statDivider: {
    width: 1,
    height: 27,
    backgroundColor: '#465051',
  },

  expandRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },

  expandText: {
    color: RED,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  expandArrow: {
    color: RED,
    fontSize: 19,
    fontWeight: '500',
  },

  detailsContainer: {
    marginTop: 14,
  },

  detailsDivider: {
    height: 1,
    backgroundColor: '#465051',
    marginBottom: 17,
  },

  detailsHeading: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },

  exerciseCard: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#354041',
    borderRadius: 9,
    padding: 12,
    marginBottom: 10,
  },

  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 11,
  },

  exerciseName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    fontFamily: 'Roboto',
  },

  exerciseSetCount: {
    color: '#929B9C',
    fontSize: 8,
    fontWeight: '500',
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
    fontSize: 9,
    fontWeight: '500',
    width: 48,
    fontFamily: 'Roboto',
  },

  setValue: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Roboto',
  },

  setSeparator: {
    color: '#929B9C',
    marginHorizontal: 7,
    fontSize: 11,
  },

  deleteButton: {
    borderWidth: 1,
    borderColor: '#604044',
    backgroundColor: '#302729',
    borderRadius: 9,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },

  deleteButtonText: {
    color: RED,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
    borderRadius: 13,
  },

  emptyLine: {
    width: 28,
    height: 3,
    backgroundColor: RED,
    marginBottom: 17,
    borderRadius: 2,
  },

  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },

  emptyText: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 7,
    fontFamily: 'Roboto',
  },

  pressed: {
    opacity: 0.65,
  },
});