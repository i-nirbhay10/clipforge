import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AudioEditorScreen } from '../screens/AudioEditorScreen';
import { EditorScreen } from '../screens/EditorScreen';
import { ExportScreen } from '../screens/ExportScreen';
import { FiltersEffectsScreen } from '../screens/FiltersEffectsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { MediaPickerScreen } from '../screens/MediaPickerScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { TextEditorScreen } from '../screens/TextEditorScreen';
import { TransitionsScreen } from '../screens/TransitionsScreen';
import { TrimSplitScreen } from '../screens/TrimSplitScreen';
import { useAppTheme } from '../theme';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { colors: themeColors, navigationTheme } = useAppTheme();

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: themeColors.background },
          animation: 'fade',
        }}>
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'fade_from_bottom',
          }}
        />
        <Stack.Screen
          name="MediaPicker"
          component={MediaPickerScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="Editor"
          component={EditorScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="TrimSplit"
          component={TrimSplitScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="AudioEditor"
          component={AudioEditorScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="TextEditor"
          component={TextEditorScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="FiltersEffects"
          component={FiltersEffectsScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Transitions"
          component={TransitionsScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_bottom',
          }}
        />
        <Stack.Screen
          name="Export"
          component={ExportScreen}
          options={{
            contentStyle: { backgroundColor: themeColors.background },
            animation: 'slide_from_right',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
