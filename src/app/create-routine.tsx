
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useWorkouts } from '../context/WorkoutContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CreateRoutineScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addRoutine } = useWorkouts();
  const [name, setName] = useState('');

  const saveRoutine = () => {
    const trimmed = name.trim();

    if (!trimmed) {
      Alert.alert('Enter a routine name');
      return;
    }

    addRoutine(trimmed);
    router.back();
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + 15,
          paddingBottom: insets.bottom + 20,
        },
      ]}
    >
      <Pressable onPress={() => router.back()}>
        <Text style={styles.back}>BACK</Text>
      </Pressable>

      <View style={styles.header}>
        <Text style={styles.eyebrow}>YOUR TRAINING</Text>
        <Text style={styles.title}>Create Routine</Text>
        <Text style={styles.subtitle}>
          Create a routine for your workouts.
        </Text>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.label}>ROUTINE NAME</Text>

        <TextInput
          style={styles.input}
          placeholder="e.g. Upper Body"
          placeholderTextColor="#777777"
          value={name}
          onChangeText={setName}
          maxLength={30}
        />

        <Text style={styles.hint}>
          Choose a name that helps you identify this routine.
        </Text>
      </View>

      <Pressable style={styles.button} onPress={saveRoutine}>
        <Text style={styles.buttonText}>SAVE ROUTINE</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
  },
  back: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  header: {
    marginTop: 38,
    marginBottom: 30,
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
  formCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    padding: 18,
  },
  label: {
    color: '#B7C0C0',
    fontSize: 10,
    letterSpacing: 1.5,
    fontWeight: 'bold',
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    color: '#F2F4F4',
    padding: 15,
    borderRadius: 5,
    fontSize: 14,
    fontFamily: 'Roboto',
  },
  hint: {
    color: '#929B9C',
    fontSize: 11,
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  button: {
    backgroundColor: '#EF4444',
    padding: 17,
    borderRadius: 5,
    alignItems: 'center',
    marginTop: 18,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
});
