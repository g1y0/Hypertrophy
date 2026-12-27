import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import CustomAlert from '../components/CustomAlert';
import { Exercise, useWorkouts } from '../context/WorkoutContext';

type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Core'
  | 'Custom';

type LibraryExercise = {
  name: string;
  muscleGroup: MuscleGroup;
};

const MUSCLE_GROUPS = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core',
  'Custom',
] as const;

const EXERCISE_DATABASE: LibraryExercise[] = [
  { name: 'Bench Press', muscleGroup: 'Chest' },
  { name: 'Incline Bench Press', muscleGroup: 'Chest' },
  { name: 'Decline Bench Press', muscleGroup: 'Chest' },
  { name: 'Dumbbell Bench Press', muscleGroup: 'Chest' },
  { name: 'Incline Dumbbell Press', muscleGroup: 'Chest' },
  { name: 'Chest Fly', muscleGroup: 'Chest' },
  { name: 'Cable Crossover', muscleGroup: 'Chest' },
  { name: 'Push-Up', muscleGroup: 'Chest' },
  { name: 'Chest Press Machine', muscleGroup: 'Chest' },
  { name: 'Pull-Up', muscleGroup: 'Back' },
  { name: 'Chin-Up', muscleGroup: 'Back' },
  { name: 'Lat Pulldown', muscleGroup: 'Back' },
  { name: 'Seated Cable Row', muscleGroup: 'Back' },
  { name: 'Bent-Over Row', muscleGroup: 'Back' },
  { name: 'Dumbbell Row', muscleGroup: 'Back' },
  { name: 'T-Bar Row', muscleGroup: 'Back' },
  { name: 'Chest-Supported Row', muscleGroup: 'Back' },
  { name: 'Straight-Arm Pulldown', muscleGroup: 'Back' },
  { name: 'Deadlift', muscleGroup: 'Back' },
  { name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { name: 'Dumbbell Shoulder Press', muscleGroup: 'Shoulders' },
  { name: 'Arnold Press', muscleGroup: 'Shoulders' },
  { name: 'Lateral Raise', muscleGroup: 'Shoulders' },
  { name: 'Dumbbell Front Raise', muscleGroup: 'Shoulders' },
  { name: 'Reverse Fly', muscleGroup: 'Shoulders' },
  { name: 'Face Pull', muscleGroup: 'Shoulders' },
  { name: 'Machine Shoulder Press', muscleGroup: 'Shoulders' },
  { name: 'Barbell Curl', muscleGroup: 'Biceps' },
  { name: 'Dumbbell Curl', muscleGroup: 'Biceps' },
  { name: 'Hammer Curl', muscleGroup: 'Biceps' },
  { name: 'Preacher Curl', muscleGroup: 'Biceps' },
  { name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps' },
  { name: 'Cable Curl', muscleGroup: 'Biceps' },
  { name: 'Concentration Curl', muscleGroup: 'Biceps' },
  { name: 'Triceps Pushdown', muscleGroup: 'Triceps' },
  { name: 'Overhead Triceps Extension', muscleGroup: 'Triceps' },
  { name: 'Skull Crusher', muscleGroup: 'Triceps' },
  { name: 'Close-Grip Bench Press', muscleGroup: 'Triceps' },
  { name: 'Triceps Kickback', muscleGroup: 'Triceps' },
  { name: 'Rope Pushdown', muscleGroup: 'Triceps' },
  { name: 'Barbell Squat', muscleGroup: 'Legs' },
  { name: 'Front Squat', muscleGroup: 'Legs' },
  { name: 'Leg Press', muscleGroup: 'Legs' },
  { name: 'Leg Extension', muscleGroup: 'Legs' },
  { name: 'Leg Curl', muscleGroup: 'Legs' },
  { name: 'Romanian Deadlift', muscleGroup: 'Legs' },
  { name: 'Lunges', muscleGroup: 'Legs' },
  { name: 'Bulgarian Split Squat', muscleGroup: 'Legs' },
  { name: 'Hip Thrust', muscleGroup: 'Legs' },
  { name: 'Standing Calf Raise', muscleGroup: 'Legs' },
  { name: 'Seated Calf Raise', muscleGroup: 'Legs' },
  { name: 'Crunch', muscleGroup: 'Core' },
  { name: 'Cable Crunch', muscleGroup: 'Core' },
  { name: 'Plank', muscleGroup: 'Core' },
  { name: 'Hanging Leg Raise', muscleGroup: 'Core' },
  { name: 'Reverse Crunch', muscleGroup: 'Core' },
  { name: 'Russian Twist', muscleGroup: 'Core' },
  { name: 'Ab Wheel Rollout', muscleGroup: 'Core' },
];

function normalizeExerciseName(name: string) {
  return name.trim().toLowerCase();
}

export default function RoutineDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { routineId } = useLocalSearchParams<{ routineId: string }>();

  const {
    routines,
    updateRoutine,
    customExercises,
    addCustomExerciseToDatabase,
  } = useWorkouts();

  const routine = routines.find(item => item.id === routineId);

  const [routineName, setRoutineName] = useState(routine?.name ?? '');
  const [exercises, setExercises] = useState<Exercise[]>(
    routine?.exercises.map(exercise => ({ ...exercise })) ?? []
  );
  const [exerciseName, setExerciseName] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [libraryVisible, setLibraryVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('All');

  const [notification, setNotification] = useState<{
    title: string;
    message: string;
    buttonText: string;
    secondaryButtonText?: string;
    onConfirm?: () => void;
  } | null>(null);

  useEffect(() => {
    if (routine) {
      setRoutineName(routine.name);
      setExercises(routine.exercises.map(exercise => ({ ...exercise })));
    }
  }, [routine?.id]);

  const allExercises: LibraryExercise[] = useMemo(
    () => [
      ...EXERCISE_DATABASE,
      ...customExercises
        .filter(
          name =>
            !EXERCISE_DATABASE.some(
              exercise =>
                normalizeExerciseName(exercise.name) ===
                normalizeExerciseName(name)
            )
        )
        .map(name => ({ name, muscleGroup: 'Custom' as const })),
    ],
    [customExercises]
  );

  const filteredExercises = allExercises.filter(exercise => {
    const matchesGroup =
      selectedGroup === 'All' || exercise.muscleGroup === selectedGroup;
    const matchesSearch = exercise.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    return matchesGroup && matchesSearch;
  });

  const totalSets = exercises.reduce(
    (total, exercise) => total + (Number(exercise.targetSets) || 0),
    0
  );

  if (!routine) {
    return (
      <View style={[styles.container, styles.notFound]}>
        <Text style={styles.notFoundTitle}>Routine not found</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>GO BACK</Text>
        </Pressable>
      </View>
    );
  }

  const selectLibraryExercise = (name: string) => {
    setExerciseName(name);
    setLibraryVisible(false);
  };

  const updateExercise = (
    exerciseId: string,
    changes: Partial<Exercise>
  ) => {
    setExercises(current =>
      current.map(exercise =>
        exercise.id === exerciseId
          ? { ...exercise, ...changes }
          : exercise
      )
    );
  };

  const removeExercise = (exerciseId: string) => {
    setExercises(current =>
      current.filter(exercise => exercise.id !== exerciseId)
    );
  };

  const handleAddExercise = () => {
    const trimmedName = exerciseName.trim();
    const setCount = Number(sets);
    const repCount = reps.trim();

    if (
      !trimmedName ||
      !Number.isInteger(setCount) ||
      setCount < 1 ||
      !repCount
    ) {
      setNotification({
        title: 'INVALID INPUT',
        message: 'Enter an exercise name, valid sets, and reps.',
        buttonText: 'GOT IT',
      });
      return;
    }

    const newExercise: Exercise = {
      id: `${Date.now()}-${Math.random()}`,
      name: trimmedName,
      targetSets: setCount,
      targetReps: repCount,
    };

    setExercises(current => [...current, newExercise]);
    setExerciseName('');
    setSets('3');
    setReps('10');
    setSearchQuery('');
    setSelectedGroup('All');

    const alreadyInDatabase =
      EXERCISE_DATABASE.some(
        exercise =>
          normalizeExerciseName(exercise.name) ===
          normalizeExerciseName(trimmedName)
      ) ||
      customExercises.some(
        exercise =>
          normalizeExerciseName(exercise) ===
          normalizeExerciseName(trimmedName)
      );

    if (!alreadyInDatabase) {
      setNotification({
        title: 'ADD TO DATABASE?',
        message: `Do you want to add "${trimmedName}" to your exercise database?`,
        buttonText: 'ADD TO DATABASE',
        secondaryButtonText: 'NO',
        onConfirm: () => addCustomExerciseToDatabase(trimmedName),
      });
    }
  };

  const handleSave = () => {
    const trimmedName = routineName.trim();

    if (!trimmedName) {
      setNotification({
        title: 'INVALID NAME',
        message: 'Please enter a routine name.',
        buttonText: 'GOT IT',
      });
      return;
    }

    const invalidExercise = exercises.some(
      exercise =>
        !exercise.name.trim() ||
        !Number.isInteger(exercise.targetSets) ||
        exercise.targetSets < 1 ||
        !exercise.targetReps.trim()
    );

    if (invalidExercise) {
      setNotification({
        title: 'INVALID EXERCISE',
        message: 'Check that every exercise has a name, valid sets, and reps.',
        buttonText: 'GOT IT',
      });
      return;
    }

    updateRoutine(
      routine.id,
      trimmedName,
      exercises.map(exercise => ({
        ...exercise,
        name: exercise.name.trim(),
        targetReps: exercise.targetReps.trim(),
      }))
    );

    setNotification({
      title: 'CHANGES SAVED',
      message: 'Your routine has been successfully updated.',
      buttonText: 'DONE',
      onConfirm: () => router.back(),
    });
  };

  return (
    <>
      <View style={styles.container}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + 10,
              paddingBottom: insets.bottom + 112,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Pressable
              hitSlop={10}
              onPress={() => router.back()}
              style={styles.backButton}
            >
              <Text style={styles.backText}>‹ BACK</Text>
            </Pressable>
            <Text style={styles.topLabel}>ROUTINE</Text>
            <View style={styles.topSpacer} />
          </View>

          <View style={styles.header}>
            <TextInput
              value={routineName}
              onChangeText={setRoutineName}
              placeholder="Routine name"
              placeholderTextColor="#929B9C"
              maxLength={30}
              style={styles.titleInput}
              selectTextOnFocus
            />
            <Text style={styles.summary}>
              {exercises.length} {exercises.length === 1 ? 'EXERCISE' : 'EXERCISES'}
              {'  ·  '}
              {totalSets} {totalSets === 1 ? 'SET' : 'SETS'}
            </Text>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>EXERCISES</Text>
            <Text style={styles.sectionCount}>{exercises.length}</Text>
          </View>

          {exercises.length === 0 ? (
            <Text style={styles.emptyText}>No exercises in this routine yet.</Text>
          ) : (
            <View style={styles.exerciseList}>
              {exercises.map((exercise, index) => (
                <View key={exercise.id} style={styles.exerciseRow}>
                  <View style={styles.exerciseIndex}>
                    <Text style={styles.indexText}>
                      {String(index + 1).padStart(2, '0')}
                    </Text>
                  </View>

                  <View style={styles.exerciseFields}>
                    <TextInput
                      value={exercise.name}
                      onChangeText={value =>
                        updateExercise(exercise.id, { name: value })
                      }
                      placeholder="Exercise name"
                      placeholderTextColor="#929B9C"
                      style={styles.exerciseNameInput}
                      returnKeyType="done"
                    />

                    <View style={styles.targetsRow}>
                      <View style={styles.targetField}>
                        <Text style={styles.targetLabel}>SETS</Text>
                        <TextInput
                          style={styles.targetInput}
                          keyboardType="number-pad"
                          value={String(exercise.targetSets)}
                          onChangeText={value =>
                            updateExercise(exercise.id, {
                              targetSets: value === '' ? 0 : Number(value),
                            })
                          }
                        />
                      </View>
                      <View style={styles.targetDivider} />
                      <View style={styles.targetField}>
                        <Text style={styles.targetLabel}>REPS</Text>
                        <TextInput
                          style={styles.targetInput}
                          value={exercise.targetReps}
                          onChangeText={value =>
                            updateExercise(exercise.id, {
                              targetReps: value,
                            })
                          }
                          placeholder="8-12"
                          placeholderTextColor="#929B9C"
                        />
                      </View>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => removeExercise(exercise.id)}
                    hitSlop={10}
                    style={styles.removeButton}
                  >
                    <Text style={styles.removeText}>×</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <Pressable
            style={styles.addToggle}
            onPress={() => setLibraryVisible(value => !value)}
          >
            <Text style={styles.addToggleText}>
              {libraryVisible ? '−  HIDE EXERCISE LIBRARY' : '+  ADD EXERCISE'}
            </Text>
          </Pressable>

          {libraryVisible && (
            <View style={styles.addPanel}>
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search exercises"
                placeholderTextColor="#929B9C"
                autoCorrect={false}
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.categoryList}
              >
                {MUSCLE_GROUPS.map(group => {
                  const active = selectedGroup === group;
                  return (
                    <Pressable
                      key={group}
                      onPress={() => setSelectedGroup(group)}
                      style={[
                        styles.categoryChip,
                        active && styles.categoryChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.categoryText,
                          active && styles.categoryTextActive,
                        ]}
                      >
                        {group}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.resultCount}>
                {filteredExercises.length} EXERCISES
              </Text>

              {filteredExercises.length === 0 ? (
                <Text style={styles.emptyText}>No matching exercises.</Text>
              ) : (
                <View style={styles.libraryResults}>
                  {filteredExercises.map(exercise => (
                    <Pressable
                      key={exercise.name}
                      style={styles.libraryRow}
                      onPress={() => selectLibraryExercise(exercise.name)}
                    >
                      <View style={styles.libraryRowText}>
                        <Text style={styles.libraryName}>{exercise.name}</Text>
                        <Text style={styles.libraryGroup}>
                          {exercise.muscleGroup.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.selectText}>ADD +</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={styles.customArea}>
                <Text style={styles.customHeading}>CUSTOM EXERCISE</Text>
                <TextInput
                  style={styles.searchInput}
                  value={exerciseName}
                  onChangeText={setExerciseName}
                  placeholder="Exercise name"
                  placeholderTextColor="#929B9C"
                />
                <View style={styles.customTargets}>
                  <View style={styles.customTargetField}>
                    <Text style={styles.targetLabel}>SETS</Text>
                    <TextInput
                      style={styles.customTargetInput}
                      keyboardType="number-pad"
                      value={sets}
                      onChangeText={setSets}
                    />
                  </View>
                  <View style={styles.customTargetField}>
                    <Text style={styles.targetLabel}>REPS</Text>
                    <TextInput
                      style={styles.customTargetInput}
                      value={reps}
                      onChangeText={setReps}
                      placeholder="8-12"
                      placeholderTextColor="#929B9C"
                    />
                  </View>
                </View>
                <Pressable
                  style={styles.addCustomButton}
                  onPress={handleAddExercise}
                >
                  <Text style={styles.addCustomText}>ADD CUSTOM EXERCISE</Text>
                </Pressable>
              </View>
            </View>
          )}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <Pressable
            style={({ pressed }) => [
              styles.saveButton,
              pressed && styles.savePressed,
            ]}
            onPress={handleSave}
          >
            <Text style={styles.saveText}>SAVE CHANGES</Text>
          </Pressable>
        </View>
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
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 22,
  },
  topBar: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    minWidth: 72,
    paddingVertical: 5,
  },
  backText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  topLabel: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.8,
    fontFamily: 'Roboto',
  },
  topSpacer: {
    width: 72,
  },
  header: {
    marginTop: 34,
    marginBottom: 28,
  },
  titleInput: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    padding: 0,
    fontFamily: 'Roboto',
  },
  summary: {
    color: '#929B9C',
    fontSize: 11,
    letterSpacing: 1,
    marginTop: 12,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1.6,
    fontFamily: 'Roboto',
  },
  sectionCount: {
    color: '#929B9C',
    fontSize: 10,
    fontFamily: 'Roboto',
  },
  emptyText: {
    color: '#929B9C',
    fontSize: 13,
    paddingVertical: 18,
    fontFamily: 'Roboto',
  },
  exerciseList: {
    borderTopWidth: 1,
    borderTopColor: '#394344',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#394344',
    gap: 12,
  },
  exerciseIndex: {
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: '#293233',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  indexText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  exerciseFields: {
    flex: 1,
    minWidth: 0,
  },
  exerciseNameInput: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: 'bold',
    padding: 0,
    minHeight: 25,
    fontFamily: 'Roboto',
  },
  targetsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 15,
  },
  targetField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  targetLabel: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  targetInput: {
    minWidth: 40,
    color: '#D5DADA',
    fontSize: 12,
    paddingVertical: 3,
    paddingHorizontal: 6,
    backgroundColor: '#293233',
    borderRadius: 3,
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
  targetDivider: {
    width: 1,
    height: 15,
    backgroundColor: '#465051',
  },
  removeButton: {
    width: 28,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: {
    color: '#929B9C',
    fontSize: 23,
    lineHeight: 25,
    fontWeight: '300',
  },
  addToggle: {
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#394344',
  },
  addToggleText: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  addPanel: {
    paddingTop: 16,
  },
  searchInput: {
    color: '#F2F4F4',
    backgroundColor: '#293233',
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 13,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  categoryList: {
    gap: 7,
    paddingBottom: 12,
  },
  categoryChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 4,
    backgroundColor: '#293233',
  },
  categoryChipActive: {
    backgroundColor: '#EF4444',
  },
  categoryText: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  resultCount: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 3,
    marginBottom: 5,
    fontFamily: 'Roboto',
  },
  libraryResults: {
    maxHeight: 260,
  },
  libraryRow: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#303839',
    gap: 10,
  },
  libraryRowText: {
    flex: 1,
  },
  libraryName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  libraryGroup: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 0.8,
    marginTop: 3,
    fontFamily: 'Roboto',
  },
  selectText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  customArea: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 16,
    paddingTop: 15,
  },
  customHeading: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.3,
    marginBottom: 12,
    fontFamily: 'Roboto',
  },
  customTargets: {
    flexDirection: 'row',
    gap: 12,
  },
  customTargetField: {
    flex: 1,
  },
  customTargetInput: {
    color: '#F2F4F4',
    backgroundColor: '#293233',
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  addCustomButton: {
    backgroundColor: '#293233',
    borderRadius: 4,
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 12,
  },
  addCustomText: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  footer: {
    paddingHorizontal: 22,
    paddingTop: 12,
    backgroundColor: '#202829',
    borderTopWidth: 1,
    borderTopColor: '#303839',
  },
  saveButton: {
    minHeight: 54,
    backgroundColor: '#EF4444',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    fontFamily: 'Roboto',
  },
  notFound: {
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 18,
  },
  notFoundTitle: {
    color: '#F2F4F4',
    fontSize: 22,
    fontFamily: 'Roboto',
  },
});
