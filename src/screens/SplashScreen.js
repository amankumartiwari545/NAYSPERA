import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

const SPLASH_DURATION_MS = 2000;

export default function SplashScreen({ onFinish }) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(0.9));

  useEffect(() => {
    const entrance = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 650,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 55,
        useNativeDriver: true,
      }),
    ]);

    entrance.start();
    const timeout = setTimeout(onFinish, SPLASH_DURATION_MS);

    return () => {
      clearTimeout(timeout);
      entrance.stop();
    };
  }, [onFinish, opacity, scale]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.brand, { opacity, transform: [{ scale }] }]}>
        <View style={styles.glow} />
        <Text style={styles.wordmark}>NAYSPERA <Text style={styles.spark}>✦</Text></Text>
        <Text style={styles.caption}>YOUR SPACE. YOUR SIGNAL.</Text>
      </Animated.View>
      <Text style={styles.version}>MASTER SHELL · 1.1</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#04121e',
  },
  brand: {
    alignItems: 'center',
  },
  glow: {
    position: 'absolute',
    top: -50,
    width: 220,
    height: 130,
    borderRadius: 110,
    backgroundColor: 'rgba(77, 225, 255, 0.08)',
  },
  wordmark: {
    color: '#4de1ff',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 4,
    textShadowColor: 'rgba(77, 225, 255, 0.65)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 18,
  },
  spark: {
    color: '#b7f6ff',
    fontSize: 27,
  },
  caption: {
    marginTop: 13,
    color: '#7898a8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 3,
  },
  version: {
    position: 'absolute',
    bottom: 34,
    color: '#476170',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 2,
  },
});
