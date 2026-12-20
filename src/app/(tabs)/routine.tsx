
import { useRouter } from 'expo-router';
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
  const { routines } = useWorkouts();
  const insets = useSafeAreaInsets();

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
        <Text style={styles.eyebrow}>YOUR TRAINING</Text>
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
        <Pressable
          key={routine.id}
          style={styles.card}
          onPress={() =>
            router.push({
              pathname: '/routine-details',
              params: { routineId: routine.id },
            })
          }
        >
          <View style={styles.cardContent}>
            <Text style={styles.name}>{routine.name}</Text>
            <Text style={styles.description}>
              {routine.exercises.length} exercises
            </Text>
          </View>
          <Text style={styles.action}>VIEW  ›</Text>
        </Pressable>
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
    marginTop: 10,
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
    padding: 18,
    borderRadius: 5,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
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
  action: {
    color: '#EF4444',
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
