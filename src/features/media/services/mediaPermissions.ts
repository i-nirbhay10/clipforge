import { Permission, PermissionsAndroid, Platform } from 'react-native';
import { MediaPermissionState } from '../types';

function getRequiredAndroidPermissions(): Permission[] {
  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : 33;

  if (apiLevel >= 33) {
    return [
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
    ];
  }

  return [PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE];
}

export async function checkMediaPermissions(): Promise<MediaPermissionState> {
  if (Platform.OS !== 'android') {
    return 'granted';
  }

  const required = getRequiredAndroidPermissions();
  const checks = await Promise.all(
    required.map(permission => PermissionsAndroid.check(permission)),
  );

  return checks.some(Boolean) ? 'granted' : 'denied';
}

export async function requestMediaPermissions(): Promise<MediaPermissionState> {
  if (Platform.OS !== 'android') {
    return 'granted';
  }

  const required = getRequiredAndroidPermissions();
  const results = await PermissionsAndroid.requestMultiple(required);
  const statuses = Object.values(results);

  if (statuses.some(status => status === PermissionsAndroid.RESULTS.GRANTED)) {
    return 'granted';
  }

  if (
    statuses.some(
      status => status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN,
    )
  ) {
    return 'blocked';
  }

  return 'denied';
}
