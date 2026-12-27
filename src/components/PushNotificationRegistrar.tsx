import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { supabase } from '../../lib/supabase';
import { useAuth } from '../context/AuthContext';

const DAILY_REMINDER_TYPE = 'daily-workout-reminder';
const REST_TIMER_NOTIFICATION_TYPE = 'rest-timer-complete';

const REST_TIMER_CHANNEL_ID = 'rest-timer-v2';
const REST_TIMER_SOUND = 'rest-complete.wav';

const REMINDER_DAYS = 30;

const DAILY_MESSAGES = [
  {
    title: "Ready for today's plan?",
    body: "Let's get moving! Got a workout planned today? If it's your rest day, enjoy the recovery. Consistency includes rest, too.",
  },
  {
    title: 'A new day, a new opportunity.',
    body: "Your next workout is waiting whenever you're ready. And remember, recovery days are part of the plan.",
  },
  {
    title: 'Good morning!',
    body: "What's on today's training plan? Make time for your goals, or give yourself permission to recover.",
  },
  {
    title: 'Your daily reminder',
    body: "Small steps add up. If today is a training day, give it your best. If it's a rest day, recharge.",
  },
  {
    title: 'Time to check your plan.',
    body: "Got a workout scheduled today? Stay consistent with your routine, including your planned recovery days.",
  },
  {
    title: 'Make today count.',
    body: "Whether you're training or resting, stick to your plan. Progress is built through both.",
  },
  {
    title: 'Morning check-in',
    body: "How does today's plan look? A workout, a recovery day, or simply getting organized?",
  },
  {
    title: 'Keep building consistency.',
    body: "One day at a time. Follow your training plan and remember that rest is productive, too.",
  },
  {
    title: 'Your goals are worth showing up for.',
    body: "If it's training day, get ready to put in the work. If it's recovery day, enjoy it without guilt.",
  },
  {
    title: "What's the plan today?",
    body: "Check your routine, prepare for your next session, and don't forget to make room for recovery.",
  },
];

function shuffleMessages() {
  const shuffled = [...DAILY_MESSAGES];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i],
    ];
  }

  return shuffled;
}

function getNextReminderDates(): Date[] {
  const dates: Date[] = [];
  const now = new Date();

  for (let i = 0; i < REMINDER_DAYS; i++) {
    const reminderDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      7,
      0,
      0,
      0
    );

    if (reminderDate.getTime() <= now.getTime()) {
      continue;
    }

    dates.push(reminderDate);
  }

  return dates;
}

// Handle foreground notifications.
Notifications.setNotificationHandler({
  handleNotification: async notification => {
    const isRestTimer =
      notification.request.content.data?.type ===
      REST_TIMER_NOTIFICATION_TYPE;

    return {
      shouldShowBanner: !isRestTimer,
      shouldShowList: !isRestTimer,
      shouldPlaySound: true,
      shouldSetBadge: false,
    };
  },
});

export default function PushNotificationRegistrar() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (
      !user ||
      Platform.OS !== 'android' ||
      !Device.isDevice
    ) {
      return;
    }

    const userId = user.id;
    let cancelled = false;

    async function registerDevice() {
      try {
        // Huddle notification channel.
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
        } catch (error) {
          console.warn(
            'Could not create Huddle notification channel:',
            error
          );
        }

        // Daily reminder notification channel.
        try {
          await Notifications.setNotificationChannelAsync(
            'daily-reminders',
            {
              name: 'Daily Workout Reminder',
              importance: Notifications.AndroidImportance.DEFAULT,
              vibrationPattern: [0, 250],
              lightColor: '#EF4444',
              sound: 'default',
            }
          );
        } catch (error) {
          console.warn(
            'Could not create daily reminder channel:',
            error
          );
        }

        // Rest Timer channel with custom sound.
        try {
          await Notifications.setNotificationChannelAsync(
            REST_TIMER_CHANNEL_ID,
            {
              name: 'Rest Timer',
              importance: Notifications.AndroidImportance.MAX,
              vibrationPattern: [0, 250, 250, 250],
              lightColor: '#EF4444',
              sound: REST_TIMER_SOUND,
            }
          );
        } catch (error) {
          console.warn(
            'Could not create Rest Timer notification channel:',
            error
          );
        }

        // Request notification permission.
        const permissions =
          await Notifications.getPermissionsAsync();

        let granted = permissions.granted;

        if (!granted) {
          const requested =
            await Notifications.requestPermissionsAsync();

          granted = requested.granted;
        }

        if (!granted || cancelled) return;

        // Refresh the upcoming 30 days of reminders.
        try {
          const scheduledNotifications =
            await Notifications.getAllScheduledNotificationsAsync();

          if (cancelled) return;

          const existingReminders =
            scheduledNotifications.filter(
              notification =>
                notification.content.data?.type ===
                DAILY_REMINDER_TYPE
            );

          for (const reminder of existingReminders) {
            if (cancelled) return;

            await Notifications.cancelScheduledNotificationAsync(
              reminder.identifier
            );
          }

          if (cancelled) return;

          const reminderDates = getNextReminderDates();
          const shuffledMessages = shuffleMessages();

          for (let i = 0; i < reminderDates.length; i++) {
            if (cancelled) return;

            const message =
              shuffledMessages[
                i % shuffledMessages.length
              ];

            const trigger: Notifications.DateTriggerInput = {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: reminderDates[i],
              channelId: 'daily-reminders',
            };

            await Notifications.scheduleNotificationAsync({
              content: {
                title: message.title,
                body: message.body,
                sound: 'default',
                data: {
                  type: DAILY_REMINDER_TYPE,
                },
              },
              trigger,
            });
          }

          console.log(
            reminderDates.length + ' daily reminders scheduled.'
          );
        } catch (error) {
          console.error(
            'Daily reminder scheduling failed:',
            error
          );
        }

        if (cancelled) return;

        // Skip remote push registration in Expo Go.
        // Local notifications remain available.
        if (
          Constants.executionEnvironment ===
          Constants.ExecutionEnvironment.StoreClient
        ) {
          console.log(
            'Expo Go detected. Skipping remote push registration.'
          );
          return;
        }

        // Register device for Huddle push notifications.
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

        console.log(
          'Huddle push notifications registered.'
        );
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

  // Handle notification taps.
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