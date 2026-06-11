import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  Modal,
  FlatList,
  TextInput,
  Alert,
  Image,
  Animated,
  PanResponder,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { EmptyState, ConfirmModal, MemoryReviewCard, DreamyCanvas, RegularModeView, DaoTraceView } from '../components';
import { useStore } from '../store/useStore';
import { colors, modeThemes, spacing, typography } from '../constants/theme';
import { Note, Folder, DisplayMode } from '../types';

const SPACE_COLORS = ['#E85A4F', '#F7B731', '#4ECDC4', '#95E1D3', '#DDA0DD', '#87CEEB'];
const LAST_OPENED_FOLDER_KEY = 'last_opened_folder_id';
const SPACE_ROW_HEIGHT = 66;

const DISPLAY_MODES: { key: DisplayMode; label: string; icon: string }[] = [
  { key: 'all', label: '全部', icon: '📋' },
  { key: 'memory', label: '记忆', icon: '🧠' },
  { key: 'dream', label: '漫游', icon: '🌌' },
  { key: 'regular', label: '规律', icon: '📅' },
  { key: 'dao', label: '道痕', icon: '☯' },
];

function getTodayWeekDay(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

function stripMarkdown(content: string): string {
  return content
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>#-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getNoteTitle(content: string): string {
  const line = content.split('\n').find(l => stripMarkdown(l).length > 0);
  return line ? stripMarkdown(line).slice(0, 42) : '未命名笔记';
}

function getNotePreview(content: string): string {
  const lines = content.split('\n').map(stripMarkdown).filter(Boolean);
  if (lines.length <= 1) return lines[0] || '先把闪过的念头留下来。';
  return lines.slice(1).join(' ');
}

function getNoteTags(note: Note): string[] {
  const matches = note.content.match(/#[\p{L}\p{N}_-]+/gu) || [];
  const tags = matches.map(tag => tag.replace('#', '')).slice(0, 3);
  if (tags.length > 0) return tags;
  const fallback = [];
  if (note.attachments.some(a => a.type === 'image')) fallback.push('图片');
  if (/^#{1,6}\s|```|- \[[ xX]\]/m.test(note.content)) fallback.push('Markdown');
  if (note.isStarred) fallback.push('置顶');
  return fallback.length > 0 ? fallback.slice(0, 3) : ['笔记'];
}

function formatNoteDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
}

function isToday(timestamp: number): boolean {
  const target = new Date(timestamp);
  const today = new Date();
  return target.getFullYear() === today.getFullYear()
    && target.getMonth() === today.getMonth()
    && target.getDate() === today.getDate();
}

function getAllModePalette(mode: DisplayMode) {
  switch (mode) {
    case 'memory':
      return {
        background: '#F5F0EB',
        cardBackground: '#F3EDE5',
        topFill: 'rgba(139,126,116,0.07)',
        border: 'rgba(92,78,65,0.12)',
        text: '#4A4238',
        muted: '#8B7E74',
        softText: '#766A60',
        pillBg: 'rgba(139,126,116,0.10)',
        chipBg: 'rgba(139,126,116,0.10)',
        footerBorder: 'rgba(92,78,65,0.10)',
        shadow: '#8B7E74',
      };
    case 'dream':
      return {
        background: '#060712',
        cardBackground: 'rgba(20, 22, 42, 0.86)',
        topFill: 'rgba(255,255,255,0.04)',
        border: 'rgba(255,255,255,0.10)',
        text: 'rgba(240,245,250,0.94)',
        muted: 'rgba(198,194,222,0.58)',
        softText: 'rgba(218,214,236,0.70)',
        pillBg: 'rgba(165,140,225,0.14)',
        chipBg: 'rgba(255,255,255,0.08)',
        footerBorder: 'rgba(255,255,255,0.08)',
        shadow: '#000000',
      };
    case 'regular':
      return {
        background: '#F0F4F3',
        cardBackground: '#FFFFFF',
        topFill: '#F3F7F3',
        border: '#DCE5DD',
        text: '#2C3E2D',
        muted: '#7A8B7B',
        softText: '#5D725F',
        pillBg: '#E0EBE3',
        chipBg: '#F0F4F3',
        footerBorder: '#E5ECE6',
        shadow: '#6C8C6B',
      };
    case 'dao':
      return {
        background: '#111614',
        cardBackground: '#F7F1DF',
        topFill: 'rgba(199,164,91,0.12)',
        border: 'rgba(237,226,191,0.18)',
        text: '#24352D',
        muted: '#6D765F',
        softText: '#4F5E52',
        pillBg: 'rgba(45,110,85,0.12)',
        chipBg: 'rgba(199,164,91,0.14)',
        footerBorder: 'rgba(58,78,65,0.16)',
        shadow: '#000000',
      };
    case 'all':
    default:
      return {
        background: '#F7F8FA',
        cardBackground: 'rgba(255,255,255,0.92)',
        topFill: 'rgba(248,250,252,0.92)',
        border: 'rgba(20,24,31,0.08)',
        text: '#111318',
        muted: '#8A93A3',
        softText: '#586274',
        pillBg: '#F0F3F8',
        chipBg: 'rgba(20,24,31,0.05)',
        footerBorder: 'rgba(20,24,31,0.08)',
        shadow: '#A9B4C7',
      };
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    folders, notes, loadNotes, loadNotesForMemoryReview, loadNotesForRegularMode,
    loadFolders, createNote, createFolder, updateFolder, deleteFolder,
    markNoteReviewed, postponeNote, setFolderDisplayMode,
  } = useStore();

  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [showSpacePicker, setShowSpacePicker] = useState(false);
  const [showNewSpaceModal, setShowNewSpaceModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [newSpaceName, setNewSpaceName] = useState('');
  const [selectedColor, setSelectedColor] = useState(SPACE_COLORS[0]);
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  const [longPressedFolder, setLongPressedFolder] = useState<Folder | null>(null);
  const [showFolderMenu, setShowFolderMenu] = useState(false);
  const [selectedWeekDay, setSelectedWeekDay] = useState(getTodayWeekDay());
  const [showAllMode, setShowAllMode] = useState(false);
  const [newSpaceMode, setNewSpaceMode] = useState<DisplayMode>('all');
  const [lastOpenedFolderId, setLastOpenedFolderId] = useState<string | null>(null);
  const [hasLoadedLastOpenedFolder, setHasLoadedLastOpenedFolder] = useState(false);
  const [draggingFolderId, setDraggingFolderId] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);
  const folderDragY = useRef(new Animated.Value(0)).current;

  // Derive display mode from current folder
  const currentDisplayMode: DisplayMode = currentFolder?.displayMode || 'all';
  const theme = modeThemes[currentDisplayMode];
  const allPalette = getAllModePalette(currentDisplayMode);
  const orderedFolders = [...folders].sort((a, b) => a.order - b.order);

  // Load folders on mount
  useEffect(() => {
    loadFolders();
    AsyncStorage.getItem(LAST_OPENED_FOLDER_KEY)
      .then(id => setLastOpenedFolderId(id))
      .finally(() => setHasLoadedLastOpenedFolder(true));
  }, []);

  const loadNotesForMode = useCallback(async (folder: Folder) => {
    try {
      const mode = folder.displayMode || 'all';
      if (mode === 'memory') {
        await loadNotesForMemoryReview(folder.id);
      } else if (mode === 'regular') {
        await loadNotesForRegularMode(folder.id, selectedWeekDay);
      } else {
        await loadNotes(folder.id);
      }
    } catch (e) {
      // ignore
    }
  }, [loadNotes, loadNotesForMemoryReview, loadNotesForRegularMode, selectedWeekDay]);

  // Select first folder and load notes
  useEffect(() => {
    if (folders.length > 0 && !currentFolder && hasLoadedLastOpenedFolder) {
      const sortedFolders = [...folders].sort((a, b) => a.order - b.order);
      const firstFolder = sortedFolders.find(f => f.id === lastOpenedFolderId) || sortedFolders[0];
      setCurrentFolder(firstFolder);
      loadNotesForMode(firstFolder);
    }
  }, [folders, currentFolder, hasLoadedLastOpenedFolder, lastOpenedFolderId]);

  // Reload notes when toggle changes
  useEffect(() => {
    if (currentFolder) {
      if (showAllMode) {
        loadNotes(currentFolder.id);
      } else {
        loadNotesForMode(currentFolder);
      }
    }
  }, [showAllMode, currentFolder, loadNotes, loadNotesForMode]);

  const handleNotePress = useCallback((note: Note) => {
    if (currentDisplayMode === 'memory' && !showAllMode) {
      markNoteReviewed(note.id);
    }
    router.push(`/note/${note.id}`);
  }, [currentDisplayMode, showAllMode, markNoteReviewed, router]);

  const handleCreateNote = useCallback(async () => {
    if (!currentFolder) return;
    const note = await createNote(currentFolder.id);
    router.push(`/note/${note.id}`);
  }, [currentFolder, createNote, router]);

  const handleSpaceChange = useCallback(async (folder: Folder) => {
    setCurrentFolder(folder);
    setLastOpenedFolderId(folder.id);
    AsyncStorage.setItem(LAST_OPENED_FOLDER_KEY, folder.id).catch(() => {});
    try {
      const mode = folder.displayMode || 'all';
      if (mode === 'memory') {
        await loadNotesForMemoryReview(folder.id);
      } else if (mode === 'regular') {
        await loadNotesForRegularMode(folder.id, selectedWeekDay);
      } else {
        await loadNotes(folder.id);
      }
    } catch (e) {
      // ignore
    }
    setShowSpacePicker(false);
  }, [loadNotes, loadNotesForMemoryReview, loadNotesForRegularMode, selectedWeekDay]);

  const handleReorderFolder = useCallback(async (folder: Folder, targetIndex: number) => {
    const fromIndex = orderedFolders.findIndex(f => f.id === folder.id);
    if (fromIndex < 0 || targetIndex < 0 || targetIndex >= orderedFolders.length || fromIndex === targetIndex) return;

    const reordered = orderedFolders.filter(f => f.id !== folder.id);
    reordered.splice(targetIndex, 0, folder);

    for (let i = 0; i < reordered.length; i += 1) {
      const nextFolder = reordered[i];
      if (nextFolder.order !== i) {
        await updateFolder({ ...nextFolder, order: i });
      }
    }
    await loadFolders();

    const nextCurrent = reordered.find(f => f.id === currentFolder?.id);
    if (nextCurrent) {
      setCurrentFolder({ ...nextCurrent, order: reordered.findIndex(f => f.id === nextCurrent.id) });
    }
  }, [orderedFolders, currentFolder, updateFolder, loadFolders]);

  const createSpaceDragResponder = useCallback((folder: Folder, index: number) => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => {
      setDraggingFolderId(folder.id);
      folderDragY.setValue(0);
    },
    onPanResponderMove: (_, gesture) => {
      folderDragY.setValue(gesture.dy);
    },
    onPanResponderRelease: (_, gesture) => {
      const targetIndex = Math.max(0, Math.min(orderedFolders.length - 1, index + Math.round(gesture.dy / SPACE_ROW_HEIGHT)));
      Animated.spring(folderDragY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 140,
        friction: 18,
      }).start(() => setDraggingFolderId(null));
      handleReorderFolder(folder, targetIndex);
    },
    onPanResponderTerminate: () => {
      Animated.spring(folderDragY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 140,
        friction: 18,
      }).start(() => setDraggingFolderId(null));
    },
  }), [folderDragY, handleReorderFolder, orderedFolders.length]);

  const handleWeekDayChange = useCallback((day: number) => {
    setSelectedWeekDay(day);
    if (currentFolder) {
      loadNotesForRegularMode(currentFolder.id, day);
    }
  }, [currentFolder, loadNotesForRegularMode]);

  const handleMarkReviewed = useCallback(async (noteId: string) => {
    await markNoteReviewed(noteId);
  }, [markNoteReviewed]);

  const handlePostpone = useCallback(async (noteId: string) => {
    await postponeNote(noteId);
  }, [postponeNote]);

  const handleCreateSpace = useCallback(async () => {
    if (!newSpaceName.trim()) return;
    if (editingFolder) {
      const updatedFolder = { ...editingFolder, name: newSpaceName.trim(), color: selectedColor, displayMode: newSpaceMode };
      await updateFolder(updatedFolder);
      if (currentFolder?.id === editingFolder.id) {
        setCurrentFolder(updatedFolder);
      }
    } else {
      await createFolder(newSpaceName.trim(), selectedColor, newSpaceMode);
    }
    setNewSpaceName('');
    setSelectedColor(SPACE_COLORS[0]);
    setNewSpaceMode('all');
    setEditingFolder(null);
    setShowNewSpaceModal(false);
  }, [newSpaceName, editingFolder, selectedColor, newSpaceMode, currentFolder, createFolder, updateFolder]);

  const openNewSpaceModal = useCallback(() => {
    setNewSpaceName('');
    setSelectedColor(SPACE_COLORS[0]);
    setNewSpaceMode('all');
    setEditingFolder(null);
    setShowNewSpaceModal(true);
  }, []);

  const openEditSpaceModal = useCallback((folder: Folder) => {
    setNewSpaceName(folder.name);
    setSelectedColor(folder.color || SPACE_COLORS[0]);
    setNewSpaceMode(folder.displayMode || 'all');
    setEditingFolder(folder);
    setShowSpacePicker(false);
    setShowNewSpaceModal(true);
  }, []);

  const handleDeleteNote = useCallback((noteId: string) => {
    setDeleteNoteId(noteId);
  }, []);

  const confirmDeleteNote = useCallback(async () => {
    if (deleteNoteId) {
      await useStore.getState().deleteNote(deleteNoteId);
      setDeleteNoteId(null);
    }
  }, [deleteNoteId]);

  const renderNoteAllMode = useCallback(({ item }: { item: Note }) => {
    const imageAttachments = item.attachments.filter(a => a.type === 'image');
    const tags = getNoteTags(item);
    const preview = getNotePreview(item.content);
    const hasMarkdown = /^#{1,6}\s|```|- \[[ xX]\]|\*\*/m.test(item.content);

    return (
      <TouchableOpacity
        style={[
          styles.noteCard,
          {
            backgroundColor: allPalette.cardBackground,
            borderColor: allPalette.border,
            shadowColor: allPalette.shadow,
          },
        ]}
        onPress={() => handleNotePress(item)}
        onLongPress={() => handleDeleteNote(item.id)}
        activeOpacity={0.8}
      >
        <View style={[styles.noteCardGlass, { backgroundColor: allPalette.topFill }]} />
        <View style={styles.noteMetaRow}>
          <View style={[styles.datePill, { backgroundColor: allPalette.pillBg }]}>
            <Text style={[styles.datePillText, { color: allPalette.muted }]}>{formatNoteDate(item.createdAt)}</Text>
          </View>
          <View style={styles.noteMetaActions}>
            {hasMarkdown && <Text style={[styles.metaChip, { backgroundColor: allPalette.chipBg, color: allPalette.muted }]}>Markdown</Text>}
            {imageAttachments.length > 0 && <Text style={[styles.metaChip, { backgroundColor: allPalette.chipBg, color: allPalette.muted }]}>{imageAttachments.length} 张图片</Text>}
            {item.isStarred && <Text style={styles.starIcon}>★</Text>}
          </View>
        </View>

        {imageAttachments[0] && (
          <Image source={{ uri: imageAttachments[0].uri }} style={[styles.noteHeroImage, { backgroundColor: allPalette.pillBg }]} resizeMode="cover" />
        )}

        <Text style={[styles.noteTitle, { color: allPalette.text }]} numberOfLines={2}>{getNoteTitle(item.content)}</Text>
        <Text style={[styles.noteContent, { color: allPalette.softText }]} numberOfLines={3}>{preview}</Text>

        <View style={styles.tagRow}>
          {tags.map(tag => (
            <View key={tag} style={[styles.tagPill, { backgroundColor: allPalette.chipBg }]}>
              <Text style={[styles.tagText, { color: allPalette.muted }]}>#{tag}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.noteFooter, { borderTopColor: allPalette.footerBorder }]}>
          <Text style={[styles.noteFooterText, { color: allPalette.muted }]}>更新于 {formatNoteDate(item.updatedAt)}</Text>
          <Text style={[styles.openNoteText, { color: allPalette.text }]}>打开</Text>
        </View>
      </TouchableOpacity>
    );
  }, [allPalette, handleNotePress, handleDeleteNote]);

  // 过滤空笔记（无内容且无附件的不展示）
  const displayNotes = notes.filter(n => n.content.trim() || n.attachments.length > 0);

  // Render content based on display mode
  const renderContent = () => {
    // Compute effective mode: when toggled to "all", override the folder's display mode
    const effectiveMode = showAllMode ? 'all' : currentDisplayMode;

    switch (effectiveMode) {
      case 'dream':
        return displayNotes.length > 0
          ? <DreamyCanvas notes={displayNotes} onNotePress={handleNotePress} />
          : (
            <View style={[styles.emptyContainer, { backgroundColor: allPalette.background }]}>
              <EmptyState icon="✨" title="暂无笔记" message="点击下方按钮记录你的灵感" />
            </View>
          );
      case 'memory':
        if (!displayNotes || displayNotes.length === 0) {
          return (
            <View style={[styles.emptyContainer, { backgroundColor: theme.background }]}>
              <EmptyState icon="✅" title="今日复习已完成" message="所有笔记都已复习完毕" />
            </View>
          );
        }
        return (
          <FlatList
            key="flatlist-memory"
            data={displayNotes}
            renderItem={({ item }) => (
              <MemoryReviewCard note={item} onPress={() => handleNotePress(item)} />
            )}
            keyExtractor={item => item.id}
            contentContainerStyle={{ paddingVertical: 16, paddingBottom: 200 }}
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: theme.background }}
          />
        );
      case 'regular':
        return (
          <RegularModeView
            notes={displayNotes}
            onNotePress={handleNotePress}
            selectedDay={selectedWeekDay}
            onDayChange={handleWeekDayChange}
          />
        );
      case 'dao':
        return (
          <DaoTraceView
            notes={displayNotes}
            onNotePress={handleNotePress}
          />
        );
      case 'all':
      default:
        if (!displayNotes || displayNotes.length === 0) {
          return (
            <View style={styles.emptyContainer}>
              <EmptyState icon="✨" title="暂无笔记" message="点击下方按钮记录你的灵感" />
            </View>
          );
        }
        return (
          <FlatList
            key={`flatlist-all-modern-${showAllMode ? 'toggle' : 'default'}`}
            data={displayNotes}
            renderItem={renderNoteAllMode}
            keyExtractor={item => item.id}
            ListHeaderComponent={() => {
              const todayCount = displayNotes.filter(n => isToday(n.createdAt)).length;
              return (
                <View style={styles.allHeader}>
                  <View style={styles.statsRow}>
                    <View style={[styles.statCard, { backgroundColor: allPalette.cardBackground, borderColor: allPalette.border }]}>
                      <Text style={[styles.statValue, { color: allPalette.text }]}>{todayCount}</Text>
                      <Text style={[styles.statLabel, { color: allPalette.muted }]}>今日笔记</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: allPalette.cardBackground, borderColor: allPalette.border }]}>
                      <Text style={[styles.statValue, { color: allPalette.text }]}>{displayNotes.length}</Text>
                      <Text style={[styles.statLabel, { color: allPalette.muted }]}>全部笔记</Text>
                    </View>
                  </View>
                </View>
              );
            }}
            contentContainerStyle={[styles.notesContainer, { backgroundColor: allPalette.background }]}
            style={{ backgroundColor: allPalette.background }}
            showsVerticalScrollIndicator={false}
          />
        );
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.background }]}>
        <TouchableOpacity style={styles.spaceSelector} onPress={() => setShowSpacePicker(true)}>
          <Text style={[styles.spaceName, { color: theme.primary }]}>{currentFolder?.name || '选择空间'}</Text>
          <Text style={[styles.spaceArrow, { color: theme.secondary }]}>▼</Text>
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.cardBackground }]}
            onPress={() => router.push('/chat')}
          >
            <Text style={styles.iconBtnText}>💬</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.searchBtn, { backgroundColor: theme.cardBackground }]}
            onPress={() => router.push('/search')}
          >
            <Text style={[styles.searchText, { color: theme.secondary }]}>搜索</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconBtn, { backgroundColor: theme.cardBackground }]}
            onPress={() => router.push('/settings')}
          >
            <Text style={styles.iconBtnText}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Mode Toggle */}
      <View style={[styles.modeToggleBar, { borderBottomColor: theme.border, backgroundColor: theme.background }]}>
        <Text style={[styles.modeLabel, { color: theme.secondary }]}>
          {currentDisplayMode === 'memory' ? '🧠 记忆模式' :
           currentDisplayMode === 'dream' ? '🌌 漫游模式' :
           currentDisplayMode === 'regular' ? '📅 规律模式' :
           currentDisplayMode === 'dao' ? '☯ 道痕模式' : '📋 全部笔记'}
        </Text>
        <TouchableOpacity
          style={[styles.modeToggleBtn, { backgroundColor: theme.tabActiveBg }]}
          onPress={() => setShowAllMode(!showAllMode)}
        >
          <Text style={[styles.modeToggleText, { color: theme.tabActiveText }]}>
            {showAllMode ? '切换为当前模式' : '查看全部笔记'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {renderContent()}

      {/* Floating Add Button */}
      <TouchableOpacity
        style={[styles.fab, { bottom: insets.bottom + 46, backgroundColor: colors.accent, shadowColor: colors.accent }]}
        onPress={handleCreateNote}
        activeOpacity={0.86}
      >
        <Text style={styles.fabIcon}>+</Text>
        <Text style={styles.fabText}>记录</Text>
      </TouchableOpacity>

      {/* Space Picker Modal */}
      <Modal visible={showSpacePicker} transparent animationType="fade" onRequestClose={() => setShowSpacePicker(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowSpacePicker(false)}>
          <View style={styles.pickerContent} onStartShouldSetResponder={() => true}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>选择空间</Text>
              <TouchableOpacity onPress={openNewSpaceModal}>
                <Text style={styles.newSpaceBtn}>+ 新建</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={orderedFolders}
              keyExtractor={item => item.id}
              renderItem={({ item, index }) => {
                const dragResponder = createSpaceDragResponder(item, index);
                const isDragging = item.id === draggingFolderId;
                return (
                  <Animated.View
                    style={[
                      styles.spaceItem,
                      item.id === currentFolder?.id && styles.spaceItemActive,
                      isDragging && styles.spaceItemDragging,
                      isDragging && { transform: [{ translateY: folderDragY }] },
                    ]}
                  >
                    <TouchableOpacity
                      style={styles.spaceItemMain}
                      onPress={() => handleSpaceChange(item)}
                      onLongPress={() => { setLongPressedFolder(item); setShowFolderMenu(true); }}
                      activeOpacity={0.78}
                    >
                      <View style={[styles.spaceColor, { backgroundColor: item.color }]} />
                      <View style={styles.spaceTextWrap}>
                        <Text style={styles.spaceItemName}>{item.name}</Text>
                        <Text style={styles.spaceItemMode}>
                          {DISPLAY_MODES.find(m => m.key === (item.displayMode || 'all'))?.label || '全部'}
                        </Text>
                      </View>
                      {item.id === currentFolder?.id && <Text style={styles.checkmark}>✓</Text>}
                    </TouchableOpacity>
                    <Animated.View
                      style={styles.dragHandle}
                      {...dragResponder.panHandlers}
                    >
                      <Text style={styles.dragHandleText}>≡</Text>
                    </Animated.View>
                  </Animated.View>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* New/Edit Space Modal */}
      <Modal visible={showNewSpaceModal} transparent animationType="fade" onRequestClose={() => setShowNewSpaceModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowNewSpaceModal(false)}>
          <View style={styles.newSpaceContent} onStartShouldSetResponder={() => true}>
            <Text style={styles.newSpaceTitle}>{editingFolder ? '编辑空间' : '新建空间'}</Text>
            <View style={styles.inputRow}>
              <TextInput
                ref={inputRef}
                style={styles.spaceInput}
                value={newSpaceName}
                onChangeText={setNewSpaceName}
                placeholder="空间名称"
                placeholderTextColor="#6B6B6B"
                autoFocus
              />
            </View>
            <View style={styles.colorRow}>
              {SPACE_COLORS.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[styles.colorOption, { backgroundColor: c }, selectedColor === c && styles.colorOptionSelected]}
                  onPress={() => setSelectedColor(c)}
                />
              ))}
            </View>
            <Text style={styles.modeSelectorLabel}>展示模式</Text>
            <View style={styles.modeSelectorRow}>
              {DISPLAY_MODES.map(m => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.modeOption, newSpaceMode === m.key && styles.modeOptionSelected]}
                  onPress={() => setNewSpaceMode(m.key)}
                >
                  <Text style={styles.modeOptionIcon}>{m.icon}</Text>
                  <Text style={[styles.modeOptionLabel, newSpaceMode === m.key && styles.modeOptionLabelSelected]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowNewSpaceModal(false)}>
                <Text style={styles.cancelBtnText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createBtn} onPress={handleCreateSpace}>
                <Text style={styles.createBtnText}>{editingFolder ? '保存' : '创建'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        visible={deleteNoteId !== null}
        title="删除笔记"
        message="确定要删除这条笔记吗？"
        confirmText="删除"
        cancelText="取消"
        destructive
        onConfirm={confirmDeleteNote}
        onCancel={() => setDeleteNoteId(null)}
      />

      {/* Folder Long Press Menu Modal */}
      <Modal visible={showFolderMenu} transparent animationType="fade" onRequestClose={() => setShowFolderMenu(false)}>
        <TouchableOpacity style={styles.menuOverlay} activeOpacity={1} onPress={() => setShowFolderMenu(false)}>
          <View style={styles.menuContent} onStartShouldSetResponder={() => true}>
            <Text style={styles.menuTitle}>{longPressedFolder?.name}</Text>
            <TouchableOpacity style={styles.menuItem} onPress={() => {
              setShowFolderMenu(false);
              if (longPressedFolder) openEditSpaceModal(longPressedFolder);
            }}>
              <Text style={styles.menuItemText}>编辑</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.menuItem, styles.menuItemDanger]} onPress={() => {
              setShowFolderMenu(false);
              Alert.alert('删除空间', `确定要删除「${longPressedFolder?.name}」吗？该空间下的所有笔记也会被删除。`, [
                { text: '取消', style: 'cancel' },
                { text: '删除', style: 'destructive', onPress: async () => {
                  if (longPressedFolder) {
                    await deleteFolder(longPressedFolder.id);
                    if (currentFolder?.id === longPressedFolder.id) {
                      const remaining = orderedFolders.filter(f => f.id !== longPressedFolder.id);
                      if (remaining.length > 0) handleSpaceChange(remaining[0]);
                      else {
                        setCurrentFolder(null);
                        setLastOpenedFolderId(null);
                        AsyncStorage.removeItem(LAST_OPENED_FOLDER_KEY).catch(() => {});
                      }
                    }
                  }
                }},
              ]);
            }}>
              <Text style={[styles.menuItemText, styles.menuItemTextDanger]}>删除</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  spaceSelector: { flexDirection: 'row', alignItems: 'center' },
  spaceName: { ...typography.title, fontSize: 20, fontWeight: '700' },
  spaceArrow: { fontSize: 10, marginLeft: spacing.xs, opacity: 0.55 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  iconBtn: {
    width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  iconBtnText: { fontSize: 16 },
  searchBtn: {
    paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  searchText: { ...typography.body, fontSize: 14, fontWeight: '600' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notesContainer: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 180, backgroundColor: '#F7F8FA' },
  allHeader: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  allHeaderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  allEyebrow: {
    fontSize: 13,
    lineHeight: 18,
    color: '#8A93A3',
    fontWeight: '600',
  },
  allTitle: {
    fontSize: 42,
    lineHeight: 48,
    color: '#111318',
    fontWeight: '800',
    letterSpacing: 0,
  },
  allSubtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: '#687183',
    maxWidth: 310,
    marginBottom: 18,
  },
  aiPanelBtn: {
    width: 72,
    height: 72,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A9B4C7',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 5,
  },
  aiPanelTitle: {
    fontSize: 21,
    color: '#111318',
    fontWeight: '800',
  },
  aiPanelSub: {
    fontSize: 12,
    color: '#7A8495',
    marginTop: 1,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  statCard: {
    flex: 1,
    minHeight: 72,
    borderRadius: 22,
    padding: 14,
    backgroundColor: 'rgba(255,255,255,0.82)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  statValue: {
    fontSize: 24,
    lineHeight: 29,
    color: '#111318',
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    color: '#7A8495',
    marginTop: 5,
    fontWeight: '600',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.70)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  quickChipText: {
    fontSize: 13,
    color: '#313846',
    fontWeight: '600',
  },
  noteCard: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 28,
    padding: 18,
    marginBottom: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
    shadowColor: '#A9B4C7',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 6,
  },
  noteCardGlass: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 78,
    backgroundColor: 'rgba(248,250,252,0.92)',
  },
  noteMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  datePill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F0F3F8',
  },
  datePillText: {
    fontSize: 12,
    color: '#687183',
    fontWeight: '700',
  },
  noteMetaActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    justifyContent: 'flex-end',
  },
  metaChip: {
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(20,24,31,0.05)',
    color: '#687183',
    fontSize: 11,
    fontWeight: '700',
  },
  noteHeroImage: {
    width: '100%',
    height: 156,
    borderRadius: 22,
    marginBottom: 16,
    backgroundColor: '#E9EDF4',
  },
  noteTitle: {
    fontSize: 21,
    lineHeight: 28,
    color: '#111318',
    fontWeight: '800',
    letterSpacing: 0,
    marginBottom: 7,
  },
  noteContent: { ...typography.body, color: '#586274', lineHeight: 23, fontSize: 15 },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  tagPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F4F6FA',
  },
  tagText: {
    fontSize: 12,
    color: '#586274',
    fontWeight: '700',
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(20,24,31,0.08)',
    gap: spacing.xs,
  },
  starIcon: { fontSize: 14, color: '#D6A832' },
  noteFooterText: { ...typography.caption, color: '#8A93A3', fontWeight: '600' },
  openNoteText: { ...typography.caption, color: '#111318', marginLeft: 'auto', fontWeight: '800' },
  memoryIntro: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 14,
    padding: 20,
    minHeight: 148,
    borderRadius: 28,
    backgroundColor: '#EFE8DF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(92,78,65,0.12)',
    overflow: 'hidden',
  },
  memoryOrbit: {
    position: 'absolute',
    right: -26,
    top: -18,
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 1,
    borderColor: 'rgba(139,126,116,0.22)',
  },
  memoryOrbitDot: {
    position: 'absolute',
    left: 26,
    top: 22,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#A9B8A2',
  },
  memoryOrbitDotSmall: {
    left: 92,
    top: 84,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#C4A882',
  },
  memoryIntroKicker: {
    fontSize: 12,
    color: '#8B7E74',
    fontWeight: '700',
    marginBottom: 4,
  },
  memoryIntroTitle: {
    fontSize: 34,
    lineHeight: 40,
    color: '#4A4238',
    fontWeight: '800',
  },
  memoryIntroSub: {
    marginTop: 8,
    maxWidth: 250,
    fontSize: 14,
    lineHeight: 22,
    color: '#766A60',
  },
  fab: {
    position: 'absolute',
    alignSelf: 'center',
    minWidth: 150,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#111318',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 24,
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.30,
    shadowRadius: 24,
    elevation: 12,
  },
  fabIcon: { fontSize: 28, color: '#FFFFFF', fontWeight: '300', marginTop: -2 },
  fabText: { fontSize: 17, color: '#FFFFFF', fontWeight: '800', letterSpacing: 0 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-start', paddingTop: 120 },
  pickerContent: {
    backgroundColor: '#FAFAFA',
    marginHorizontal: spacing.md,
    borderRadius: 24,
    maxHeight: 450,
    overflow: 'hidden',
    shadowColor: '#10131A',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 12,
  },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8E8E8' },
  pickerTitle: { ...typography.title, color: '#1A1A1A' },
  newSpaceBtn: { color: '#E85A4F', fontSize: 16, fontWeight: '500' },
  spaceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SPACE_ROW_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#EBEDF1',
    paddingLeft: spacing.md,
    paddingRight: 12,
    backgroundColor: '#FAFAFA',
  },
  spaceItemActive: { backgroundColor: '#FFFFFF' },
  spaceItemDragging: {
    zIndex: 20,
    elevation: 10,
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    backgroundColor: '#FFFFFF',
  },
  spaceItemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
  },
  spaceColor: { width: 12, height: 12, borderRadius: 6, marginRight: spacing.sm },
  spaceTextWrap: { flex: 1 },
  spaceItemName: { ...typography.body, color: '#1A1A1A', fontWeight: '700' },
  spaceItemMode: { fontSize: 11, color: '#8A93A3', marginTop: 3, fontWeight: '600' },
  checkmark: { color: '#E85A4F', fontSize: 18, fontWeight: '600' },
  dragHandle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F2F4F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.06)',
  },
  dragHandleText: {
    color: '#8A93A3',
    fontSize: 25,
    lineHeight: 27,
    fontWeight: '700',
    marginTop: -2,
  },
  newSpaceContent: { backgroundColor: '#FAFAFA', marginHorizontal: spacing.lg, borderRadius: 20, padding: spacing.lg },
  newSpaceTitle: { ...typography.title, fontSize: 20, textAlign: 'center', marginBottom: spacing.lg },
  inputRow: { marginBottom: spacing.md },
  spaceInput: { ...typography.body, color: '#1A1A1A', backgroundColor: '#FFFFFF', padding: spacing.md, borderRadius: 12, fontSize: 16 },
  colorRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: spacing.lg },
  colorOption: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  colorOptionSelected: { borderColor: '#1A1A1A' },
  modalButtons: { flexDirection: 'row', gap: spacing.sm },
  cancelBtn: { flex: 1, padding: spacing.md, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center' },
  cancelBtnText: { ...typography.body, color: '#6B6B6B' },
  createBtn: { flex: 1, padding: spacing.md, borderRadius: 12, backgroundColor: '#E85A4F', alignItems: 'center' },
  createBtnText: { ...typography.body, color: '#FFFFFF', fontWeight: '600' },
  menuOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  menuContent: { backgroundColor: '#FAFAFA', borderRadius: 16, padding: spacing.md, width: '65%', minWidth: 200 },
  menuTitle: { ...typography.body, color: '#6B6B6B', textAlign: 'center', marginBottom: spacing.sm, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: '#E8E8E8' },
  menuItem: { paddingVertical: spacing.sm + 2, alignItems: 'center' },
  menuItemText: { ...typography.body, color: '#E85A4F', fontSize: 15 },
  menuItemDanger: { borderTopWidth: 1, borderTopColor: '#E8E8E8' },
  menuItemTextDanger: { color: '#E85A4F' },
  modeToggleBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modeLabel: { ...typography.caption, fontSize: 13 },
  modeToggleBtn: { paddingHorizontal: 15, paddingVertical: 8, borderRadius: 18 },
  modeToggleText: { fontSize: 13, fontWeight: '700' },
  modeSelectorLabel: { ...typography.body, color: '#6B6B6B', marginBottom: spacing.sm },
  modeSelectorRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  modeOption: {
    flex: 1, alignItems: 'center', paddingVertical: spacing.sm,
    borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: 'transparent',
  },
  modeOptionSelected: { borderColor: '#E85A4F', backgroundColor: '#FFF5F5' },
  modeOptionIcon: { fontSize: 18, marginBottom: 2 },
  modeOptionLabel: { fontSize: 12, color: '#6B6B6B' },
  modeOptionLabelSelected: { color: '#E85A4F', fontWeight: '600' },
});
