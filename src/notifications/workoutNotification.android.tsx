
import { Column, Text } from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  paddingAll,
} from '@expo/ui/jetpack-compose/modifiers';
import { createCustomNotification } from 'expo-widgets';

export type WorkoutNotificationProps = {
  exerciseName: string;
  setText: string;
  restText: string;
};

export const WorkoutNotification = createCustomNotification(
  'HypertrophyWorkout',
  (props: WorkoutNotificationProps) => {
    'widget';

    return {
      collapsed: (
        <Column
          verticalArrangement={{ spacedBy: 5 }}
          modifiers={[fillMaxWidth(), paddingAll(14)]}
        >
          <Text
            color="#EF4444"
            style={{ fontSize: 10, fontWeight: 'bold' }}
          >
            HYPERTROPHY
          </Text>

          <Text
            color="#FFFFFF"
            style={{ fontSize: 16, fontWeight: 'bold' }}
          >
            {props.exerciseName}
          </Text>

          <Text color="#D0D0D0" style={{ fontSize: 13 }}>
            {props.setText}
          </Text>

          {props.restText !== '' && (
            <Text color="#B0B8B9" style={{ fontSize: 12 }}>
              {props.restText}
            </Text>
          )}
        </Column>
      ),

      expanded: (
        <Column
          verticalArrangement={{ spacedBy: 7 }}
          modifiers={[fillMaxWidth(), paddingAll(16)]}
        >
          <Text
            color="#EF4444"
            style={{ fontSize: 11, fontWeight: 'bold' }}
          >
            HYPERTROPHY
          </Text>

          <Text
            color="#FFFFFF"
            style={{ fontSize: 19, fontWeight: 'bold' }}
          >
            {props.exerciseName}
          </Text>

          <Text color="#D0D0D0" style={{ fontSize: 15 }}>
            {props.setText}
          </Text>

          {props.restText !== '' && (
            <Text color="#B0B8B9" style={{ fontSize: 13 }}>
              {props.restText}
            </Text>
          )}
        </Column>
      ),
    };
  }
);
