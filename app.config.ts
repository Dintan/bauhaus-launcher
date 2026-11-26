import type { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Bauhaus Launcher',
  slug: 'bauhaus-launcher',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#121212',
  android: {
    package: 'com.dintan.bauhauslauncher',
    versionCode: 1,
    backgroundColor: '#121212',
    softwareKeyboardLayoutMode: 'pan',
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      backgroundColor: '#121212',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  ios: {
    supportsTablet: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: ['./plugins/withLauncherManifest', 'expo-font', 'expo-sharing'],
});
