import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { getStageLabel } from '../utils/spacedRepetition';

const stageColors = ['#B5C4B1', '#A3B5A6', '#91A69B', '#7F9790', '#6D8885', '#5B797A', '#C4A882'];

interface ReviewBadgeProps {
  stage: number;
  size?: 'small' | 'medium';
}

export function ReviewBadge({ stage, size = 'medium' }: ReviewBadgeProps) {
  const label = getStageLabel(stage);
  const color = stageColors[Math.min(stage, stageColors.length - 1)];

  return (
    <View style={[styles.badge, { backgroundColor: color }, size === 'small' && styles.badgeSmall]}>
      <Text style={[styles.text, size === 'small' && styles.textSmall]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  badgeSmall: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  text: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  textSmall: {
    fontSize: 10,
  },
});
