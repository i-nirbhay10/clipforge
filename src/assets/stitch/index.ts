import { ImageSourcePropType } from 'react-native';

export const STITCH_IMAGES = {
  clipPour: require('./clip_pour.jpg') as ImageSourcePropType,
  clipExtraction: require('./clip_extraction.jpg') as ImageSourcePropType,
  templateWeekend: require('./template_weekend.jpg') as ImageSourcePropType,
  espressoPreview: require('./espresso_preview.jpg') as ImageSourcePropType,
  projectKyoto: require('./project_kyoto.jpg') as ImageSourcePropType,
  projectDesk: require('./project_desk.jpg') as ImageSourcePropType,
} as const;
