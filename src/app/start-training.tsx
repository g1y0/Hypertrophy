
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Routine,
  SessionExercise,
  WorkoutRecord,
  WorkoutSet,
  useWorkouts,
} from '../context/WorkoutContext';

function createSession(
  routine: Routine,
  workoutHistory: WorkoutRecord[]
): SessionExercise[] {
  const previousWorkout = workoutHistory.find(
    workout => workout.routineName === routine.name
  );

  if (previousWorkout) {
    return previousWorkout.exercises.map(exercise => ({
      id: exercise.id,
      name: exercise.name,
      sets: exercise.sets.map(set => ({
        id: Math.random().toString(),
        weight: set.weight,
        reps: set.reps,
        completed: false,
      })),
    }));
  }

  return routine.exercises.map(exercise => {
    const reps = parseInt(exercise.targetReps, 10) || 10;

    return {
      id: exercise.id,
      name: exercise.name,
      sets: Array.from({ length: exercise.targetSets }, () => ({
        id: Math.random().toString(),
        weight: 0,
        reps,
        completed: false,
      })),
    };
  });
}

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return [hours, minutes, remainingSeconds]
    .map(value => String(value).padStart(2, '0'))
    .join(':');
}

function formatRestTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

export default function StartTrainingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const {
    routines,
    workoutHistory,
    saveWorkout,
    activeWorkout,
    updateActiveWorkout,
    clearActiveWorkout,
    restTimer,
    updateRestTimer,
  } = useWorkouts();

  const [selected, setSelected] = useState<Routine | null>(null);
  const [sessionExercises, setSessionExercises] = useState<SessionExercise[]>([]);
  const [sessionStart, setSessionStart] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [newExercise, setNewExercise] = useState('');

  const [previousSetIds, setPreviousSetIds] = useState<string[]>([]);
  const [editedWeightIds, setEditedWeightIds] = useState<string[]>([]);
  const [editedRepIds, setEditedRepIds] = useState<string[]>([]);

  const [notification, setNotification] = useState<{
    title: string;
    message: string;
    buttonText: string;
    secondaryButtonText?: string;
    onConfirm?: () => void;
  } | null>(null);

  const backButtonScale = useRef(new Animated.Value(1)).current;
  const backButtonOpacity = useRef(new Animated.Value(1)).current;

  const animateBackPress = (pressed: boolean) => {
    Animated.parallel([
      Animated.spring(backButtonScale, {
        toValue: pressed ? 0.94 : 1,
        useNativeDriver: true,
        speed: 30,
        bounciness: 5,
      }),
      Animated.timing(backButtonOpacity, {
        toValue: pressed ? 0.7 : 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Restore an existing workout when returning to this screen.
  useEffect(() => {
    if (!activeWorkout || selected) return;

    const routine = routines.find(
      item => item.id === activeWorkout.routineId
    );

    setSelected({
      id: activeWorkout.routineId,
      name: activeWorkout.routineName,
      exercises: routine?.exercises ?? [],
    });

    setSessionExercises(activeWorkout.exercises);
    setSessionStart(activeWorkout.startedAt);

    setElapsed(
      Math.floor((Date.now() - activeWorkout.startedAt) / 1000)
    );

    setPreviousSetIds(
      activeWorkout.exercises.flatMap(exercise =>
        exercise.sets.map(set => set.id)
      )
    );

    setEditedWeightIds([]);
    setEditedRepIds([]);
  }, [activeWorkout, selected, routines]);

  // Keep the active workout saved whenever its contents change.
  useEffect(() => {
    if (!selected || sessionStart === null) return;

    updateActiveWorkout({
      routineId: selected.id,
      routineName: selected.name,
      exercises: sessionExercises,
      startedAt: sessionStart,
    });
  }, [
    selected,
    sessionExercises,
    sessionStart,
    updateActiveWorkout,
  ]);

  // Workout duration timer.
  useEffect(() => {
    if (sessionStart === null) return;

    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - sessionStart) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStart]);

  // Leave the workout without cancelling it.
  const leaveWorkout = () => {
    if (selected && sessionStart !== null) {
      updateActiveWorkout({
        routineId: selected.id,
        routineName: selected.name,
        exercises: sessionExercises,
        startedAt: sessionStart,
      });
    }

    router.back();
  };

  // Handle Android's physical back button.
  useFocusEffect(
    useCallback(() => {
      if (!selected) return;

      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          leaveWorkout();
          return true;
        }
      );

      return () => subscription.remove();
    }, [selected, sessionExercises, sessionStart])
  );

  const startWorkout = (routine: Routine) => {
    const session = createSession(routine, workoutHistory);

    const previousWorkout = workoutHistory.find(
      workout => workout.routineName === routine.name
    );

    const startedAt = Date.now();

    setSelected(routine);
    setSessionExercises(session);

    setPreviousSetIds(
      previousWorkout
        ? session.flatMap(exercise =>
            exercise.sets.map(set => set.id)
          )
        : []
    );

    setEditedWeightIds([]);
    setEditedRepIds([]);

    setSessionStart(startedAt);
    setElapsed(0);

    updateActiveWorkout({
      routineId: routine.id,
      routineName: routine.name,
      exercises: session,
      startedAt,
    });
  };

  // Rest timer controls.
  const startPauseRestTimer = () => {
    if (restTimer.running) {
      const remaining = restTimer.endTime
        ? Math.max(
            0,
            Math.ceil((restTimer.endTime - Date.now()) / 1000)
          )
        : restTimer.remainingSeconds;

      updateRestTimer({
        ...restTimer,
        remainingSeconds: remaining,
        running: false,
        endTime: null,
        active: remaining > 0,
      });

      return;
    }

    if (restTimer.remainingSeconds <= 0) return;

    updateRestTimer({
      ...restTimer,
      running: true,
      endTime: Date.now() + restTimer.remainingSeconds * 1000,
      active: true,
    });
  };

  const addRestTime = () => {
    const newSeconds = Math.max(0, restTimer.remainingSeconds + 30);

    updateRestTimer({
      ...restTimer,
      remainingSeconds: newSeconds,
      running: restTimer.running && newSeconds > 0,
      endTime:
        restTimer.running && newSeconds > 0
          ? Date.now() + newSeconds * 1000
          : null,
      active: restTimer.active && newSeconds > 0,
    });
  };

  const resetRestTimer = () => {
    updateRestTimer({
      remainingSeconds: restTimer.selectedPreset,
      selectedPreset: restTimer.selectedPreset,
      running: false,
      endTime: null,
      active: false,
    });
  };

  const updateSet = (
    exerciseId: string,
    setId: string,
    changes: Partial<WorkoutSet>
  ) => {
    if ('weight' in changes) {
      setEditedWeightIds(current =>
        current.includes(setId) ? current : [...current, setId]
      );
    }

    if ('reps' in changes) {
      setEditedRepIds(current =>
        current.includes(setId) ? current : [...current, setId]
      );
    }

    setSessionExercises(current =>
      current.map(exercise =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map(set =>
                set.id === setId ? { ...set, ...changes } : set
              ),
            }
          : exercise
      )
    );
  };

  const addSet = (exerciseId: string) => {
    setSessionExercises(current =>
      current.map(exercise =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: [
                ...exercise.sets,
                {
                  id: Date.now().toString(),
                  weight: 0,
                  reps: 10,
                  completed: false,
                },
              ],
            }
          : exercise
      )
    );
  };

  const removeSet = (exerciseId: string, setId: string) => {
    setSessionExercises(current =>
      current.map(exercise =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.filter(set => set.id !== setId),
            }
          : exercise
      )
    );
  };

  const removeExercise = (exerciseId: string) => {
    setNotification({
      title: 'REMOVE EXERCISE?',
      message: 'Remove this exercise from your current workout?',
      buttonText: 'REMOVE',
      secondaryButtonText: 'KEEP',
      onConfirm: () => {
        setSessionExercises(current =>
          current.filter(exercise => exercise.id !== exerciseId)
        );
      },
    });
  };

  const addSessionExercise = () => {
    const name = newExercise.trim();

    if (!name) {
      setNotification({
        title: 'MISSING EXERCISE',
        message: 'Enter an exercise name before adding it to your workout.',
        buttonText: 'GOT IT',
      });
      return;
    }

    setSessionExercises(current => [
      ...current,
      {
        id: Date.now().toString(),
        name,
        sets: [
          {
            id: `${Date.now()}-1`,
            weight: 0,
            reps: 10,
            completed: false,
          },
          {
            id: `${Date.now()}-2`,
            weight: 0,
            reps: 10,
            completed: false,
          },
          {
            id: `${Date.now()}-3`,
            weight: 0,
            reps: 10,
            completed: false,
          },
        ],
      },
    ]);

    setNewExercise('');
  };

  const cancelWorkout = () => {
    setNotification({
      title: 'CANCEL WORKOUT?',
      message:
        'Are you sure you want to cancel this workout? Your current progress will be discarded.',
      buttonText: 'CANCEL WORKOUT',
      secondaryButtonText: 'KEEP WORKING OUT',
      onConfirm: () => {
        clearActiveWorkout();

        setSelected(null);
        setSessionExercises([]);
        setSessionStart(null);
        setElapsed(0);

        setPreviousSetIds([]);
        setEditedWeightIds([]);
        setEditedRepIds([]);

        router.back();
      },
    });
  };

  const finishWorkout = () => {
    if (!selected || sessionStart === null) return;

    const today = new Date();

    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');

    const record: WorkoutRecord = {
      id: Date.now().toString(),
      routineName: selected.name,
      date,
      duration: Math.floor((Date.now() - sessionStart) / 1000),
      exercises: sessionExercises,
    };

    saveWorkout(record);

    setNotification({
      title: 'WORKOUT COMPLETED',
      message: 'Your workout has been successfully recorded.',
      buttonText: 'DONE',
      onConfirm: () => router.replace('/'),
    });
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 15,
            paddingBottom: insets.bottom + 35,
          },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          style={styles.backButton}
          onPress={() => selected ? leaveWorkout() : router.back()}
          onPressIn={() => animateBackPress(true)}
          onPressOut={() => animateBackPress(false)}
        >
          <Animated.View
            style={{
              transform: [{ scale: backButtonScale }],
              opacity: backButtonOpacity,
            }}
          >
            <Text style={styles.backText}>‹  BACK</Text>
          </Animated.View>
        </Pressable>

        {!selected ? (
          <>
            <Text style={styles.title}>Start Training</Text>
            <Text style={styles.subtitle}>Select a routine to begin.</Text>

            {routines.map(routine => (
              <Pressable
                key={routine.id}
                style={styles.routineCard}
                onPress={() => startWorkout(routine)}
              >
                <View>
                  <Text style={styles.routineName}>{routine.name}</Text>
                  <Text style={styles.description}>
                    {routine.exercises.length} exercises
                  </Text>
                </View>

                <Text style={styles.startText}>START  ›</Text>
              </Pressable>
            ))}

            <Pressable
              style={styles.createButton}
              onPress={() => router.push('/create-routine')}
            >
              <Text style={styles.createText}>+  CREATE NEW ROUTINE</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={styles.title}>{selected.name}</Text>

            <Text style={styles.subtitle}>
              Record your sets, reps, and weights.
            </Text>

            <View style={styles.timerCard}>
              <Text style={styles.timerLabel}>WORKOUT DURATION</Text>
              <Text style={styles.timer}>{formatTime(elapsed)}</Text>
              <Text style={styles.timerStatus}>SESSION IN PROGRESS</Text>
            </View>

            {/* Rest Timer inside the active workout */}
            <View style={styles.restTimerCard}>
              <View style={styles.restTimerHeader}>
                <View>
                  <Text style={styles.restTimerLabel}>REST TIMER</Text>
                  <Text style={styles.restTimerSubtitle}>
                    {restTimer.running
                      ? 'REST IN PROGRESS'
                      : restTimer.active
                        ? 'TIMER PAUSED'
                        : 'READY WHEN YOU ARE'}
                  </Text>
                </View>

                <Text style={styles.restTimerValue}>
                  {formatRestTime(restTimer.remainingSeconds)}
                </Text>
              </View>

              <View style={styles.restTimerControls}>
                <Pressable
                  style={styles.restMainButton}
                  onPress={startPauseRestTimer}
                  disabled={
                    restTimer.remainingSeconds <= 0 && !restTimer.running
                  }
                >
                  <Text style={styles.restMainButtonText}>
                    {restTimer.running ? 'PAUSE' : 'START REST'}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.restSecondaryButton}
                  onPress={addRestTime}
                >
                  <Text style={styles.restSecondaryText}>+30 SEC</Text>
                </Pressable>

                <Pressable
                  style={styles.restSecondaryButton}
                  onPress={resetRestTimer}
                >
                  <Text style={styles.restSecondaryText}>RESET</Text>
                </Pressable>
              </View>

              <Text style={styles.restTimerHint}>
                Your rest timer continues when you leave this screen.
              </Text>
            </View>

            <View style={styles.exerciseHeader}>
              <Text style={styles.sectionTitle}>EXERCISES</Text>
              <Text style={styles.exerciseCount}>
                {sessionExercises.length} TOTAL
              </Text>
            </View>

            {sessionExercises.map((exercise, exerciseIndex) => (
              <View key={exercise.id} style={styles.exerciseCard}>
                <View style={styles.exerciseTop}>
                  <View style={styles.exerciseTitleContainer}>
                    <Text style={styles.exerciseNumber}>
                      {String(exerciseIndex + 1).padStart(2, '0')}
                    </Text>

                    <Text style={styles.exerciseName}>
                      {exercise.name}
                    </Text>
                  </View>

                  <Pressable
                    style={styles.removeExerciseButton}
                    onPress={() => removeExercise(exercise.id)}
                  >
                    <Text style={styles.removeExerciseText}>REMOVE</Text>
                  </Pressable>
                </View>

                <View style={styles.columnLabels}>
                  <Text style={styles.columnLabel}>SET</Text>
                  <Text style={styles.columnLabel}>WEIGHT (KG)</Text>
                  <Text style={styles.columnLabel}>REPS</Text>
                  <Text style={styles.columnLabel}> </Text>
                </View>

                {exercise.sets.map((set, index) => (
                  <View key={set.id} style={styles.setRow}>
                    <Text style={styles.setNumber}>{index + 1}</Text>

                    <TextInput
                      style={[
                        styles.setInput,
                        previousSetIds.includes(set.id) &&
                        !editedWeightIds.includes(set.id) &&
                        styles.previousValue,
                      ]}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor="#929B9C"
                      value={set.weight === 0 ? '' : String(set.weight)}
                      onChangeText={value =>
                        updateSet(exercise.id, set.id, {
                          weight: Math.max(0, parseFloat(value) || 0),
                        })
                      }
                    />

                    <TextInput
                      style={[
                        styles.setInput,
                        previousSetIds.includes(set.id) &&
                        !editedRepIds.includes(set.id) &&
                        styles.previousValue,
                      ]}
                      keyboardType="number-pad"
                      value={String(set.reps)}
                      onChangeText={value =>
                        updateSet(exercise.id, set.id, {
                          reps: Math.max(0, parseInt(value, 10) || 0),
                        })
                      }
                    />

                    <Pressable
                      style={styles.removeSetButton}
                      onPress={() => removeSet(exercise.id, set.id)}
                    >
                      <Text style={styles.removeSetText}>×</Text>
                    </Pressable>
                  </View>
                ))}

                <Pressable
                  style={styles.addSetButton}
                  onPress={() => addSet(exercise.id)}
                >
                  <Text style={styles.addSetText}>+ ADD SET</Text>
                </Pressable>
              </View>
            ))}

            <View style={styles.addExerciseCard}>
              <Text style={styles.sectionTitle}>ADD EXERCISE</Text>

              <TextInput
                style={styles.input}
                placeholder="Exercise name"
                placeholderTextColor="#929B9C"
                value={newExercise}
                onChangeText={setNewExercise}
              />

              <Pressable
                style={styles.addExerciseButton}
                onPress={addSessionExercise}
              >
                <Text style={styles.addExerciseText}>
                  +  ADD EXERCISE
                </Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.finishButton}
              onPress={finishWorkout}
            >
              <Text style={styles.finishText}>FINISH WORKOUT</Text>
            </Pressable>

            <Pressable
              style={styles.cancelWorkoutButton}
              onPress={cancelWorkout}
            >
              <Text style={styles.cancelWorkoutText}>
                CANCEL WORKOUT
              </Text>
            </Pressable>
          </>
        )}

        <View style={{ height: 35 }} />
      </ScrollView>

      <Modal
        visible={notification !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setNotification(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.notificationCard}>
            <View style={styles.notificationAccent} />

            <Text style={styles.notificationEyebrow}>
              HYPERTROPHY
            </Text>

            <Text style={styles.notificationTitle}>
              {notification?.title}
            </Text>

            <Text style={styles.notificationMessage}>
              {notification?.message}
            </Text>

            <Pressable
              style={styles.notificationButton}
              onPress={() => {
                const action = notification?.onConfirm;
                setNotification(null);
                action?.();
              }}
            >
              <Text style={styles.notificationButtonText}>
                {notification?.buttonText}
              </Text>
            </Pressable>

            {notification?.secondaryButtonText && (
              <Pressable
                style={styles.notificationSecondaryButton}
                onPress={() => setNotification(null)}
              >
                <Text style={styles.notificationSecondaryText}>
                  {notification.secondaryButtonText}
                </Text>
              </Pressable>
            )}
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
  content: {
    paddingHorizontal: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingRight: 12,
  },
  backText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 29,
    marginTop: 25,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 24,
    fontFamily: 'Roboto',
  },
  routineCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 18,
    borderRadius: 5,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  routineName: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  description: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  startText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  createButton: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 16,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 5,
  },
  createText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  timerCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 20,
    alignItems: 'center',
    marginBottom: 14,
  },
  timerLabel: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  timer: {
    color: '#F2F4F4',
    fontSize: 38,
    fontWeight: '400',
    marginTop: 10,
    fontVariant: ['tabular-nums'],
    fontFamily: 'Roboto',
  },
  timerStatus: {
    color: '#EF4444',
    fontSize: 9,
    letterSpacing: 1.5,
    marginTop: 8,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },

  // Rest timer styles.
  restTimerCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 16,
    marginBottom: 28,
  },
  restTimerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  restTimerLabel: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    fontFamily: 'Roboto',
  },
  restTimerSubtitle: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  restTimerValue: {
    color: '#EF4444',
    fontSize: 29,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Roboto',
  },
  restTimerControls: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  restMainButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    paddingVertical: 13,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restMainButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  restSecondaryButton: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    paddingHorizontal: 12,
    paddingVertical: 13,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restSecondaryText: {
    color: '#F2F4F4',
    fontSize: 9,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  restTimerHint: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 12,
    fontFamily: 'Roboto',
  },

  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  exerciseCount: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  exerciseCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 15,
    borderRadius: 5,
    marginBottom: 12,
  },
  exerciseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  exerciseTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseNumber: {
    color: '#EF4444',
    fontSize: 11,
    marginRight: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  exerciseName: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: 'bold',
    flexShrink: 1,
    fontFamily: 'Roboto',
  },
  removeExerciseButton: {
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: '#744444',
    borderRadius: 4,
    marginLeft: 8,
  },
  removeExerciseText: {
    color: '#EF7777',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  columnLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 9,
  },
  columnLabel: {
    color: '#929B9C',
    fontSize: 9,
    width: '22%',
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  setNumber: {
    color: '#F2F4F4',
    width: '10%',
    textAlign: 'center',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  setInput: {
    width: '34%',
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 4,
    padding: 10,
    color: '#F2F4F4',
    textAlign: 'center',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  previousValue: {
    color: '#929B9C',
  },
  removeSetButton: {
    width: '14%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  removeSetText: {
    color: '#EF7777',
    fontSize: 24,
    fontWeight: '300',
    fontFamily: 'Roboto',
  },
  addSetButton: {
    marginTop: 8,
    padding: 10,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  addSetText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  addExerciseCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 15,
    marginTop: 10,
  },
  input: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 13,
    color: '#F2F4F4',
    marginTop: 13,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  addExerciseButton: {
    backgroundColor: '#465051',
    padding: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  addExerciseText: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  finishButton: {
    backgroundColor: '#EF4444',
    padding: 17,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 22,
  },
  finishText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  cancelWorkoutButton: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#744444',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 10,
  },
  cancelWorkoutText: {
    color: '#EF7777',
    fontWeight: 'bold',
    fontSize: 11,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  notificationCard: {
    width: '100%',
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 7,
    padding: 24,
    overflow: 'hidden',
  },
  notificationAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#EF4444',
  },
  notificationEyebrow: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: 'bold',
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  notificationTitle: {
    color: '#F2F4F4',
    fontSize: 21,
    fontWeight: 'bold',
    marginBottom: 10,
    fontFamily: 'Roboto',
  },
  notificationMessage: {
    color: '#AAB3B3',
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 22,
    fontFamily: 'Roboto',
  },
  notificationButton: {
    backgroundColor: '#EF4444',
    padding: 14,
    borderRadius: 4,
    alignItems: 'center',
  },
  notificationButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  notificationSecondaryButton: {
    padding: 13,
    alignItems: 'center',
    marginTop: 5,
  },
  notificationSecondaryText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
