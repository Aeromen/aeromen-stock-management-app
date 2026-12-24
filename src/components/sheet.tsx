import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconTile, type IconName } from '@/components/ui';
import { font, useColors } from '@/theme';

/** Panel from the bottom, for a question or a warning that needs an answer. */
export function Sheet({ open, onClose, icon, color, title, text, children }: { open: boolean; onClose: () => void; icon?: IconName; color?: string; title: string; text?: string; children: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Animated.View entering={FadeIn.duration(180)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' }}>
            <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
          </Animated.View>
          <Animated.View entering={SlideInDown.duration(240)} style={{ maxHeight: '85%', backgroundColor: c.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26 }}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 20 }}>
              {icon && <View style={{ marginBottom: 12 }}><IconTile icon={icon} color={color ?? c.primary} size={52} /></View>}
              <Text style={[font.h2, { color: c.text }]}>{title}</Text>
              {text ? <Text style={[font.body, { color: c.textSoft, marginTop: 6, lineHeight: 21 }]}>{text}</Text> : null}
              <View style={{ marginTop: 16 }}>{children}</View>
            </ScrollView>
          </Animated.View>
        </View>
      )}
    </Modal>
  );
}
