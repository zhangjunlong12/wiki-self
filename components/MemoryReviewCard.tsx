import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Note } from '../types';
import { ReviewBadge } from './ReviewBadge';
import { isInLongTermMemory, getStageLabel, REVIEW_STAGES } from '../utils/spacedRepetition';

interface MemoryReviewCardProps {
  note: Note;
  onPress: () => void;
}

function formatNextReview(timestamp: number, stage: number): string {
  if (stage >= 7) return '长期记忆 · 抽查复习';
  if (!timestamp || timestamp <= Date.now()) return '待复习';
  const diff = timestamp - Date.now();
  const hours = Math.ceil(diff / (60 * 60 * 1000));
  if (hours <= 24) return `下次: ${hours}小时后`;
  const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
  return `下次: ${days}天后`;
}

function formatLastReview(timestamp: number): string {
  if (!timestamp) return '待首次复习';
  const now = Date.now();
  const diff = now - timestamp;
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  if (days <= 0) return '今天复习过';
  if (days === 1) return '1天前复习';
  if (days < 30) return `${days}天前复习`;
  const months = Math.floor(days / 30);
  return `${months}个月前复习`;
}

export function MemoryReviewCard({ note, onPress }: MemoryReviewCardProps) {
  const isLongTerm = isInLongTermMemory(note.reviewStage);
  const stageLabel = getStageLabel(note.reviewStage);
  const nextReviewText = formatNextReview(note.nextReviewAt, note.reviewStage);

  return (
    <TouchableOpacity
      style={[styles.card, isLongTerm && styles.cardLongTerm]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.topRow}>
        <View>
          <Text style={styles.kicker}>记忆回路</Text>
          <Text style={styles.stageName}>{stageLabel}</Text>
        </View>
        <ReviewBadge stage={note.reviewStage} size="small" />
      </View>

      <Text style={styles.content} numberOfLines={3}>
        {note.content || '· · ·'}
      </Text>

      <View style={styles.progressSection}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>复习进度</Text>
          <Text style={styles.progressCount}>第{note.reviewCount}次</Text>
        </View>
        <View style={styles.progressBar}>
          {REVIEW_STAGES.slice(1).map((s, i) => {
            const filled = note.reviewStage > i;
            const isCurrent = note.reviewStage === i + 1;
            return (
              <View
                key={s.stage}
                style={[
                  styles.progressDot,
                  filled && styles.progressDotFilled,
                  isCurrent && styles.progressDotCurrent,
                ]}
              />
            );
          })}
        </View>
        <Text style={styles.stageLabel}>每一次重逢，都会让它更稳一些</Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.lastReviewText}>{formatLastReview(note.lastReviewedAt)}</Text>
        <Text style={[styles.nextReviewText, isLongTerm && styles.longTermText]}>
          {nextReviewText}
        </Text>
        {isLongTerm && <Text style={styles.starIcon}>★</Text>}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F3EDE5',
    borderRadius: 26,
    padding: 18,
    marginHorizontal: 16,
    marginBottom: 14,
    shadowColor: '#8B7E74',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 22,
    elevation: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(92,78,65,0.10)',
  },
  cardLongTerm: {
    borderColor: 'rgba(196,168,130,0.40)',
    backgroundColor: '#F5EFE5',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  kicker: {
    fontSize: 12,
    color: '#8B7E74',
    fontWeight: '700',
  },
  stageName: {
    marginTop: 2,
    fontSize: 18,
    color: '#4A4238',
    fontWeight: '800',
  },
  content: {
    fontSize: 16,
    lineHeight: 26,
    color: '#4A4238',
    letterSpacing: 0,
    marginBottom: 12,
  },
  progressSection: {
    marginBottom: 12,
    paddingVertical: 12,
    paddingHorizontal: 13,
    backgroundColor: 'rgba(139, 126, 116, 0.08)',
    borderRadius: 18,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 11,
    color: '#8B7E74',
  },
  progressCount: {
    fontSize: 12,
    color: '#4A4238',
    fontWeight: '600',
  },
  progressBar: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 6,
  },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#DDD6CE',
  },
  progressDotFilled: {
    backgroundColor: '#B5C4B1',
  },
  progressDotCurrent: {
    backgroundColor: '#8B7E74',
  },
  stageLabel: {
    fontSize: 11,
    color: '#8B7E74',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lastReviewText: {
    fontSize: 12,
    color: '#9A8E84',
    fontWeight: '600',
  },
  nextReviewText: {
    fontSize: 12,
    color: '#8B7E74',
    marginLeft: 'auto',
    fontWeight: '700',
  },
  longTermText: {
    color: '#C4A882',
    fontWeight: '500',
  },
  starIcon: {
    fontSize: 14,
    color: '#C4A882',
  },
});
