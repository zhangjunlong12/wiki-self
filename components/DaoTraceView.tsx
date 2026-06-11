import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Note } from '../types';

interface DaoTraceViewProps {
  notes: Note[];
  onNotePress: (note: Note) => void;
}

interface DaoTraceEntry {
  note: Note;
  dateKey: string;
  day: string;
  month: string;
  weekday: string;
  solar: string;
}

function formatEntry(note: Note): DaoTraceEntry {
  const date = new Date(note.createdAt);
  const dateKey = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  return {
    note,
    dateKey,
    day: date.toLocaleDateString('zh-CN', { day: '2-digit' }),
    month: date.toLocaleDateString('zh-CN', { month: 'short' }),
    weekday: date.toLocaleDateString('zh-CN', { weekday: 'short' }),
    solar: date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }),
  };
}

function getTraceTitle(content: string): string {
  const firstLine = content.split('\n').find(line => line.trim());
  if (!firstLine) return '无字之痕';
  return firstLine.trim().replace(/^#+\s*/, '').slice(0, 28);
}

function getTracePreview(content: string): string {
  const lines = content
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  if (lines.length <= 1) return content.trim() || '心有所感，尚未成文。';
  return lines.slice(1).join('\n');
}

export function DaoTraceView({ notes, onNotePress }: DaoTraceViewProps) {
  const entries = useMemo(
    () => notes
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(formatEntry),
    [notes]
  );

  const renderEntry = useCallback(({ item, index }: { item: DaoTraceEntry; index: number }) => {
    const showDate = index === 0 || entries[index - 1].dateKey !== item.dateKey;
    const title = getTraceTitle(item.note.content);
    const preview = getTracePreview(item.note.content);
    const hasImages = item.note.attachments.some(att => att.type === 'image');

    return (
      <View>
        {showDate && (
          <View style={styles.dateRow}>
            <View style={styles.dateSeal}>
              <Text style={styles.dateDay}>{item.day}</Text>
              <Text style={styles.dateMonth}>{item.month}</Text>
            </View>
            <View style={styles.dateCopy}>
              <Text style={styles.dateTitle}>{item.weekday}</Text>
              <Text style={styles.dateSub}>{item.solar}</Text>
            </View>
            <View style={styles.dateLine} />
          </View>
        )}

        <TouchableOpacity
          style={styles.traceCard}
          onPress={() => onNotePress(item.note)}
          activeOpacity={0.86}
        >
          <View style={styles.cardTopLine} />
          <View style={styles.traceHeader}>
            <Text style={styles.traceMark}>道痕</Text>
            {item.note.isStarred && <Text style={styles.star}>★</Text>}
          </View>
          <Text style={styles.traceTitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.tracePreview} numberOfLines={5}>{preview}</Text>
          <View style={styles.traceFooter}>
            <View style={styles.jadeDot} />
            <Text style={styles.footerText}>
              {hasImages ? '影像入卷' : '一念留痕'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  }, [entries, onNotePress]);

  if (entries.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.auraLarge} />
        <View style={styles.auraSmall} />
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyGlyph}>道</Text>
          <Text style={styles.emptyTitle}>今日未留痕</Text>
          <Text style={styles.emptySub}>灵光初现时，便在此落下一笔。</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.auraLarge} />
      <View style={styles.auraSmall} />
      <FlatList
        data={entries}
        renderItem={renderEntry}
        keyExtractor={item => item.note.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111614',
    overflow: 'hidden',
  },
  auraLarge: {
    position: 'absolute',
    top: -120,
    right: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(73, 113, 89, 0.22)',
  },
  auraSmall: {
    position: 'absolute',
    bottom: 80,
    left: -80,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(199, 164, 91, 0.12)',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 180,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 6,
  },
  dateSeal: {
    width: 48,
    height: 58,
    borderRadius: 8,
    backgroundColor: '#2D4C3C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(237, 226, 191, 0.18)',
  },
  dateDay: {
    color: '#F7F1DF',
    fontSize: 20,
    fontWeight: '600',
  },
  dateMonth: {
    color: '#C7A45B',
    fontSize: 10,
    marginTop: 2,
  },
  dateCopy: {
    marginLeft: 12,
  },
  dateTitle: {
    color: '#EDE2BF',
    fontSize: 15,
    fontWeight: '600',
  },
  dateSub: {
    color: '#9CA78F',
    fontSize: 12,
    marginTop: 2,
  },
  dateLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    marginLeft: 14,
    backgroundColor: 'rgba(237, 226, 191, 0.16)',
  },
  traceCard: {
    marginLeft: 20,
    marginBottom: 14,
    padding: 16,
    borderRadius: 14,
    backgroundColor: '#F7F1DF',
    borderLeftWidth: 3,
    borderLeftColor: '#C7A45B',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 4,
  },
  cardTopLine: {
    position: 'absolute',
    top: 10,
    right: 14,
    width: 68,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(58, 78, 65, 0.22)',
  },
  traceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  traceMark: {
    color: '#9B3D2E',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
  },
  star: {
    color: '#C7A45B',
    fontSize: 14,
  },
  traceTitle: {
    color: '#24352D',
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600',
    marginBottom: 8,
  },
  tracePreview: {
    color: '#4F5E52',
    fontSize: 15,
    lineHeight: 25,
  },
  traceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(58, 78, 65, 0.16)',
  },
  jadeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#2D6E55',
    marginRight: 8,
  },
  footerText: {
    color: '#6D765F',
    fontSize: 12,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 120,
  },
  emptyGlyph: {
    fontSize: 64,
    color: '#C7A45B',
    marginBottom: 18,
    fontWeight: '200',
  },
  emptyTitle: {
    color: '#EDE2BF',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySub: {
    color: '#9CA78F',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
});
