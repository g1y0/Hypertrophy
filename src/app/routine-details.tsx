
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Exercise, useWorkouts } from '../context/WorkoutContext';

type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Core';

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
] as const;

const EXERCISE_DATABASE: LibraryExercise[] = [
  // Chest
  { name: 'Bench Press', muscleGroup: 'Chest' },
  { name: 'Incline Bench Press', muscleGroup: 'Chest' },
  { name: 'Decline Bench Press', muscleGroup: 'Chest' },
  { name: 'Dumbbell Bench Press', muscleGroup: 'Chest' },
  { name: 'Incline Dumbbell Press', muscleGroup: 'Chest' },
  { name: 'Chest Fly', muscleGroup: 'Chest' },
  { name: 'Cable Crossover', muscleGroup: 'Chest' },
  { name: 'Push-Up', muscleGroup: 'Chest' },
  { name: 'Chest Press Machine', muscleGroup: 'Chest' },

  // Back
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

  // Shoulders
  { name: 'Overhead Press', muscleGroup: 'Shoulders' },
  { name: 'Dumbbell Shoulder Press', muscleGroup: 'Shoulders' },
  { name: 'Arnold Press', muscleGroup: 'Shoulders' },
  { name: 'Lateral Raise', muscleGroup: 'Shoulders' },
  { name: 'Dumbbell Front Raise', muscleGroup: 'Shoulders' },
  { name: 'Reverse Fly', muscleGroup: 'Shoulders' },
  { name: 'Face Pull', muscleGroup: 'Shoulders' },
  { name: 'Machine Shoulder Press', muscleGroup: 'Shoulders' },

  // Biceps
  { name: 'Barbell Curl', muscleGroup: 'Biceps' },
  { name: 'Dumbbell Curl', muscleGroup: 'Biceps' },
  { name: 'Hammer Curl', muscleGroup: 'Biceps' },
  { name: 'Preacher Curl', muscleGroup: 'Biceps' },
  { name: 'Incline Dumbbell Curl', muscleGroup: 'Biceps' },
  { name: 'Cable Curl', muscleGroup: 'Biceps' },
  { name: 'Concentration Curl', muscleGroup: 'Biceps' },

  // Triceps
  { name: 'Triceps Pushdown', muscleGroup: 'Triceps' },
  { name: 'Overhead Triceps Extension', muscleGroup: 'Triceps' },
  { name: 'Skull Crusher', muscleGroup: 'Triceps' },
  { name: 'Close-Grip Bench Press', muscleGroup: 'Triceps' },
  { name: 'Triceps Kickback', muscleGroup: 'Triceps' },
  { name: 'Rope Pushdown', muscleGroup: 'Triceps' },

  // Legs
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

  // Core
  { name: 'Crunch', muscleGroup: 'Core' },
  { name: 'Cable Crunch', muscleGroup: 'Core' },
  { name: 'Plank', muscleGroup: 'Core' },
  { name: 'Hanging Leg Raise', muscleGroup: 'Core' },
  { name: 'Reverse Crunch', muscleGroup: 'Core' },
  { name: 'Russian Twist', muscleGroup: 'Core' },
  { name: 'Ab Wheel Rollout', muscleGroup: 'Core' },
];

export default function RoutineDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { routineId } = useLocalSearchParams<{ routineId: string }>();
  const { routines, updateRoutine } = useWorkouts();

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
    onConfirm?: () => void;
  } | null>(null);

  useEffect(() => {
    if (routine) {
      setRoutineName(routine.name);
      setExercises(routine.exercises.map(exercise => ({ ...exercise })));
    }
  }, [routine?.id]);

  if (!routine) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Routine not found</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>GO BACK</Text>
        </Pressable>
      </View>
    );
  }

  const filteredExercises = EXERCISE_DATABASE.filter(exercise => {
    const matchesGroup =
      selectedGroup === 'All' ||
      exercise.muscleGroup === selectedGroup;

    const matchesSearch = exercise.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());

    return matchesGroup && matchesSearch;
  });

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
    const name = exerciseName.trim();
    const setCount = Number(sets);
    const repCount = reps.trim();

    if (
      !name ||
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
      name,
      targetSets: setCount,
      targetReps: repCount,
    };

    setExercises(current => [...current, newExercise]);

    setExerciseName('');
    setSets('3');
    setReps('10');
    setSearchQuery('');
    setSelectedGroup('All');
  };

  const handleSave = () => {
    const name = routineName.trim();

    if (!name) {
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
        message:
          'Check that every exercise has a name, valid sets, and reps.',
        buttonText: 'GOT IT',
      });
      return;
    }

    updateRoutine(
      routine.id,
      name,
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
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹  BACK TO ROUTINES</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>EDIT ROUTINE</Text>
          <Text style={styles.title}>Routine Details</Text>
          <Text style={styles.subtitle}>
            Changes will only apply after saving.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>ROUTINE NAME</Text>
        <TextInput
          style={styles.input}
          value={routineName}
          onChangeText={setRoutineName}
          placeholder="Routine name"
          placeholderTextColor="#929B9C"
        />

        <Text style={styles.sectionTitle}>
          EXERCISES ({exercises.length})
        </Text>

        {exercises.length === 0 ? (
          <Text style={styles.empty}>No exercises added yet.</Text>
        ) : (
          exercises.map((exercise, index) => (
            <View key={exercise.id} style={styles.exerciseCard}>
              <View style={styles.exerciseTop}>
                <View style={styles.exerciseNumber}>
                  <Text style={styles.number}>{index + 1}</Text>
                </View>

                <Text style={styles.exerciseHeading}>
                  EXERCISE {index + 1}
                </Text>

                <Pressable
                  onPress={() => removeExercise(exercise.id)}
                  hitSlop={8}
                >
                  <Text style={styles.removeText}>REMOVE</Text>
                </Pressable>
              </View>

              <Text style={styles.label}>EXERCISE NAME</Text>
              <TextInput
                style={styles.input}
                value={exercise.name}
                onChangeText={value =>
                  updateExercise(exercise.id, { name: value })
                }
                placeholder="Exercise name"
                placeholderTextColor="#929B9C"
              />

              <View style={styles.row}>
                <View style={styles.field}>
                  <Text style={styles.label}>SETS</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="number-pad"
                    value={String(exercise.targetSets)}
                    onChangeText={value =>
                      updateExercise(exercise.id, {
                        targetSets: value === '' ? 0 : Number(value),
                      })
                    }
                  />
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>REPS</Text>
                  <TextInput
                    style={styles.input}
                    value={exercise.targetReps}
                    onChangeText={value =>
                      updateExercise(exercise.id, { targetReps: value })
                    }
                    placeholder="e.g. 8-12"
                    placeholderTextColor="#929B9C"
                  />
                </View>
              </View>
            </View>
          ))
        )}

        <View style={styles.form}>
          <Text style={styles.sectionTitle}>ADD EXERCISE</Text>

          <Pressable
            style={styles.libraryButton}
            onPress={() => setLibraryVisible(current => !current)}
          >
            <View>
              <Text style={styles.libraryButtonTitle}>
                BROWSE EXERCISE LIBRARY
              </Text>
              <Text style={styles.libraryButtonSubtitle}>
                Choose from {EXERCISE_DATABASE.length} exercises
              </Text>
            </View>

            <Text style={styles.libraryButtonArrow}>
              {libraryVisible ? '−' : '+'}
            </Text>
          </Pressable>

          {libraryVisible && (
            <View style={styles.library}>
              <Text style={styles.label}>SEARCH EXERCISES</Text>

              <TextInput
                style={styles.input}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search exercises..."
                placeholderTextColor="#929B9C"
                autoCorrect={false}
              />

              <Text style={styles.label}>MUSCLE GROUP</Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                style={styles.categoryScroll}
                contentContainerStyle={styles.categoryContent}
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
                {filteredExercises.length} EXERCISES FOUND
              </Text>

              {filteredExercises.length === 0 ? (
                <Text style={styles.noResults}>
                  No exercises found. Try another search.
                </Text>
              ) : (
                <ScrollView
                  style={styles.exerciseList}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator
                >
                  {filteredExercises.map(exercise => (
                    <Pressable
                      key={exercise.name}
                      style={styles.libraryItem}
                      onPress={() => selectLibraryExercise(exercise.name)}
                    >
                      <View style={styles.libraryItemText}>
                        <Text style={styles.libraryExerciseName}>
                          {exercise.name}
                        </Text>
                        <Text style={styles.libraryMuscleGroup}>
                          {exercise.muscleGroup.toUpperCase()}
                        </Text>
                      </View>

                      <Text style={styles.selectText}>SELECT +</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}
            </View>
          )}

          <View style={styles.customDivider}>
            <Text style={styles.customDividerText}>
              OR ADD CUSTOM EXERCISE
            </Text>
          </View>

          <Text style={styles.label}>EXERCISE NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Bench Press"
            placeholderTextColor="#929B9C"
            value={exerciseName}
            onChangeText={setExerciseName}
          />

          <View style={styles.row}>
            <View style={styles.field}>
              <Text style={styles.label}>SETS</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                value={sets}
                onChangeText={setSets}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>REPS</Text>
              <TextInput
                style={styles.input}
                value={reps}
                onChangeText={setReps}
                placeholder="e.g. 8-12"
                placeholderTextColor="#929B9C"
              />
            </View>
          </View>

          <Pressable style={styles.addButton} onPress={handleAddExercise}>
            <Text style={styles.addButtonText}>ADD EXERCISE</Text>
          </Pressable>
        </View>

        <Pressable style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>SAVE CHANGES</Text>
        </Pressable>

        <View style={{ height: 35 }} />
      </ScrollView>

      <Modal
        transparent
        visible={notification !== null}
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
                const confirmAction = notification?.onConfirm;
                setNotification(null);
                confirmAction?.();
              }}
            >
              <Text style={styles.notificationButtonText}>
                {notification?.buttonText}
              </Text>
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
  content: {
    paddingHorizontal: 20,
  },
  back: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  header: {
    marginTop: 30,
    marginBottom: 25,
  },
  eyebrow: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 30,
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 2,
    marginBottom: 14,
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  empty: {
    color: '#929B9C',
    fontSize: 13,
    marginBottom: 20,
    fontFamily: 'Roboto',
  },
  exerciseCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 15,
    marginBottom: 10,
  },
  exerciseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  exerciseNumber: {
    width: 28,
    height: 28,
    backgroundColor: '#202829',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderRadius: 5,
  },
  number: {
    color: '#EF4444',
    fontFamily: 'Roboto',
  },
  exerciseHeading: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    flex: 1,
    fontFamily: 'Roboto',
  },
  removeText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  label: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 8,
    fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 13,
    color: '#F2F4F4',
    fontSize: 14,
    marginBottom: 16,
    fontFamily: 'Roboto',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  field: {
    flex: 1,
  },
  form: {
    marginTop: 18,
    padding: 16,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
  },
  libraryButton: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 5,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  libraryButtonTitle: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  libraryButtonSubtitle: {
    color: '#929B9C',
    fontSize: 11,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  libraryButtonArrow: {
    color: '#EF4444',
    fontSize: 24,
    fontFamily: 'Roboto',
  },
  library: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 12,
    marginBottom: 8,
  },
  categoryScroll: {
    marginBottom: 14,
  },
  categoryContent: {
    gap: 7,
    paddingRight: 5,
  },
  categoryChip: {
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 4,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
  },
  categoryChipActive: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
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
    marginBottom: 8,
    fontFamily: 'Roboto',
  },
  noResults: {
    color: '#929B9C',
    fontSize: 12,
    paddingVertical: 15,
    fontFamily: 'Roboto',
  },
  exerciseList: {
    maxHeight: 240,
    flexGrow: 0,
  },
  libraryItem: {
    minHeight: 55,
    borderTopWidth: 1,
    borderTopColor: '#303839',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 8,
  },
  libraryItemText: {
    flex: 1,
  },
  libraryExerciseName: {
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  libraryMuscleGroup: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  selectText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  customDivider: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 10,
    marginBottom: 16,
    paddingTop: 14,
  },
  customDividerText: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  addButton: {
    backgroundColor: '#465051',
    padding: 15,
    alignItems: 'center',
    borderRadius: 5,
    marginTop: 2,
  },
  addButtonText: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  saveButton: {
    backgroundColor: '#EF4444',
    padding: 17,
    alignItems: 'center',
    borderRadius: 5,
    marginTop: 20,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },

  // Custom notification modal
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
    borderRadius: 8,
    padding: 22,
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
    fontFamily: 'Roboto',
    marginBottom: 12,
  },
  notificationTitle: {
    color: '#F2F4F4',
    fontSize: 20,
    fontWeight: 'bold',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  notificationMessage: {
    color: '#929B9C',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  notificationButton: {
    backgroundColor: '#EF4444',
    padding: 14,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 22,
  },
  notificationButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
