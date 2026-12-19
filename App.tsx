import React, { useEffect } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { AppErrorBoundary } from './src/components';
import { initializeStorePersistence } from './src/database';
import { useAppSelector } from './src/hooks';
import { RootNavigator } from './src/navigation';
import { store } from './src/store';
import { AppThemeProvider, darkColors, lightColors } from './src/theme';

function ThemedAppShell() {
  const themeMode = useAppSelector(
    state => state.settings?.preferences?.themeMode ?? 'light',
  );
  const isDark = themeMode === 'dark';
  const bg = isDark ? darkColors.background : lightColors.background;

  return (
    <AppThemeProvider mode={themeMode}>
      <GestureHandlerRootView style={[styles.root, { backgroundColor: bg }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <AppErrorBoundary>
          <RootNavigator />
        </AppErrorBoundary>
      </GestureHandlerRootView>
    </AppThemeProvider>
  );
}

export function App() {
  useEffect(() => {
    return initializeStorePersistence(store);
  }, []);

  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <ThemedAppShell />
      </Provider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

export default App;
