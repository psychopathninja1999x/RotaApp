import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const PANEL_WIDTH = 256;
const ANIMATION_DURATION = 250;

type SideMenuProps = {
  visible: boolean;
  onClose: () => void;
  children: (requestClose: () => void) => React.ReactNode;
};

export function SideMenu({ visible, onClose, children }: SideMenuProps) {
  const translateX = useSharedValue(-PANEL_WIDTH);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      translateX.value = -PANEL_WIDTH;
      backdropOpacity.value = 0;
      // Start animation next frame so closed state is painted first (avoids ghosting)
      const raf = requestAnimationFrame(() => {
        translateX.value = withTiming(0, { duration: ANIMATION_DURATION });
        backdropOpacity.value = withTiming(1, { duration: ANIMATION_DURATION });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [visible]);

  const closeMenu = () => {
    translateX.value = withTiming(
      -PANEL_WIDTH,
      { duration: ANIMATION_DURATION },
      (finished) => {
        if (finished) runOnJS(onClose)();
      }
    );
    backdropOpacity.value = withTiming(0, { duration: ANIMATION_DURATION });
  };

  const panelAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  if (!visible) return null;

  const panelBaseStyle = {
    width: PANEL_WIDTH,
    borderRightWidth: 1,
    borderRightColor: '#e2e8f0',
    paddingTop: 40,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
  };

  return (
    <View className="absolute inset-0 flex-row" pointerEvents="box-none">
      {/* Side panel - LEFT. Initial transform off-screen to avoid first-frame ghosting */}
      <Animated.View
        style={[
          panelBaseStyle,
          { transform: [{ translateX: -PANEL_WIDTH }] },
          panelAnimatedStyle,
        ]}
      >
        {children(closeMenu)}
      </Animated.View>

      {/* Dimmed backdrop. Initial opacity 0 to avoid first-frame ghosting */}
      <Animated.View
        style={[{ flex: 1, opacity: 0 }, backdropAnimatedStyle]}
        pointerEvents="box-none"
      >
        <Pressable
          className="flex-1 bg-black/30"
          onPress={closeMenu}
        />
      </Animated.View>
    </View>
  );
}
