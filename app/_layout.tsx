import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { theme } from '@/constants/theme'

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack screenOptions={{ contentStyle: { backgroundColor: theme.bg }, headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="mission/[id]" />
        <Stack.Screen name="leaderboard" />
      </Stack>
      <StatusBar style="light" />
    </AppProviders>
  )
}
