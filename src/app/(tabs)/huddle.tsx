
import { useState } from 'react';
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

const RED = '#EF4444';

export default function HuddleScreen() {
  const [modalType, setModalType] = useState<'create' | 'join' | null>(null);
  const [huddleName, setHuddleName] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Huddle</Text>
        <Text style={styles.subtitle}>
          Train together to be the best version of yourselves.
        </Text>
      </View>

      <View style={styles.actionContainer}>
        <Pressable
          style={styles.primaryButton}
          onPress={() => setModalType('create')}
        >
          <Text style={styles.primaryButtonText}>+ CREATE HUDDLE</Text>
          <Text style={styles.buttonDescription}>
            Start a private group with friends
          </Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => setModalType('join')}
        >
          <Text style={styles.secondaryButtonText}>JOIN HUDDLE</Text>
          <Text style={styles.buttonDescription}>
            Enter an invite code to join a group
          </Text>
        </Pressable>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>YOUR HUDDLES</Text>

        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>+</Text>
          </View>

          <Text style={styles.emptyTitle}>No huddles yet</Text>
          <Text style={styles.emptyDescription}>
            Create a huddle or join your friends using an invite code.
          </Text>
        </View>
      </View>

      <Modal
        visible={modalType !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModalType(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalType === 'create' ? 'CREATE HUDDLE' : 'JOIN HUDDLE'}
            </Text>

            <Text style={styles.modalDescription}>
              {modalType === 'create'
                ? 'Choose a name for your private group.'
                : 'Enter the invite code shared by your friend.'}
            </Text>

            <TextInput
              style={styles.input}
              placeholder={
                modalType === 'create' ? 'Huddle name' : 'Invite code'
              }
              placeholderTextColor="#858D8E"
              value={modalType === 'create' ? huddleName : inviteCode}
              onChangeText={
                modalType === 'create' ? setHuddleName : setInviteCode
              }
              autoCapitalize="characters"
            />

            <Text style={styles.comingSoon}>
              Online huddle creation and joining will be connected in the next
              step.
            </Text>

            <Pressable
              style={styles.modalButton}
              onPress={() => setModalType(null)}
            >
              <Text style={styles.modalButtonText}>GOT IT</Text>
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => {
                setModalType(null);
                setHuddleName('');
                setInviteCode('');
              }}
            >
              <Text style={styles.cancelText}>CANCEL</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  header: {
  paddingTop: 57,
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
  actionContainer: {
    gap: 12,
  },
  primaryButton: {
    backgroundColor: RED,
    borderRadius: 12,
    padding: 18,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  secondaryButton: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 18,
  },
  secondaryButtonText: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  buttonDescription: {
    color: '#D0D5D5',
    fontSize: 11,
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  section: {
    marginTop: 32,
  },
  sectionTitle: {
    color: '#929B9C',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 13,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 12,
    padding: 25,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#354041',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 13,
  },
  emptyIconText: {
    color: RED,
    fontSize: 25,
    fontWeight: '400',
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  emptyDescription: {
    color: '#929B9C',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#293233',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#465051',
    padding: 22,
  },
  modalTitle: {
    color: '#F2F4F4',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  modalDescription: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 9,
    marginBottom: 17,
    fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 9,
    padding: 13,
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  comingSoon: {
    color: '#929B9C',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 12,
    fontFamily: 'Roboto',
  },
  modalButton: {
    backgroundColor: RED,
    borderRadius: 9,
    padding: 13,
    alignItems: 'center',
    marginTop: 20,
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  cancelButton: {
    alignItems: 'center',
    padding: 12,
    marginTop: 4,
  },
  cancelText: {
    color: '#929B9C',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
});
