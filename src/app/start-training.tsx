
import { useAudioPlayer } from 'expo-audio';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Keyboard,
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
import {
  Routine,
  SessionExercise,
  WorkoutRecord,
  WorkoutSet,
  useWorkouts,
} from '../context/WorkoutContext';

type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Core'
  | 'Custom';

type ExerciseWeightMode = 'kg' | 'lbs' | 'bw';
type TrainingSessionExercise = SessionExercise & {
  weightUnit?: ExerciseWeightMode;
};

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

function findPreviousExercise(
  exerciseName: string,
  workoutHistory: WorkoutRecord[]
): SessionExercise | undefined {
  for (const workout of workoutHistory) {
    const match = workout.exercises.find(
      exercise =>
        normalizeExerciseName(exercise.name) ===
        normalizeExerciseName(exerciseName)
    );

    if (match) return match;
  }

  return undefined;
}

function isBodyweightSet(set: WorkoutSet) {
  return set.isBodyweight === true;
}

function getExerciseMode(
  exercise: SessionExercise,
  defaultUnit: 'kg' | 'lbs'
): ExerciseWeightMode {
  if (exercise.sets.some(isBodyweightSet)) {
    return 'bw';
  }

  return defaultUnit;
}

function createSession(
  routine: Routine,
  workoutHistory: WorkoutRecord[],
  defaultUnit: 'kg' | 'lbs'
): TrainingSessionExercise[] {
  return routine.exercises.map(exercise => {
    const previousExercise = findPreviousExercise(
      exercise.name,
      workoutHistory
    );

    const previousSets = previousExercise?.sets ?? [];
    const defaultReps = parseInt(exercise.targetReps, 10) || 10;

    return {
      id: exercise.id,
      name: exercise.name,
      weightUnit: previousSets.some(isBodyweightSet) ? 'bw' : defaultUnit,
      sets: Array.from({ length: exercise.targetSets }, (_, index) => {
        const previousSet =
          previousSets[index] ??
          previousSets[previousSets.length - 1];

        return {
          id: `${Date.now()}-${Math.random()}`,
          weight: previousSet?.weight ?? 0,
          reps: previousSet?.reps ?? defaultReps,
          completed: false,
          isBodyweight: previousSet?.isBodyweight ?? false,
        };
      }),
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

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds
  ).padStart(2, '0')}`;
}

const KG_TO_LBS = 2.2046226218;

function convertWeight(weight: number, unit: 'kg' | 'lbs') {
  return unit === 'lbs' ? weight * KG_TO_LBS : weight;
}

function storeWeight(weight: number, unit: 'kg' | 'lbs') {
  return unit === 'lbs' ? weight / KG_TO_LBS : weight;
}

function formatWeight(weight: number, unit: 'kg' | 'lbs') {
  const converted = convertWeight(weight, unit);
  return Number(converted.toFixed(2)).toString();
}

export default function StartTrainingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const {
    routines,
    workoutHistory,
    saveWorkout,
    addRoutine,
    activeWorkout,
    updateActiveWorkout,
    clearActiveWorkout,
    restTimer,
    updateRestTimer,
    weightUnit,
    customExercises,
    addCustomExerciseToDatabase,
  } = useWorkouts();

  const [selected, setSelected] = useState<Routine | null>(null);
  const [sessionExercises, setSessionExercises] = useState<TrainingSessionExercise[]>([]);
  const [sessionStart, setSessionStart] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);

  const [newExercise, setNewExercise] = useState('');
  const [addExerciseVisible, setAddExerciseVisible] = useState(false);

  const [previousSetIds, setPreviousSetIds] = useState<string[]>([]);
  const [editedWeightIds, setEditedWeightIds] = useState<string[]>([]);
  const [editedRepIds, setEditedRepIds] = useState<string[]>([]);
  // Keep active text entry outside React state so each keystroke does not
  // re-render the entire workout screen or trigger an active-workout save.
  const weightDrafts = useRef<Record<string, string>>({});
  const repDrafts = useRef<Record<string, string>>({});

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

  const backButtonScale = useRef(new Animated.Value(1)).current;
  const backButtonOpacity = useRef(new Animated.Value(1)).current;

  const setCompletePlayer = useAudioPlayer(
    require('../../assets/sounds/set-complete.wav')
  );

  const workoutCompletePlayer = useAudioPlayer(
    require('../../assets/sounds/congrats-finish-cut.wav')
  );

  const setCheckAnimations = useRef<Record<string, Animated.Value>>({});

  const getSetCheckAnimation = (setId: string) => {
    if (!setCheckAnimations.current[setId]) {
      setCheckAnimations.current[setId] = new Animated.Value(1);
    }

    return setCheckAnimations.current[setId];
  };

  const animateSetCheck = (setId: string) => {
    const animation = getSetCheckAnimation(setId);

    animation.stopAnimation();
    animation.setValue(1);

    Animated.sequence([
      Animated.spring(animation, {
        toValue: 0.78,
        useNativeDriver: true,
        speed: 35,
        bounciness: 3,
      }),
      Animated.spring(animation, {
        toValue: 1,
        useNativeDriver: true,
        speed: 22,
        bounciness: 9,
      }),
    ]).start();
  };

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

  const allExercises: LibraryExercise[] = [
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
      .map(name => ({
        name,
        muscleGroup: 'Custom' as const,
      })),
  ];

  const filteredExercises = allExercises.filter(exercise => {
    const matchesGroup =
      selectedGroup === 'All' ||
      exercise.muscleGroup === selectedGroup;

    const matchesSearch = exercise.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());

    return matchesGroup && matchesSearch;
  });

  const getExerciseUnit = (
    exercise: TrainingSessionExercise
  ): ExerciseWeightMode => {
    return exercise.weightUnit ?? getExerciseMode(exercise, weightUnit);
  };

  const setExerciseUnit = (
    exerciseId: string,
    nextUnit: ExerciseWeightMode
  ) => {
    setSessionExercises(current =>
      current.map(exercise => {
        if (exercise.id !== exerciseId) return exercise;

        return {
          ...exercise,
          weightUnit: nextUnit,
          sets: exercise.sets.map(set => ({
            ...set,
            isBodyweight: nextUnit === 'bw',
          })),
        };
      })
    );

  };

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

    setSessionExercises(
      activeWorkout.exercises.map(exercise => ({
        ...exercise,
        weightUnit:
          (exercise as TrainingSessionExercise).weightUnit ??
          (exercise.sets.some(isBodyweightSet) ? 'bw' : weightUnit),
      }))
    );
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
    weightDrafts.current = {};
    repDrafts.current = {};
  }, [activeWorkout, selected, routines, weightUnit]);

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

  useEffect(() => {
    if (sessionStart === null) return;

    const interval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - sessionStart) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [sessionStart]);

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
    const session = createSession(routine, workoutHistory, weightUnit);
    const startedAt = Date.now();

    setSelected(routine);
    setSessionExercises(session);

    setPreviousSetIds(
      session.flatMap(exercise =>
        findPreviousExercise(exercise.name, workoutHistory)
          ? exercise.sets.map(set => set.id)
          : []
      )
    );

    setEditedWeightIds([]);
    setEditedRepIds([]);
    weightDrafts.current = {};
    repDrafts.current = {};
    setAddExerciseVisible(false);
    setLibraryVisible(false);

    setSessionStart(startedAt);
    setElapsed(0);

    updateActiveWorkout({
      routineId: routine.id,
      routineName: routine.name,
      exercises: session,
      startedAt,
    });
  };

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
    const currentRemaining =
      restTimer.running && restTimer.endTime
        ? Math.max(
            0,
            Math.ceil((restTimer.endTime - Date.now()) / 1000)
          )
        : restTimer.remainingSeconds;

    const newSeconds = currentRemaining + 30;

    updateRestTimer({
      ...restTimer,
      remainingSeconds: newSeconds,
      running: restTimer.running,
      endTime: restTimer.running
        ? Date.now() + newSeconds * 1000
        : null,
      active: restTimer.active,
    });
  };

  const subtractRestTime = () => {
    const currentRemaining =
      restTimer.running && restTimer.endTime
        ? Math.max(
            0,
            Math.ceil((restTimer.endTime - Date.now()) / 1000)
          )
        : restTimer.remainingSeconds;

    const newSeconds = Math.max(0, currentRemaining - 30);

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
      current.map(exercise => {
        if (exercise.id !== exerciseId) return exercise;

        return {
          ...exercise,
          sets: exercise.sets.map(set =>
            set.id === setId ? { ...set, ...changes } : set
          ),
        };
      })
    );
  };

  const toggleSetCompleted = (
    exerciseId: string,
    setId: string,
    completed: boolean
  ) => {
    animateSetCheck(setId);

    if (completed) {
      setCompletePlayer.seekTo(0);
      setCompletePlayer.play();
    }

    updateSet(exerciseId, setId, { completed });
  };

  const addSet = (exerciseId: string) => {
    const newId = `${Date.now()}-${Math.random()}`;

    setSessionExercises(current =>
      current.map(exercise => {
        if (exercise.id !== exerciseId) return exercise;

        const lastSet = exercise.sets[exercise.sets.length - 1];

        return {
          ...exercise,
          sets: [
            ...exercise.sets,
            {
              id: newId,
              weight: lastSet?.weight ?? 0,
              reps: lastSet?.reps ?? 10,
              completed: false,
              isBodyweight: lastSet?.isBodyweight ?? false,
            },
          ],
        };
      })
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

    delete weightDrafts.current[setId];
    delete repDrafts.current[setId];

    delete setCheckAnimations.current[setId];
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

  const addLibraryExercise = (name: string) => {
    const timestamp = `${Date.now()}-${Math.random()}`;

    setSessionExercises(current => [
      ...current,
      {
        id: timestamp,
        name,
        weightUnit,
        sets: Array.from({ length: 3 }, (_, index) => ({
          id: `${timestamp}-${index}`,
          weight: 0,
          reps: 10,
          completed: false,
          isBodyweight: false,
        })),
      },
    ]);

    setLibraryVisible(false);
    setSearchQuery('');
    setSelectedGroup('All');
    setAddExerciseVisible(false);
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

    const timestamp = `${Date.now()}-${Math.random()}`;

    setSessionExercises(current => [
      ...current,
      {
        id: timestamp,
        name,
        weightUnit,
        sets: Array.from({ length: 3 }, (_, index) => ({
          id: `${timestamp}-${index}`,
          weight: 0,
          reps: 10,
          completed: false,
          isBodyweight: false,
        })),
      },
    ]);

    setNewExercise('');
    setAddExerciseVisible(false);

    const alreadyInDatabase =
      EXERCISE_DATABASE.some(
        exercise =>
          normalizeExerciseName(exercise.name) ===
          normalizeExerciseName(name)
      ) ||
      customExercises.some(
        exercise =>
          normalizeExerciseName(exercise) ===
          normalizeExerciseName(name)
      );

    if (!alreadyInDatabase) {
      setNotification({
        title: 'ADD TO DATABASE?',
        message: `Do you want to add "${name}" to the database?`,
        buttonText: 'ADD TO DATABASE',
        secondaryButtonText: 'NO',
        onConfirm: () => {
          addCustomExerciseToDatabase(name);
        },
      });
    }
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
        weightDrafts.current = {};
        repDrafts.current = {};
        setAddExerciseVisible(false);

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

    const completedExercises = sessionExercises
      .map(exercise => ({
        ...exercise,
        sets: exercise.sets.filter(set => set.completed),
      }))
      .filter(exercise => exercise.sets.length > 0);

    const record: WorkoutRecord = {
      id: Date.now().toString(),
      routineName: selected.name,
      date,
      duration: Math.floor((Date.now() - sessionStart) / 1000),
      exercises: completedExercises,
    };

    saveWorkout(record);

    workoutCompletePlayer.seekTo(0);
    workoutCompletePlayer.play();

    const originalExerciseIds = new Set(
      selected.exercises.map(exercise => exercise.id)
    );

    const addedExercises = sessionExercises.filter(
      exercise => !originalExerciseIds.has(exercise.id)
    );

    if (addedExercises.length === 0) {
      setNotification({
        title: 'WORKOUT COMPLETED',
        message: 'Your completed sets have been successfully recorded.',
        buttonText: 'DONE',
        onConfirm: () => router.replace('/'),
      });

      return;
    }

    const updatedExercises = [
      ...selected.exercises.map(exercise => ({
        ...exercise,
      })),
      ...addedExercises.map(exercise => ({
        id: exercise.id,
        name: exercise.name,
        targetSets: Math.max(1, exercise.sets.length),
        targetReps: String(exercise.sets[0]?.reps || 10),
      })),
    ];

    const exerciseNames = addedExercises
      .map(exercise => `• ${exercise.name}`)
      .join('\n');

    const updatedRoutineName = `Updated ${selected.name}`;

    setNotification({
      title: 'CREATE UPDATED ROUTINE?',
      message:
        `Would you like to create a new routine named "${updatedRoutineName}"?\n\n` +
        `ADDITIONAL EXERCISES (${addedExercises.length}):\n\n` +
        `${exerciseNames}\n\n` +
        `Your original routine will remain unchanged.`,
      buttonText: 'CREATE ROUTINE',
      secondaryButtonText: 'NO',
      onConfirm: () => {
        addRoutine(updatedRoutineName, updatedExercises);
        router.replace('/');
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 15,
            paddingBottom: insets.bottom + 35,
          },
        ]}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.topBar}>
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

          {selected && (
            <Pressable style={styles.topFinishButton} onPress={finishWorkout}>
              <Text style={styles.topFinishText}>FINISH</Text>
            </Pressable>
          )}
        </View>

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
            <View style={styles.workoutHeading}>
              <View style={styles.workoutHeadingText}>
                <Text style={[styles.title, styles.workoutTitle]} numberOfLines={2}>
                  {selected.name}
                </Text>
                <Text style={styles.compactTimer}>{formatTime(elapsed)}</Text>
              </View>
              <Text style={styles.workoutLiveLabel}>IN PROGRESS</Text>
            </View>

            <View style={styles.restTimerCard}>
              <View style={styles.restTimerHeader}>
                <View>
                  <Text style={styles.restTimerLabel}>REST TIMER</Text>
                  <Text style={styles.restTimerSubtitle}>
                    {restTimer.running
                      ? 'REST IN PROGRESS'
                      : restTimer.active
                        ? 'REST PAUSED'
                        : 'READY'}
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
                  onPress={subtractRestTime}
                >
                  <Text style={styles.restSecondaryText}>-30 SEC</Text>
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
            </View>

            <View style={styles.exerciseHeader}>
              <Text style={styles.sectionTitle}>EXERCISES</Text>
              <Text style={styles.exerciseCount}>
                {sessionExercises.length} TOTAL
              </Text>
            </View>

            {sessionExercises.map((exercise, exerciseIndex) => {
              const exerciseUnit = getExerciseUnit(exercise);

              return (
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
                    <Text style={[styles.columnLabel, styles.setNumberColumn]}>
                      SET
                    </Text>

                    <View style={[styles.weightHeader, styles.valueColumn]}>
                      <Text style={styles.columnLabel}>WEIGHT</Text>

                      <View style={styles.unitToggle}>
                        {(['kg', 'lbs', 'bw'] as const).map(unit => {
                          const active = exerciseUnit === unit;

                          return (
                            <Pressable
                              key={unit}
                              onPress={() => {
                                if (!active) {
                                  setExerciseUnit(exercise.id, unit);
                                }
                              }}
                              style={[
                                styles.unitOption,
                                active && styles.unitOptionActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.unitOptionText,
                                  active && styles.unitOptionTextActive,
                                ]}
                              >
                                {unit.toUpperCase()}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <Text style={[styles.columnLabel, styles.valueColumn]}>
                      REPS
                    </Text>

                    <Text style={[styles.columnLabel, styles.checkColumn]}>
                      DONE
                    </Text>

                    <Text style={[styles.columnLabel, styles.removeColumn]} />
                  </View>

                  {exercise.sets.map((set, index) => (
                    <View
                      key={set.id}
                      style={[
                        styles.setRow,
                        set.completed && styles.completedSetRow,
                      ]}
                    >
                      <Text style={[styles.setNumber, styles.setNumberColumn]}>
                        {index + 1}
                      </Text>

                      {isBodyweightSet(set) ? (
                        <View
                          style={[
                            styles.setInput,
                            styles.valueColumn,
                            styles.bodyweightField,
                          ]}
                        >
                          <Text style={styles.bodyweightText}>BW</Text>
                        </View>
                      ) : (
                        <TextInput
                          style={[
                            styles.setInput,
                            styles.valueColumn,
                            previousSetIds.includes(set.id) &&
                              !editedWeightIds.includes(set.id) &&
                              styles.previousValue,
                          ]}
                          keyboardType="decimal-pad"
                          placeholder=""
                          placeholderTextColor="#929B9C"
                          key={`${set.id}-${exerciseUnit}`}
                          defaultValue={
                            set.weight === 0
                              ? ''
                              : formatWeight(set.weight, exerciseUnit as 'kg' | 'lbs')
                          }
                          selectTextOnFocus
                          returnKeyType="done"
                          blurOnSubmit
                          maxLength={9}
                          onFocus={() => {
                            weightDrafts.current[set.id] =
                              set.weight === 0
                                ? ''
                                : formatWeight(set.weight, exerciseUnit as 'kg' | 'lbs');
                          }}
                          onChangeText={value => {
                            weightDrafts.current[set.id] = value;
                          }}
                          onSubmitEditing={() => Keyboard.dismiss()}
                          onBlur={() => {
                            const draft = weightDrafts.current[set.id];
                            if (draft !== undefined) {
                              const normalized = draft.replace(',', '.').trim();
                              const parsed = normalized === '' ? 0 : Number(normalized);
                              updateSet(exercise.id, set.id, {
                                weight: Number.isFinite(parsed)
                                  ? storeWeight(Math.max(0, parsed), exerciseUnit as 'kg' | 'lbs')
                                  : set.weight,
                              });
                            }

                            delete weightDrafts.current[set.id];
                          }}
                        />
                      )}

                      <TextInput
                        style={[
                          styles.setInput,
                          styles.valueColumn,
                          previousSetIds.includes(set.id) &&
                            !editedRepIds.includes(set.id) &&
                            styles.previousValue,
                        ]}
                        keyboardType="number-pad"
                        placeholder=""
                        placeholderTextColor="#929B9C"
                        selectTextOnFocus
                        returnKeyType="done"
                        blurOnSubmit
                        maxLength={3}
                        defaultValue={set.reps === 0 ? '' : String(set.reps)}
                        onFocus={() => {
                          repDrafts.current[set.id] = set.reps === 0 ? '' : String(set.reps);
                        }}
                        onChangeText={value => {
                          repDrafts.current[set.id] = value;
                        }}
                        onSubmitEditing={() => Keyboard.dismiss()}
                        onBlur={() => {
                          const draft = repDrafts.current[set.id];
                          if (draft !== undefined) {
                            const parsed = parseInt(draft, 10);
                            updateSet(exercise.id, set.id, {
                              reps: draft.trim() === '' ? 0 : Math.max(0, Number.isNaN(parsed) ? set.reps : parsed),
                            });
                          }

                          delete repDrafts.current[set.id];
                        }}
                      />

                      <Animated.View
                        style={[
                          styles.checkButtonAnimationContainer,
                          {
                            transform: [
                              { scale: getSetCheckAnimation(set.id) },
                            ],
                          },
                        ]}
                      >
                        <Pressable
                          style={[
                            styles.checkButton,
                            set.completed && styles.checkButtonActive,
                          ]}
                          onPress={() =>
                            toggleSetCompleted(
                              exercise.id,
                              set.id,
                              !set.completed
                            )
                          }
                        >
                          <Text
                            style={[
                              styles.checkButtonText,
                              set.completed && styles.checkButtonTextActive,
                            ]}
                          >
                            ✓
                          </Text>
                        </Pressable>
                      </Animated.View>

                      <Pressable
                        style={[styles.removeSetButton, styles.removeColumn]}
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
              );
            })}

            <View style={styles.addExerciseCard}>
              <Pressable
                style={styles.addExerciseToggle}
                onPress={() =>
                  setAddExerciseVisible(current => !current)
                }
              >
                <View>
                  <Text style={styles.addExerciseToggleTitle}>
                    +  ADD EXERCISE
                  </Text>
                  <Text style={styles.addExerciseToggleSubtitle}>
                    Add from the library or enter your own
                  </Text>
                </View>

                <Text style={styles.addExerciseToggleArrow}>
                  {addExerciseVisible ? '−' : '+'}
                </Text>
              </Pressable>

              {addExerciseVisible && (
                <View style={styles.addExerciseContent}>
                  <Pressable
                    style={styles.libraryToggle}
                    onPress={() =>
                      setLibraryVisible(current => !current)
                    }
                  >
                    <View>
                      <Text style={styles.libraryToggleTitle}>
                        BROWSE EXERCISES
                      </Text>
                      <Text style={styles.libraryToggleSubtitle}>
                        Choose from {allExercises.length} exercises
                      </Text>
                    </View>

                    <Text style={styles.libraryToggleArrow}>
                      {libraryVisible ? '−' : '+'}
                    </Text>
                  </Pressable>

                  {libraryVisible && (
                    <View style={styles.libraryPanel}>
                      <Text style={styles.libraryLabel}>
                        SEARCH EXERCISES
                      </Text>

                      <TextInput
                        style={styles.input}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        placeholder="Search exercises..."
                        placeholderTextColor="#929B9C"
                        autoCorrect={false}
                      />

                      <Text style={styles.libraryLabel}>
                        MUSCLE GROUP
                      </Text>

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
                              onPress={() =>
                                addLibraryExercise(exercise.name)
                              }
                            >
                              <View style={styles.libraryItemText}>
                                <Text style={styles.libraryExerciseName}>
                                  {exercise.name}
                                </Text>
                                <Text style={styles.libraryMuscleGroup}>
                                  {exercise.muscleGroup.toUpperCase()}
                                </Text>
                              </View>

                              <Text style={styles.selectText}>ADD +</Text>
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
                      +  ADD CUSTOM EXERCISE
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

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

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        secondaryButtonText={notification?.secondaryButtonText}
        onClose={() => {
          const shouldReturnHome =
            notification?.title === 'CREATE UPDATED ROUTINE?';

          setNotification(null);

          if (shouldReturnHome) {
            router.replace('/');
          }
        }}
        onConfirm={notification?.onConfirm}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#202829',
  },
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  content: {
    paddingHorizontal: 20,
  },
  topBar: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingRight: 12,
  },
  topFinishButton: {
    paddingVertical: 9,
    paddingHorizontal: 4,
  },
  topFinishText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: 'bold',
    letterSpacing: 1.1,
    fontFamily: 'Roboto',
  },
  workoutHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    gap: 12,
  },
  workoutHeadingText: {
    flex: 1,
  },
  workoutLiveLabel: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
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
    fontFamily: 'Roboto',
  },
  workoutTitle: {
    marginTop: 0,
    fontSize: 25,
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 6,
    marginBottom: 24,
    fontFamily: 'Roboto',
  },
  compactTimer: {
    color: '#929B9C',
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Roboto',
    letterSpacing: 1,
    marginTop: 5,
    marginBottom: 0,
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
  restTimerCard: {
    backgroundColor: '#293233',
    borderWidth: 0,
    borderRadius: 7,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 22,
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
    gap: 6,
    marginTop: 11,
  },
  restMainButton: {
    flex: 1,
    backgroundColor: '#EF4444',
    paddingVertical: 10,
    borderRadius: 5,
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
    paddingHorizontal: 8,
    paddingVertical: 10,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restSecondaryText: {
    color: '#F2F4F4',
    fontSize: 8,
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
    marginBottom: 4,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#394344',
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
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#394344',
    paddingHorizontal: 0,
    paddingTop: 17,
    paddingBottom: 12,
    borderRadius: 0,
    marginBottom: 2,
  },
  exerciseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  exerciseTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseNumber: {
    color: '#929B9C',
    fontSize: 10,
    marginRight: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  exerciseName: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: '600',
    flexShrink: 1,
    fontFamily: 'Roboto',
  },
  removeExerciseButton: {
    paddingVertical: 6,
    paddingHorizontal: 3,
    borderWidth: 0,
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
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  columnLabel: {
    color: '#929B9C',
    fontSize: 9,
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
  setNumberColumn: {
    width: 26,
    flexShrink: 0,
  },
  valueColumn: {
    flex: 1,
    minWidth: 0,
  },
  checkColumn: {
    width: 40,
    flexShrink: 0,
  },
  removeColumn: {
    width: 24,
    flexShrink: 0,
  },
  weightHeader: {
    alignItems: 'stretch',
    justifyContent: 'center',
    gap: 6,
  },
  unitToggle: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: '#202829',
    borderRadius: 5,
    padding: 2,
    borderWidth: 1,
    borderColor: '#465051',
  },
  unitOption: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: 3,
  },
  unitOptionActive: {
    backgroundColor: '#EF4444',
  },
  unitOptionText: {
    color: '#929B9C',
    fontSize: 8,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  unitOptionTextActive: {
    color: '#FFFFFF',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  completedSetRow: {
    opacity: 0.9,
  },
  setNumber: {
    color: '#F2F4F4',
    textAlign: 'center',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  setInput: {
    flex: 1,
    minWidth: 0,
    height: 40,
    backgroundColor: '#293233',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: 6,
    paddingVertical: 0,
    paddingHorizontal: 4,
    color: '#F2F4F4',
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Roboto',
    includeFontPadding: false,
  },
  previousValue: {
    color: '#929B9C',
  },
  bodyweightField: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#293233',
    borderColor: '#EF4444',
  },
  bodyweightText: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
    fontFamily: 'Roboto',
  },
  checkButtonAnimationContainer: {
    width: 38,
    height: 40,
    flexShrink: 0,
  },
  checkButton: {
    width: '100%',
    height: '100%',
    backgroundColor: '#293233',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonActive: {
    backgroundColor: '#22C55E',
    borderColor: '#22C55E',
  },
  checkButtonText: {
    color: '#929B9C',
    fontSize: 17,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  checkButtonTextActive: {
    color: '#FFFFFF',
  },
  removeSetButton: {
    width: 24,
    height: 40,
    flexShrink: 0,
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
    marginTop: 5,
    paddingVertical: 9,
    alignItems: 'flex-start',
    paddingLeft: 32,
    borderTopWidth: 0,
  },
  addSetText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  addExerciseCard: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 10,
    marginTop: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#394344',
  },
  addExerciseToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 5,
  },
  addExerciseToggleTitle: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  addExerciseToggleSubtitle: {
    color: '#929B9C',
    fontSize: 11,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  addExerciseToggleArrow: {
    color: '#EF4444',
    fontSize: 24,
    fontFamily: 'Roboto',
  },
  addExerciseContent: {
    marginTop: 12,
  },
  libraryToggle: {
    backgroundColor: '#293233',
    borderWidth: 0,
    borderColor: 'transparent',
    borderRadius: 6,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  libraryToggleTitle: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  libraryToggleSubtitle: {
    color: '#929B9C',
    fontSize: 11,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  libraryToggleArrow: {
    color: '#EF4444',
    fontSize: 24,
    fontFamily: 'Roboto',
  },
  libraryPanel: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 12,
    marginTop: 10,
  },
  libraryLabel: {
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
    marginTop: 13,
    marginBottom: 12,
    fontFamily: 'Roboto',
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
    marginTop: 18,
    marginBottom: 16,
    paddingTop: 14,
  },
  customDividerText: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1,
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
});
