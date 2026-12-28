import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import { BlurView } from 'expo-blur';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../../context/WorkoutContext';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const {
    activeWorkout,
    restTimer,
    updateRestTimer,
  } = useWorkouts();

  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Load the custom rest timer completion sound.
  const restTimerPlayer = useAudioPlayer(
    require('../../../assets/sounds/rest_complete.wav')
  );

  // Track whether the timer was previously running.
  const wasRestTimerRunning = useRef(restTimer.running);

  // Play the sound once when a running rest timer reaches zero.
  useEffect(() => {
    const timerJustFinished =
      wasRestTimerRunning.current &&
      !restTimer.running &&
      restTimer.remainingSeconds === 0;

    wasRestTimerRunning.current = restTimer.running;

    if (timerJustFinished) {
      const playSound = async () => {
        try {
          await restTimerPlayer.seekTo(0);
          restTimerPlayer.play();
        } catch (error) {
          console.error(
            'Failed to play rest timer completion sound:',
            error
          );
        }
      };

      void playSound();
    }
  }, [
    restTimer.running,
    restTimer.remainingSeconds,
    restTimerPlayer,
  ]);

  // Active workout elapsed time.
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      return;
    }

    const updateTimer = () => {
      setElapsedSeconds(
        Math.max(
          0,
          Math.floor((Date.now() - activeWorkout.startedAt) / 1000)
        )
      );
    };

    updateTimer();

    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [activeWorkout?.startedAt]);

  // Keep the rest timer running across tabs and screens.
  useEffect(() => {
    if (!restTimer.running || restTimer.endTime === null) {
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((restTimer.endTime! - Date.now()) / 1000)
      );

      if (remaining === 0) {
        updateRestTimer({
          ...restTimer,
          remainingSeconds: 0,
          running: false,
          endTime: null,
          active: false,
        });
      } else if (remaining !== restTimer.remainingSeconds) {
        updateRestTimer({
          ...restTimer,
          remainingSeconds: remaining,
        });
      }
    };

    updateCountdown();

    const interval = setInterval(updateCountdown, 250);

    return () => clearInterval(interval);
  }, [
    restTimer.running,
    restTimer.endTime,
    restTimer.remainingSeconds,
    updateRestTimer,
  ]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return [hours, minutes, remainingSeconds]
      .map(value => String(value).padStart(2, '0'))
      .join(':');
  };

  const formatRestTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const showRestTimer =
    restTimer.active && restTimer.remainingSeconds > 0;

  return (
    <View style={styles.container}>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: '#1B2223',
            borderTopColor: '#303839',
            height: 58 + insets.bottom,
            paddingTop: 7,
            paddingBottom: Math.max(insets.bottom, 8),
          },
          tabBarActiveTintColor: '#EF4444',
          tabBarInactiveTintColor: '#858D8E',
          tabBarLabelStyle: {
            fontFamily: 'Roboto',
            fontSize: 11,
            fontWeight: '500',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="home-outline"
                size={22}
                color={focused ? '#EF4444' : '#858D8E'}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="routine"
          options={{
            title: 'Routines',
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="barbell-outline"
                size={22}
                color={focused ? '#EF4444' : '#858D8E'}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="huddle"
          options={{
            title: 'Huddle',
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="people-outline"
                size={22}
                color={focused ? '#EF4444' : '#858D8E'}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="recents"
          options={{
            title: 'Recents',
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="time-outline"
                size={22}
                color={focused ? '#EF4444' : '#858D8E'}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="explore"
          options={{
            title: 'Settings',
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="settings-outline"
                size={22}
                color={focused ? '#EF4444' : '#858D8E'}
              />
            ),
          }}
        />
      </Tabs>

      {showRestTimer && (
        <Pressable
          style={({ pressed }) => [
            styles.floatingTimer,
            { top: insets.top + 8 },
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/timer')}
        >
          <BlurView intensity={45} tint="dark" style={styles.fill} />

          <View pointerEvents="none" style={styles.glassOverlay} />

          <View style={styles.indicator} />

          <View style={styles.workoutInfo}>
            <Text style={styles.workoutLabel}>
              {restTimer.running ? 'REST TIMER' : 'REST TIMER PAUSED'}
            </Text>

            <Text style={styles.workoutName}>
              {restTimer.running ? 'Rest in progress' : 'Timer paused'}
            </Text>
          </View>

          <Text style={styles.timer}>
            {formatRestTime(restTimer.remainingSeconds)}
          </Text>

          <Text style={styles.resumeArrow}>›</Text>
        </Pressable>
      )}

      {activeWorkout && (
        <Pressable
          style={({ pressed }) => [
            styles.floatingWorkout,
            {
              top: insets.top + 8 + (showRestTimer ? 70 : 0),
            },
            pressed && styles.pressed,
          ]}
          onPress={() => router.push('/start-training')}
        >
          <BlurView intensity={45} tint="dark" style={styles.fill} />

          <View pointerEvents="none" style={styles.glassOverlay} />

          <View style={styles.indicator} />

          <View style={styles.workoutInfo}>
            <Text style={styles.workoutLabel}>
              WORKOUT IN PROGRESS
            </Text>

            <Text style={styles.workoutName} numberOfLines={1}>
              {activeWorkout.routineName}
            </Text>
          </View>

          <Text style={styles.timer}>
            {formatTime(elapsedSeconds)}
          </Text>

          <Text style={styles.resumeArrow}>›</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  floatingTimer: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 101,
    elevation: 11,
    backgroundColor: 'rgba(35, 44, 45, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(180, 115, 115, 0.4)',
    borderRadius: 10,
    minHeight: 62,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    overflow: 'hidden',
  },
  floatingWorkout: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
    elevation: 10,
    backgroundColor: 'rgba(35, 44, 45, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(180, 115, 115, 0.4)',
    borderRadius: 10,
    minHeight: 62,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  glassOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(32, 40, 41, 0.28)',
  },
  indicator: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  workoutInfo: {
    flex: 1,
  },
  workoutLabel: {
    color: '#929B9C',
    fontSize: 9,
    letterSpacing: 1.2,
    fontFamily: 'Roboto',
  },
  workoutName: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 2,
    fontFamily: 'Roboto',
  },
  timer: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Roboto',
  },
  resumeArrow: {
    color: '#929B9C',
    fontSize: 25,
    marginLeft: 1,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
});