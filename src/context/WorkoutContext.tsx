
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { supabase } from '../../lib/supabase';

export type WeightUnit = 'kg' | 'lbs';
export type DayStatus = 'workout' | 'rest' | 'skip';
export type DayStatuses = Record<string, DayStatus>;

export type Exercise = {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
};

export type Routine = {
  id: string;
  name: string;
  exercises: Exercise[];
};

export type WorkoutSet = {
  id: string;
  weight: number;
  reps: number;
  completed: boolean;
  isBodyweight?: boolean;
};

export type SessionExercise = {
  id: string;
  name: string;
  sets: WorkoutSet[];
};

export type WorkoutRecord = {
  id: string;
  routineName: string;
  date: string;
  duration: number;
  exercises: SessionExercise[];
};

export type ActiveWorkout = {
  routineId: string;
  routineName: string;
  exercises: SessionExercise[];
  startedAt: number;
};

export type RestTimer = {
  remainingSeconds: number;
  selectedPreset: number;
  running: boolean;
  endTime: number | null;
  active: boolean;
};

type WorkoutContextType = {
  routines: Routine[];
  completedDates: string[];
  workoutHistory: WorkoutRecord[];
  activeWorkout: ActiveWorkout | null;
  restTimer: RestTimer;
  weightUnit: WeightUnit;
  customExercises: string[];
  dayStatuses: DayStatuses;
  updateWeightUnit: (unit: WeightUnit) => void;
  addRoutine: (name: string, exercises?: Exercise[]) => void;
  addExercise: (
    routineId: string,
    name: string,
    targetSets: number,
    targetReps: string
  ) => void;
  updateRoutine: (
    routineId: string,
    name: string,
    exercises: Exercise[]
  ) => void;
  deleteRoutine: (routineId: string) => void;
  addCustomExerciseToDatabase: (name: string) => void;
  completeWorkout: () => void;
  saveWorkout: (record: WorkoutRecord) => void;
  deleteWorkout: (workoutId: string) => void;
  clearWorkoutHistory: () => void;
  updateActiveWorkout: (workout: ActiveWorkout) => void;
  clearActiveWorkout: () => void;
  updateRestTimer: (timer: RestTimer) => void;
  clearRestTimer: () => void;
  setDayStatus: (date: string, status: DayStatus) => void;
  clearDayStatus: (date: string) => void;
  resetWorkoutData: () => Promise<void>;
};

const STORAGE_KEY = '@hypertrophy_workout_data';

const DEFAULT_REST_TIMER: RestTimer = {
  remainingSeconds: 60,
  selectedPreset: 60,
  running: false,
  endTime: null,
  active: false,
};

const WorkoutContext = createContext<WorkoutContextType | null>(null);

const getRecordDateKey = (date: string | Date | undefined) => {
  if (!date) return '';

  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, '0'),
    String(parsed.getDate()).padStart(2, '0'),
  ].join('-');
};

export function WorkoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [routines, setRoutines] = useState<Routine[]>([
    { id: 'push-day', name: 'Push Day', exercises: [] },
    { id: 'pull-day', name: 'Pull Day', exercises: [] },
    { id: 'leg-day', name: 'Leg Day', exercises: [] },
  ]);

  const [completedDates, setCompletedDates] = useState<string[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutRecord[]>([]);
  const [activeWorkout, setActiveWorkout] =
    useState<ActiveWorkout | null>(null);
  const [restTimer, setRestTimer] =
    useState<RestTimer>(DEFAULT_REST_TIMER);
  const [weightUnit, setWeightUnit] = useState<WeightUnit>('kg');
  const [customExercises, setCustomExercises] = useState<string[]>([]);
  const [dayStatuses, setDayStatuses] = useState<DayStatuses>({});
  const [isLoaded, setIsLoaded] = useState(false);

  const isResettingRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      try {
        const savedData = await AsyncStorage.getItem(STORAGE_KEY);

        if (savedData && mounted) {
          const parsedData = JSON.parse(savedData);

          if (Array.isArray(parsedData.routines)) {
            setRoutines(parsedData.routines);
          }

          if (Array.isArray(parsedData.completedDates)) {
            setCompletedDates(parsedData.completedDates);
          }

          if (Array.isArray(parsedData.workoutHistory)) {
            setWorkoutHistory(parsedData.workoutHistory);
          }

          if (parsedData.activeWorkout) {
            setActiveWorkout(parsedData.activeWorkout);
          }

          if (parsedData.restTimer) {
            setRestTimer({
              ...DEFAULT_REST_TIMER,
              ...parsedData.restTimer,
            });
          }

          if (
            parsedData.weightUnit === 'kg' ||
            parsedData.weightUnit === 'lbs'
          ) {
            setWeightUnit(parsedData.weightUnit);
          }

          if (Array.isArray(parsedData.customExercises)) {
            setCustomExercises(parsedData.customExercises);
          }

          if (
            parsedData.dayStatuses &&
            typeof parsedData.dayStatuses === 'object' &&
            !Array.isArray(parsedData.dayStatuses)
          ) {
            setDayStatuses(parsedData.dayStatuses);
          }
        }
      } catch (error) {
        console.error('Failed to load workout data:', error);
      } finally {
        if (mounted) setIsLoaded(true);
      }
    };

    void loadData();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded || isResettingRef.current) return;

    const saveData = async () => {
      try {
        const data = JSON.stringify({
          routines,
          completedDates,
          workoutHistory,
          activeWorkout,
          restTimer,
          weightUnit,
          customExercises,
          dayStatuses,
        });

        await AsyncStorage.setItem(STORAGE_KEY, data);
      } catch (error) {
        console.error('Failed to save workout data:', error);
      }
    };

    void saveData();
  }, [
    routines,
    completedDates,
    workoutHistory,
    activeWorkout,
    restTimer,
    weightUnit,
    customExercises,
    dayStatuses,
    isLoaded,
  ]);

  const updateWeightUnit = useCallback((unit: WeightUnit) => {
    setWeightUnit(unit);
  }, []);

  const addRoutine = (
    name: string,
    exercises: Exercise[] = []
  ) => {
    setRoutines(current => [
      ...current,
      {
        id: Date.now().toString(),
        name,
        exercises: exercises.map(exercise => ({ ...exercise })),
      },
    ]);
  };

  const addExercise = (
    routineId: string,
    name: string,
    targetSets: number,
    targetReps: string
  ) => {
    const newExercise: Exercise = {
      id: Date.now().toString(),
      name,
      targetSets,
      targetReps,
    };

    setRoutines(current =>
      current.map(routine =>
        routine.id === routineId
          ? {
              ...routine,
              exercises: [...routine.exercises, newExercise],
            }
          : routine
      )
    );
  };

  const updateRoutine = (
    routineId: string,
    name: string,
    exercises: Exercise[]
  ) => {
    setRoutines(current =>
      current.map(routine =>
        routine.id === routineId
          ? {
              ...routine,
              name,
              exercises: exercises.map(exercise => ({ ...exercise })),
            }
          : routine
      )
    );
  };

  const deleteRoutine = (routineId: string) => {
    setRoutines(current =>
      current.filter(routine => routine.id !== routineId)
    );
  };

  const addCustomExerciseToDatabase = useCallback((name: string) => {
    const cleanedName = name.trim();

    if (!cleanedName) return;

    setCustomExercises(current => {
      const alreadyExists = current.some(
        exercise =>
          exercise.trim().toLowerCase() === cleanedName.toLowerCase()
      );

      return alreadyExists ? current : [...current, cleanedName];
    });
  }, []);

  const dateKeyForToday = () => {
    const today = new Date();

    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');
  };

  // Sync a manually selected calendar status to every current Huddle.
  const syncDayStatusToHuddles = async (
    date: string,
    status: DayStatus
  ) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data: memberships, error: membershipError } =
        await supabase
          .from('huddle_members')
          .select('huddle_id')
          .eq('user_id', user.id);

      if (membershipError) throw membershipError;
      if (!memberships?.length) return;

      const rows = memberships.map(member => ({
        huddle_id: member.huddle_id,
        user_id: user.id,
        calendar_date: date,
        status,
      }));

      const { error: upsertError } = await supabase
        .from('huddle_calendar_statuses')
        .upsert(rows, {
          onConflict: 'huddle_id,user_id,calendar_date',
        });

      if (upsertError) throw upsertError;
    } catch (error) {
      console.error(
        'Failed to sync calendar status to Huddles:',
        error
      );
    }
  };

  // Remove a manually selected status from all current Huddles.
  const clearCloudDayStatus = async (date: string) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data: memberships, error: membershipError } =
        await supabase
          .from('huddle_members')
          .select('huddle_id')
          .eq('user_id', user.id);

      if (membershipError) throw membershipError;
      if (!memberships?.length) return;

      const huddleIds = memberships.map(member => member.huddle_id);

      const { error: deleteError } = await supabase
        .from('huddle_calendar_statuses')
        .delete()
        .eq('user_id', user.id)
        .eq('calendar_date', date)
        .in('huddle_id', huddleIds);

      if (deleteError) throw deleteError;
    } catch (error) {
      console.error(
        'Failed to clear Huddle calendar status:',
        error
      );
    }
  };

  const completeWorkout = () => {
    const key = dateKeyForToday();

    setCompletedDates(current =>
      current.includes(key) ? current : [...current, key]
    );

    // A completed workout takes priority over a manual day status.
    if (dayStatuses[key]) {
      void clearCloudDayStatus(key);
    }

    setDayStatuses(current => {
      if (!(key in current)) return current;

      const updated = { ...current };
      delete updated[key];
      return updated;
    });
  };

  const setDayStatus = useCallback(
    (date: string, status: DayStatus) => {
      setDayStatuses(current => ({
        ...current,
        [date]: status,
      }));

      void syncDayStatusToHuddles(date, status);
    },
    []
  );

  const clearDayStatus = useCallback((date: string) => {
    setDayStatuses(current => {
      if (!(date in current)) return current;

      const updated = { ...current };
      delete updated[date];
      return updated;
    });

    void clearCloudDayStatus(date);
  }, []);

  // Share completed workouts and notify Huddle members.
  const shareCompletedWorkout = async (record: WorkoutRecord) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data: memberships, error: membershipError } =
        await supabase
          .from('huddle_members')
          .select('huddle_id')
          .eq('user_id', user.id);

      if (membershipError) throw membershipError;
      if (!memberships?.length) return;

      const sharedRows = memberships.map(member => ({
        huddle_id: member.huddle_id,
        user_id: user.id,
        workout_id: record.id,
        workout_data: record,
      }));

      const { error: shareError } = await supabase
        .from('shared_workouts')
        .upsert(sharedRows, {
          onConflict: 'huddle_id,user_id,workout_id',
          ignoreDuplicates: true,
        });

      if (shareError) throw shareError;

      const { data, error: notificationError } =
        await supabase.functions.invoke(
          'notify-workout-completed',
          {
            body: {
              workoutId: record.id,
            },
          }
        );

      if (notificationError) {
        console.error(
          'Huddle notification error:',
          notificationError
        );

        console.error(
          'HTTP status:',
          notificationError.context?.status
        );

        if (notificationError.context) {
          try {
            const responseBody =
              await notificationError.context.text();

            console.error(
              'Huddle notification server response:',
              responseBody
            );
          } catch (error) {
            console.error(
              'Could not read notification response:',
              error
            );
          }
        }
      } else {
        console.log(
          'Huddle notification request completed:',
          data
        );
      }
    } catch (error) {
      console.error(
        'Failed to share completed workout:',
        error
      );
    }
  };

  // Delete a workout from every Huddle where it was shared.
  const deleteSharedWorkout = async (workoutId: string) => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { error } = await supabase
        .from('shared_workouts')
        .delete()
        .eq('user_id', user.id)
        .eq('workout_id', workoutId);

      if (error) throw error;
    } catch (error) {
      console.error(
        'Failed to delete shared Huddle workout:',
        error
      );
    }
  };

  // Delete all of this user's shared workouts from every Huddle.
  const deleteAllSharedWorkouts = async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { error } = await supabase
        .from('shared_workouts')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;
    } catch (error) {
      console.error(
        'Failed to clear shared Huddle workouts:',
        error
      );
    }
  };

  const saveWorkout = (record: WorkoutRecord) => {
    setWorkoutHistory(current => [record, ...current]);
    completeWorkout();
    setActiveWorkout(null);

    void shareCompletedWorkout(record);
  };

  const deleteWorkout = (workoutId: string) => {
    const deletedWorkout = workoutHistory.find(
      workout => workout.id === workoutId
    );

    const remainingWorkouts = workoutHistory.filter(
      workout => workout.id !== workoutId
    );

    setWorkoutHistory(remainingWorkouts);

    if (deletedWorkout) {
      const deletedDate = getRecordDateKey(deletedWorkout.date);

      const dateStillHasWorkout = remainingWorkouts.some(
        workout => getRecordDateKey(workout.date) === deletedDate
      );

      if (!dateStillHasWorkout && deletedDate) {
        setCompletedDates(current =>
          current.filter(date => date !== deletedDate)
        );
      }
    }

    void deleteSharedWorkout(workoutId);
  };

  const clearWorkoutHistory = () => {
    setWorkoutHistory([]);
    setCompletedDates([]);

    void deleteAllSharedWorkouts();
  };

  const updateActiveWorkout = useCallback(
    (workout: ActiveWorkout) => {
      setActiveWorkout(workout);
    },
    []
  );

  const clearActiveWorkout = useCallback(() => {
    setActiveWorkout(null);
  }, []);

  const updateRestTimer = useCallback((timer: RestTimer) => {
    setRestTimer(timer);
  }, []);

  const clearRestTimer = useCallback(() => {
    setRestTimer({
      ...DEFAULT_REST_TIMER,
    });
  }, []);

  const resetWorkoutData = useCallback(async () => {
    const emptyData = {
      routines: [],
      completedDates: [],
      workoutHistory: [],
      activeWorkout: null,
      restTimer: DEFAULT_REST_TIMER,
      weightUnit: 'kg' as WeightUnit,
      customExercises: [],
      dayStatuses: {},
    };

    isResettingRef.current = true;

    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(emptyData)
      );

      setRoutines([]);
      setCompletedDates([]);
      setWorkoutHistory([]);
      setActiveWorkout(null);
      setRestTimer({ ...DEFAULT_REST_TIMER });
      setWeightUnit('kg');
      setCustomExercises([]);
      setDayStatuses({});
    } finally {
      isResettingRef.current = false;
    }
  }, []);

  return (
    <WorkoutContext.Provider
      value={{
        routines,
        completedDates,
        workoutHistory,
        activeWorkout,
        restTimer,
        weightUnit,
        customExercises,
        dayStatuses,
        updateWeightUnit,
        addRoutine,
        addExercise,
        updateRoutine,
        deleteRoutine,
        addCustomExerciseToDatabase,
        completeWorkout,
        saveWorkout,
        deleteWorkout,
        clearWorkoutHistory,
        updateActiveWorkout,
        clearActiveWorkout,
        updateRestTimer,
        clearRestTimer,
        setDayStatus,
        clearDayStatus,
        resetWorkoutData,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
}

export function useWorkouts() {
  const context = useContext(WorkoutContext);

  if (!context) {
    throw new Error(
      'useWorkouts must be used inside WorkoutProvider'
    );
  }

  return context;
}
