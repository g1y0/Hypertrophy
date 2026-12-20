
import { Column, Row, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { createCustomNotification } from 'expo-widgets';

export type WorkoutNotificationProps = {
  routineName: string;
  elapsedText: string;
  restText: string;
};

export const WorkoutNotification = createCustomNotification(
  'HypertrophyWorkout',
  (props: WorkoutNotificationProps) => {
    'widget';

    return {
      collapsed: (
        <Row
          verticalAlignment="center"
          horizontalArrangement="spaceBetween"
          modifiers={[fillMaxWidth(), paddingAll(12)]}
        >
          <Column verticalArrangement={{ spacedBy: 3 }}>
            <Text
              color="#EF4444"
              style={{ fontSize: 11, fontWeight: 'bold' }}
            >
              HYPERTROPHY
            </Text>

            <Text
              color="#FFFFFF"
              style={{ fontSize: 14, fontWeight: 'bold' }}
            >
              {props.routineName}
            </Text>
          </Column>

          <Column horizontalAlignment="end">
            <Text color="#FFFFFF" style={{ fontSize: 14 }}>
              {props.elapsedText}
            </Text>

            <Text color="#B0B8B9" style={{ fontSize: 11 }}>
              Workout active
            </Text>
          </Column>
        </Row>
      ),

      expanded: (
        <Column
          verticalArrangement={{ spacedBy: 8 }}
          modifiers={[fillMaxWidth(), paddingAll(16)]}
        >
          <Text
            color="#EF4444"
            style={{ fontSize: 12, fontWeight: 'bold' }}
          >
            HYPERTROPHY · WORKOUT ACTIVE
          </Text>

          <Text
            color="#FFFFFF"
            style={{ fontSize: 18, fontWeight: 'bold' }}
          >
            {props.routineName}
          </Text>

          <Text color="#B0B8B9" style={{ fontSize: 13 }}>
            WORKOUT DURATION
          </Text>

          <Text color="#FFFFFF" style={{ fontSize: 16 }}>
            {props.elapsedText}
          </Text>

          <Text color="#B0B8B9" style={{ fontSize: 13 }}>
            REST TIMER
          </Text>

          <Text color="#FFFFFF" style={{ fontSize: 16 }}>
            {props.restText}
          </Text>

          <Text color="#929B9C" style={{ fontSize: 11 }}>
            Tap to return to your workout
          </Text>
        </Column>
      ),
    };
  }
);
