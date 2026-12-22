
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { supabase } from '../../../lib/supabase';
import CustomAlert from '../../components/CustomAlert';

type Notification = {
  title: string;
  message: string;
  buttonText?: string;
  onConfirm?: () => void;
};

export default function SignupScreen() {
  const router = useRouter();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<Notification | null>(null);

  const showAlert = (
    title: string,
    message: string,
    onConfirm?: () => void,
    buttonText = 'OK'
  ) => {
    setNotification({ title, message, onConfirm, buttonText });
  };

  const handleSignup = async () => {
    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      showAlert('Missing Information', 'Please complete all fields.');
      return;
    }

    if (cleanName.length < 2 || cleanName.length > 24) {
      showAlert(
        'Invalid Display Name',
        'Your display name must be between 2 and 24 characters.'
      );
      return;
    }

    if (password.length < 8) {
      showAlert(
        'Weak Password',
        'Your password must contain at least 8 characters.'
      );
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            display_name: cleanName,
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        showAlert(
          'Account Created',
          'Welcome to Hypertrophy!',
          () => router.replace('/(tabs)/huddle')
        );
      } else {
        showAlert(
          'Check Your Email',
          'Your account has been created. Follow the confirmation link in your email before logging in.',
          () => router.replace('/auth/login')
        );
      }
    } catch (error: any) {
      showAlert(
        'Sign Up Failed',
        error.message || 'Something went wrong. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.content}>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.subtitle}>
          Join your friends and train together.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>DISPLAY NAME</Text>
          <TextInput
            style={styles.input}
            placeholder="Your name"
            placeholderTextColor="#858D8E"
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={24}
            autoCapitalize="words"
          />

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            style={styles.input}
            placeholder="you@example.com"
            placeholderTextColor="#858D8E"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>PASSWORD</Text>
          <TextInput
            style={styles.input}
            placeholder="At least 8 characters"
            placeholderTextColor="#858D8E"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
          />

          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressed,
              loading && styles.disabled,
            ]}
            onPress={handleSignup}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>CREATE ACCOUNT</Text>
            )}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <Link href="/auth/login" style={styles.link}>
            Log in
          </Link>
        </View>
      </View>

      <CustomAlert
        visible={notification !== null}
        title={notification?.title ?? ''}
        message={notification?.message ?? ''}
        buttonText={notification?.buttonText ?? 'OK'}
        onClose={() => setNotification(null)}
        onConfirm={notification?.onConfirm}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 25,
  },
  title: {
    color: '#F2F4F4',
    fontSize: 29,
    fontWeight: '700',
    marginTop: -210,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: '#929B9C',
    fontSize: 12,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  form: {
    marginTop: 35,
  },
  label: {
    color: '#B7C0C0',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 9,
    marginTop: 19,
    fontFamily: 'Roboto',
  },
  input: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 10,
    padding: 15,
    color: '#F2F4F4',
    fontSize: 13,
    fontFamily: 'Roboto',
  },
  button: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    marginTop: 30,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.6,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 28,
  },
  footerText: {
    color: '#929B9C',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  link: {
    color: '#EF4444',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
});
