
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { DraxProvider } from 'react-native-drax';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import PushNotificationRegistrar from '../components/PushNotificationRegistrar';
import WorkoutNotificationManager from '../components/WorkoutNotificationManager';

import { AuthProvider } from '../context/AuthContext';
import { WorkoutProvider } from '../context/WorkoutContext';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <WorkoutProvider>
            <WorkoutNotificationManager />
            <PushNotificationRegistrar />

            <StatusBar barStyle="light-content" />

            <DraxProvider>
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
            </DraxProvider>
          </WorkoutProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
