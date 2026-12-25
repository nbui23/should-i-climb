import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { migrate } from '../db.ts';
import { color } from '../ui.tsx';

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="checkins.db" onInit={migrate}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: color.bg },
          headerStyle: { backgroundColor: color.bg },
          headerTintColor: color.text,
          headerShadowVisible: false,
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="check-in" options={{ title: 'Check in', presentation: 'modal' }} />
        <Stack.Screen name="verdict" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="day/[day]" options={{ title: '', headerBackTitle: 'History' }} />
      </Stack>
    </SQLiteProvider>
  );
}
