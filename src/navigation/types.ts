import type { NativeStackScreenProps } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Splash: undefined;
  Onboarding: undefined;
  Home: undefined;
  MediaPicker: {
    projectId?: string;
    mode: 'createProject' | 'addMedia';
    initialTab?: 'videos' | 'photos' | 'albums';
  };
  Editor: {
    projectId: string;
  };
  TrimSplit: {
    projectId: string;
    clipId?: string;
  };
  AudioEditor: {
    projectId: string;
    initialMode?: 'music' | 'sfx' | 'extract' | 'voiceover';
  };
  TextEditor: {
    projectId: string;
    initialMode?: 'text' | 'captions';
  };
  FiltersEffects: {
    projectId: string;
    clipId?: string;
    initialMode?: 'filters' | 'effects';
  };
  Transitions: {
    projectId: string;
    targetClipId?: string;
  };
  Export: {
    projectId: string;
  };
};

export type RootStackScreenProps<T extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, T>;
