import React, { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Line, Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withRepeat, withTiming } from 'react-native-reanimated';

const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Orb {
  x: number;
  y: number;
}

interface ConstellationLinesProps {
  orbs: Orb[];
  maxDistance?: number;
  width: number;
  height: number;
}

export function ConstellationLines({ orbs, maxDistance = 160, width, height }: ConstellationLinesProps) {
  const lineOpacity = useSharedValue(0.12);
  const orbOpacity = useSharedValue(0.3);

  useEffect(() => {
    lineOpacity.value = withRepeat(
      withTiming(0.3, { duration: 5000 }),
      -1,
      true
    );
    orbOpacity.value = withRepeat(
      withTiming(0.6, { duration: 4000 }),
      -1,
      true
    );
  }, []);

  const lines = useMemo(() => {
    const result: { x1: number; y1: number; x2: number; y2: number; dist: number }[] = [];
    for (let i = 0; i < orbs.length; i++) {
      for (let j = i + 1; j < orbs.length; j++) {
        const dx = orbs[i].x - orbs[j].x;
        const dy = orbs[i].y - orbs[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < maxDistance) {
          result.push({ x1: orbs[i].x, y1: orbs[i].y, x2: orbs[j].x, y2: orbs[j].y, dist });
        }
      }
    }
    return result;
  }, [orbs, maxDistance]);

  const animatedLineProps = useAnimatedProps(() => ({
    opacity: lineOpacity.value,
  }));

  const animatedOrbProps = useAnimatedProps(() => ({
    opacity: orbOpacity.value,
  }));

  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      {lines.map((line, i) => {
        const alpha = Math.max(0, 1 - line.dist / maxDistance);
        return (
          <AnimatedLine
            key={`l${i}`}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            stroke={`rgba(180, 160, 220, ${alpha * 0.3})`}
            strokeWidth={0.6}
            animatedProps={animatedLineProps}
          />
        );
      })}
      {orbs.map((orb, i) => (
        <AnimatedCircle
          key={`o${i}`}
          cx={orb.x}
          cy={orb.y}
          r={2}
          fill="rgba(200, 180, 240, 0.5)"
          animatedProps={animatedOrbProps}
        />
      ))}
    </Svg>
  );
}
