
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useWorkouts, WeightUnit } from '../../context/WorkoutContext';

const RED = '#EF4444';

export default function SettingsScreen() {
  const { weightUnit, updateWeightUnit } = useWorkouts();

  const renderUnitOption = (
    unit: WeightUnit,
    title: string,
    description: string
  ) => {
    const selected = weightUnit === unit;

    return (
      <Pressable
        style={styles.option}
        onPress={() => updateWeightUnit(unit)}
      >
        <View style={styles.optionTextContainer}>
          <Text style={styles.optionTitle}>{title}</Text>
          <Text style={styles.optionDescription}>{description}</Text>
        </View>

        <View style={[styles.radio, selected && styles.radioSelected]}>
          {selected && <View style={styles.radioInner} />}
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Customize your experience.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>PREFERENCES</Text>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconContainer}>
              <Ionicons name="barbell-outline" size={19} color={RED} />
            </View>

            <View style={styles.cardHeading}>
              <Text style={styles.cardTitle}>WEIGHT UNIT</Text>
              <Text style={styles.cardSubtitle}>
                Choose your preferred weight measurement.
              </Text>
            </View>
          </View>

          <View style={styles.options}>
            {renderUnitOption(
              'kg',
              'Kilograms (kg)',
              'Use kilograms for workout weights.'
            )}

            <View style={styles.separator} />

            {renderUnitOption(
              'lbs',
              'Pounds (lbs)',
              'Use pounds for workout weights.'
            )}
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerTitle}>HYPERTROPHY</Text>
        <Text style={styles.footerSubtitle}>WORKOUT TRACKER</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 35,
  },
  header: {
    paddingTop: 70,
    marginBottom: 28,
  },
  title: {
    color: '#F2F4F4',
    fontSize: 31,
    fontWeight: '400',
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 5,
    fontFamily: 'Roboto',
  },
  section: {
    marginBottom: 25,
  },
  sectionTitle: {
    color: '#929B9C',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  card: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 17,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  cardHeading: {
    flex: 1,
  },
  cardTitle: {
    color: '#F2F4F4',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  cardSubtitle: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  options: {
    backgroundColor: '#202829',
    borderRadius: 9,
    paddingHorizontal: 13,
  },
  option: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  optionTitle: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  optionDescription: {
    color: '#929B9C',
    fontSize: 10,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  radio: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#697475',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: RED,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: RED,
  },
  separator: {
    height: 1,
    backgroundColor: '#354041',
  },
  footer: {
    alignItems: 'center',
    marginTop: 30,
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
