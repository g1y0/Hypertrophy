import { useFocusEffect, useRouter } from 'expo-router';
import { ComponentRef, useCallback, useRef, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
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

export default function CreateRoutineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addRoutine } = useWorkouts();

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const keepPlace = useRef(false);

  const [name, setName] = useState('');
  const [exercises, setExercises] = useState<Exercise[]>([]);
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

  const hasUnsavedChanges =
    name.trim().length > 0 ||
    exercises.length > 0 ||
    exerciseName.trim().length > 0 ||
    sets !== '3' ||
    reps !== '10';

  const handleExitAttempt = useCallback(() => {
    if (!hasUnsavedChanges) {
      router.back();
      return;
    }

    setNotification({
      title: 'UNSAVED ROUTINE',
      message:
        'Your routine has not been saved. Are you sure you want to exit? Your changes will be lost.',
      buttonText: 'EXIT',
      secondaryButtonText: 'KEEP EDITING',
      onConfirm: () => router.back(),
    });
  }, [hasUnsavedChanges, router]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          handleExitAttempt();
          return true;
        }
      );
      return () => subscription.remove();
    }, [handleExitAttempt])
  );

  const filteredExercises = EXERCISE_DATABASE.filter(exercise => {
    const matchesGroup =
      selectedGroup === 'All' || exercise.muscleGroup === selectedGroup;
    const matchesSearch = exercise.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    return matchesGroup && matchesSearch;
  });

  const addLibraryExercise = (selectedExerciseName: string) => {
    const setCount = Number(sets);

    const newExercise: Exercise = {
      id: `${Date.now()}-${Math.random()}`,
      name: selectedExerciseName,
      // Uses the SETS and REPS fields, or 3 x 10 if they are empty or invalid.
      targetSets: Number.isInteger(setCount) && setCount > 0 ? setCount : 3,
      targetReps: reps.trim() || '10',
    };

    keepPlace.current = true;
    setExercises(current => [...current, newExercise]);
  };

  // New rows appear above the library, so scroll by the same amount
  // to keep the library where it is on screen.
  const handleContentSizeChange = (width: number, height: number) => {
    const added = height - contentHeight.current;
    contentHeight.current = height;

    if (keepPlace.current && added > 0) {
      keepPlace.current = false;
      scrollRef.current?.scrollTo({
        y: scrollY.current + added,
        animated: false,
      });
    }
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
  };

  const removeExercise = (exerciseId: string) => {
    setExercises(current =>
      current.filter(exercise => exercise.id !== exerciseId)
    );
  };

  const saveRoutine = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNotification({
        title: 'ROUTINE NAME REQUIRED',
        message: 'Please enter a name before saving your routine.',
        buttonText: 'GOT IT',
      });
      return;
    }

    addRoutine(
      trimmed,
      exercises.map(exercise => ({
        ...exercise,
        name: exercise.name.trim(),
        targetReps: exercise.targetReps.trim(),
      }))
    );

    setNotification({
      title: 'ROUTINE SAVED',
      message: 'Your new routine has been successfully created.',
      buttonText: 'DONE',
      onConfirm: () => router.back(),
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
        onScroll={event => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onContentSizeChange={handleContentSizeChange}
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 28,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <Pressable onPress={handleExitAttempt} hitSlop={10}>
          <Text style={styles.back}>‹  BACK</Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.title}>Create Routine</Text>
        </View>

        <Text style={styles.sectionTitle}>ROUTINE NAME</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Upper Body"
          placeholderTextColor="#929B9C"
          value={name}
          onChangeText={setName}
          maxLength={30}
          returnKeyType="done"
        />

        <View style={styles.exerciseSection}>
          <View style={styles.sectionHeadingRow}>
            <Text style={styles.sectionTitle}>EXERCISES</Text>
            <Text style={styles.count}>{exercises.length}</Text>
          </View>

          {exercises.length === 0 ? (
            <Text style={styles.empty}>No exercises added yet.</Text>
          ) : (
            exercises.map((exercise, index) => (
              <View key={exercise.id} style={styles.exerciseRow}>
                <Text style={styles.exerciseNumber}>{index + 1}</Text>
                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName}>{exercise.name}</Text>
                  <Text style={styles.exerciseDetails}>
                    {exercise.targetSets} sets · {exercise.targetReps} reps
                  </Text>
                </View>
                <Pressable
                  onPress={() => removeExercise(exercise.id)}
                  hitSlop={10}
                  style={styles.removeButton}
                >
                  <Text style={styles.removeText}>REMOVE</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>

        <View style={styles.addSection}>
          <Text style={styles.sectionTitle}>ADD EXERCISE</Text>

          <Pressable
            style={styles.libraryToggle}
            onPress={() => setLibraryVisible(current => !current)}
          >
            <Text style={styles.libraryToggleText}>Browse exercise library</Text>
            <Text style={styles.libraryToggleIcon}>{libraryVisible ? '−' : '+'}</Text>
          </Pressable>

          {libraryVisible && (
            <View style={styles.library}>
              <TextInput
                style={styles.input}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search exercises..."
                placeholderTextColor="#929B9C"
                autoCorrect={false}
              />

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
                      style={[styles.categoryChip, active && styles.categoryChipActive]}
                    >
                      <Text style={[styles.categoryText, active && styles.categoryTextActive]}>
                        {group}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.resultCount}>{filteredExercises.length} exercises</Text>
              {filteredExercises.length === 0 ? (
                <Text style={styles.noResults}>No exercises found.</Text>
              ) : (
                <ScrollView
                  style={styles.exerciseList}
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator
                >
                  {filteredExercises.map(exercise => {
                    const added = exercises.some(
                      item =>
                        item.name.trim().toLowerCase() ===
                        exercise.name.toLowerCase()
                    );

                    return (
                    <Pressable
                      key={exercise.name}
                      disabled={added}
                      style={({ pressed }) => [
                        styles.libraryItem,
                        pressed && styles.libraryItemPressed,
                      ]}
                      onPress={() => addLibraryExercise(exercise.name)}
                    >
                      <View style={styles.libraryItemText}>
                        <Text style={styles.libraryExerciseName}>{exercise.name}</Text>
                        <Text style={styles.libraryMuscleGroup}>{exercise.muscleGroup.toUpperCase()}</Text>
                      </View>
                      <Text style={[styles.selectText, added && styles.addedText]}>
                        {added ? 'ADDED ✓' : 'ADD +'}
                      </Text>
                    </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          )}

          <TextInput
            style={styles.input}
            placeholder="Exercise name"
            placeholderTextColor="#929B9C"
            value={exerciseName}
            onChangeText={setExerciseName}
            returnKeyType="next"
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

        <Pressable style={styles.saveButton} onPress={saveRoutine}>
          <Text style={styles.saveButtonText}>SAVE ROUTINE</Text>
        </Pressable>
      </ScrollView>

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        secondaryButtonText={notification?.secondaryButtonText}
        onClose={() => setNotification(null)}
        onConfirm={notification?.onConfirm}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { flex: 1, backgroundColor: '#202829' },
  container: { flex: 1, backgroundColor: '#202829' },
  content: { paddingHorizontal: 20 },
  back: {
    color: '#EF4444', fontSize: 11, fontWeight: 'bold',
    letterSpacing: 1, fontFamily: 'Roboto',
  },
  header: { marginTop: 28, marginBottom: 26 },
  title: {
    color: '#F2F4F4', fontSize: 29, fontWeight: '400',
    fontFamily: 'Roboto',
  },
  sectionTitle: {
    color: '#929B9C', fontSize: 10, fontWeight: 'bold',
    letterSpacing: 1.3, marginBottom: 11, fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#293233', color: '#F2F4F4',
    borderRadius: 4, paddingHorizontal: 12, paddingVertical: 12,
    fontSize: 14, marginBottom: 13, fontFamily: 'Roboto',
  },
  exerciseSection: { marginTop: 15, marginBottom: 25 },
  sectionHeadingRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 8,
  },
  count: { color: '#929B9C', fontSize: 11, fontFamily: 'Roboto' },
  empty: {
    color: '#929B9C', fontSize: 12, paddingVertical: 13,
    borderTopWidth: 1, borderTopColor: '#394344', fontFamily: 'Roboto',
  },
  exerciseRow: {
    minHeight: 58, flexDirection: 'row', alignItems: 'center',
    borderTopWidth: 1, borderTopColor: '#394344', paddingVertical: 9, gap: 12,
  },
  exerciseNumber: {
    width: 18, color: '#EF4444', fontSize: 12,
    fontWeight: 'bold', fontFamily: 'Roboto',
  },
  exerciseInfo: { flex: 1, minWidth: 0 },
  exerciseName: { color: '#F2F4F4', fontSize: 13, fontFamily: 'Roboto' },
  exerciseDetails: { color: '#929B9C', fontSize: 10, marginTop: 4, fontFamily: 'Roboto' },
  removeButton: { paddingVertical: 8, paddingLeft: 8 },
  removeText: { color: '#EF7777', fontSize: 9, fontWeight: 'bold', fontFamily: 'Roboto' },
  addSection: { marginBottom: 20 },
  libraryToggle: {
    minHeight: 43, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', borderBottomWidth: 1,
    borderTopWidth: 1, borderColor: '#394344', marginBottom: 14,
  },
  libraryToggleText: { color: '#F2F4F4', fontSize: 12, fontFamily: 'Roboto' },
  libraryToggleIcon: { color: '#EF4444', fontSize: 20, fontFamily: 'Roboto' },
  library: { marginBottom: 12 },
  categoryScroll: { marginBottom: 10 },
  categoryContent: { gap: 6, paddingRight: 4 },
  categoryChip: {
    paddingVertical: 7, paddingHorizontal: 10, borderRadius: 3,
    backgroundColor: '#293233',
  },
  categoryChipActive: { backgroundColor: '#EF4444' },
  categoryText: { color: '#B7C0C0', fontSize: 9, fontFamily: 'Roboto' },
  categoryTextActive: { color: '#FFFFFF' },
  resultCount: { color: '#929B9C', fontSize: 9, marginBottom: 5, fontFamily: 'Roboto' },
  noResults: { color: '#929B9C', fontSize: 11, paddingVertical: 12, fontFamily: 'Roboto' },
  exerciseList: { maxHeight: 220, flexGrow: 0 },
  libraryItem: {
    minHeight: 46, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', borderTopWidth: 1,
    borderTopColor: '#394344', paddingVertical: 8, gap: 8,
  },
  libraryItemText: { flex: 1 },
  libraryItemPressed: { opacity: 0.5 },
  addedText: { color: '#929B9C' },
  libraryExerciseName: { color: '#F2F4F4', fontSize: 12, fontFamily: 'Roboto' },
  libraryMuscleGroup: { color: '#929B9C', fontSize: 9, marginTop: 3, fontFamily: 'Roboto' },
  selectText: { color: '#EF4444', fontSize: 9, fontWeight: 'bold', fontFamily: 'Roboto' },
  label: { color: '#929B9C', fontSize: 9, letterSpacing: 1, marginBottom: 6, fontFamily: 'Roboto' },
  row: { flexDirection: 'row', gap: 10 },
  field: { flex: 1 },
  addButton: {
    backgroundColor: '#293233', paddingVertical: 13,
    alignItems: 'center', borderRadius: 4, marginTop: 1,
  },
  addButtonText: {
    color: '#EF4444', fontSize: 10, fontWeight: 'bold',
    letterSpacing: 1, fontFamily: 'Roboto',
  },
  saveButton: {
    backgroundColor: '#EF4444', paddingVertical: 15,
    borderRadius: 4, alignItems: 'center', marginTop: 4,
  },
  saveButtonText: {
    color: '#FFFFFF', fontWeight: 'bold', fontSize: 11,
    letterSpacing: 1.1, fontFamily: 'Roboto',
  },
});
