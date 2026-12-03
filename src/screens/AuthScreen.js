import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase, supabaseConfigWarning } from '../lib/supabase';
import Ionicons from '@expo/vector-icons/Ionicons';

const DEFAULT_AVATAR_URL = 'https://supabase.co';

function slugUsername(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function displayError(error, fallback) {
  return error?.message || fallback;
}

export default function AuthScreen({ initialMessage, onAuthenticated }) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [message, setMessage] = useState(initialMessage ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSignUp = mode === 'signup';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setMessage('');
  };

  const handleSubmit = async () => {
    setMessage('');

    if (!supabase) {
      setMessage(supabaseConfigWarning);
      return;
    }

    if (isSignUp) {
      if (!fullName.trim()) {
        Alert.alert('Full name required', 'Enter your full name to create an account.');
        return;
      }
      if (!slugUsername(username)) {
        Alert.alert('Username required', 'Choose a username using letters or numbers.');
        return;
      }
      if (!email.trim().includes('@')) {
        Alert.alert('Check your email', 'Enter a valid email address.');
        return;
      }
      if (!password) {
        Alert.alert('Password required', 'Enter a password to continue.');
        return;
      }
      if (!acceptedTerms) {
        Alert.alert('One last step', 'Please agree to the Terms & Privacy Policy to sign up.');
        return;
      }
      if (password !== confirmPassword) {
        Alert.alert('Passwords do not match', 'Check both password fields and try again.');
        return;
      }
    } else if (!email.trim().includes('@') || !password) {
      Alert.alert('Missing details', 'Enter your email and password to log in.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              username: slugUsername(username),
              avatar_url: DEFAULT_AVATAR_URL,
            },
          },
        });

        if (error) {
          throw error;
        }

        if (data.session) {
          onAuthenticated(data.session);
        } else {
          Alert.alert(
            'Check your email',
            'Your account was created. Confirm your email address, then log in.',
          );
          switchMode('login');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          throw error;
        }

        if (data.session) {
          onAuthenticated(data.session);
        }
      }
    } catch (error) {
      console.warn(`Supabase ${isSignUp ? 'sign-up' : 'login'} failed.`, error);
      const friendlyMessage = displayError(
        error,
        'We could not complete that request. Please try again.',
      );
      setMessage(friendlyMessage);
      Alert.alert(isSignUp ? 'Sign-up failed' : 'Login failed', friendlyMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase) {
      Alert.alert('Account services unavailable', supabaseConfigWarning);
      return;
    }

    if (!email.trim().includes('@')) {
      Alert.alert('Email needed', 'Enter your email address first.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) {
        throw error;
      }
      Alert.alert(
        'Reset email sent',
        'If an account exists for this email, a password reset link will be sent shortly.',
      );
    } catch (error) {
      console.warn('Password reset request failed.', error);
      Alert.alert(
        'Could not send reset email',
        displayError(error, 'Please check the email and try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isSignUp && {
            paddingTop: 20,
            paddingBottom: Math.max(48, insets.bottom + 24),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.card}>
            {isSignUp ? (
              <View style={styles.signUpHeader}>
                <View style={styles.headingBlock}>
                  <Text style={styles.title}>Create Account</Text>
                  <Text style={styles.subtitle}>Join NAYSPERA today</Text>
                </View>
                <View style={styles.profileBadge}>
                  <Image
                    source={{
                      uri: 'https://cjhdujuogvkzeoufrhhm.supabase.co/storage/v1/object/public/avatars/Screenshot%202026-11-25%20130102.png',
                    }}
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                    resizeMode="cover"
                  />
                </View>
              </View>
            ) : (
              <View style={[styles.headingBlock, styles.loginHeadingBlock]}>
                <Text style={styles.title}>Welcome Back!</Text>
                <Text style={styles.subtitle}>Login to your account</Text>
              </View>
            )}

            {supabaseConfigWarning ? (
              <Text style={styles.configWarning}>{supabaseConfigWarning}</Text>
            ) : null}
            {message ? <Text style={styles.message}>{message}</Text> : null}

            {isSignUp ? (
              <>
                <Field
                  label="Full Name"
                  compact
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your full name"
                  autoComplete="name"
                  editable={!isSubmitting}
                />
                <Field
                  label="Username"
                  compact
                  value={username}
                  onChangeText={(value) => setUsername(slugUsername(value))}
                  placeholder="your-username"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username-new"
                  editable={!isSubmitting}
                />
                <Field
                  label="Email"
                  compact
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  editable={!isSubmitting}
                />
                <PasswordField
                  label="Password"
                  compact
                  value={password}
                  onChangeText={setPassword}
                  visible={showPassword}
                  onToggleVisibility={() => setShowPassword((visible) => !visible)}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  editable={!isSubmitting}
                />
                <PasswordField
                  label="Confirm Password"
                  compact
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  visible={showConfirmPassword}
                  onToggleVisibility={() => setShowConfirmPassword((visible) => !visible)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  editable={!isSubmitting}
                />
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: acceptedTerms, disabled: isSubmitting }}
                  disabled={isSubmitting}
                  onPress={() => setAcceptedTerms((accepted) => !accepted)}
                  style={[styles.termsRow, styles.compactTermsRow]}
                >
                  <View style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                    {acceptedTerms ? <Text style={styles.checkmark}>✓</Text> : null}
                  </View>
                  <Text style={styles.termsText}>
                    I agree to <Text style={styles.inlineLink}>Terms &amp; Privacy Policy</Text>
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Field
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  editable={!isSubmitting}
                />
                <PasswordField
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  visible={showLoginPassword}
                  onToggleVisibility={() => setShowLoginPassword((visible) => !visible)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  editable={!isSubmitting}
                  onSubmitEditing={handleSubmit}
                  returnKeyType="go"
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={isSubmitting}
                  onPress={handleForgotPassword}
                  style={styles.forgotButton}
                >
                  <Text style={styles.linkText}>Forgot Password?</Text>
                </Pressable>
              </>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting || !supabase}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !isSubmitting && styles.pressed,
                (!supabase || isSubmitting) && styles.disabled,
              ]}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryButtonText}>{isSignUp ? 'Sign Up' : 'Login'}</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footerCard}>
            <Text style={styles.footerText}>
              {isSignUp ? 'Already have an account?' : "Don't have an account?"}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={() => switchMode(isSignUp ? 'login' : 'signup')}
              hitSlop={8}
            >
              <Text style={styles.footerLink}>{isSignUp ? 'Login' : 'Sign Up'}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, compact = false, ...inputProps }) {
  return (
    <View style={[styles.field, compact && styles.compactField]}>
      <Text style={[styles.fieldLabel, compact && styles.compactFieldLabel]}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor="#70889c"
        selectionColor="#00c6ff"
        style={[styles.input, compact && styles.compactInput]}
      />
    </View>
  );
}

function PasswordField({ label, visible, onToggleVisibility, compact = false, ...inputProps }) {
  return (
    <View style={[styles.field, compact && styles.compactField]}>
      <Text style={[styles.fieldLabel, compact && styles.compactFieldLabel]}>{label}</Text>
      <View style={[styles.passwordBox, compact && styles.compactPasswordBox]}>
        <TextInput
          {...inputProps}
          placeholderTextColor="#70889c"
          selectionColor="#00c6ff"
          secureTextEntry={!visible}
          style={[styles.passwordInput, compact && styles.compactPasswordInput]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          accessibilityState={{ disabled: inputProps.editable === false }}
          disabled={inputProps.editable === false}
          hitSlop={10}
          onPress={onToggleVisibility}
          style={[styles.eyeButton, compact && styles.compactEyeButton]}
        >
          <Ionicons
            name={visible ? 'eye-off' : 'eye'}
            size={20}
            color="#8faabd"
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#030b14',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 64,
    paddingBottom: 28,
  },
  content: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  card: {
    padding: 22,
    borderWidth: 1,
    borderColor: '#13314d',
    borderRadius: 22,
    backgroundColor: '#071526',
    shadowColor: '#00a8ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.13,
    shadowRadius: 18,
    elevation: 5,
  },
  headingBlock: {
    flex: 1,
  },
  loginHeadingBlock: {
    marginBottom: 25,
  },
  signUpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    color: '#f5faff',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  subtitle: {
    marginTop: 6,
    color: '#94adbf',
    fontSize: 13,
    lineHeight: 19,
  },
  profileBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
    borderWidth: 1.5,
    borderColor: '#00d9ff',
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 168, 255, 0.08)',
  },
  configWarning: {
    marginBottom: 15,
    padding: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 194, 99, 0.35)',
    borderRadius: 11,
    color: '#ffd28a',
    fontSize: 12,
    lineHeight: 18,
  },
  message: {
    marginBottom: 14,
    color: '#ffb9ab',
    fontSize: 12,
    lineHeight: 18,
  },
  field: {
    marginBottom: 15,
  },
  compactField: {
    marginBottom: 10,
  },
  fieldLabel: {
    marginBottom: 7,
    color: '#a6bdcc',
    fontSize: 11,
    fontWeight: '600',
  },
  compactFieldLabel: {
    marginBottom: 5,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: '#14324f',
    borderRadius: 12,
    color: '#f2f8fc',
    backgroundColor: '#040d18',
    fontSize: 14,
  },
  compactInput: {
    minHeight: 44,
    paddingVertical: 8,
  },
  passwordBox: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#14324f',
    borderRadius: 12,
    backgroundColor: '#040d18',
  },
  compactPasswordBox: {
    minHeight: 44,
  },
  passwordInput: {
    flex: 1,
    minHeight: 46,
    paddingLeft: 13,
    paddingRight: 4,
    color: '#f2f8fc',
    fontSize: 14,
  },
  compactPasswordInput: {
    minHeight: 42,
    paddingVertical: 8,
  },
  eyeButton: {
    width: 44,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactEyeButton: {
    minHeight: 42,
  },
  eyeIcon: {
    color: '#8faabd',
    fontSize: 16,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 18,
    paddingVertical: 4,
  },
  linkText: {
    color: '#00c6ff',
    fontSize: 12,
    fontWeight: '700',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 0,
    marginBottom: 17,
  },
  compactTermsRow: {
    marginBottom: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
    borderWidth: 1,
    borderColor: '#1b4868',
    borderRadius: 5,
    backgroundColor: '#040d18',
  },
  checkboxChecked: {
    borderColor: '#00a8ff',
    backgroundColor: '#007fc2',
  },
  checkmark: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15,
  },
  termsText: {
    flex: 1,
    color: '#91a9ba',
    fontSize: 12,
  },
  inlineLink: {
    color: '#00c6ff',
    fontWeight: '700',
  },
  primaryButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#00a8ff',
    shadowColor: '#00c6ff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.48,
    shadowRadius: 13,
    elevation: 7,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
  footerCard: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 5,
    marginTop: 15,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#10283c',
    borderRadius: 14,
    backgroundColor: '#06111e',
  },
  footerText: {
    color: '#b5c3cf',
    fontSize: 12,
  },
  footerLink: {
    color: '#00c6ff',
    fontSize: 12,
    fontWeight: '800',
  },
});
