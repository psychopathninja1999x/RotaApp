import React, { useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const CLUB_URL = 'https://rotaract-zambo-city-west.netlify.app/';

export default function LandingScreen() {
  const router = useRouter();
  const webViewRef = useRef<WebView>(null);
  const [loading, setLoading] = useState(true);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeTop} edges={['top']} />

      {/* WebView — full website */}
      <WebView
        ref={webViewRef}
        source={{ uri: CLUB_URL }}
        style={styles.webview}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={false}
        allowsInlineMediaPlayback
      />

      {/* Loading overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#be185d" />
          <Text style={styles.loadingText}>Loading…</Text>
        </View>
      )}

      {/* Full-width bottom Member Login bar */}
      <SafeAreaView style={styles.bottomBar} edges={['bottom']}>
        <Pressable
          style={({ pressed }) => [styles.loginBar, pressed && { opacity: 0.88 }]}
          onPress={() => router.push('/(auth)/login')}
        >
          <Ionicons name="log-in-outline" size={20} color="#fff" />
          <Text style={styles.loginBarText}>Member Login</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  safeTop: {
    backgroundColor: '#fff',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#94a3b8',
  },
  bottomBar: {
    backgroundColor: '#be185d',
    zIndex: 10,
    elevation: 10,
  },
  loginBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#be185d',
    paddingVertical: 18,
    width: '100%',
  },
  loginBarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 17,
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
