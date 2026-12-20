
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useWorkouts } from '../context/WorkoutContext';

const NOTIFICATION_ID = 'hypertrophy-active-workout';

function formatTime(totalSeconds: number) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));

  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  return [
    hours.toString().padStart(2, '0'),
    minutes.toString().padStart(2, '0'),
    seconds.toString().padStart(2, '0'),
  ].join(':');
}

export default function WorkoutNotificationManager() {
  const { activeWorkout, restTimer } = useWorkouts();

  const permissionRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    // Expo Go does not contain the native ExpoWidgets module.
    // Skip native workout notifications during development (Expo Go).
// Production APKs will continue using the notification feature.
if (__DEV__) {
  console.log('Workout notifications disabled in development.');
  return;
}

    let disposed = false;

    async function syncNotification() {
      if (disposed) return;

      try {
        // Load the native notification module only in a compatible build.
        const { WorkoutNotification } = await import(
          '../notifications/workoutNotification.android'
        );

        if (disposed) return;

        // Remove the notification when there is no active workout.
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

        // Calculate workout duration.
        const startedAt = new Date(
          activeWorkout.startedAt
        ).getTime();

        const elapsedSeconds = Math.floor(
          (Date.now() - startedAt) / 1000
        );

        const elapsedText = formatTime(elapsedSeconds);

        // Calculate remaining rest time.
        let restText = 'Not active';

        if (restTimer?.active) {
          let remainingSeconds = restTimer.remainingSeconds;

          if (restTimer.running && restTimer.endTime) {
            const endTime = new Date(
              restTimer.endTime
            ).getTime();

            remainingSeconds = Math.max(
              0,
              Math.ceil((endTime - Date.now()) / 1000)
            );
          }

          restText = restTimer.running
            ? formatTime(remainingSeconds)
            : `Paused · ${formatTime(remainingSeconds)}`;
        }

        const props = {
          routineName: activeWorkout.routineName,
          elapsedText,
          restText,
        };

        const options = {
          id: NOTIFICATION_ID,
          ongoing: true,
          autoCancel: false,
          alertOnlyOnce: true,
          color: '#EF4444',
          title: 'Hypertrophy · Workout active',
          text: `${activeWorkout.routineName} · ${elapsedText}`,
          url: 'hypertrophy://start-training',
        };

        // Update an existing notification or create a new one.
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
        console.warn(
          'Workout notification error:',
          error
        );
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
  }, [activeWorkout, restTimer]);

  return null;
}
