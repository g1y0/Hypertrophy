
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { WorkoutProvider } from '../context/WorkoutContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <WorkoutProvider>
        <StatusBar barStyle="light-content" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: '#202829',
            },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="create-routine" />
          <Stack.Screen name="routine-details" />
          <Stack.Screen name="start-training" />
          <Stack.Screen name="timer" />
          <Stack.Screen name="explore" />
        </Stack>
      </WorkoutProvider>
    </SafeAreaProvider>
  );
}
