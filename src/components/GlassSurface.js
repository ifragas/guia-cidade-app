import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

const isAndroid = Platform.OS === 'android';

export default function GlassSurface({
  children,
  style,
  intensity = 20,
  tint = 'light',
  borderRadius = 17,
  backgroundColor, // ✅ NOVA PROP
  borderColor,     // ✅ NOVA PROP
}) {
  // iOS: BlurView real com blur nativo
  if (!isAndroid) {
    return (
      <BlurView
        intensity={intensity}
        tint={tint}
        style={[
          styles.base,
          { borderRadius },
          backgroundColor && { backgroundColor },
          borderColor && { borderColor },
          style,
        ]}
      >
        <LinearGradient
          colors={['rgba(232, 238, 246, 0.15)', 'rgba(232, 238, 246, 0.05)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {children}
      </BlurView>
    );
  }

  // Android: Fallback sólido com gradiente ou cor customizada
  const gradientColors = backgroundColor
    ? [backgroundColor, backgroundColor]
    : ['rgba(16, 40, 78, 0.92)', 'rgba(12, 32, 65, 0.88)'];

  return (
    <LinearGradient
      colors={gradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.baseAndroid,
        { borderRadius },
        borderColor && { borderColor },
        style,
      ]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.16)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 4 },
  },
  baseAndroid: {
    borderWidth: 1,
    borderColor: 'rgba(232, 238, 246, 0.06)',
    overflow: 'hidden',
    elevation: 0,
  },
});