import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buzz, buzzError, Button, Field, lift } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { font, radius, useColors } from '@/theme';

export default function Login() {
  const c = useColors();
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  async function submit() {
    setError('');
    if (!email || !password) {
      setError('Enter your email and password');
      shake.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(10, { duration: 50 }), withTiming(-6, { duration: 50 }), withTiming(0, { duration: 50 })));
      buzzError();
      return;
    }
    setLoading(true);
    const res = await signIn(email, password);
    setLoading(false);
    if (res === 'ok') {
      buzz();
      router.replace('/home');
    } else {
      setError(res === 'inactive' ? 'This account is switched off. Ask your admin.' : 'Wrong email or password');
      buzzError();
      shake.set(withSequence(withTiming(-12, { duration: 50 }), withTiming(12, { duration: 50 }), withTiming(-8, { duration: 50 }), withTiming(8, { duration: 50 }), withTiming(0, { duration: 50 })));
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24, paddingHorizontal: 24 }}
          keyboardShouldPersistTaps="handled">
          <Animated.View entering={FadeInUp.duration(600)} style={{ alignItems: 'center' }}>
            <Image
              source={c.dark ? require('@/assets/images/aeromen-wordmark-light.png') : require('@/assets/images/aeromen-wordmark-dark.png')}
              style={s.wordmark}
              resizeMode="contain"
              accessibilityLabel="Aeromen"
            />
            <Text style={[font.small, { color: c.muted, marginTop: 14 }]}>Stock, racks and dispatch in one place</Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(120).duration(600)} style={{ marginTop: 40 }}>
            <Animated.View style={[s.card, { backgroundColor: c.surface, borderColor: c.border, borderWidth: c.dark ? 1 : 0 }, lift(c), shakeStyle]}>
              <Text style={[font.h1, { color: c.text }]}>Welcome back</Text>
              <Text style={[font.body, { color: c.muted, marginTop: 4, marginBottom: 22 }]}>Sign in to manage the godown</Text>

              <Text style={[s.label, { color: c.textSoft }]}>Email</Text>
              <Field
                icon="mail-outline"
                placeholder="you@company.com"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
              />
              <Text style={[s.label, { color: c.textSoft, marginTop: 16 }]}>Password</Text>
              <Field
                icon="lock-closed-outline"
                placeholder="Your password"
                secureTextEntry={!show}
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={submit}
                returnKeyType="go"
                right={
                  <Pressable onPress={() => setShow((v) => !v)} hitSlop={12} accessibilityLabel={show ? 'Hide password' : 'Show password'}>
                    <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.muted} />
                  </Pressable>
                }
              />

              {error ? (
                <Animated.View entering={FadeInDown} style={[s.error, { backgroundColor: c.redSoft }]}>
                  <Ionicons name="alert-circle-outline" size={16} color={c.red} />
                  <Text style={[font.small, { color: c.red, marginLeft: 8 }]}>{error}</Text>
                </Animated.View>
              ) : null}

              <Button title="Sign in" loading={loading} onPress={submit} style={{ marginTop: 24 }} />

              <Text style={[font.small, { color: c.faint, textAlign: 'center', marginTop: 22, marginBottom: 12 }]}>Coming soon</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={[s.alt, { borderColor: c.border }]}>
                  <Ionicons name="logo-google" size={16} color={c.faint} />
                  <Text style={[font.small, { color: c.faint, marginLeft: 8 }]}>Google</Text>
                </View>
                <View style={[s.alt, { borderColor: c.border }]}>
                  <Ionicons name="phone-portrait-outline" size={16} color={c.faint} />
                  <Text style={[font.small, { color: c.faint, marginLeft: 8 }]}>Phone OTP</Text>
                </View>
              </View>
            </Animated.View>
          </Animated.View>

          <View style={{ flex: 1 }} />
          <Text style={[font.small, { color: c.faint, textAlign: 'center', marginTop: 28 }]}>Aeromen Clothing LLP · v1.0</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  wordmark: { width: 230, height: 230 * (222 / 1268) },
  card: { borderRadius: radius.xl, padding: 22 },
  label: { fontSize: 13, fontWeight: '500', marginBottom: 8 },
  error: { flexDirection: 'row', alignItems: 'center', marginTop: 14, padding: 12, borderRadius: radius.md },
  alt: { flex: 1, height: 44, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
