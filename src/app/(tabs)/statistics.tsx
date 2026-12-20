import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWorkouts } from '../../context/WorkoutContext';

export default function StatisticsScreen() {
  const insets = useSafeAreaInsets();
  const { completedDates, routines } = useWorkouts();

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
        <Text style={styles.eyebrow}>YOUR PERFORMANCE</Text>
        <Text style={styles.title}>Statistics</Text>
        <Text style={styles.subtitle}>Your workout activity.</Text>
      </View>

      <Text style={styles.sectionTitle}>OVERVIEW</Text>

      <View style={styles.card}>
        <Text style={styles.label}>COMPLETED WORKOUTS</Text>
        <Text style={styles.number}>{completedDates.length}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>SAVED ROUTINES</Text>
        <Text style={styles.number}>{routines.length}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>ACTIVITY</Text>
        <Text style={styles.activityText}>
          {completedDates.length === 0
            ? 'No workouts recorded yet.'
            : 'Keep tracking your workouts.'}
        </Text>
      </View>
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
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 'bold',
    marginBottom: 14,
    fontFamily: 'Roboto',
  },
  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    padding: 20,
    borderRadius: 5,
    marginBottom: 12,
  },
  label: {
    color: '#929B9C',
    fontSize: 10,
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  number: {
    color: '#EF4444',
    fontSize: 34,
    fontWeight: 'bold',
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  activityText: {
    color: '#F2F4F4',
    fontSize: 14,
    marginTop: 12,
    fontFamily: 'Roboto',
  },
});