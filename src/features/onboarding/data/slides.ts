import { AppIconName } from '../../../components';
import { OnboardingVisualVariant } from '../components/OnboardingArtwork';

export interface OnboardingFeatureChip {
  icon: AppIconName;
  label: string;
}

export interface OnboardingSlideItem {
  id: string;
  stepNumber: string;
  eyebrow: string;
  heading: string;
  description: string;
  highlights: readonly OnboardingFeatureChip[];
  visual: OnboardingVisualVariant;
}

export const ONBOARDING_SLIDES: readonly OnboardingSlideItem[] = [
  {
    id: 'create',
    stepNumber: '01',
    eyebrow: 'EFFORTLESS CREATION',
    heading: 'Create amazing videos effortlessly.',
    description:
      'Combine clips, trim moments, and craft cinematic stories in minutes with an intuitive workflow designed for speed.',
    highlights: [
      { icon: 'film', label: 'Multi-Clip' },
      { icon: 'scissors', label: 'Instant Trim' },
      { icon: 'sparkles', label: 'Studio Filters' },
    ],
    visual: 'create',
  },
  {
    id: 'tools',
    stepNumber: '02',
    eyebrow: 'STUDIO PRECISION',
    heading: 'Professional editing tools at your fingertips.',
    description:
      'Take full control with multi-track timelines, waveform audio mixing, dynamic text, and smooth visual transitions.',
    highlights: [
      { icon: 'layers', label: 'Multi-Track' },
      { icon: 'audio', label: 'Waveforms' },
      { icon: 'keyframe', label: 'Keyframes' },
    ],
    visual: 'tools',
  },
  {
    id: 'share',
    stepNumber: '03',
    eyebrow: 'INSTANT EXPORT',
    heading: 'Share your creativity with the world.',
    description:
      'Render crisp HD videos locally at smooth frame rates and share your finished cut everywhere with a single tap.',
    highlights: [
      { icon: 'download', label: 'Up to 4K 60fps' },
      { icon: 'check', label: '100% Offline' },
      { icon: 'export', label: 'Direct Share' },
    ],
    visual: 'share',
  },
] as const;
