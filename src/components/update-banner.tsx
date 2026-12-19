import type * as UpdatesModule from 'expo-updates';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { lift } from '@/components/ui';
import { font, useColors } from '@/theme';

// Over-the-air updates: when a new version is published with `eas update`, the phone downloads it in
// the background and this banner offers a restart. It never restarts by itself, so nobody loses a
// half-done scan. Does nothing in the development build.
// Older test builds were made before expo-updates was added; there the banner simply does nothing.
let Updates: typeof UpdatesModule | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Updates = require('expo-updates');
  if (!Updates?.isEnabled) Updates = null;
} catch {
  Updates = null;
}

export function UpdateBanner() {
  return Updates ? <Banner u={Updates} /> : null;
}

function Banner({ u: Updates }: { u: typeof UpdatesModule }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isUpdateAvailable, isUpdatePending, isDownloading } = Updates.useUpdates();

  useEffect(() => {
    if (Updates.isEnabled && isUpdateAvailable && !isUpdatePending && !isDownloading) {
      Updates.fetchUpdateAsync().catch(() => {});
    }
  }, [Updates, isUpdateAvailable, isUpdatePending, isDownloading]);

  if (!Updates.isEnabled || !isUpdatePending) return null;
  return (
    <Animated.View entering={FadeInUp.duration(300)} style={{ position: 'absolute', left: 16, right: 16, top: insets.top + 8 }}>
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingLeft: 16, borderRadius: 18, backgroundColor: c.ink }, lift(c)]}>
        <View style={{ flex: 1 }}>
          <Text style={[font.body, { color: c.inkText, fontWeight: '600' }]}>New version ready</Text>
          <Text style={[font.small, { color: c.inkMuted, fontSize: 12 }]}>Restart the app to use it</Text>
        </View>
        <Pressable
          onPress={() => Updates.reloadAsync().catch(() => {})}
          style={({ pressed }) => ({ backgroundColor: c.primary, height: 38, paddingHorizontal: 16, borderRadius: 19, justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ color: '#fff', fontWeight: '600' }}>Restart</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
