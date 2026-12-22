
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import PushNotificationRegistrar from '../components/PushNotificationRegistrar';
import WorkoutNotificationManager from '../components/WorkoutNotificationManager';

import { AuthProvider } from '../context/AuthContext';
import { WorkoutProvider } from '../context/WorkoutContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <WorkoutProvider>
          <WorkoutNotificationManager />
          <PushNotificationRegistrar />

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
            <Stack.Screen name="auth/login" />
            <Stack.Screen name="auth/signup" />
            <Stack.Screen name="create-routine" />
            <Stack.Screen name="routine-details" />
            <Stack.Screen name="start-training" />
            <Stack.Screen name="timer" />
          </Stack>
        </WorkoutProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
