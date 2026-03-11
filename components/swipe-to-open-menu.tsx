import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

const EDGE_WIDTH = 28;
const SWIPE_THRESHOLD = 50;
const VELOCITY_THRESHOLD = 300;

type SwipeToOpenMenuProps = {
  onOpen: () => void;
  children: React.ReactNode;
};

export function SwipeToOpenMenu({ onOpen, children }: SwipeToOpenMenuProps) {
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX(10)
        .failOffsetY([-15, 15])
        .onEnd((e) => {
          if (e.translationX > SWIPE_THRESHOLD || e.velocityX > VELOCITY_THRESHOLD) {
            runOnJS(onOpen)();
          }
        }),
    [onOpen]
  );

  return (
    <View style={styles.container}>
      {children}
      <GestureDetector gesture={panGesture}>
        <View style={styles.edgeStrip} />
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  edgeStrip: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: EDGE_WIDTH,
    zIndex: 10,
  },
});
