
import {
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

export default function CustomAlert({
  visible,
  title,
  message,
  buttonText,
  secondaryButtonText,
  onConfirm,
  onClose,
}: CustomAlertProps) {
  const handleConfirm = () => {
    onClose();
    onConfirm?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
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
        </View>
      </View>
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
  card: {
    width: '100%',
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 18,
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
