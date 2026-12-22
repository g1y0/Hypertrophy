
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { supabase } from '../../../../lib/supabase';
import CustomAlert from '../../../components/CustomAlert';
import { useAuth } from '../../../context/AuthContext';
import { useWorkouts } from '../../../context/WorkoutContext';

const RED = '#EF4444';

type RoutineExercise = {
  id: string;
  name: string;
  targetSets: number;
  targetReps: string;
};

type RoutineData = {
  id: string;
  name: string;
  exercises: RoutineExercise[];
};

type SharedRoutine = {
  id: string;
  user_id: string;
  routine_id: string;
  routine_data: RoutineData;
  created_at: string;
  display_name: string;
};

type Notification = {
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function SharedRoutinesScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();

  const { routines, addRoutine, addExercise } = useWorkouts();

  const [sharedRoutines, setSharedRoutines] = useState<SharedRoutine[]>([]);
  const [huddleName, setHuddleName] = useState('Huddle');

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copyingId, setCopyingId] = useState<string | null>(null);

  const [pickerVisible, setPickerVisible] = useState(false);

  const [pendingCopy, setPendingCopy] = useState<{
    name: string;
    exercises: RoutineExercise[];
    previousIds: string[];
  } | null>(null);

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

  const fetchRoutines = useCallback(async () => {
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
        .from('shared_routines')
        .select('id, user_id, routine_id, routine_data, created_at')
        .eq('huddle_id', id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = data ?? [];
      const userIds = [...new Set(rows.map(row => row.user_id))];

      let profileMap = new Map<string, string>();

      if (userIds.length > 0) {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds);

        if (profileError) {
          console.error(
            'Shared routine profiles error:',
            profileError.message
          );
        } else {
          profileMap = new Map(
            (profiles ?? []).map(profile => [
              profile.id,
              profile.display_name,
            ])
          );
        }
      }

      setSharedRoutines(
        rows.map(row => ({
          ...row,
          routine_data: row.routine_data as RoutineData,
          display_name: profileMap.get(row.user_id) || 'Athlete',
        }))
      );
    } catch (error) {
      console.error('Shared routines error:', error);

      showAlert(
        'Unable to Load Routines',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useEffect(() => {
    if (!authLoading) fetchRoutines();
  }, [authLoading, fetchRoutines]);

  // Upload or update a personal routine.
  const uploadRoutine = async (routine: RoutineData) => {
    if (!user || !id || uploading) return;

    setUploading(true);

    try {
      const { error } = await supabase
        .from('shared_routines')
        .upsert(
          {
            huddle_id: id,
            user_id: user.id,
            routine_id: routine.id,
            routine_data: routine,
          },
          {
            onConflict: 'huddle_id,user_id,routine_id',
          }
        );

      if (error) throw error;

      setPickerVisible(false);

      await fetchRoutines();

      showAlert(
        'Routine Shared',
        `${routine.name} is now available to your Huddle members.`
      );
    } catch (error) {
      console.error('Routine upload error:', error);

      showAlert(
        'Upload Failed',
        error instanceof Error ? error.message : 'Something went wrong.'
      );
    } finally {
      setUploading(false);
    }
  };

  // Delete a routine from the Huddle without deleting the personal copy.
  const deleteSharedRoutine = (shared: SharedRoutine) => {
    showConfirmation(
      'Remove Shared Routine',
      `Remove "${shared.routine_data.name}" from this Huddle? Your personal routine will not be affected.`,
      'REMOVE',
      async () => {
        try {
          const { error } = await supabase
            .from('shared_routines')
            .delete()
            .eq('id', shared.id)
            .eq('user_id', user?.id);

          if (error) throw error;

          setSharedRoutines(current =>
            current.filter(item => item.id !== shared.id)
          );

          showAlert(
            'Routine Removed',
            'The routine has been removed from your Huddle.'
          );
        } catch (error) {
          showAlert(
            'Unable to Remove',
            error instanceof Error
              ? error.message
              : 'Something went wrong.'
          );
        }
      }
    );
  };

  // Copy a shared routine into personal routines.
  const copyRoutine = (shared: SharedRoutine) => {
    if (copyingId || pendingCopy) return;

    const routine = shared.routine_data;

    if (!routine?.name) {
      showAlert('Unable to Copy', 'This routine has invalid data.');
      return;
    }

    if (
      routines.some(
        existing =>
          existing.name.toLowerCase() === routine.name.toLowerCase()
      )
    ) {
      showAlert(
        'Routine Already Exists',
        'You already have a routine with this name. Rename your existing routine if you want another copy.'
      );
      return;
    }

    setCopyingId(shared.id);

    setPendingCopy({
      name: routine.name,
      exercises: routine.exercises ?? [],
      previousIds: routines.map(existing => existing.id),
    });

    addRoutine(routine.name);
  };

  // Wait for the new routine to appear before adding its exercises.
  useEffect(() => {
    if (!pendingCopy) return;

    const newRoutine = routines.find(
      routine =>
        !pendingCopy.previousIds.includes(routine.id) &&
        routine.name === pendingCopy.name
    );

    if (!newRoutine) return;

    pendingCopy.exercises.forEach(exercise => {
      addExercise(
        newRoutine.id,
        exercise.name,
        exercise.targetSets,
        exercise.targetReps
      );
    });

    setPendingCopy(null);
    setCopyingId(null);

    showAlert(
      'Routine Copied',
      `${pendingCopy.name} has been added to your personal routines.`
    );
  }, [routines, pendingCopy, addExercise]);

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString();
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
          <Text style={styles.title}>Shared Routines</Text>
          <Text style={styles.subtitle}>
            Discover and share routines with your Huddle members.
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.uploadButton,
            pressed && styles.pressed,
          ]}
          onPress={() => setPickerVisible(true)}
        >
          <Text style={styles.uploadButtonText}>
            +  UPLOAD MY ROUTINE
          </Text>
        </Pressable>

        <Text style={styles.uploadDescription}>
          Select one of your saved routines to share with this Huddle.
        </Text>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>SHARED ROUTINES</Text>

          <Pressable onPress={fetchRoutines}>
            <Text style={styles.refreshText}>REFRESH</Text>
          </Pressable>
        </View>

        {sharedRoutines.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              No shared routines yet
            </Text>
            <Text style={styles.emptyText}>
              Upload one of your saved routines to get started.
            </Text>
          </View>
        ) : (
          <View style={styles.routineList}>
            {sharedRoutines.map(shared => {
              const routine = shared.routine_data;
              const exerciseCount = routine.exercises?.length ?? 0;
              const isOwnRoutine = shared.user_id === user?.id;

              return (
                <View key={shared.id} style={styles.routineCard}>
                  <View style={styles.routineTop}>
                    <View style={styles.routineInfo}>
                      <Text style={styles.routineName}>
                        {routine.name}
                      </Text>

                      <Text style={styles.creatorText}>
                        Shared by {isOwnRoutine ? 'you' : shared.display_name}
                      </Text>

                      <Text style={styles.dateText}>
                        Shared on {formatDate(shared.created_at)}
                      </Text>
                    </View>

                    <View style={styles.exerciseCountBadge}>
                      <Text style={styles.exerciseCountText}>
                        {exerciseCount}{' '}
                        {exerciseCount === 1 ? 'EXERCISE' : 'EXERCISES'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.exerciseList}>
                    {(routine.exercises ?? []).map((exercise, index) => (
                      <View
                        key={exercise.id || index}
                        style={styles.exerciseRow}
                      >
                        <Text style={styles.exerciseName}>
                          {exercise.name}
                        </Text>

                        <Text style={styles.exerciseTarget}>
                          {exercise.targetSets} sets × {exercise.targetReps} reps
                        </Text>
                      </View>
                    ))}
                  </View>

                  {isOwnRoutine ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.deleteButton,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => deleteSharedRoutine(shared)}
                    >
                      <Text style={styles.deleteButtonText}>
                        REMOVE FROM SHARED ROUTINES
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [
                        styles.copyButton,
                        copyingId === shared.id && styles.disabledButton,
                        pressed && styles.pressed,
                      ]}
                      disabled={Boolean(copyingId)}
                      onPress={() => copyRoutine(shared)}
                    >
                      {copyingId === shared.id ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={styles.copyButtonText}>
                          COPY ROUTINE
                        </Text>
                      )}
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Saved routine picker */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Upload a Routine</Text>
                <Text style={styles.modalSubtitle}>
                  Choose from your saved routines.
                </Text>
              </View>

              <Pressable
                onPress={() => setPickerVisible(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </Pressable>
            </View>

            {routines.length === 0 ? (
              <View style={styles.modalEmpty}>
                <Text style={styles.emptyTitle}>No saved routines</Text>
                <Text style={styles.emptyText}>
                  Create a personal routine before uploading one.
                </Text>
              </View>
            ) : (
              <ScrollView
                style={styles.pickerList}
                showsVerticalScrollIndicator={false}
              >
                {routines.map(routine => {
                  const alreadyShared = sharedRoutines.some(
                    shared =>
                      shared.user_id === user?.id &&
                      shared.routine_id === routine.id
                  );

                  return (
                    <View key={routine.id} style={styles.pickerRoutine}>
                      <View style={styles.pickerRoutineInfo}>
                        <Text style={styles.pickerRoutineName}>
                          {routine.name}
                        </Text>

                        <Text style={styles.pickerRoutineDetails}>
                          {routine.exercises.length}{' '}
                          {routine.exercises.length === 1
                            ? 'exercise'
                            : 'exercises'}
                        </Text>
                      </View>

                      <Pressable
                        style={[
                          styles.selectButton,
                          alreadyShared && styles.alreadySharedButton,
                        ]}
                        disabled={uploading}
                        onPress={() =>
                          uploadRoutine({
                            id: routine.id,
                            name: routine.name,
                            exercises: routine.exercises,
                          })
                        }
                      >
                        {uploading ? (
                          <ActivityIndicator color="#FFFFFF" size="small" />
                        ) : (
                          <Text style={styles.selectButtonText}>
                            {alreadyShared ? 'UPDATE' : 'SHARE'}
                          </Text>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            )}

            <Pressable
              style={styles.cancelButton}
              onPress={() => setPickerVisible(false)}
              disabled={uploading}
            >
              <Text style={styles.cancelButtonText}>CLOSE</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Custom Hypertrophy alert */}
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
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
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
    marginBottom: 23,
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
  uploadButton: {
    backgroundColor: RED,
    borderRadius: 9,
    paddingVertical: 15,
    alignItems: 'center',
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  uploadDescription: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 8,
    marginBottom: 27,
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
  routineList: {
    gap: 13,
    paddingBottom: 35,
  },
  routineCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 15,
  },
  routineTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routineInfo: {
    flex: 1,
  },
  routineName: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  creatorText: {
    color: '#B7C0C0',
    fontSize: 10,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  dateText: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  exerciseCountBadge: {
    backgroundColor: '#354041',
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  exerciseCountText: {
    color: '#929B9C',
    fontSize: 8,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  exerciseList: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 14,
    paddingTop: 5,
  },
  exerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#394445',
    gap: 10,
  },
  exerciseName: {
    color: '#DDE2E2',
    fontSize: 10,
    fontWeight: '700',
    flex: 1,
    fontFamily: 'Roboto',
  },
  exerciseTarget: {
    color: '#929B9C',
    fontSize: 9,
    fontFamily: 'Roboto',
  },
  copyButton: {
    backgroundColor: RED,
    borderRadius: 7,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 15,
  },
  disabledButton: {
    backgroundColor: '#465051',
  },
  copyButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  deleteButton: {
    backgroundColor: '#382829',
    borderWidth: 1,
    borderColor: '#713B3D',
    borderRadius: 7,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 15,
  },
  deleteButtonText: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#202829',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
    paddingBottom: 30,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 19,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  modalSubtitle: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#354041',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#F2F4F4',
    fontSize: 23,
    lineHeight: 26,
  },
  pickerList: {
    flexGrow: 0,
  },
  pickerRoutine: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 10,
    padding: 13,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pickerRoutineInfo: {
    flex: 1,
  },
  pickerRoutineName: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  pickerRoutineDetails: {
    color: '#929B9C',
    fontSize: 9,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  selectButton: {
    backgroundColor: RED,
    borderRadius: 6,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginLeft: 10,
    minWidth: 65,
    alignItems: 'center',
  },
  alreadySharedButton: {
    backgroundColor: '#465051',
  },
  selectButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  modalEmpty: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#354041',
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 15,
  },
  cancelButtonText: {
    color: '#F2F4F4',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
