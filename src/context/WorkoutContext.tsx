
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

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

type WorkoutContextType = {
  routines: Routine[];
  completedDates: string[];
  workoutHistory: WorkoutRecord[];
  addRoutine: (name: string) => void;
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
  completeWorkout: () => void;
  saveWorkout: (record: WorkoutRecord) => void;
};

const STORAGE_KEY = '@hypertrophy_workout_data';

const WorkoutContext = createContext<WorkoutContextType | null>(null);

export function WorkoutProvider({ children }: { children: React.ReactNode }) {
  const [routines, setRoutines] = useState<Routine[]>([
    { id: 'push-day', name: 'Push Day', exercises: [] },
    { id: 'pull-day', name: 'Pull Day', exercises: [] },
    { id: 'leg-day', name: 'Leg Day', exercises: [] },
  ]);

  const [completedDates, setCompletedDates] = useState<string[]>([]);
  const [workoutHistory, setWorkoutHistory] = useState<WorkoutRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load saved data when the app starts.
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
        }

        if (mounted) {
          setIsLoaded(true);
        }
      } catch (error) {
        console.error('Failed to load workout data:', error);
      }
    };

    loadData();

    return () => {
      mounted = false;
    };
  }, []);

  // Save data whenever routines, dates, or history change.
  useEffect(() => {
    if (!isLoaded) return;

    const saveData = async () => {
      try {
        const data = JSON.stringify({
          routines,
          completedDates,
          workoutHistory,
        });

        await AsyncStorage.setItem(STORAGE_KEY, data);
      } catch (error) {
        console.error('Failed to save workout data:', error);
      }
    };

    saveData();
  }, [routines, completedDates, workoutHistory, isLoaded]);

  const addRoutine = (name: string) => {
    setRoutines(current => [
      ...current,
      {
        id: Date.now().toString(),
        name,
        exercises: [],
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
          ? { ...routine, exercises: [...routine.exercises, newExercise] }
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

  const completeWorkout = () => {
    const today = new Date();
    const dateKey = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');

    setCompletedDates(current =>
      current.includes(dateKey) ? current : [...current, dateKey]
    );
  };

  const saveWorkout = (record: WorkoutRecord) => {
    setWorkoutHistory(current => [record, ...current]);
    completeWorkout();
  };

  return (
    <WorkoutContext.Provider
      value={{
        routines,
        completedDates,
        workoutHistory,
        addRoutine,
        addExercise,
        updateRoutine,
        completeWorkout,
        saveWorkout,
      }}
    >
      {children}
    </WorkoutContext.Provider>
  );
}

export function useWorkouts() {
  const context = useContext(WorkoutContext);

  if (!context) {
    throw new Error('useWorkouts must be used inside WorkoutProvider');
  }

  return context;
}
