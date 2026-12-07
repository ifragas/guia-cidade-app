require('dotenv').config({ path: '.env' });

export default {
  expo: {
    name: process.env.APP_NAME || 'SmartTurismo',
    slug: process.env.APP_SLUG || 'guia-cidade-app',
    version: '1.0.0',
    orientation: 'portrait',

    icon: process.env.APP_ICON || './assets/icon.png',

    userInterfaceStyle: 'light',

    splash: {
      image: process.env.APP_SPLASH || './assets/splash.png',
      resizeMode: 'contain',
      backgroundColor: process.env.APP_COLOR || '#071B42'
    },

    assetBundlePatterns: ['**/*'],

    ios: {
      supportsTablet: true,
      bundleIdentifier: process.env.APP_ID || 'com.ianfraga.smartturismo'
    },

    android: {
      adaptiveIcon: {
        foregroundImage: process.env.APP_ICON || './assets/icon.png',
        backgroundColor: process.env.APP_COLOR || '#071B42'
      },
      package: process.env.APP_ID || 'com.ianfraga.smartturismo',
      softwareKeyboardLayoutMode: 'resize'
    },

    web: {
      favicon: './assets/favicon.png'
    },

    // 🚨 ADICIONAR ESTA SEÇÃO
    plugins: [
      [
        "expo-build-properties",
        {
          "android": {
            "compileSdkVersion": 35,
            "targetSdkVersion": 35,
            "buildToolsVersion": "35.0.0",
            "kotlinVersion": "1.9.24",
            "enableProguardInReleaseBuilds": false
          }
        }
      ]
    ],

    extra: {
      appEnv: process.env.APP_ENV || 'smart',
      cityId: process.env.CITY_ID || 'smart',
      eas: {
        projectId: '4bdd71a6-f2ca-4d92-abd9-fdb2698f80a2'
      }
    }
  }
};