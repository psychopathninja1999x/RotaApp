import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import * as ExpoSplashScreen from 'expo-splash-screen';

const { width: SCREEN_W } = Dimensions.get('window');

type Props = {
  /** Set to true once the app is ready (auth resolved, fonts loaded, etc.) */
  isReady: boolean;
  /** Called after the fade-out animation finishes — unmount the splash */
  onDone: () => void;
};

export function AppSplashScreen({ isReady, onDone }: Props) {
  const progress = useRef(new Animated.Value(0)).current;
  const opacity  = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const nativeHidden = useRef(false);

  // ── Phase 1: logo fade-in + bar crawls to ~72% while loading ────────────
  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 60,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(progress, {
        toValue: 0.72,
        duration: 2200,
        useNativeDriver: false,
      }),
    ]).start();
  }, []);

  // ── Phase 2: when auth is ready, fill bar to 100% then fade screen out ──
  useEffect(() => {
    if (!isReady) return;
    Animated.sequence([
      Animated.timing(progress, {
        toValue: 1,
        duration: 350,
        useNativeDriver: false,
      }),
      Animated.delay(180),
      Animated.timing(opacity, {
        toValue: 0,
        duration: 420,
        useNativeDriver: true,
      }),
    ]).start(() => onDone());
  }, [isReady]);

  // Hide the native splash once the logo image is rendered
  const handleImageLoad = async () => {
    if (!nativeHidden.current) {
      nativeHidden.current = true;
      try {
        await ExpoSplashScreen.hideAsync();
      } catch {
        // already hidden is fine
      }
    }
  };

  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View style={[styles.container, { opacity }]}>

      {/* ── Logo ── */}
      <Animated.View
        style={{
          transform: [{ scale: logoScale }],
          opacity: logoOpacity,
          alignItems: 'center',
        }}
      >
        <Image
          source={require('@/assets/images/logo.png')}
          style={styles.logo}
          contentFit="contain"
          onLoad={handleImageLoad}
        />
      </Animated.View>

      {/* ── Loading bar ── */}
      <View style={styles.barTrack}>
        <Animated.View style={[styles.barFill, { width: barWidth }]} />
      </View>

    </Animated.View>
  );
}

const BAR_W = SCREEN_W * 0.55;

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  logo: {
    width: SCREEN_W * 0.65,
    height: SCREEN_W * 0.28,
    marginBottom: 48,
  },
  barTrack: {
    width: BAR_W,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#f1f5f9',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#be185d',
  },
});
