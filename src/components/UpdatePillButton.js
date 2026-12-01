import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { checkForOtaUpdate, otaUpdateResults } from '../utils/otaUpdater';

export default function UpdatePillButton() {
  const [status, setStatus] = useState('idle');
  const isChecking = status === 'checking';

  useEffect(() => {
    if (status !== 'up-to-date') {
      return undefined;
    }

    const timeout = setTimeout(() => setStatus('idle'), 1800);
    return () => clearTimeout(timeout);
  }, [status]);

  const handlePress = async () => {
    if (isChecking) {
      return;
    }

    setStatus('checking');
    const result = await checkForOtaUpdate();
    setStatus(result === otaUpdateResults.upToDate ? 'up-to-date' : 'idle');
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Check for app updates"
      accessibilityState={{ disabled: isChecking, busy: isChecking }}
      disabled={isChecking}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.button,
        pressed && !isChecking && styles.buttonPressed,
        isChecking && styles.buttonDisabled,
      ]}
    >
      {isChecking ? (
        <ActivityIndicator color="#8DE9DC" size="small" />
      ) : (
        <Text style={styles.icon} accessible={false}>↻</Text>
      )}
      <Text style={styles.label} accessibilityLiveRegion="polite">
        {isChecking ? 'Checking' : status === 'up-to-date' ? 'Up to date' : 'Update'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 7,
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(91, 220, 207, 0.34)',
    backgroundColor: 'rgba(8, 39, 51, 0.96)',
  },
  buttonPressed: {
    opacity: 0.78,
  },
  buttonDisabled: {
    opacity: 0.8,
  },
  icon: {
    color: '#8DE9DC',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 19,
  },
  label: {
    color: '#C9FFF4',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.25,
  },
});
