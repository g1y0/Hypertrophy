
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Image } from 'expo-image';
import { supabase } from '../../../../lib/supabase';
import CustomAlert from '../../../components/CustomAlert';
import { useAuth } from '../../../context/AuthContext';
import type { WorkoutRecord } from '../../../context/WorkoutContext';

const RED = '#EF4444';

type SharedWorkout = {
  id: string;
  user_id: string;
  workout_id: string;
  workout_data: WorkoutRecord;
  created_at: string;
  display_name: string;
  avatar_url: string | null;
};

type Profile = {
  id: string;
  display_name: string;
  avatar_path: string | null;
};

type Notification = {
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function SharedActivityScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();

  const [workouts, setWorkouts] = useState<SharedWorkout[]>([]);
  const [huddleName, setHuddleName] = useState('Huddle');
  const [loading, setLoading] = useState(true);

  const [deletingWorkoutId, setDeletingWorkoutId] = useState<string | null>(
    null
  );

  const [expandedExercises, setExpandedExercises] = useState<
    Record<string, boolean>
  >({});

  const [notification, setNotification] = useState<Notification | null>(null);

  const showAlert = (
    title: string,
    message: string,
    buttonText = 'OK',
    onConfirm?: () => void
  ) => {
    setNotification({
      title,
      message,
      buttonText,
      onConfirm,
    });
  };

  const showConfirmation = (
    title: string,
    message: string,
    buttonText: string,
    onConfirm: () => void
  ) => {
    setNotification({
      title,
      message,
      buttonText,
      secondaryButtonText: 'CANCEL',
      onConfirm,
    });
  };

  const toggleExercise = (key: string) => {
    setExpandedExercises(current => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const fetchActivity = useCallback(async () => {
    if (!user || !id) return;

    setLoading(true);

    try {
      const { data: huddleData, error: huddleError } = await supabase
        .from('huddles')
        .select('name')
        .eq('id', id)
        .single();

      if (huddleError) throw huddleError;

      setHuddleName(huddleData.name);

      const { data, error } = await supabase
        .from('shared_workouts')
        .select('id, user_id, workout_id, workout_data, created_at')
        .eq('huddle_id', id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = data ?? [];
      const userIds = [...new Set(rows.map(row => row.user_id))];

      let profileMap = new Map<string, Profile>();

      if (userIds.length > 0) {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, display_name, avatar_path')
          .in('id', userIds);

        if (profileError) {
          console.error(
            'Shared activity profiles error:',
            profileError.message
          );
        } else {
          profileMap = new Map(
            ((profiles ?? []) as Profile[]).map(profile => [
              profile.id,
              profile,
            ])
          );
        }
      }

      const updatedWorkouts = await Promise.all(
        rows.map(async row => {
          const profile = profileMap.get(row.user_id);
          let avatarUrl: string | null = null;

          if (profile?.avatar_path) {
            const { data: imageData, error: imageError } =
              await supabase.storage
                .from('profile-photos')
                .createSignedUrl(profile.avatar_path, 3600);

            if (imageError) {
              console.error(
                'Shared activity avatar error:',
                imageError.message
              );
            } else {
              avatarUrl = imageData.signedUrl;
            }
          }

          const originalWorkout = row.workout_data as WorkoutRecord;

          // Only display sets that were marked as completed.
          const completedExercises = originalWorkout.exercises
            .map(exercise => ({
              ...exercise,
              sets: exercise.sets.filter(set => set.completed),
            }))
            .filter(exercise => exercise.sets.length > 0);

          return {
            ...row,
            workout_data: {
              ...originalWorkout,
              exercises: completedExercises,
            },
            display_name: profile?.display_name || 'Athlete',
            avatar_url: avatarUrl,
          };
        })
      );

      setWorkouts(updatedWorkouts);
    } catch (error) {
      console.error('Shared activity error:', error);

      showAlert(
        'Unable to Load Activity',
        'Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    if (!authLoading) fetchActivity();
  }, [authLoading, fetchActivity]);

  const deleteSharedWorkout = (item: SharedWorkout) => {
    if (!user || item.user_id !== user.id || deletingWorkoutId) return;

    showConfirmation(
      'Delete Shared Workout',
      'This will remove the workout from Shared Activity. Your personal workout history will not be affected.',
      'DELETE',
      async () => {
        setDeletingWorkoutId(item.id);

        try {
          const { data, error } = await supabase
            .from('shared_workouts')
            .delete()
            .eq('id', item.id)
            .eq('user_id', user.id)
            .eq('huddle_id', id)
            .select('id')
            .maybeSingle();

          if (error) throw error;

          if (!data) {
            throw new Error(
              'The workout could not be deleted. You may not have permission to delete it.'
            );
          }

          setWorkouts(current =>
            current.filter(workout => workout.id !== item.id)
          );

          setExpandedExercises(current => {
            const updated = { ...current };

            Object.keys(updated).forEach(key => {
              if (key.startsWith(`${item.id}-`)) {
                delete updated[key];
              }
            });

            return updated;
          });

          showAlert(
            'Workout Deleted',
            'The shared workout has been removed successfully.'
          );
        } catch (error) {
          console.error('Delete shared workout error:', error);

          showAlert(
            'Unable to Delete Workout',
            error instanceof Error
              ? error.message
              : 'Please try again.'
          );
        } finally {
          setDeletingWorkoutId(null);
        }
      }
    );
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }

    return `${minutes}m ${remainingSeconds}s`;
  };

  if (authLoading || loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={RED} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Pressable style={styles.backLink} onPress={() => router.back()}>
          <Text style={styles.backLinkText}>
            ‹  BACK TO {huddleName.toUpperCase()}
          </Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>HUDDLE</Text>
          <Text style={styles.title}>Shared Activity</Text>
          <Text style={styles.subtitle}>
            Completed workouts from your Huddle members.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>WORKOUTS</Text>

          <Pressable onPress={fetchActivity}>
            <Text style={styles.refreshText}>REFRESH</Text>
          </Pressable>
        </View>

        {workouts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No shared workouts yet</Text>
            <Text style={styles.emptyText}>
              Completed workouts from Huddle members will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.workoutList}>
            {workouts.map(item => {
              const workout = item.workout_data;
              const isOwnWorkout = item.user_id === user?.id;
              const isDeleting = deletingWorkoutId === item.id;

              return (
                <View key={item.id} style={styles.workoutCard}>
                  <View style={styles.workoutTop}>
                    <View style={styles.avatar}>
                      {item.avatar_url ? (
                        <Image
                          source={{ uri: item.avatar_url }}
                          style={styles.avatarImage}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={150}
                        />
                      ) : (
                        <Text style={styles.avatarText}>
                          {item.display_name.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>

                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {item.display_name}
                      </Text>

                      <Text style={styles.dateText}>
                        {new Date(workout.date).toLocaleDateString()}
                      </Text>
                    </View>

                    {isOwnWorkout && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.deleteButton,
                          pressed && styles.deleteButtonPressed,
                        ]}
                        onPress={() => deleteSharedWorkout(item)}
                        disabled={isDeleting || deletingWorkoutId !== null}
                      >
                        {isDeleting ? (
                          <ActivityIndicator size="small" color={RED} />
                        ) : (
                          <Text style={styles.deleteButtonText}>DELETE</Text>
                        )}
                      </Pressable>
                    )}
                  </View>

                  <Text style={styles.routineName}>
                    {workout.routineName}
                  </Text>

                  <View style={styles.workoutMeta}>
                    <Text style={styles.metaText}>
                      {formatDuration(workout.duration)}
                    </Text>

                    <Text style={styles.metaDivider}>·</Text>

                    <Text style={styles.metaText}>
                      {workout.exercises.length}{' '}
                      {workout.exercises.length === 1
                        ? 'EXERCISE'
                        : 'EXERCISES'}
                    </Text>
                  </View>

                  <View style={styles.exerciseList}>
                    {workout.exercises.map((exercise, index) => {
                      const exerciseKey = `${item.id}-${exercise.id || index}`;
                      const isExpanded = !!expandedExercises[exerciseKey];

                      return (
                        <View key={exerciseKey} style={styles.exerciseRow}>
                          <Pressable
                            style={styles.exerciseHeader}
                            onPress={() => toggleExercise(exerciseKey)}
                          >
                            <View style={styles.exerciseHeaderInfo}>
                              <Text style={styles.exerciseName}>
                                {exercise.name}
                              </Text>

                              <Text style={styles.exerciseSetCount}>
                                {exercise.sets.length}{' '}
                                {exercise.sets.length === 1
                                  ? 'COMPLETED SET'
                                  : 'COMPLETED SETS'}
                              </Text>
                            </View>

                            <Text style={styles.expandIcon}>
                              {isExpanded ? '−' : '+'}
                            </Text>
                          </Pressable>

                          {isExpanded && (
                            <View style={styles.setList}>
                              {exercise.sets.map((set, setIndex) => (
                                <Text
                                  key={set.id || setIndex}
                                  style={styles.setText}
                                >
                                  {set.isBodyweight
                                    ? `BW × ${set.reps}`
                                    : `${set.weight} kg × ${set.reps}`}
                                </Text>
                              ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        secondaryButtonText={notification?.secondaryButtonText}
        onClose={() => setNotification(null)}
        onConfirm={notification?.onConfirm}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginTop: 45,
  },
  backLinkText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  header: {
    marginTop: 25,
    marginBottom: 28,
  },
  eyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 11,
    marginTop: 7,
    lineHeight: 17,
    fontFamily: 'Roboto',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.3,
    fontFamily: 'Roboto',
  },
  refreshText: {
    color: RED,
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  workoutList: {
    gap: 13,
    paddingBottom: 35,
  },
  workoutCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 15,
  },
  workoutTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#354041',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: RED,
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  dateText: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  deleteButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#704044',
    marginLeft: 8,
  },
  deleteButtonPressed: {
    opacity: 0.6,
  },
  deleteButtonText: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  routineName: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 17,
    fontFamily: 'Roboto',
  },
  workoutMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
    marginBottom: 14,
  },
  metaText: {
    color: '#929B9C',
    fontSize: 9,
    fontWeight: '600',
    fontFamily: 'Roboto',
  },
  metaDivider: {
    color: '#596465',
    marginHorizontal: 7,
  },
  exerciseList: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    paddingTop: 8,
  },
  exerciseRow: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#394445',
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exerciseHeaderInfo: {
    flex: 1,
  },
  exerciseName: {
    color: '#DDE2E2',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  exerciseSetCount: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  expandIcon: {
    color: RED,
    fontSize: 20,
    paddingHorizontal: 8,
  },
  setList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: 10,
  },
  setText: {
    color: '#929B9C',
    backgroundColor: '#354041',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    fontSize: 9,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 22,
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  emptyText: {
    color: '#929B9C',
    fontSize: 10,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 7,
    fontFamily: 'Roboto',
  },
});
