import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/lib/auth';
import { useColors } from '@/theme';

// No bottom bar: everything opens from the big buttons on Home or the side menu (top left).
export default function MainLayout() {
  const c = useColors();
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Redirect href="/login" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }} />;
}
