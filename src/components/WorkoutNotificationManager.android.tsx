
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useWorkouts } from '../context/WorkoutContext';

const NOTIFICATION_ID = 'hypertrophy-active-workout';

const KG_TO_LBS = 2.2046226218;

function formatWeight(weight: number, unit: 'kg' | 'lbs') {
  const converted = unit === 'lbs'
    ? weight * KG_TO_LBS
    : weight;

  return Number(converted.toFixed(2)).toString();
}

function formatRestTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(
    remainingSeconds
  ).padStart(2, '0')}`;
}

export default function WorkoutNotificationManager() {
  const {
    activeWorkout,
    restTimer,
    weightUnit,
  } = useWorkouts();

  const permissionRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Expo Go does not contain the native ExpoWidgets module.
    if (__DEV__) {
      console.log('Workout notifications disabled in development.');
      return;
    }

    let disposed = false;

    async function syncNotification() {
      if (disposed) return;

      try {
        const { WorkoutNotification } = await import(
          '../notifications/workoutNotification.android'
        );

        if (disposed) return;

        if (!activeWorkout) {
          const existing = await WorkoutNotification.get(
            NOTIFICATION_ID
          );

          if (existing) {
            await existing.cancel();
          }

          return;
        }

        // Request Android notification permission.
        if (permissionRef.current !== true) {
          const currentPermission =
            await Notifications.getPermissionsAsync();

          let granted = currentPermission.granted;

          if (!granted) {
            const requestedPermission =
              await Notifications.requestPermissionsAsync();

            granted = requestedPermission.granted;
          }

          permissionRef.current = granted;

          if (!granted) return;
        }

        // Find the first unfinished set.
        const currentExercise =
          activeWorkout.exercises.find(exercise =>
            exercise.sets.some(set => !set.completed)
          ) ??
          activeWorkout.exercises[
            activeWorkout.exercises.length - 1
          ];

        const currentSetIndex = currentExercise
          ? currentExercise.sets.findIndex(set => !set.completed)
          : -1;

        const currentSet =
          currentExercise && currentExercise.sets.length > 0
            ? currentExercise.sets[
                currentSetIndex >= 0
                  ? currentSetIndex
                  : currentExercise.sets.length - 1
              ]
            : null;

        const exerciseName =
          currentExercise?.name ?? activeWorkout.routineName;

        let setText = 'Workout in progress';

        if (currentSet && currentExercise) {
          const displayedWeight = formatWeight(
            currentSet.weight,
            weightUnit
          );

          const displayedSetNumber =
            currentSetIndex >= 0
              ? currentSetIndex + 1
              : currentExercise.sets.length;

          setText =
            `${displayedWeight} ${weightUnit} × ${currentSet.reps}` +
            ` · (${displayedSetNumber} of ${currentExercise.sets.length})`;
        } else if (
          currentExercise &&
          currentExercise.sets.length === 0
        ) {
          setText = 'No sets added';
        } else if (activeWorkout.exercises.length > 0) {
          setText = 'All sets completed';
        }

        // Only display the rest timer when it is active.
        let restText = '';

        if (restTimer?.active) {
          let remainingSeconds = restTimer.remainingSeconds;

          if (restTimer.running && restTimer.endTime) {
            remainingSeconds = Math.max(
              0,
              Math.ceil(
                (restTimer.endTime - Date.now()) / 1000
              )
            );
          }

          restText = restTimer.running
            ? `REST TIMER · ${formatRestTime(remainingSeconds)}`
            : `REST PAUSED · ${formatRestTime(remainingSeconds)}`;
        }

        const props = {
          exerciseName,
          setText,
          restText,
        };

        const options = {
          id: NOTIFICATION_ID,
          ongoing: true,
          autoCancel: false,
          alertOnlyOnce: true,
          color: '#EF4444',
          title: 'Hypertrophy',
          text: `${exerciseName} · ${setText}`,
          url: 'hypertrophy://start-training',
        };

        const existing = await WorkoutNotification.get(
          NOTIFICATION_ID
        );

        if (disposed) return;

        if (existing) {
          await existing.update(props, options);
        } else {
          await WorkoutNotification.post(props, options);
        }
      } catch (error) {
        console.warn('Workout notification error:', error);
      }
    }

    syncNotification();

    const interval = setInterval(() => {
      syncNotification();
    }, 15000);

    return () => {
      disposed = true;
      clearInterval(interval);
    };
  }, [activeWorkout, restTimer, weightUnit]);

  return null;
}
