
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../../context/WorkoutContext';

export default function RoutineScreen() {
  const router = useRouter();
  const { routines, deleteRoutine } = useWorkouts();
  const insets = useSafeAreaInsets();

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const confirmDelete = (routineId: string) => {
    deleteRoutine(routineId);
    setPendingDeleteId(null);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingTop: insets.top,
        paddingBottom: 25,
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>My Routines</Text>
        <Text style={styles.subtitle}>Your saved workout routines.</Text>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>MY ROUTINES</Text>
        <Text style={styles.count}>{routines.length} SAVED</Text>
      </View>

      <Pressable
        style={styles.createButton}
        onPress={() => router.push('/create-routine')}
      >
        <Text style={styles.createText}>+  CREATE ROUTINE</Text>
      </Pressable>

      {routines.map(routine => (
        <View key={routine.id} style={styles.card}>
          <View style={styles.cardMain}>
            <Pressable
              style={styles.cardContent}
              onPress={() =>
                router.push({
                  pathname: '/routine-details',
                  params: { routineId: routine.id },
                })
              }
            >
              <Text style={styles.name}>{routine.name}</Text>
              <Text style={styles.description}>
                {routine.exercises.length} exercises
              </Text>
            </Pressable>

            <View style={styles.actions}>
              <Pressable
                style={styles.viewButton}
                onPress={() =>
                  router.push({
                    pathname: '/routine-details',
                    params: { routineId: routine.id },
                  })
                }
              >
                <Text style={styles.action}>VIEW  ›</Text>
              </Pressable>

              <Pressable
                style={styles.deleteButton}
                onPress={() =>
                  setPendingDeleteId(
                    pendingDeleteId === routine.id ? null : routine.id
                  )
                }
              >
                <Text style={styles.deleteText}>DELETE</Text>
              </Pressable>
            </View>
          </View>

          {pendingDeleteId === routine.id && (
            <View style={styles.confirmContainer}>
              <Text style={styles.confirmTitle}>DELETE ROUTINE?</Text>
              <Text style={styles.confirmDescription}>
                Are you sure you want to delete "{routine.name}"?
                This cannot be undone.
              </Text>

              <View style={styles.confirmActions}>
                <Pressable
                  style={styles.cancelButton}
                  onPress={() => setPendingDeleteId(null)}
                >
                  <Text style={styles.cancelText}>CANCEL</Text>
                </Pressable>

                <Pressable
                  style={styles.confirmButton}
                  onPress={() => confirmDelete(routine.id)}
                >
                  <Text style={styles.confirmText}>CONFIRM DELETE</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ))}

      {routines.length === 0 && (
        <Text style={styles.empty}>You haven't created any routines.</Text>
      )}

      <View style={{ height: 25 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
  },
  header: {
    marginTop: 15,
    marginBottom: 32,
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
    marginTop: 30,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 13,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  count: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  createButton: {
    backgroundColor: '#EF4444',
    padding: 16,
    alignItems: 'center',
    borderRadius: 5,
    marginBottom: 16,
  },
  createText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 16,
    borderRadius: 5,
    marginBottom: 10,
  },
  cardMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
    paddingVertical: 3,
  },
  name: {
    color: '#F2F4F4',
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  description: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  actions: {
    alignItems: 'flex-end',
    gap: 12,
    marginLeft: 10,
  },
  viewButton: {
    paddingVertical: 4,
    paddingHorizontal: 5,
  },
  action: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  deleteButton: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#8F3A3A',
    borderRadius: 4,
  },
  deleteText: {
    color: '#EF4444',
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  confirmContainer: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#465051',
  },
  confirmTitle: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  confirmDescription: {
    color: '#B7C0C0',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 14,
  },
  cancelButton: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 4,
  },
  cancelText: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  confirmButton: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: '#EF4444',
    borderRadius: 4,
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  empty: {
    color: '#929B9C',
    marginTop: 15,
    fontFamily: 'Roboto',
  },
});
