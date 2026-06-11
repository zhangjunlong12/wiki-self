import React, { useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Note, RecurrenceType } from '../types';

const WEEK_DAYS = [
  { value: 1, label: '一' },
  { value: 2, label: '二' },
  { value: 3, label: '三' },
  { value: 4, label: '四' },
  { value: 5, label: '五' },
  { value: 6, label: '六' },
  { value: 7, label: '日' },
];

const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: '',
  daily: '每天',
  weekdays: '工作日',
  weekly: '每周',
  monthly: '每月',
  yearly: '每年',
};

function getTodayWeekDay(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

interface RegularModeViewProps {
  notes: Note[];
  onNotePress: (note: Note) => void;
  selectedDay: number;
  onDayChange: (day: number) => void;
}

function ChecklistRow({ line }: { line: string }) {
  const isChecked = line.startsWith('- [x]') || line.startsWith('- [X]');
  const text = line.replace(/^- \[[ xX]\] /, '');

  return (
    <View style={styles.checklistRow}>
      <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>
        {isChecked && <Text style={styles.checkmark}>✓</Text>}
      </View>
      <Text style={[styles.checklistText, isChecked && styles.checklistTextDone]}>
        {text}
      </Text>
    </View>
  );
}

function renderNoteContent(content: string) {
  const lines = content.split('\n');
  const hasChecklist = lines.some(l => /^- \[[ xX]\]/.test(l));

  if (!hasChecklist) {
    return <Text style={styles.noteText}>{content}</Text>;
  }

  return (
    <View>
      {lines.map((line, i) => {
        if (/^- \[[ xX]\]/.test(line)) {
          return <ChecklistRow key={i} line={line} />;
        }
        return line.trim() ? (
          <Text key={i} style={styles.noteText}>{line}</Text>
        ) : (
          <View key={i} style={styles.lineGap} />
        );
      })}
    </View>
  );
}

function getRecurrenceDetail(note: Note): string {
  const rt = note.recurrenceType || 'none';
  switch (rt) {
    case 'daily':
      return '每天';
    case 'weekdays':
      return '周一至周五';
    case 'weekly': {
      if (!note.weekDays || note.weekDays.length === 0) return '未设置';
      return note.weekDays.map(d => `周${WEEK_DAYS.find(w => w.value === d)?.label || d}`).join('、');
    }
    case 'monthly': {
      const day = note.weekDays?.[0];
      return day ? `每月${day}日` : '未设置';
    }
    case 'yearly': {
      const m = note.weekDays?.[0];
      const d = note.weekDays?.[1];
      return m && d ? `每年${m}月${d}日` : '未设置';
    }
    default:
      return '';
  }
}

export function RegularModeView({ notes, onNotePress, selectedDay, onDayChange }: RegularModeViewProps) {
  const today = getTodayWeekDay();
  const scrollRef = useRef<ScrollView>(null);

  const renderNote = useCallback(({ item }: { item: Note }) => {
    const detail = getRecurrenceDetail(item);
    const hasContent = item.content.trim().length > 0;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => onNotePress(item)}
        activeOpacity={0.8}
      >
        {hasContent ? (
          renderNoteContent(item.content)
        ) : (
          <Text style={styles.emptyContent}>· · ·</Text>
        )}
        {detail ? (
          <View style={styles.cardFooter}>
            <View style={styles.recurrenceBadge}>
              <Text style={styles.recurrenceBadgeText}>{detail}</Text>
            </View>
          </View>
        ) : null}
      </TouchableOpacity>
    );
  }, [onNotePress]);

  const header = (
    <View style={styles.weekBar}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.weekContent}
      >
        {WEEK_DAYS.map(d => (
          <TouchableOpacity
            key={d.value}
            style={[
              styles.dayPill,
              d.value === selectedDay && styles.dayPillActive,
              d.value === today && styles.dayPillToday,
            ]}
            onPress={() => onDayChange(d.value)}
          >
            <Text style={[
              styles.dayPillText,
              d.value === selectedDay && styles.dayPillTextActive,
            ]}>
              周{d.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  if (notes.length === 0) {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>这一天没有安排</Text>
          <Text style={styles.emptyHint}>在笔记中设置重复规律来安排日程</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {header}
      <FlatList
        data={notes}
        renderItem={renderNote}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F3' },
  weekBar: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#DCE5DD',
    backgroundColor: '#F0F4F3',
  },
  weekContent: { paddingHorizontal: 16, gap: 8 },
  dayPill: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: '#E0EBE3',
  },
  dayPillActive: { backgroundColor: '#5B8C5A' },
  dayPillToday: { borderWidth: 1.5, borderColor: '#5B8C5A' },
  dayPillText: { fontSize: 14, color: '#5B8C5A', fontWeight: '500' },
  dayPillTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, paddingBottom: 100 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22, padding: 16, marginBottom: 12,
    shadowColor: '#6C8C6B', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08, shadowRadius: 16, elevation: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#DCE5DD',
  },
  noteText: { fontSize: 15, lineHeight: 24, color: '#2C3E2D' },
  emptyContent: { fontSize: 15, color: '#7A8B7B', fontStyle: 'italic' },
  checklistRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  checkbox: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 1.5,
    borderColor: '#DCE5DD', marginRight: 10, marginTop: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: '#5B8C5A', borderColor: '#5B8C5A' },
  checkmark: { fontSize: 12, color: '#FFFFFF', fontWeight: '700' },
  checklistText: { flex: 1, fontSize: 15, lineHeight: 24, color: '#2C3E2D' },
  checklistTextDone: { color: '#7A8B7B', textDecorationLine: 'line-through' },
  lineGap: { height: 8 },
  cardFooter: { flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F0F4F3' },
  recurrenceBadge: {
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8,
    backgroundColor: '#E0EBE3',
  },
  recurrenceBadgeText: { fontSize: 12, color: '#5B8C5A', fontWeight: '500' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 100 },
  emptyIcon: { fontSize: 48, marginBottom: 16 },
  emptyText: { fontSize: 16, color: '#7A8B7B' },
  emptyHint: { fontSize: 13, color: '#7A8B7B', opacity: 0.6, marginTop: 8 },
});
