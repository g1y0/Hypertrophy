
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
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

export default function StartTrainingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { routines, workoutHistory, saveWorkout } = useWorkouts();

  const [selected, setSelected] = useState<Routine | null>(null);
  const [sessionExercises, setSessionExercises] = useState<SessionExercise[]>([]);
  const [sessionStart, setSessionStart] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [newExercise, setNewExercise] = useState('');

  // Track which values came from the previous workout.
  const [previousSetIds, setPreviousSetIds] = useState<string[]>([]);
  const [editedWeightIds, setEditedWeightIds] = useState<string[]>([]);
  const [editedRepIds, setEditedRepIds] = useState<string[]>([]);

  useEffect(() => {
    if (sessionStart === null) return;

    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - sessionStart) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStart]);

  const startWorkout = (routine: Routine) => {
    const session = createSession(routine, workoutHistory);
    const previousWorkout = workoutHistory.find(
      workout => workout.routineName === routine.name
    );

    setSelected(routine);
    setSessionExercises(session);

    setPreviousSetIds(
      previousWorkout
        ? session.flatMap(exercise => exercise.sets.map(set => set.id))
        : []
    );

    setEditedWeightIds([]);
    setEditedRepIds([]);
    setSessionStart(Date.now());
    setElapsed(0);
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
    Alert.alert(
      'Remove exercise',
      'Remove this exercise from the current workout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            setSessionExercises(current =>
              current.filter(exercise => exercise.id !== exerciseId)
            ),
        },
      ]
    );
  };

  const addSessionExercise = () => {
    const name = newExercise.trim();

    if (!name) {
      Alert.alert('Missing exercise', 'Enter an exercise name first.');
      return;
    }

    setSessionExercises(current => [
      ...current,
      {
        id: Date.now().toString(),
        name,
        sets: [
          { id: '1', weight: 0, reps: 10, completed: false },
          { id: '2', weight: 0, reps: 10, completed: false },
          { id: '3', weight: 0, reps: 10, completed: false },
        ],
      },
    ]);

    setNewExercise('');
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

    Alert.alert('Workout completed', 'Your workout has been recorded.', [
      {
        text: 'OK',
        onPress: () => router.replace('/'),
      },
    ]);
  };

  return (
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
        onPress={() => selected ? setSelected(null) : router.back()}
      >
        <Text style={styles.backText}>
          ‹  {selected ? 'CHANGE ROUTINE' : 'BACK'}
        </Text>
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
                  <Text style={styles.exerciseName}>{exercise.name}</Text>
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
              <Text style={styles.addExerciseText}>+  ADD EXERCISE</Text>
            </Pressable>
          </View>

          <Pressable
            style={styles.finishButton}
            onPress={finishWorkout}
          >
            <Text style={styles.finishText}>FINISH WORKOUT</Text>
          </Pressable>
        </>
      )}

      <View style={{ height: 35 }} />
    </ScrollView>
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
    marginBottom: 28,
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
});
