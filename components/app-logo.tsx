import React from 'react';
import { Text, View } from 'react-native';

export function AppLogo({ size = 128 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#6366f1',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#6366f1',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 12,
        elevation: 8,
      }}
    >
      <Text
        style={{
          color: '#ffffff',
          fontSize: size * 0.38,
          fontWeight: '800',
          letterSpacing: -1,
        }}
      >
        R
      </Text>
    </View>
  );
}
