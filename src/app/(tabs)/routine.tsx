import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CustomAlert from '../../components/CustomAlert';
import { useWorkouts } from '../../context/WorkoutContext';

const RED = '#EF4444';

type Notification = {
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
};

export default function RoutineScreen() {
  const router = useRouter();
  const { routines, deleteRoutine, updateRoutine } = useWorkouts();
  const insets = useSafeAreaInsets();

  const [notification, setNotification] = useState<Notification | null>(null);

  const [menuRoutineId, setMenuRoutineId] = useState<string | null>(null);
  const [renameRoutineId, setRenameRoutineId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const confirmDelete = (routineId: string) => {
    deleteRoutine(routineId);
    setNotification(null);
    setMenuRoutineId(null);
  };

  const showDeleteConfirmation = (
    routineId: string,
    routineName: string
  ) => {
    setMenuRoutineId(null);

    setNotification({
      title: 'Delete Routine',
      message: `Are you sure you want to delete "${routineName}"? This cannot be undone.`,
      buttonText: 'DELETE',
      secondaryButtonText: 'CANCEL',
      onConfirm: () => confirmDelete(routineId),
    });
  };

  const openRoutine = (routineId: string) => {
    router.push({
      pathname: '/routine-details',
      params: { routineId },
    });
  };

  const startRename = (routineId: string) => {
    const routine = routines.find((item) => item.id === routineId);

    if (!routine) return;

    setRenameRoutineId(routineId);
    setRenameValue(routine.name);
    setMenuRoutineId(null);
  };

  const saveRename = () => {
    if (!renameRoutineId) return;

    const newName = renameValue.trim();

    if (!newName) {
      setNotification({
        title: 'Routine Name Required',
        message: 'Please enter a name for your routine.',
        buttonText: 'OK',
      });
      return;
    }

    const routine = routines.find(
      (item) => item.id === renameRoutineId
    );

    if (!routine) {
      setRenameRoutineId(null);
      return;
    }

    updateRoutine(
      renameRoutineId,
      newName,
      routine.exercises
    );

    setRenameRoutineId(null);
    setRenameValue('');
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + 15,
            paddingBottom: insets.bottom + 30,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={styles.title}>My Routines</Text>
        </View>

        {/* SECTION HEADER */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>SAVED ROUTINES</Text>

          <View style={styles.countContainer}>
            <Text style={styles.count}>{routines.length} SAVED</Text>
          </View>
        </View>

        {/* CREATE ROUTINE */}
        <Pressable
          style={({ pressed }) => [
            styles.createButton,
            pressed && styles.buttonPressed,
          ]}
          onPress={() => router.push('/create-routine')}
        >
          <View style={styles.createIcon}>
            <Ionicons name="add" size={21} color="#FFFFFF" />
          </View>

          <Text style={styles.createText}>CREATE ROUTINE</Text>

          <Ionicons
            name="arrow-forward"
            size={18}
            color="#FFFFFF"
            style={styles.createArrow}
          />
        </Pressable>

        {/* ROUTINE LIST */}
        {routines.map((routine) => (
          <View
            key={routine.id}
            style={[
              styles.card,
              menuRoutineId === routine.id && styles.activeCard,
            ]}
          >
            {/* ROUTINE HEADER */}
            <View style={styles.cardHeader}>
              <Pressable
                style={({ pressed }) => [
                  styles.routineInfo,
                  pressed && styles.cardPressed,
                ]}
                onPress={() => openRoutine(routine.id)}
              >
                <Text style={styles.name} numberOfLines={1}>
                  {routine.name}
                </Text>

                <Text style={styles.description}>
                  {routine.exercises.length}{' '}
                  {routine.exercises.length === 1
                    ? 'exercise'
                    : 'exercises'}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.menuButton,
                  pressed && styles.cardPressed,
                ]}
                onPress={() =>
                  setMenuRoutineId(
                    menuRoutineId === routine.id ? null : routine.id
                  )
                }
                hitSlop={8}
              >
                <Ionicons
                  name="ellipsis-vertical"
                  size={20}
                  color="#B7C0C0"
                />
              </Pressable>
            </View>

            {/* EXERCISE PREVIEW */}
            <Pressable
              style={({ pressed }) => [
                styles.exerciseList,
                pressed && styles.cardPressed,
              ]}
              onPress={() => openRoutine(routine.id)}
            >
              {routine.exercises.length > 0 ? (
                routine.exercises.map((exercise) => (
                  <Text
                    key={exercise.id}
                    style={styles.exerciseText}
                    numberOfLines={2}
                  >
                    {exercise.targetSets} × {exercise.name}
                  </Text>
                ))
              ) : (
                <Text style={styles.noExercises}>
                  No exercises added yet
                </Text>
              )}
            </Pressable>

            {/* DROPDOWN MENU */}
            {menuRoutineId === routine.id && (
              <View style={styles.dropdownMenu}>
                <Pressable
                  style={({ pressed }) => [
                    styles.dropdownItem,
                    pressed && styles.dropdownPressed,
                  ]}
                  onPress={() => startRename(routine.id)}
                >
                  <Ionicons
                    name="create-outline"
                    size={17}
                    color="#D5DADA"
                  />
                  <Text style={styles.dropdownText}>Rename</Text>
                </Pressable>

                <View style={styles.dropdownDivider} />

                <Pressable
                  style={({ pressed }) => [
                    styles.dropdownItem,
                    pressed && styles.dropdownPressed,
                  ]}
                  onPress={() =>
                    showDeleteConfirmation(routine.id, routine.name)
                  }
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={RED}
                  />
                  <Text style={styles.dropdownDeleteText}>Delete</Text>
                </Pressable>
              </View>
            )}
          </View>
        ))}

        {/* EMPTY STATE */}
        {routines.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="barbell-outline"
                size={25}
                color="#929B9C"
              />
            </View>

            <Text style={styles.emptyTitle}>No routines yet</Text>

            <Text style={styles.emptyDescription}>
              Create your first workout routine to get started.
            </Text>

            <Pressable
              style={({ pressed }) => [
                styles.emptyButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => router.push('/create-routine')}
            >
              <Text style={styles.emptyButtonText}>
                CREATE YOUR FIRST ROUTINE
              </Text>
            </Pressable>
          </View>
        )}

        {/* FOOTER */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>HYPERTROPHY</Text>
          <Text style={styles.footerSubtitle}>WORKOUT TRACKER</Text>
        </View>
      </ScrollView>

      {/* CLOSE DROPDOWN WHEN TAPPING OUTSIDE */}
      {menuRoutineId !== null && (
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setMenuRoutineId(null)}
        />
      )}

      {/* RENAME MODAL */}
      <Modal
        visible={renameRoutineId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameRoutineId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.renameModal}>
            <Text style={styles.modalTitle}>Rename Routine</Text>

            <Text style={styles.modalDescription}>
              Enter a new name for this routine.
            </Text>

            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Routine name"
              placeholderTextColor="#758081"
              selectionColor={RED}
              autoFocus
              maxLength={40}
              style={styles.renameInput}
              onSubmitEditing={saveRename}
              returnKeyType="done"
            />

            <View style={styles.modalActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={() => {
                  setRenameRoutineId(null);
                  setRenameValue('');
                }}
              >
                <Text style={styles.cancelText}>CANCEL</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.saveButton,
                  pressed && styles.buttonPressed,
                ]}
                onPress={saveRename}
              >
                <Text style={styles.saveText}>SAVE</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* DELETE / GENERAL ALERT */}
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
  root: {
    flex: 1,
    backgroundColor: '#202829',
  },
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  content: {
    paddingHorizontal: 20,
  },

  // HEADER
  header: {
    marginTop: 20,
    marginBottom: 28,
  },
  title: {
    color: '#F2F4F4',
    marginTop: 30,
    fontSize: 27,
    fontWeight: '800',
    fontFamily: 'Roboto',
    letterSpacing: 0.2,
  },

  // SECTION HEADER
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.3,
    fontFamily: 'Roboto',
  },
  countContainer: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  count: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },

  // CREATE BUTTON
  createButton: {
    minHeight: 54,
    backgroundColor: RED,
    borderRadius: 11,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },
  createIcon: {
    width: 29,
    height: 29,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  createText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  createArrow: {
    marginLeft: 8,
  },

  // ROUTINE CARD
  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 15,
    marginBottom: 12,
    position: 'relative',
  },
  activeCard: {
    zIndex: 20,
    elevation: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 38,
  },
  routineInfo: {
    flex: 1,
    paddingRight: 10,
  },
  name: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Roboto',
    letterSpacing: 0.1,
  },
  description: {
    color: '#929B9C',
    fontSize: 12,
    fontWeight: '400',
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  menuButton: {
    width: 32,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseList: {
    marginTop: 12,
  },
  exerciseText: {
    color: '#B7C0C0',
    fontSize: 13,
    lineHeight: 21,
    fontWeight: '400',
    fontFamily: 'Roboto',
  },
  noExercises: {
    color: '#929B9C',
    fontSize: 12,
    fontStyle: 'italic',
    fontFamily: 'Roboto',
  },
  cardPressed: {
    opacity: 0.65,
  },

  // DROPDOWN MENU
  dropdownMenu: {
    position: 'absolute',
    top: 48,
    right: 12,
    width: 155,
    backgroundColor: '#354041',
    borderWidth: 1,
    borderColor: '#536061',
    borderRadius: 10,
    paddingVertical: 5,
    zIndex: 30,
    elevation: 15,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 12,
    gap: 10,
  },
  dropdownText: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  dropdownDeleteText: {
    color: RED,
    fontSize: 13,
    fontWeight: '500',
    fontFamily: 'Roboto',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#465051',
    marginHorizontal: 10,
  },
  dropdownPressed: {
    backgroundColor: '#465051',
  },
  menuBackdrop: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },

  // RENAME MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },
  renameModal: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 15,
    padding: 20,
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  modalDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 7,
    marginBottom: 18,
    fontFamily: 'Roboto',
  },
  renameInput: {
    height: 48,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 9,
    paddingHorizontal: 13,
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 20,
  },
  cancelButton: {
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: '#354041',
  },
  cancelText: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  saveButton: {
    paddingHorizontal: 19,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: RED,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },

  // BUTTON FEEDBACK
  buttonPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },

  // EMPTY STATE
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 13,
    padding: 23,
    alignItems: 'center',
    marginTop: 2,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  emptyDescription: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 7,
    marginBottom: 18,
    fontFamily: 'Roboto',
  },
  emptyButton: {
    backgroundColor: RED,
    borderRadius: 9,
    paddingHorizontal: 17,
    paddingVertical: 12,
  },
  emptyButtonText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },

  // FOOTER
  footer: {
    alignItems: 'center',
    marginTop: 28,
    marginBottom: 12,
  },
  footerTitle: {
    color: '#465051',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    fontFamily: 'Roboto',
  },
  footerSubtitle: {
    color: '#465051',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
});