// Carrega o .env padrão (ou .env.rolante se a variável for passada)
require('dotenv').config({ path: `.env.${process.env.APP_ENV || 'rolante'}` });

export default {
  expo: {
    name: process.env.APP_NAME || 'Guia Turístico Oficial de Rolante', // 🚨 Fallback corrigido
    slug: 'guia-cidade-app',
    version: '1.0.0',
    orientation: 'portrait',
    icon: process.env.APP_ICON || './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: process.env.APP_SPLASH || './assets/splash.png',
      resizeMode: 'contain',
      backgroundColor: process.env.APP_COLOR || '#0066cc' // 🚨 Fallback corrigido
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      bundleIdentifier: process.env.APP_ID || 'com.ianfraga.guiarolante', // 🚨
    },
    android: {
      adaptiveIcon: {
        foregroundImage: process.env.APP_ICON || './assets/icon.png',
        backgroundColor: process.env.APP_COLOR || '#0066cc' // 🚨
      },
      package: process.env.APP_ID || 'com.ianfraga.guiarolante', // 🚨
      softwareKeyboardLayoutMode: "resize"
    },
    web: {
      favicon: './assets/favicon.png'
    },
    extra: {
      appEnv: process.env.APP_ENV || 'rolante', // 🚨
      cityId: process.env.CITY_ID || 'rolante', // 🚨
      eas: {
        projectId: "4bdd71a6-f2ca-4d92-abd9-fdb2698f80a2"
      }
    }
  }
};