import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { colors, spacing, typography } from '../constants/theme';
import { Note } from '../types';

export default function SearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { folders, notes, search } = useStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Note[]>([]);

  useEffect(() => {
    if (query.trim()) {
      const filtered = notes.filter(note =>
        note.content.toLowerCase().includes(query.toLowerCase())
      );
      setResults(filtered);
    } else {
      setResults([]);
    }
  }, [query, notes]);

  const handleNotePress = useCallback((note: Note) => {
    router.push(`/note/${note.id}`);
  }, [router]);

  const getFolderName = useCallback((folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    return folder?.name || '';
  }, [folders]);

  const renderNote = useCallback(({ item }: { item: Note }) => {
    const imageAttachments = item.attachments.filter(a => a.type === 'image');

    return (
      <TouchableOpacity
        style={styles.noteCard}
        onPress={() => handleNotePress(item)}
        activeOpacity={0.8}
      >
        {imageAttachments.length > 0 && (
          <View style={styles.imageContainer}>
            {imageAttachments.slice(0, 2).map((att, idx) => (
              <Image key={att.id} source={{ uri: att.uri }} style={styles.thumbnail} resizeMode="cover" />
            ))}
          </View>
        )}
        {item.content.length > 0 && (
          <Text style={styles.noteContent} numberOfLines={3}>
            {item.content}
          </Text>
        )}
        <View style={styles.noteFooter}>
          <Text style={styles.folderTag}>{getFolderName(item.folderId)}</Text>
          <Text style={styles.noteTime}>
            {new Date(item.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }, [handleNotePress, getFolderName]);

  return (
    <View style={styles.container}>
      {/* Search Header */}
      <View style={[styles.searchHeader, { paddingTop: insets.top }]}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.pageTitle}>搜索</Text>
            <Text style={styles.pageSub}>从所有空间里找到笔记</Text>
          </View>
          <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>完成</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.searchInputWrapper}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="搜索笔记内容..."
            placeholderTextColor={colors.secondary}
            autoFocus
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Text style={styles.clearBtn}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Results */}
      {query.trim() === '' ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>输入关键词搜索笔记</Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>😕</Text>
          <Text style={styles.emptyText}>未找到相关笔记</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={item => item.id}
          renderItem={renderNote}
          ListHeaderComponent={() => (
            <Text style={styles.resultCount}>找到 {results.length} 条相关笔记</Text>
          )}
          contentContainerStyle={styles.resultsContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  searchHeader: {
    paddingHorizontal: spacing.md,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(20,24,31,0.08)',
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  pageTitle: {
    fontSize: 30,
    lineHeight: 36,
    color: '#111318',
    fontWeight: '800',
  },
  pageSub: {
    fontSize: 13,
    color: '#8A93A3',
    marginTop: 2,
    fontWeight: '600',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: spacing.md,
    height: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
    shadowColor: '#A9B4C7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 3,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: spacing.xs,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    fontSize: 15,
    color: colors.primary,
    padding: 0,
  },
  clearBtn: {
    fontSize: 14,
    color: colors.secondary,
    padding: spacing.xs,
  },
  cancelBtn: {
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  cancelText: {
    fontSize: 14,
    color: colors.accent,
    fontWeight: '800',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  emptyText: {
    ...typography.body,
    color: colors.secondary,
    textAlign: 'center',
  },
  resultsContainer: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  resultCount: {
    fontSize: 13,
    color: '#8A93A3',
    fontWeight: '700',
    marginBottom: 10,
    marginLeft: 2,
  },
  noteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: spacing.md,
    marginBottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
    shadowColor: '#A9B4C7',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 4,
  },
  imageContainer: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  thumbnail: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: colors.border,
    marginRight: spacing.xs,
  },
  noteContent: {
    ...typography.body,
    color: colors.primary,
    lineHeight: 22,
  },
  noteFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  folderTag: {
    ...typography.caption,
    color: colors.accent,
    backgroundColor: colors.accent + '15',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 8,
  },
  noteTime: {
    ...typography.caption,
    color: colors.secondary,
  },
});
