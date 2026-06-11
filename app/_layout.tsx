import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { LogBox, StatusBar } from 'react-native';
import { initDatabase } from '../services/database';
import { useStore } from '../store/useStore';
import { colors } from '../constants/theme';

LogBox.ignoreLogs([
  'Looks like you have configured linking in multiple places',
]);

export default function RootLayout() {
  const loadFolders = useStore(state => state.loadFolders);

  useEffect(() => {
    const init = async () => {
      await initDatabase();
      await loadFolders();
    };
    init();
  }, []);

  return (
    <>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.background,
          },
          headerTintColor: colors.primary,
          headerTitleStyle: {
            fontWeight: '600',
          },
          headerShadowVisible: false,
          contentStyle: {
            backgroundColor: colors.background,
          },
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="note/[id]"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="settings"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="chat"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}
