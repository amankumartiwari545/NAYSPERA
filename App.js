import './src/utils/nativePreload';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import UpdatePillButton from './src/components/UpdatePillButton';
import { supabase } from './src/lib/supabase';
import AuthScreen from './src/screens/AuthScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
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
  return <NotificationsScreen user={user} onLogout={onLogout} />;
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
});
