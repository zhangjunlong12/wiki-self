import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Text,
  Image,
  Dimensions,
  Modal,
  StatusBar,
  Keyboard,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useStore } from '../../store/useStore';
import { colors, spacing, typography } from '../../constants/theme';
import { Attachment, RecurrenceType } from '../../types';
import { generateId } from '../../utils/uuid';
import * as storage from '../../services/storage';
import { isInLongTermMemory, getStageLabel, REVIEW_STAGES } from '../../utils/spacedRepetition';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const WEEK_DAYS = [
  { value: 1, label: '一' },
  { value: 2, label: '二' },
  { value: 3, label: '三' },
  { value: 4, label: '四' },
  { value: 5, label: '五' },
  { value: 6, label: '六' },
  { value: 7, label: '日' },
];

const RECURRENCE_OPTIONS: { type: RecurrenceType; label: string; desc: string }[] = [
  { type: 'daily', label: '每天', desc: '每天都展示' },
  { type: 'weekdays', label: '周一到周五', desc: '工作日展示' },
  { type: 'weekly', label: '每周几', desc: '指定星期几展示' },
  { type: 'monthly', label: '每月', desc: '每月特定日期展示' },
  { type: 'yearly', label: '每年', desc: '每年特定日期展示' },
];

function formatEditDate(timestamp?: number): string {
  const target = timestamp ? new Date(timestamp) : new Date();
  return target.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', weekday: 'short' });
}

export default function NoteEditScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { notes, folders, updateNote, deleteNote } = useStore();

  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [weekDays, setWeekDays] = useState<number[]>([]);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('none');
  const noteIdRef = useRef<string>(id || '');
  const [shouldAutoFocus, setShouldAutoFocus] = useState(false);
  const autoSaveTimer = useRef<NodeJS.Timeout | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const [inputMinHeight, setInputMinHeight] = useState(SCREEN_HEIGHT * 0.4);
  const [inputHeight, setInputHeight] = useState(SCREEN_HEIGHT * 0.4);

  const currentNote = useMemo(() => notes.find(n => n.id === id), [id, notes]);
  const noteFolder = useMemo(() => {
    if (!currentNote) return null;
    return folders.find(f => f.id === currentNote.folderId) || null;
  }, [currentNote, folders]);
  const isRegularMode = noteFolder?.displayMode === 'regular';
  const isMemoryMode = noteFolder?.displayMode === 'memory';
  const isDreamMode = noteFolder?.displayMode === 'dream';
  const isDaoMode = noteFolder?.displayMode === 'dao';

  // Dream mode colors - softer atmospheric palette
  const dreamColors = {
    bg: '#0B1020',
    cardBg: 'rgba(18, 24, 43, 0.72)',
    cardBorder: 'rgba(210, 220, 255, 0.14)',
    text: 'rgba(244,246,255,0.94)',
    textSecondary: 'rgba(198,205,228,0.58)',
    textMuted: 'rgba(162,170,205,0.36)',
    border: 'rgba(210,220,255,0.12)',
    accent: 'rgba(202,184,255,0.78)',
    accentSoft: 'rgba(145,165,235,0.14)',
    veil: 'rgba(105, 122, 185, 0.10)',
    horizon: 'rgba(232, 90, 79, 0.22)',
    starWhite: 'rgba(255,255,255,0.45)',
  };

  // Memory review display data
  const memoryReviewInfo = useMemo(() => {
    if (!currentNote || !isMemoryMode) return null;
    const stage = currentNote.reviewStage || 0;
    const isLongTerm = isInLongTermMemory(stage);
    const stageLabel = getStageLabel(stage);

    let nextReviewText = '';
    if (isLongTerm) {
      nextReviewText = '长期记忆 · 抽查复习';
    } else if (!currentNote.nextReviewAt || currentNote.nextReviewAt <= Date.now()) {
      nextReviewText = '待复习';
    } else {
      const diff = currentNote.nextReviewAt - Date.now();
      const hours = Math.ceil(diff / (60 * 60 * 1000));
      if (hours <= 24) nextReviewText = `${hours}小时后复习`;
      else nextReviewText = `${Math.ceil(hours / 24)}天后复习`;
    }

    let lastReviewText = '';
    if (!currentNote.lastReviewedAt) {
      lastReviewText = '待首次复习';
    } else {
      const diff = Date.now() - currentNote.lastReviewedAt;
      const days = Math.floor(diff / (24 * 60 * 60 * 1000));
      if (days <= 0) lastReviewText = '今天复习过';
      else if (days === 1) lastReviewText = '1天前复习';
      else if (days < 30) lastReviewText = `${days}天前复习`;
      else lastReviewText = `${Math.floor(days / 30)}个月前复习`;
    }

    return { stage, isLongTerm, stageLabel, nextReviewText, lastReviewText };
  }, [currentNote, isMemoryMode]);

  // Morandi warm-tone theme colors for memory mode
  const memoryColors = {
    bg: '#F5F0EB',
    cardBg: '#EDE7E0',
    text: '#4A4238',
    secondary: '#8B7E74',
    border: '#DDD6CE',
    accent: '#C4A882',
    dotEmpty: '#DDD6CE',
    dotFilled: '#B5C4B1',
    dotCurrent: '#8B7E74',
    progressBg: 'rgba(139, 126, 116, 0.08)',
  };

  const daoColors = {
    bg: '#111614',
    cardBg: 'rgba(247, 241, 223, 0.08)',
    text: '#EDE2BF',
    secondary: '#9CA78F',
    border: 'rgba(237, 226, 191, 0.16)',
    accent: '#C7A45B',
    jade: '#3E7A61',
    cinnabar: '#9B3D2E',
    auraGreen: 'rgba(73, 113, 89, 0.20)',
    auraGold: 'rgba(199, 164, 91, 0.12)',
  };

  // Resolve current theme
  const currentBg = isDreamMode ? dreamColors.bg : isDaoMode ? daoColors.bg : isMemoryMode ? memoryColors.bg : colors.background;
  const currentBorder = isDreamMode ? dreamColors.border : isDaoMode ? daoColors.border : isMemoryMode ? memoryColors.border : colors.border;
  const currentText = isDreamMode ? dreamColors.text : isDaoMode ? daoColors.text : isMemoryMode ? memoryColors.text : colors.primary;
  const currentSecondary = isDreamMode ? dreamColors.textSecondary : isDaoMode ? daoColors.secondary : isMemoryMode ? memoryColors.secondary : colors.secondary;
  const currentAccent = isDreamMode ? dreamColors.accent : isDaoMode ? daoColors.accent : isMemoryMode ? memoryColors.accent : colors.accent;
  const currentCardBg = isDreamMode ? dreamColors.cardBg : isDaoMode ? daoColors.cardBg : isMemoryMode ? memoryColors.cardBg : colors.cardBackground;
  const editorCardBg = isDreamMode ? 'rgba(16, 22, 40, 0.82)' : isDaoMode ? 'rgba(247,241,223,0.075)' : isMemoryMode ? '#F3EDE5' : '#FFFFFF';
  const toolbarBg = isDreamMode ? 'rgba(9, 14, 28, 0.88)' : isDaoMode ? 'rgba(17,22,20,0.76)' : isMemoryMode ? 'rgba(245,240,235,0.92)' : 'rgba(250,250,250,0.94)';
  const folderLabel = noteFolder?.name || '灵感笔记';

  useEffect(() => {
    const initNote = async () => {
      if (id) {
        const note = notes.find(n => n.id === id);
        if (note) {
          setContent(note.content);
          setAttachments(note.attachments);
          setWeekDays(note.weekDays || []);
          setRecurrenceType(note.recurrenceType || 'none');
          noteIdRef.current = note.id;
          setShouldAutoFocus(note.content === '' && note.attachments.length === 0);
        }
      } else {
        noteIdRef.current = generateId();
        setShouldAutoFocus(true);
      }
    };
    initNote();
  }, [id]);

  useEffect(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => { saveNote(); }, 1000);
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [content, attachments, weekDays, recurrenceType]);

  // 页面卸载时清理：取消定时器并保存一次
  useEffect(() => {
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, []);

  // Keyboard-aware: adjust height so TextInput stays above keyboard
  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      const kbHeight = e.endCoordinates.height;
      const available = SCREEN_HEIGHT - kbHeight - 120;
      const minH = Math.max(available, 200);
      setInputMinHeight(minH);
      // If content is shorter than available space, keep input tight; else let it grow
      setInputHeight(prev => Math.max(prev, minH));
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: false });
      }, 150);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setInputMinHeight(SCREEN_HEIGHT * 0.4);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleInputFocus = useCallback(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 200);
  }, []);

  const saveNote = useCallback(async () => {
    if (!noteIdRef.current) return;
    const existingNote = notes.find(n => n.id === noteIdRef.current);
    if (!existingNote) return;
    // 内容为空且无附件时跳过自动保存
    if (!content.trim() && attachments.length === 0) {
      return;
    }
    await updateNote({
      ...existingNote,
      content,
      attachments,
      weekDays,
      recurrenceType,
      isStarred: existingNote.isStarred,
    });
  }, [content, attachments, weekDays, recurrenceType, notes, updateNote]);

  const handleBack = useCallback(async () => {
    if (!noteIdRef.current) {
      router.back();
      return;
    }
    const existingNote = notes.find(n => n.id === noteIdRef.current);
    if (existingNote && !content.trim() && attachments.length === 0) {
      // 空笔记不保存，直接删除
      await deleteNote(noteIdRef.current);
    } else if (existingNote) {
      await updateNote({
        ...existingNote,
        content,
        attachments,
        weekDays,
        recurrenceType,
        isStarred: existingNote.isStarred,
      });
    }
    router.back();
  }, [content, attachments, weekDays, recurrenceType, notes, updateNote, deleteNote, router]);

  const handlePickImage = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const savedUri = await storage.saveImage(result.assets[0].uri, noteIdRef.current);
      setAttachments(prev => [...prev, { id: generateId(), type: 'image', uri: savedUri }]);
    }
  }, []);

  const handleRemoveAttachment = useCallback(async (attachmentId: string) => {
    const attachment = attachments.find(a => a.id === attachmentId);
    if (attachment) {
      await storage.deleteAttachment(attachment.uri);
      setAttachments(prev => prev.filter(a => a.id !== attachmentId));
    }
  }, [attachments]);

  const toggleWeekDay = useCallback((day: number) => {
    setWeekDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort()
    );
  }, []);

  const imageAttachments = attachments.filter(a => a.type === 'image');

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: currentBg }]}>
      {/* Dream mode background atmosphere */}
      {isDreamMode && (
        <>
          <View style={[styles.dreamVeil, { backgroundColor: dreamColors.veil }]} />
          <View style={[styles.dreamHorizon, { backgroundColor: dreamColors.horizon }]} />
          <View style={[styles.dreamLine, { top: 142, left: -40, backgroundColor: dreamColors.accentSoft }]} />
          <View style={[styles.dreamLine, { bottom: 172, right: -84, backgroundColor: 'rgba(255,255,255,0.06)' }]} />
          {Array.from({ length: 16 }, (_, i) => (
            <View
              key={`ds${i}`}
              style={[styles.dreamStar, {
                left: `${(i * 37 + 11) % 95}%`,
                top: `${(i * 53 + 7) % 90}%`,
                width: i < 3 ? 3 : 1.5 + (i % 3) * 1,
                height: i < 3 ? 3 : 1.5 + (i % 3) * 1,
                opacity: 0.2 + (i % 5) * 0.1,
              }]}
            />
          ))}
        </>
      )}
      {isDaoMode && (
        <>
          <View style={[styles.daoAura, { top: -90, right: -70, width: 230, height: 230, backgroundColor: daoColors.auraGreen }]} />
          <View style={[styles.daoAura, { bottom: 120, left: -90, width: 210, height: 210, backgroundColor: daoColors.auraGold }]} />
          <View style={[styles.daoVerticalLine, { left: 28 }]} />
          <View style={[styles.daoVerticalLine, { right: 32, opacity: 0.28 }]} />
        </>
      )}
      <View style={[styles.header, { borderBottomColor: currentBorder, backgroundColor: toolbarBg }]}>
        <TouchableOpacity
          onPress={handleBack}
          style={[styles.toolbarPill, isDreamMode && styles.toolbarPillDream, { backgroundColor: currentCardBg, borderColor: currentBorder }]}
          activeOpacity={0.78}
        >
          <Text style={[styles.backText, { color: currentAccent }]}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: currentText }]} numberOfLines={1}>{folderLabel}</Text>
          <Text style={[styles.headerSub, { color: currentSecondary }]} numberOfLines={1}>
            {formatEditDate(currentNote?.updatedAt || currentNote?.createdAt)} · 自动保存
          </Text>
        </View>
        <View style={styles.headerTools}>
          <TouchableOpacity
            style={[styles.toolbarPill, isDreamMode && styles.toolbarPillDream, { backgroundColor: currentCardBg, borderColor: currentBorder }]}
            onPress={handlePickImage}
            activeOpacity={0.78}
          >
            <Text style={[styles.toolbarIcon, { color: currentText }]}>相片</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.doneBtn, isDreamMode && styles.doneBtnDream, { backgroundColor: currentAccent }]}
            onPress={handleBack}
            activeOpacity={0.82}
          >
            <Text style={[styles.doneText, { color: isDreamMode || isDaoMode ? '#111614' : '#FFFFFF' }]}>完成</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Unified scrollable content area */}
      <ScrollView
        ref={scrollRef}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="none"
      >
        {imageAttachments.length > 0 && (
          <View style={styles.imageGrid}>
            {imageAttachments.map(attachment => (
              <TouchableOpacity
                key={attachment.id}
                onPress={() => setPreviewImage(attachment.uri)}
                onLongPress={() => handleRemoveAttachment(attachment.id)}
              >
                <Image source={{ uri: attachment.uri }} style={styles.attachedImage} resizeMode="cover" />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {isRegularMode && (
          <View style={styles.weekDaySection}>
            <Text style={styles.weekDayLabel}>重复规律</Text>
            <View style={styles.recurrenceRow}>
              {RECURRENCE_OPTIONS.map(opt => {
                const isActive = recurrenceType === opt.type;
                return (
                  <TouchableOpacity
                    key={opt.type}
                    style={[styles.recurrenceOption, isActive && styles.recurrenceOptionActive]}
                    onPress={() => setRecurrenceType(opt.type)}
                  >
                    <Text style={[styles.recurrenceLabel, isActive && styles.recurrenceLabelActive]}>
                      {opt.label}
                    </Text>
                    <Text style={[styles.recurrenceDesc, isActive && styles.recurrenceDescActive]}>
                      {opt.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {recurrenceType === 'weekly' && (
              <View style={styles.subPicker}>
                <Text style={styles.subPickerLabel}>选择星期</Text>
                <View style={styles.weekDayRow}>
                  {WEEK_DAYS.map(d => {
                    const isSelected = weekDays.includes(d.value);
                    return (
                      <TouchableOpacity
                        key={d.value}
                        style={[styles.weekDayChip, isSelected && styles.weekDayChipActive]}
                        onPress={() => toggleWeekDay(d.value)}
                      >
                        <Text style={[styles.weekDayChipText, isSelected && styles.weekDayChipTextActive]}>
                          周{d.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
            {recurrenceType === 'monthly' && (
              <View style={styles.subPicker}>
                <Text style={styles.subPickerLabel}>选择日期</Text>
                <View style={styles.dayGrid}>
                  {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
                    const isSelected = weekDays[0] === day;
                    return (
                      <TouchableOpacity
                        key={day}
                        style={[styles.dayChip, isSelected && styles.dayChipActive]}
                        onPress={() => setWeekDays([day])}
                      >
                        <Text style={[styles.dayChipText, isSelected && styles.dayChipTextActive]}>
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
            {recurrenceType === 'yearly' && (
              <View style={styles.subPicker}>
                <Text style={styles.subPickerLabel}>选择日期</Text>
                <View style={styles.yearlyRow}>
                  <View style={styles.yearlyCol}>
                    <Text style={styles.subPickerLabel}>月份</Text>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => {
                      const isSelected = weekDays[0] === m;
                      return (
                        <TouchableOpacity
                          key={`m${m}`}
                          style={[styles.yearlyChip, isSelected && styles.yearlyChipActive]}
                          onPress={() => setWeekDays([m, weekDays[1] || 1])}
                        >
                          <Text style={[styles.yearlyChipText, isSelected && styles.yearlyChipTextActive]}>
                            {m}月
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <View style={styles.yearlyCol}>
                    <Text style={styles.subPickerLabel}>日期</Text>
                    {Array.from({ length: 31 }, (_, i) => i + 1).map(d => {
                      const isSelected = weekDays[1] === d;
                      return (
                        <TouchableOpacity
                          key={`d${d}`}
                          style={[styles.yearlyChip, isSelected && styles.yearlyChipActive]}
                          onPress={() => setWeekDays([weekDays[0] || 1, d])}
                        >
                          <Text style={[styles.yearlyChipText, isSelected && styles.yearlyChipTextActive]}>
                            {d}日
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Memory mode: review status card */}
        {isMemoryMode && memoryReviewInfo && (
          <View style={[styles.memoryCard, { backgroundColor: memoryColors.cardBg, borderLeftColor: memoryReviewInfo.isLongTerm ? memoryColors.accent : memoryColors.secondary }]}>
            <View style={styles.memoryProgressHeader}>
              <Text style={[styles.memoryStageLabel, { color: memoryColors.text }]}>
                {memoryReviewInfo.stageLabel}
              </Text>
              <Text style={[styles.memoryReviewCount, { color: memoryColors.secondary }]}>
                第{currentNote?.reviewCount || 0}次复习
              </Text>
            </View>
            <View style={styles.memoryProgressBar}>
              {REVIEW_STAGES.slice(1).map((s, i) => {
                const filled = memoryReviewInfo.stage > i;
                const isCurrent = memoryReviewInfo.stage === i + 1;
                return (
                  <View
                    key={s.stage}
                    style={[
                      styles.memoryProgressDot,
                      { backgroundColor: memoryColors.dotEmpty },
                      filled && { backgroundColor: memoryColors.dotFilled },
                      isCurrent && { backgroundColor: memoryColors.dotCurrent },
                    ]}
                  />
                );
              })}
            </View>
            <View style={styles.memoryFooter}>
              <Text style={[styles.memoryNextReview, { color: memoryReviewInfo.isLongTerm ? memoryColors.accent : memoryColors.secondary }]}>
                {memoryReviewInfo.nextReviewText}
              </Text>
              <Text style={[styles.memoryLastReview, { color: memoryColors.secondary }]}>
                {memoryReviewInfo.lastReviewText}
              </Text>
              {memoryReviewInfo.isLongTerm && (
                <Text style={[styles.memoryStar, { color: memoryColors.accent }]}>★</Text>
              )}
            </View>
          </View>
        )}

        {isDaoMode && (
          <View style={[styles.daoHeaderCard, { borderColor: daoColors.border, backgroundColor: daoColors.cardBg }]}>
            <View>
              <Text style={[styles.daoKicker, { color: daoColors.secondary }]}>今日道痕</Text>
              <Text style={[styles.daoTitle, { color: daoColors.text }]}>
                {new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' })}
              </Text>
            </View>
            <View style={[styles.daoSeal, { borderColor: daoColors.accent }]}>
              <Text style={[styles.daoSealText, { color: daoColors.accent }]}>悟</Text>
            </View>
          </View>
        )}

        <View style={[styles.editorCard, isDreamMode && styles.editorCardDream, { backgroundColor: editorCardBg, borderColor: currentBorder }]}>
          <View style={[styles.editorAccent, isDreamMode && styles.editorAccentDream, { backgroundColor: currentAccent }]} />
          <TextInput
            ref={inputRef}
            style={[
              styles.textInput,
              { height: Math.max(inputHeight, inputMinHeight), color: currentText },
              isDreamMode && styles.textInputDream,
              isDaoMode && styles.textInputDao,
            ]}
            value={content}
            onChangeText={setContent}
            onContentSizeChange={(e) => {
              const h = e.nativeEvent.contentSize.height;
              setInputHeight(h + 100);
            }}
            placeholder={isDaoMode ? '一念落纸，皆为道痕...' : isDreamMode ? '让灵感在此浮现...' : '记录你的想法...'}
            placeholderTextColor={currentSecondary}
            multiline
            textAlignVertical="top"
            autoFocus={shouldAutoFocus}
            onFocus={handleInputFocus}
            scrollEnabled={false}
          />
        </View>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + spacing.md, borderTopColor: currentBorder, backgroundColor: currentBg }]}>
        <TouchableOpacity style={[styles.addImageBtn, { backgroundColor: currentCardBg, borderColor: currentBorder }]} onPress={handlePickImage}>
          <Text style={[styles.addImageText, { color: currentText }]}>添加图片</Text>
        </TouchableOpacity>
      </View>

      {/* Full-screen image preview */}
      <Modal visible={previewImage !== null} transparent={false} animationType="fade" onRequestClose={() => setPreviewImage(null)}>
        <StatusBar hidden />
        <View style={styles.previewContainer}>
          <TouchableOpacity style={styles.previewCloseBtn} onPress={() => setPreviewImage(null)}>
            <Text style={styles.previewCloseText}>✕</Text>
          </TouchableOpacity>
          {previewImage && (
            <Image
              source={{ uri: previewImage }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: 10,
  },
  toolbarPill: {
    minWidth: 44,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
  },
  toolbarPillDream: {
    borderRadius: 15,
    backgroundColor: 'rgba(20, 27, 47, 0.82)',
  },
  backText: { color: colors.accent, fontSize: 26, lineHeight: 28, fontWeight: '500' },
  headerCenter: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: 0 },
  headerSub: { fontSize: 11, lineHeight: 16, marginTop: 1, fontWeight: '600' },
  headerTools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolbarIcon: { fontSize: 13, fontWeight: '700' },
  doneBtn: {
    height: 42,
    borderRadius: 21,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 4,
  },
  doneBtnDream: {
    borderRadius: 15,
    shadowOpacity: 0.10,
    shadowRadius: 12,
  },
  doneText: { fontSize: 13, fontWeight: '800' },
  scrollArea: { flex: 1 },
  scrollContent: { paddingHorizontal: spacing.md, paddingTop: 14, paddingBottom: 190 },
  editorCard: {
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 14,
    overflow: 'hidden',
    shadowColor: '#9EA8B7',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.10,
    shadowRadius: 24,
    elevation: 4,
  },
  editorCardDream: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingTop: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 3,
  },
  editorAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    opacity: 0.74,
  },
  editorAccentDream: {
    width: 2,
    opacity: 0.52,
  },
  textInput: { ...typography.body, fontSize: 17, color: colors.primary, lineHeight: 29, textAlignVertical: 'top', paddingTop: spacing.sm, paddingBottom: 86 },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  attachedImage: { width: (SCREEN_WIDTH - spacing.md * 2 - spacing.sm * 2) / 3, height: (SCREEN_WIDTH - spacing.md * 2 - spacing.sm * 2) / 3, borderRadius: 18 },
  weekDaySection: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#DCE5DD',
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.68)',
  },
  weekDayLabel: { ...typography.caption, color: colors.secondary, marginBottom: spacing.sm },
  weekDayRow: { flexDirection: 'row', gap: spacing.xs },
  weekDayChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#E0EBE3' },
  weekDayChipActive: { backgroundColor: '#5B8C5A' },
  weekDayChipText: { fontSize: 13, color: '#5B8C5A', fontWeight: '500' },
  weekDayChipTextActive: { color: '#FFFFFF' },
  recurrenceRow: { gap: spacing.xs, marginBottom: spacing.sm },
  recurrenceOption: { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#F0F4F3', borderWidth: 1.5, borderColor: 'transparent' },
  recurrenceOptionActive: { backgroundColor: '#FFFFFF', borderColor: '#5B8C5A' },
  recurrenceLabel: { fontSize: 14, fontWeight: '600', color: '#2C3E2D', marginBottom: 2 },
  recurrenceLabelActive: { color: '#5B8C5A' },
  recurrenceDesc: { fontSize: 11, color: '#7A8B7B' },
  recurrenceDescActive: { color: '#5B8C5A' },
  subPicker: { marginTop: spacing.md },
  subPickerLabel: { ...typography.caption, color: '#7A8B7B', marginBottom: spacing.sm },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dayChip: { width: 38, height: 34, borderRadius: 8, backgroundColor: '#E0EBE3', alignItems: 'center', justifyContent: 'center' },
  dayChipActive: { backgroundColor: '#5B8C5A' },
  dayChipText: { fontSize: 13, color: '#5B8C5A', fontWeight: '500' },
  dayChipTextActive: { color: '#FFFFFF' },
  yearlyRow: { flexDirection: 'row', gap: spacing.lg },
  yearlyCol: { flex: 1 },
  yearlyChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#E0EBE3', marginBottom: 4, alignItems: 'center' },
  yearlyChipActive: { backgroundColor: '#5B8C5A' },
  yearlyChipText: { fontSize: 13, color: '#5B8C5A', fontWeight: '500' },
  yearlyChipTextActive: { color: '#FFFFFF' },
  bottomBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.background },
  addImageBtn: { paddingHorizontal: spacing.lg, paddingVertical: 11, backgroundColor: colors.cardBackground, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  addImageText: { ...typography.body, color: colors.primary, fontWeight: '700' },
  previewContainer: { flex: 1, backgroundColor: '#000000', justifyContent: 'center', alignItems: 'center' },
  previewCloseBtn: { position: 'absolute', top: 50, right: 20, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  previewCloseText: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
  previewImage: { width: SCREEN_WIDTH, height: '100%' },
  // Memory mode styles
  memoryCard: {
    marginTop: spacing.md,
    borderRadius: 22,
    padding: 16,
    borderLeftWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,126,116,0.14)',
    marginBottom: spacing.md,
  },
  memoryProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  memoryStageLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  memoryReviewCount: {
    fontSize: 13,
  },
  memoryProgressBar: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  memoryProgressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  memoryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(139, 126, 116, 0.15)',
  },
  memoryNextReview: {
    fontSize: 13,
  },
  memoryLastReview: {
    fontSize: 12,
    marginLeft: 'auto',
  },
  memoryStar: {
    fontSize: 14,
  },
  // Dream mode styles
  dreamVeil: {
    position: 'absolute',
    top: 88,
    left: -32,
    right: -32,
    height: 180,
    transform: [{ rotate: '-8deg' }],
    zIndex: 0,
  },
  dreamHorizon: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: 168,
    height: StyleSheet.hairlineWidth,
    opacity: 0.72,
    zIndex: 0,
  },
  dreamLine: {
    position: 'absolute',
    width: SCREEN_WIDTH * 0.9,
    height: 1,
    opacity: 0.9,
    transform: [{ rotate: '-18deg' }],
    zIndex: 0,
  },
  dreamStar: {
    position: 'absolute',
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.5)',
    zIndex: 0,
  },
  daoAura: {
    position: 'absolute',
    borderRadius: 999,
    zIndex: 0,
  },
  daoVerticalLine: {
    position: 'absolute',
    top: 88,
    bottom: 92,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(199, 164, 91, 0.34)',
    zIndex: 0,
  },
  daoHeaderCard: {
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  daoKicker: {
    ...typography.caption,
    marginBottom: 5,
  },
  daoTitle: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: '300',
  },
  daoSeal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(199, 164, 91, 0.08)',
  },
  daoSealText: {
    fontSize: 19,
    fontWeight: '500',
  },
  textInputDream: {
    fontFamily: Platform.select({ ios: 'System', android: 'sans-serif-light' }),
    fontWeight: '300',
    textShadowColor: 'rgba(200,180,240,0.15)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  textInputDao: {
    fontFamily: Platform.select({ ios: 'System', android: 'serif' }),
    fontSize: 18,
    lineHeight: 32,
    fontWeight: '300',
    paddingHorizontal: 6,
    textShadowColor: 'rgba(199, 164, 91, 0.10)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
});
