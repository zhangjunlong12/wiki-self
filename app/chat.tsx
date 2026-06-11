import React, { useRef, useEffect } from 'react';
import { View, FlatList, TouchableOpacity, Text, StyleSheet, StatusBar } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../store/useStore';
import { ChatMessage } from '../components/ChatMessage';
import { ChatInput } from '../components/ChatInput';
import { EmptyState } from '../components/EmptyState';

export default function ChatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatRef = useRef<FlatList>(null);

  const chatMessages = useStore(s => s.chatMessages);
  const chatIsLoading = useStore(s => s.chatIsLoading);
  const chatError = useStore(s => s.chatError);
  const sendChatMessage = useStore(s => s.sendChatMessage);
  const clearChat = useStore(s => s.clearChat);
  const folders = useStore(s => s.folders);
  const currentFolderId = useStore(s => s.currentFolderId);

  const currentFolder = folders.find(f => f.id === currentFolderId) || folders[0];
  const isDreamMode = currentFolder?.displayMode === 'dream';
  const isMemoryMode = currentFolder?.displayMode === 'memory';
  const isDaoMode = currentFolder?.displayMode === 'dao';

  const bg = isDreamMode ? '#0d0b1e' : isDaoMode ? '#111614' : isMemoryMode ? '#F5F0EB' : '#F7F8FA';
  const headerBorder = isDreamMode ? 'rgba(255,255,255,0.08)' : isDaoMode ? 'rgba(237,226,191,0.16)' : isMemoryMode ? '#DDD6CE' : '#E8E8E8';
  const headerBg = isDreamMode ? 'rgba(13,11,30,0.80)' : isDaoMode ? 'rgba(17,22,20,0.82)' : isMemoryMode ? 'rgba(245,240,235,0.94)' : 'rgba(247,248,250,0.96)';
  const pillBg = isDreamMode || isDaoMode ? 'rgba(255,255,255,0.07)' : isMemoryMode ? '#F3EDE5' : '#FFFFFF';
  const accent = isDreamMode ? 'rgba(180,155,235,0.6)' : isDaoMode ? '#C7A45B' : isMemoryMode ? '#8B7E74' : '#E85A4F';
  const titleColor = isDreamMode ? 'rgba(238,235,250,0.9)' : isDaoMode ? '#EDE2BF' : isMemoryMode ? '#4A4238' : '#1A1A1A';
  const secondaryText = isDreamMode ? 'rgba(200,195,220,0.5)' : isDaoMode ? '#9CA78F' : isMemoryMode ? '#8B7E74' : '#6B6B6B';

  useEffect(() => {
    if (chatMessages.length > 0) {
      setTimeout(() => flatRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [chatMessages.length]);

  const visibleMessages = chatMessages.filter(m => m.role !== 'system');

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>
      <StatusBar barStyle={isDreamMode || isDaoMode ? 'light-content' : 'dark-content'} />

      {/* Dream mode background */}
      {isDreamMode && (
        <>
          <View style={[styles.fog, { top: -60, left: -40, width: 240, height: 240, backgroundColor: 'rgba(130,85,200,0.12)' }]} />
          <View style={[styles.fog, { bottom: -80, right: -50, width: 260, height: 260, backgroundColor: 'rgba(80,120,200,0.08)' }]} />
        </>
      )}
      {isDaoMode && (
        <>
          <View style={[styles.fog, { top: -70, right: -60, width: 230, height: 230, backgroundColor: 'rgba(73,113,89,0.18)' }]} />
          <View style={[styles.fog, { bottom: -80, left: -70, width: 220, height: 220, backgroundColor: 'rgba(199,164,91,0.10)' }]} />
        </>
      )}

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: headerBorder, backgroundColor: headerBg }]}>
        <TouchableOpacity onPress={() => router.back()} style={[styles.headerPill, { backgroundColor: pillBg, borderColor: headerBorder }]}>
          <Text style={[styles.headerBack, { color: accent }]}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: titleColor }]}>AI 对话</Text>
          <Text style={[styles.headerSub, { color: secondaryText }]} numberOfLines={1}>{currentFolder?.name || '全部空间'}</Text>
        </View>
        <TouchableOpacity onPress={clearChat} style={[styles.clearBtn, { backgroundColor: pillBg, borderColor: headerBorder }]}>
          <Text style={[styles.clearText, { color: secondaryText }]}>清空</Text>
        </TouchableOpacity>
      </View>

      {/* Messages */}
      {visibleMessages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="💬"
            title="AI 对话"
            message={isDreamMode ? '基于你的笔记内容，向我提问吧' : isDaoMode ? '以你的道痕为引，向我问道' : '问我关于你笔记的任何问题'}
          />
          {chatError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{chatError}</Text>
            </View>
          )}
        </View>
      ) : (
        <FlatList
          ref={flatRef}
          data={visibleMessages}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <ChatMessage message={item} isDreamMode={isDreamMode} isDaoMode={isDaoMode} isMemoryMode={isMemoryMode} />
          )}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() => flatRef.current?.scrollToEnd({ animated: false })}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Input */}
      <ChatInput
        onSend={sendChatMessage}
        isLoading={chatIsLoading}
        isDreamMode={isDreamMode}
        isDaoMode={isDaoMode}
        isMemoryMode={isMemoryMode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fog: {
    position: 'absolute',
    borderRadius: 999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerPill: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBack: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '500',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
  },
  headerSub: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    marginTop: 1,
  },
  clearBtn: {
    height: 42,
    minWidth: 58,
    borderRadius: 21,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyWrap: {
    flex: 1,
  },
  errorBanner: {
    marginHorizontal: 20,
    padding: 12,
    backgroundColor: 'rgba(255,80,80,0.1)',
    borderRadius: 10,
    marginTop: -40,
  },
  errorText: {
    fontSize: 13,
    color: '#E85A4F',
    textAlign: 'center',
  },
  listContent: {
    paddingVertical: 14,
    paddingBottom: 24,
  },
});
