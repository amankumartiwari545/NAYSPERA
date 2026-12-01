import { Platform } from 'react-native';

let pendingCheck;

const results = {
  unavailable: 'unavailable',
  upToDate: 'up-to-date',
  updated: 'updated',
  error: 'error',
};

async function performUpdateCheck() {
  if (__DEV__ || Platform.OS === 'web') {
    return results.unavailable;
  }

  try {
    const Updates = require('expo-updates');
    if (!Updates.isEnabled) {
      return results.unavailable;
    }

    const update = await Updates.checkForUpdateAsync();
    if (!update.isAvailable) {
      return results.upToDate;
    }

    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return results.updated;
  } catch (error) {
    console.warn('OTA update check could not complete; continuing with the installed bundle.', error);
    return results.error;
  }
}

export function checkForOtaUpdate() {
  if (!pendingCheck) {
    pendingCheck = performUpdateCheck().finally(() => {
      pendingCheck = undefined;
    });
  }

  return pendingCheck;
}

export const otaUpdateResults = results;
