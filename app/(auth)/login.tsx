import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { signInWithEmail, resetPassword } from '@/lib/auth';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleEmailAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An error occurred.';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      Alert.alert('Enter email', 'Please enter your email address first.');
      return;
    }
    try {
      await resetPassword(email.trim());
      Alert.alert('Email sent', 'Check your inbox for a password reset link.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'An error occurred.';
      Alert.alert('Error', message);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo */}
          <View className="items-center pt-14 pb-6 px-6">
            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 240, height: 90 }}
              contentFit="contain"
            />
          </View>

          {/* Form */}
          <View className="flex-1 px-6">
            <Text className="text-slate-900 text-2xl font-bold mb-1">
              Welcome back
            </Text>
            <Text className="text-slate-500 text-sm mb-7">
              Sign in to continue to RotaApp
            </Text>

            {/* Email */}
            <Text className="text-slate-700 text-sm font-medium mb-1.5">Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              style={{
                borderWidth: 1,
                borderColor: '#e2e8f0',
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
                fontSize: 15,
                color: '#0f172a',
                backgroundColor: '#f8fafc',
                marginBottom: 16,
              }}
              placeholderTextColor="#94a3b8"
            />

            {/* Password */}
            <Text className="text-slate-700 text-sm font-medium mb-1.5">Password</Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderWidth: 1,
                borderColor: '#e2e8f0',
                borderRadius: 12,
                paddingHorizontal: 12,
                backgroundColor: '#f8fafc',
                marginBottom: 8,
              }}
            >
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  fontSize: 15,
                  color: '#0f172a',
                }}
                placeholderTextColor="#94a3b8"
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                style={{ paddingHorizontal: 4, paddingVertical: 4 }}
              >
                <Text style={{ color: '#64748b', fontSize: 12, fontWeight: '600' }}>
                  {showPassword ? 'HIDE' : 'SHOW'}
                </Text>
              </Pressable>
            </View>

            {/* Forgot password */}
            <Pressable onPress={handleForgotPassword} className="mb-6 self-end">
              <Text className="text-pink-700 text-sm">Forgot password?</Text>
            </Pressable>

            {/* Submit */}
            <Pressable
              onPress={handleEmailAuth}
              disabled={loading}
              style={{
                backgroundColor: '#be185d',
                borderRadius: 12,
                paddingVertical: 14,
                alignItems: 'center',
                marginBottom: 24,
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>
                  Sign In
                </Text>
              )}
            </Pressable>

            <View className="pb-8" />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
