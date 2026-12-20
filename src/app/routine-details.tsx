
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { Exercise, useWorkouts } from '../context/WorkoutContext';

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
      Alert.alert(
        'Invalid input',
        'Enter an exercise name, valid sets, and reps.'
      );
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
  };

  const handleSave = () => {
    const name = routineName.trim();

    if (!name) {
      Alert.alert('Invalid name', 'Enter a routine name.');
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
      Alert.alert(
        'Invalid exercise',
        'Check that every exercise has a name, valid sets, and reps.'
      );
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

    Alert.alert('Saved', 'Your routine has been updated.', [
      {
        text: 'OK',
        onPress: () => router.back(),
      },
    ]);
  };

  return (
    <ScrollView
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

      <Text style={styles.sectionTitle}>EXERCISES ({exercises.length})</Text>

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
});
