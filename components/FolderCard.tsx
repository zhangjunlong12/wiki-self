import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Folder } from '../types';
import { colors, spacing, typography } from '../constants/theme';

interface FolderCardProps {
  folder: Folder;
  noteCount: number;
  onPress: () => void;
  onLongPress?: () => void;
}

export function FolderCard({ folder, noteCount, onPress, onLongPress }: FolderCardProps) {
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
    >
      <View style={[styles.colorBar, { backgroundColor: folder.color }]} />
      <View style={styles.content}>
        <Text style={styles.name} numberOfLines={1}>
          {folder.name}
        </Text>
        <Text style={styles.count}>
          {noteCount} {noteCount === 1 ? '篇笔记' : '篇笔记'}
        </Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  colorBar: {
    width: 4,
    height: '100%',
    minHeight: 64,
  },
  content: {
    flex: 1,
    padding: spacing.md,
  },
  name: {
    ...typography.title,
    color: colors.primary,
  },
  count: {
    ...typography.caption,
    color: colors.secondary,
    marginTop: 2,
  },
  arrow: {
    fontSize: 24,
    color: colors.secondary,
    paddingRight: spacing.md,
  },
});
