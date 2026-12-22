
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';
import { useAuth } from '../context/AuthContext';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function PushNotificationRegistrar() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user || Platform.OS !== 'android' || !Device.isDevice) {
      return;
    }

    const userId = user.id;
    let cancelled = false;

    async function registerDevice() {
      try {
        await Notifications.setNotificationChannelAsync(
          'huddle-workouts',
          {
            name: 'Huddle Workouts',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#EF4444',
          }
        );

        const permissions =
          await Notifications.getPermissionsAsync();

        let granted = permissions.granted;

        if (!granted) {
          const requested =
            await Notifications.requestPermissionsAsync();

          granted = requested.granted;
        }

        if (!granted || cancelled) return;

        const projectId =
          Constants.easConfig?.projectId ??
          Constants.expoConfig?.extra?.eas?.projectId;

        if (!projectId) {
          console.error('EAS project ID is missing.');
          return;
        }

        const tokenResult =
          await Notifications.getExpoPushTokenAsync({
            projectId,
          });

        if (cancelled) return;

        const { error } = await supabase
          .from('device_push_tokens')
          .upsert(
            {
              user_id: userId,
              expo_push_token: tokenResult.data,
              platform: 'android',
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'expo_push_token',
            }
          );

        if (error) {
          throw error;
        }

        console.log('Huddle push notifications registered.');
      } catch (error) {
        console.error(
          'Push notification registration failed:',
          error
        );
      }
    }

    void registerDevice();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    const subscription =
      Notifications.addNotificationResponseReceivedListener(
        response => {
          const data =
            response.notification.request.content.data;

          const huddleId = data?.huddleId;

          if (typeof huddleId === 'string') {
            router.push({
              pathname: '/huddle/[id]/activity',
              params: { id: huddleId },
            });
          }
        }
      );

    return () => subscription.remove();
  }, [router]);

  return null;
}
