
import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type CustomAlertProps = {
  visible: boolean;
  title: string;
  message: string;
  buttonText: string;
  secondaryButtonText?: string;
  onConfirm?: () => void;
  onClose: () => void;
};

const CONFETTI = [
  { left: 8, color: '#EF4444', size: 8, rotation: 160 },
  { left: 17, color: '#F2F4F4', size: 6, rotation: 240 },
  { left: 27, color: '#EF4444', size: 7, rotation: 120 },
  { left: 37, color: '#929B9C', size: 8, rotation: 200 },
  { left: 47, color: '#EF4444', size: 6, rotation: 280 },
  { left: 57, color: '#F2F4F4', size: 8, rotation: 140 },
  { left: 67, color: '#EF4444', size: 7, rotation: 220 },
  { left: 77, color: '#929B9C', size: 6, rotation: 180 },
  { left: 87, color: '#EF4444', size: 8, rotation: 260 },
  { left: 95, color: '#F2F4F4', size: 7, rotation: 130 },
  { left: 13, color: '#929B9C', size: 6, rotation: 210 },
  { left: 32, color: '#F2F4F4', size: 8, rotation: 170 },
  { left: 52, color: '#EF4444', size: 7, rotation: 250 },
  { left: 72, color: '#F2F4F4', size: 6, rotation: 190 },
  { left: 91, color: '#EF4444', size: 8, rotation: 230 },
  { left: 23, color: '#EF4444', size: 7, rotation: 150 },
  { left: 62, color: '#929B9C', size: 8, rotation: 270 },
  { left: 82, color: '#F2F4F4', size: 6, rotation: 200 },
];

export default function CustomAlert({
  visible,
  title,
  message,
  buttonText,
  secondaryButtonText,
  onConfirm,
  onClose,
}: CustomAlertProps) {
  const animations = useRef(
    CONFETTI.map(() => new Animated.Value(0))
  ).current;

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  const isWorkoutCompleted = title === 'WORKOUT COMPLETED';

  useEffect(() => {
    if (!visible) {
      cardOpacity.setValue(0);
      cardScale.setValue(0.94);
      overlayOpacity.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 130,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 170,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(cardScale, {
          toValue: 1,
          speed: 24,
          bounciness: 3,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [visible, cardOpacity, cardScale, overlayOpacity]);

  useEffect(() => {
    if (!visible || !isWorkoutCompleted) return;

    animations.forEach((animation, index) => {
      animation.setValue(0);

      Animated.timing(animation, {
        toValue: 1,
        duration: 1600,
        delay: index * 25,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    });

    return () => {
      animations.forEach(animation => animation.stopAnimation());
    };
  }, [visible, isWorkoutCompleted, animations]);

  const handleConfirm = () => {
    onClose();
    onConfirm?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Animated.View
        style={[
          styles.overlay,
          { opacity: overlayOpacity },
        ]}
      >
        {isWorkoutCompleted && (
          <View
            pointerEvents="none"
            style={styles.confettiContainer}
          >
            {CONFETTI.map((particle, index) => {
              const progress = animations[index];

              const translateY = progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-40, 650],
              });

              const rotate = progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['0deg', `${particle.rotation}deg`],
              });

              const opacity = progress.interpolate({
                inputRange: [0, 0.1, 0.8, 1],
                outputRange: [0, 1, 1, 0],
              });

              return (
                <Animated.View
                  key={index}
                  style={[
                    styles.confettiPiece,
                    {
                      left: `${particle.left}%`,
                      width: particle.size,
                      height: particle.size * 1.5,
                      backgroundColor: particle.color,
                      opacity,
                      transform: [
                        { translateY },
                        { rotate },
                      ],
                    },
                  ]}
                />
              );
            })}
          </View>
        )}

        <Animated.View
          style={[
            styles.card,
            {
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>

            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeButton}
            >
              <Text style={styles.closeText}>×</Text>
            </Pressable>
          </View>

          <Text style={styles.message}>{message}</Text>

          <View style={styles.actions}>
            {secondaryButtonText && (
              <Pressable
                style={styles.secondaryButton}
                onPress={onClose}
              >
                <Text style={styles.secondaryText}>
                  {secondaryButtonText}
                </Text>
              </Pressable>
            )}

            <Pressable
              style={styles.primaryButton}
              onPress={handleConfirm}
            >
              <Text style={styles.primaryText}>{buttonText}</Text>
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  confettiContainer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    zIndex: 5,
  },
  confettiPiece: {
    position: 'absolute',
    top: 0,
    borderRadius: 2,
  },
  card: {
    width: '100%',
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 18,
    zIndex: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Roboto',
    letterSpacing: 0.2,
  },
  closeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  closeText: {
    color: '#929B9C',
    fontSize: 23,
    fontWeight: '300',
    lineHeight: 25,
    fontFamily: 'Roboto',
  },
  message: {
    color: '#AAB3B3',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 9,
    marginBottom: 17,
    fontFamily: 'Roboto',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 20,
    marginTop: 2,
  },
  secondaryButton: {
    paddingVertical: 9,
  },
  secondaryText: {
    color: '#929B9C',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },
  primaryButton: {
    paddingVertical: 9,
    paddingHorizontal: 2,
  },
  primaryText: {
    color: '#EF4444',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    fontFamily: 'Roboto',
  },
});
