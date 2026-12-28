import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../context/WorkoutContext';

const RED = '#EF4444';
const REST_TIMER_CHANNEL_ID = 'rest-timer-v2';
const REST_TIMER_NOTIFICATION_TYPE = 'rest-timer-complete';

const PRESETS = [
  { label: '1:00', seconds: 60 },
  { label: '2:00', seconds: 120 },
  { label: '3:00', seconds: 180 },
  { label: '4:00', seconds: 240 },
];

async function cancelRestTimerNotification() {
  try {
    const scheduled =
      await Notifications.getAllScheduledNotificationsAsync();

    const restNotifications = scheduled.filter(
      notification =>
        notification.content.data?.type ===
        REST_TIMER_NOTIFICATION_TYPE
    );

    await Promise.all(
      restNotifications.map(notification =>
        Notifications.cancelScheduledNotificationAsync(
          notification.identifier
        )
      )
    );
  } catch (error) {
    console.error('Failed to cancel rest timer notification:', error);
  }
}

async function scheduleRestTimerNotification(endTime: number) {
  try {
    await cancelRestTimerNotification();

    await Notifications.setNotificationChannelAsync(
      REST_TIMER_CHANNEL_ID,
      {
        name: 'Rest Timer',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: RED,
        sound: 'default',
      }
    );

    let permission = await Notifications.getPermissionsAsync();

    if (!permission.granted) {
      permission = await Notifications.requestPermissionsAsync();
    }

    if (!permission.granted) {
      console.warn(
        'Rest timer notification permission was not granted.'
      );
      return;
    }

    if (endTime <= Date.now()) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rest Timer Complete',
        body: 'Your rest period is over. Your next set is ready.',
        sound: 'rest_complete.wav',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: {
          type: REST_TIMER_NOTIFICATION_TYPE,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(endTime),
        channelId: REST_TIMER_CHANNEL_ID,
      },
    });

    console.log('Rest timer notification scheduled.');
  } catch (error) {
    console.error('Failed to schedule rest timer notification:', error);
  }
}

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const { restTimer, updateRestTimer } = useWorkouts();

  const seconds = restTimer.remainingSeconds;
  const running = restTimer.running;
  const selectedPreset = restTimer.selectedPreset;

  const formatTime = (value: number) => {
    const safeValue = Math.max(0, value);
    const minutes = Math.floor(safeValue / 60);
    const remainingSeconds = safeValue % 60;

    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const selectPreset = (value: number) => {
    void cancelRestTimerNotification();

    updateRestTimer({
      remainingSeconds: value,
      selectedPreset: value,
      running: false,
      endTime: null,
      active: false,
    });
  };

  const adjustTime = (amount: number) => {
    const newSeconds = Math.max(0, seconds + amount);
    const newEndTime =
      running && newSeconds > 0
        ? Date.now() + newSeconds * 1000
        : null;

    updateRestTimer({
      ...restTimer,
      remainingSeconds: newSeconds,
      running: running && newSeconds > 0,
      endTime: newEndTime,
      active: restTimer.active && newSeconds > 0,
    });

    if (newEndTime !== null) {
      void scheduleRestTimerNotification(newEndTime);
    } else {
      void cancelRestTimerNotification();
    }
  };

  const startPauseTimer = () => {
    if (running) {
      const remaining = restTimer.endTime
        ? Math.max(
            0,
            Math.ceil((restTimer.endTime - Date.now()) / 1000)
          )
        : seconds;

      void cancelRestTimerNotification();

      updateRestTimer({
        ...restTimer,
        remainingSeconds: remaining,
        running: false,
        endTime: null,
        active: remaining > 0,
      });

      return;
    }

    if (seconds <= 0) return;

    const endTime = Date.now() + seconds * 1000;

    updateRestTimer({
      ...restTimer,
      running: true,
      endTime,
      active: true,
    });

    void scheduleRestTimerNotification(endTime);
  };

  const resetTimer = () => {
    void cancelRestTimerNotification();

    updateRestTimer({
      remainingSeconds: selectedPreset,
      selectedPreset,
      running: false,
      endTime: null,
      active: false,
    });
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 16,
        },
      ]}
    >
      <View style={styles.topBar}>
        <Pressable
          hitSlop={10}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>‹ BACK</Text>
        </Pressable>

        <Text style={styles.topLabel}>REST TIMER</Text>
        <View style={styles.topBarSpacer} />
      </View>

      <View style={styles.main}>
        <Text style={styles.status}>
          {running
            ? 'REST IN PROGRESS'
            : restTimer.active
              ? 'PAUSED'
              : 'READY'}
        </Text>

        <Text style={styles.time}>{formatTime(seconds)}</Text>

        <View style={styles.adjustments}>
          <Pressable
            style={({ pressed }) => [
              styles.adjustButton,
              pressed && styles.pressed,
            ]}
            onPress={() => adjustTime(-30)}
          >
            <Text style={styles.adjustText}>− 30 SEC</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.adjustButton,
              pressed && styles.pressed,
            ]}
            onPress={() => adjustTime(30)}
          >
            <Text style={styles.adjustText}>+ 30 SEC</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.bottom}>
        <Text style={styles.sectionLabel}>QUICK SET</Text>

        <View style={styles.presets}>
          {PRESETS.map(preset => {
            const selected = selectedPreset === preset.seconds;

            return (
              <Pressable
                key={preset.seconds}
                style={({ pressed }) => [
                  styles.preset,
                  selected && styles.presetSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => selectPreset(preset.seconds)}
              >
                <Text
                  style={[
                    styles.presetText,
                    selected && styles.presetTextSelected,
                  ]}
                >
                  {preset.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.startButton,
            seconds === 0 && !running && styles.disabledButton,
            pressed && styles.pressed,
          ]}
          onPress={startPauseTimer}
          disabled={seconds === 0 && !running}
        >
          <Text style={styles.startText}>
            {running ? 'PAUSE' : 'START'}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.resetButton,
            pressed && styles.pressed,
          ]}
          onPress={resetTimer}
        >
          <Text style={styles.resetText}>RESET TIMER</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 22,
  },
  topBar: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    minWidth: 64,
    paddingVertical: 5,
  },
  backText: {
    color: RED,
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
  topBarSpacer: {
    width: 64,
  },
  main: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 24,
  },
  status: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  time: {
    color: '#F2F4F4',
    fontSize: 76,
    fontWeight: '300',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  adjustments: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    marginTop: 20,
  },
  adjustButton: {
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  adjustText: {
    color: '#AAB2B2',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },
  bottom: {
    paddingBottom: 4,
  },
  sectionLabel: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    marginBottom: 10,
    fontFamily: 'Roboto',
  },
  presets: {
    flexDirection: 'row',
    gap: 8,
  },
  preset: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 4,
    backgroundColor: '#293233',
  },
  presetSelected: {
    backgroundColor: RED,
  },
  presetText: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    fontFamily: 'Roboto',
  },
  presetTextSelected: {
    color: '#FFFFFF',
  },
  startButton: {
    marginTop: 18,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RED,
    borderRadius: 4,
  },
  disabledButton: {
    opacity: 0.4,
  },
  startText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  resetButton: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 2,
  },
  resetText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  pressed: {
    opacity: 0.7,
  },
});
