import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ChatMessage as ChatMessageType } from '../types';
import { MarkdownRenderer } from './MarkdownRenderer';

interface Props {
  message: ChatMessageType;
  isDreamMode?: boolean;
  isDaoMode?: boolean;
  isMemoryMode?: boolean;
}

export function ChatMessage({ message, isDreamMode, isDaoMode, isMemoryMode }: Props) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';
  const isThemedDark = isDreamMode || isDaoMode;

  if (isSystem) return null;

  return (
    <View style={[styles.row, isUser && styles.rowUser]}>
      <View style={[
        styles.bubble,
        isUser
          ? (isDreamMode ? styles.bubbleUserDream : isDaoMode ? styles.bubbleUserDao : isMemoryMode ? styles.bubbleUserMemory : styles.bubbleUser)
          : (isDreamMode ? styles.bubbleAssistantDream : isDaoMode ? styles.bubbleAssistantDao : isMemoryMode ? styles.bubbleAssistantMemory : styles.bubbleAssistant),
        message.isError && styles.bubbleError,
      ]}>
        {message.isStreaming && !message.content ? (
          <Text style={[styles.streamingDot, isThemedDark && styles.textDark]}>● ● ●</Text>
        ) : message.isStreaming || message.isError || isUser ? (
          <Text style={[
            styles.text,
            isUser
              ? (isThemedDark ? styles.textDark : styles.textUser)
              : (isThemedDark ? styles.textDark : isMemoryMode ? styles.textMemory : styles.textAssistant),
          ]}>
            {message.content}
            {message.isStreaming && <Text style={styles.cursor}>|</Text>}
          </Text>
        ) : (
          <MarkdownRenderer content={message.content} isDreamMode={isThemedDark} />
        )}
      </View>
      <Text style={[styles.time, isThemedDark && styles.timeDark, isMemoryMode && styles.timeMemory]}>
        {formatTime(message.timestamp)}
      </Text>
    </View>
  );
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 14,
    marginBottom: 8,
    alignItems: 'flex-start',
    maxWidth: '88%',
  },
  rowUser: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
  },
  bubbleUser: {
    backgroundColor: '#E85A4F',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  bubbleUserDream: {
    backgroundColor: 'rgba(165,140,225,0.25)',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  bubbleAssistantDream: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  bubbleUserDao: {
    backgroundColor: 'rgba(199,164,91,0.24)',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(237,226,191,0.16)',
  },
  bubbleAssistantDao: {
    backgroundColor: 'rgba(247,241,223,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(237,226,191,0.14)',
  },
  bubbleUserMemory: {
    backgroundColor: '#8B7E74',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 4,
  },
  bubbleAssistantMemory: {
    backgroundColor: '#F3EDE5',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(139,126,116,0.14)',
  },
  bubbleError: {
    borderColor: 'rgba(255,80,80,0.4)',
  },
  text: {
    fontSize: 15,
    lineHeight: 23,
  },
  textUser: {
    color: '#FFFFFF',
  },
  textAssistant: {
    color: '#1A1A1A',
  },
  textMemory: {
    color: '#4A4238',
  },
  textDark: {
    color: 'rgba(238,235,250,0.92)',
    fontFamily: 'System',
    fontWeight: '300',
    textShadowColor: 'rgba(200,180,240,0.15)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  cursor: {
    color: 'rgba(180,160,235,0.8)',
  },
  streamingDot: {
    fontSize: 14,
    letterSpacing: 4,
    color: 'rgba(180,160,220,0.5)',
  },
  time: {
    fontSize: 10,
    color: '#9B9B9B',
    marginTop: 2,
    paddingHorizontal: 4,
  },
  timeDark: {
    color: 'rgba(160,150,195,0.3)',
  },
  timeMemory: {
    color: '#9A8E84',
  },
});
