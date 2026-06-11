import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Note } from '../types';
import { colors, spacing, typography } from '../constants/theme';

interface NoteCardProps {
  note: Note;
  onPress: () => void;
  width: number;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export function NoteCard({ note, onPress, width }: NoteCardProps) {
  const imageAttachments = note.attachments.filter(a => a.type === 'image');
  const voiceAttachments = note.attachments.filter(a => a.type === 'voice');
  const hasVoice = voiceAttachments.length > 0;
  const previewImage = imageAttachments[0]?.uri;

  const cardStyle = {
    width: width - spacing.md * 2,
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.md,
  };

  return (
    <TouchableOpacity style={cardStyle} onPress={onPress} activeOpacity={0.8}>
      {previewImage && (
        <Image
          source={{ uri: previewImage }}
          style={styles.imagePreview}
          resizeMode="cover"
        />
      )}
      {note.content.length > 0 && (
        <Text style={styles.content} numberOfLines={5}>
          {note.content}
        </Text>
      )}
      <View style={styles.footer}>
        {hasVoice && (
          <View style={styles.voiceIndicator}>
            <Text style={styles.voiceIcon}>🎤</Text>
            <Text style={styles.voiceCount}>{voiceAttachments.length}</Text>
          </View>
        )}
        {imageAttachments.length > 1 && (
          <Text style={styles.imageCount}>📷 {imageAttachments.length}</Text>
        )}
        {note.isStarred && <Text style={styles.starIcon}>⭐</Text>}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  imagePreview: {
    width: '100%',
    height: 120,
    borderRadius: 8,
    marginBottom: spacing.sm,
  },
  content: {
    ...typography.body,
    color: colors.primary,
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  voiceIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.voice + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 10,
  },
  voiceIcon: {
    fontSize: 12,
  },
  voiceCount: {
    ...typography.caption,
    color: colors.voice,
    marginLeft: 2,
  },
  imageCount: {
    ...typography.caption,
    color: colors.secondary,
  },
  starIcon: {
    fontSize: 14,
    marginLeft: 'auto',
  },
});
