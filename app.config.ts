import type { ExpoConfig } from 'expo/config';
import { withEntitlementsPlist, type ConfigPlugin } from 'expo/config-plugins';

// expo-notifications asks for remote push, which a free Apple account can't sign. Local reminders don't need it.
const withoutPush: ConfigPlugin = (config) =>
  withEntitlementsPlist(config, (mod) => {
    delete mod.modResults['aps-environment'];
    return mod;
  });

const config: ExpoConfig = {
  name: 'Should I Climb',
  slug: 'should-i-climb',
  scheme: 'shouldiclimb',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  ios: {
    // Never change this: a new identifier installs a second app with an empty database.
    bundleIdentifier: 'com.normanbui.shouldiclimb',
    appleTeamId: 'U8583GXX9H',
  },
  plugins: [
    // First in the list, so that it runs after expo-notifications.
    withoutPush as never,
    'expo-router',
    'expo-sqlite',
    'expo-sharing',
    'expo-notifications',
    '@react-native-community/datetimepicker',
  ],
  extra: { buildTime: Date.now() },
};

export default config;
