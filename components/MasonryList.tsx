import React, { useCallback, useMemo } from 'react';
import { View, ScrollView, StyleSheet, Dimensions, RefreshControl } from 'react-native';
import { Note } from '../types';
import { NoteCard } from './NoteCard';
import { spacing } from '../constants/theme';

interface MasonryListProps {
  notes: Note[];
  onNotePress: (note: Note) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  numColumns?: number;
}

export function MasonryList({ notes, onNotePress, onRefresh, refreshing = false, numColumns = 2 }: MasonryListProps) {
  const { width } = Dimensions.get('window');
  const columnWidth = (width - spacing.md * (numColumns + 1)) / numColumns;

  const columns = useMemo(() => {
    const cols: Note[][] = Array.from({ length: numColumns }, () => []);
    const heights: number[] = Array(numColumns).fill(0);

    notes.forEach(note => {
      const contentLength = note.content.length;
      let estimatedHeight = 80 + Math.min(contentLength * 0.5, 120);

      const imageCount = note.attachments.filter(a => a.type === 'image').length;
      if (imageCount > 0) {
        estimatedHeight += 120;
      }

      if (note.attachments.filter(a => a.type === 'voice').length > 0) {
        estimatedHeight += 30;
      }

      let shortestCol = 0;
      let shortestHeight = heights[0];
      for (let i = 1; i < numColumns; i++) {
        if (heights[i] < shortestHeight) {
          shortestCol = i;
          shortestHeight = heights[i];
        }
      }

      cols[shortestCol].push(note);
      heights[shortestCol] += estimatedHeight + spacing.md;
    });

    return cols;
  }, [notes, numColumns]);

  const renderColumn = useCallback((columnNotes: Note[], columnIndex: number) => {
    return (
      <View key={columnIndex} style={[styles.column, { width: columnWidth }]}>
        {columnNotes.map(note => (
          <NoteCard
            key={note.id}
            note={note}
            onPress={() => onNotePress(note)}
            width={columnWidth}
          />
        ))}
      </View>
    );
  }, [columnWidth, onNotePress]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        ) : undefined
      }
    >
      <View style={styles.row}>
        {columns.map((col, i) => renderColumn(col, i))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 100,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  column: {
    flexDirection: 'column',
  },
});
