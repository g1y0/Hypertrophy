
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

const PRESETS = [
  { label: '1 MIN', seconds: 60 },
  { label: '2 MIN', seconds: 120 },
  { label: '3 MIN', seconds: 180 },
  { label: '4 MIN', seconds: 240 },
];

export default function TimerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const {
    restTimer,
    updateRestTimer,
    clearRestTimer,
  } = useWorkouts();

  const seconds = restTimer.remainingSeconds;
  const running = restTimer.running;
  const selectedPreset = restTimer.selectedPreset;

  const formatTime = (value: number) => {
    const minutes = Math.floor(value / 60);
    const remainingSeconds = value % 60;

    return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
  };

  const selectPreset = (value: number) => {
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

    updateRestTimer({
      ...restTimer,
      remainingSeconds: newSeconds,
      running: running && newSeconds > 0,
      endTime:
        running && newSeconds > 0
          ? Date.now() + newSeconds * 1000
          : null,
      active: restTimer.active && newSeconds > 0,
    });
  };

  const startPauseTimer = () => {
    if (running) {
      const remaining = restTimer.endTime
        ? Math.max(
            0,
            Math.ceil((restTimer.endTime - Date.now()) / 1000)
          )
        : seconds;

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

    updateRestTimer({
      ...restTimer,
      running: true,
      endTime: Date.now() + seconds * 1000,
      active: true,
    });
  };

  const resetTimer = () => {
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
          paddingTop: insets.top + 15,
          paddingBottom: insets.bottom + 20,
        },
      ]}
    >
      <Pressable
        style={({ pressed }) => [
          styles.backButton,
          pressed && styles.backPressed,
        ]}
        onPress={() => router.back()}
      >
        <Text style={styles.back}>BACK</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.eyebrow}>TRAINING TOOLS</Text>
        <Text style={styles.title}>Rest Timer</Text>
        <Text style={styles.subtitle}>Set your rest duration.</Text>
      </View>

      <Text style={styles.sectionLabel}>QUICK PRESETS</Text>

      <View style={styles.presets}>
        {PRESETS.map(preset => (
          <Pressable
            key={preset.seconds}
            style={({ pressed }) => [
              styles.presetButton,
              selectedPreset === preset.seconds && styles.presetSelected,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => selectPreset(preset.seconds)}
          >
            <Text
              style={[
                styles.presetText,
                selectedPreset === preset.seconds &&
                  styles.presetTextSelected,
              ]}
            >
              {preset.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.timerCard}>
        <Text style={styles.timerLabel}>
          {running
            ? 'REST IN PROGRESS'
            : restTimer.active
              ? 'TIMER PAUSED'
              : 'TIME REMAINING'}
        </Text>

        <Text style={styles.time}>{formatTime(seconds)}</Text>

        <View style={styles.adjustments}>
          <Pressable
            style={({ pressed }) => [
              styles.adjustButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => adjustTime(-30)}
          >
            <Text style={styles.adjustText}>-30 SEC</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.adjustButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => adjustTime(30)}
          >
            <Text style={styles.adjustText}>+30 SEC</Text>
          </Pressable>
        </View>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.startButton,
          seconds === 0 && !running && styles.disabledButton,
          pressed && styles.buttonPressed,
        ]}
        onPress={startPauseTimer}
        disabled={seconds === 0 && !running}
      >
        <Text style={styles.startText}>
          {running ? 'PAUSE TIMER' : 'START TIMER'}
        </Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [
          styles.resetButton,
          pressed && styles.buttonPressed,
        ]}
        onPress={resetTimer}
      >
        <Text style={styles.resetText}>RESET TIMER</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
  },
  backPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.96 }],
  },
  back: {
    color: RED,
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  header: {
    marginTop: 38,
    marginBottom: 30,
  },
  eyebrow: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  sectionLabel: {
    color: '#B7C0C0',
    fontSize: 10,
    letterSpacing: 2,
    fontWeight: 'bold',
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  presets: {
    flexDirection: 'row',
    gap: 8,
  },
  presetButton: {
    flex: 1,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    paddingVertical: 13,
    alignItems: 'center',
    borderRadius: 5,
  },
  presetSelected: {
    backgroundColor: RED,
    borderColor: RED,
  },
  presetText: {
    color: '#AAB2B2',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  presetTextSelected: {
    color: '#FFFFFF',
  },
  timerCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    marginTop: 25,
    paddingVertical: 35,
    alignItems: 'center',
  },
  timerLabel: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  time: {
    color: RED,
    fontSize: 65,
    fontWeight: 'bold',
    marginTop: 20,
    fontFamily: 'Roboto',
  },
  adjustments: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 25,
  },
  adjustButton: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    paddingVertical: 13,
    paddingHorizontal: 22,
    borderRadius: 5,
  },
  adjustText: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  startButton: {
    backgroundColor: RED,
    padding: 17,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 22,
  },
  disabledButton: {
    opacity: 0.4,
  },
  startText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  resetButton: {
    padding: 16,
    alignItems: 'center',
  },
  resetText: {
    color: '#929B9C',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.97 }],
  },
});
