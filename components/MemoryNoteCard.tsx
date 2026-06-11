import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

interface MemoryNoteCardProps {
  note: any;
  onPress: () => void;
}

export function MemoryNoteCard({ note, onPress }: MemoryNoteCardProps) {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={styles.text}>{note.content || ''}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  text: {
    fontSize: 14,
    color: '#333333',
  },
});
