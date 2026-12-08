const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '.env');
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
}

module.exports = {
  expo: {
    name: process.env.APP_NAME || 'Guia Turístico Oficial de Rolante',
    slug: process.env.APP_SLUG || 'guia-cidade-app',
    version: '1.0.0',
    orientation: 'portrait',
    icon: process.env.APP_ICON || './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: process.env.APP_SPLASH || './assets/splash.png',
      resizeMode: 'contain',
      backgroundColor: process.env.APP_COLOR || '#0066cc'
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      bundleIdentifier: process.env.APP_ID || 'com.ianfraga.guiarolante'
    },
    android: {
      adaptiveIcon: {
        foregroundImage: process.env.APP_ICON || './assets/icon.png',
        backgroundColor: process.env.APP_COLOR || '#0066cc'
      },
      package: process.env.APP_ID || 'com.ianfraga.guiarolante',
      softwareKeyboardLayoutMode: 'resize'
    },
    web: {
      favicon: './assets/favicon.png'
    },
    plugins: [
      [
        'expo-build-properties',
        {
          android: {
            enableProguardInReleaseBuilds: false,
            enableMinifyInReleaseBuilds: false
          }
        }
      ]
    ],
    extra: {
      appEnv: process.env.APP_ENV || 'rolante',
      cityId: process.env.CITY_ID || 'rolante',
      eas: {
        projectId: '4bdd71a6-f2ca-4d92-abd9-fdb2698f80a2'
      }
    }
  }
};