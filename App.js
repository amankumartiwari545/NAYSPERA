import './src/utils/nativePreload';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import UpdatePillButton from './src/components/UpdatePillButton';
import { supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/AuthScreen';
import SplashScreen from './src/screens/SplashScreen';
import { checkForOtaUpdate } from './src/utils/otaUpdater';

export default function App() {
  const [splashFinished, setSplashFinished] = useState(false);
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState('');
  const finishSplash = useCallback(() => setSplashFinished(true), []);

  useEffect(() => {
    checkForOtaUpdate();
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return undefined;
    }

    let isActive = true;
    let receivedAuthEvent = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      receivedAuthEvent = true;
      if (isActive) {
        setSession(nextSession);
        setAuthNotice('');
        setSessionLoading(false);
      }
    });

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          throw error;
        }
        if (isActive && !receivedAuthEvent) {
          setSession(data.session);
          setSessionLoading(false);
        }
      })
      .catch((error) => {
        console.warn('Unable to restore the saved Supabase session.', error);
        if (isActive && !receivedAuthEvent) {
          setSession(null);
          setAuthNotice('We could not restore your saved session. Please log in again.');
          setSessionLoading(false);
        }
      });

    return () => {
      isActive = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleAuthenticated = useCallback((nextSession) => {
    setSession(nextSession);
    setAuthNotice('');
  }, []);

  const handleLogout = async () => {
    if (!supabase) {
      return 'Account services are unavailable right now.';
    }

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }
      return '';
    } catch (error) {
      console.warn('Unable to log out of the NAYSPERA account.', error);
      return error?.message || 'We could not log you out. Please try again.';
    }
  };

  return (
    <SafeAreaProvider style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.root}>
        {!splashFinished || sessionLoading ? (
          <SplashScreen onFinish={finishSplash} />
        ) : session?.user ? (
          <HomeShell user={session.user} onLogout={handleLogout} />
        ) : (
          <AuthScreen
            initialMessage={authNotice}
            onAuthenticated={handleAuthenticated}
          />
        )}
      </View>
      <SafeAreaView
        pointerEvents="box-none"
        edges={['top', 'right']}
        style={styles.updateOverlay}
      >
        <UpdatePillButton />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function HomeShell({ user, onLogout }) {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const username = user.user_metadata?.username;
  const fullName = user.user_metadata?.full_name;

  const handleLogoutPress = async () => {
    setIsLoggingOut(true);
    setLogoutError('');
    try {
      setLogoutError(await onLogout());
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <View style={styles.homeContainer}>
      <View style={styles.homeContent}>
        <View style={styles.homeEyebrowRow}>
          <View style={styles.onlineDot} />
          <Text style={styles.homeEyebrow}>NAYSPERA · YOUR SPACE</Text>
        </View>
        <Text style={styles.homeTitle}>
          {fullName ? `Welcome, ${fullName}` : 'Welcome home'}
        </Text>
        <Text style={styles.homeSubtitle}>Your account is ready. Make this space yours.</Text>

        <View style={styles.accountCard}>
          <Text style={styles.cardLabel}>SIGNED IN AS</Text>
          <Text style={styles.accountEmail}>{user.email || 'Email unavailable'}</Text>
          {username ? <Text style={styles.accountUsername}>@{username}</Text> : null}
          <View style={styles.accountDivider} />
          <Text style={styles.accountFootnote}>SESSION SAVED ON THIS DEVICE</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={isLoggingOut}
          onPress={handleLogoutPress}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && !isLoggingOut && styles.pressed,
            isLoggingOut && styles.disabled,
          ]}
        >
          {isLoggingOut ? (
            <ActivityIndicator color="#4de1ff" />
          ) : (
            <Text style={styles.logoutText}>Log out</Text>
          )}
        </Pressable>
        {logoutError ? <Text style={styles.logoutError}>{logoutError}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  updateOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    alignItems: 'flex-end',
    paddingRight: 14,
  },
  homeContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#04121e',
  },
  homeContent: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  homeEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 9,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4de1ff',
    shadowColor: '#4de1ff',
    shadowOpacity: 0.8,
    shadowRadius: 7,
  },
  homeEyebrow: {
    color: '#4de1ff',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },
  homeTitle: {
    marginTop: 22,
    color: '#effaff',
    fontSize: 30,
    fontWeight: '700',
  },
  homeSubtitle: {
    marginTop: 9,
    color: '#91aab8',
    fontSize: 14,
    lineHeight: 21,
  },
  accountCard: {
    marginTop: 34,
    padding: 21,
    borderWidth: 1,
    borderColor: 'rgba(77, 225, 255, 0.2)',
    borderRadius: 20,
    backgroundColor: '#081b29',
  },
  cardLabel: {
    color: '#7898a8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  accountEmail: {
    marginTop: 12,
    color: '#effaff',
    fontSize: 16,
    fontWeight: '600',
  },
  accountUsername: {
    marginTop: 7,
    color: '#4de1ff',
    fontSize: 14,
    fontWeight: '600',
  },
  accountDivider: {
    height: 1,
    marginTop: 20,
    marginBottom: 14,
    backgroundColor: 'rgba(133, 188, 208, 0.15)',
  },
  accountFootnote: {
    color: '#65808f',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  logoutButton: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 17,
    borderWidth: 1,
    borderColor: 'rgba(77, 225, 255, 0.4)',
    borderRadius: 14,
    backgroundColor: 'rgba(77, 225, 255, 0.07)',
  },
  logoutText: {
    color: '#8deeff',
    fontSize: 14,
    fontWeight: '700',
  },
  logoutError: {
    marginTop: 12,
    color: '#ffb9ab',
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.55,
  },
});
