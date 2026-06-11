import React, { useState } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';

interface Props {
  onSend: (text: string) => void;
  isLoading: boolean;
  isDreamMode?: boolean;
  isDaoMode?: boolean;
  isMemoryMode?: boolean;
  placeholder?: string;
}

export function ChatInput({ onSend, isLoading, isDreamMode, isDaoMode, isMemoryMode, placeholder }: Props) {
  const [text, setText] = useState('');
  const isDark = isDreamMode || isDaoMode;

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      style={[styles.wrapper, isDreamMode && styles.wrapperDream, isDaoMode && styles.wrapperDao, isMemoryMode && styles.wrapperMemory]}
    >
      <View style={styles.row}>
        <TextInput
          style={[styles.input, isDreamMode && styles.inputDream, isDaoMode && styles.inputDao, isMemoryMode && styles.inputMemory]}
          value={text}
          onChangeText={setText}
          placeholder={placeholder || '问关于笔记的问题...'}
          placeholderTextColor={isDark ? 'rgba(180,176,200,0.40)' : isMemoryMode ? '#9A8E84' : '#9B9B9B'}
          multiline
          maxLength={2000}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          blurOnSubmit
        />
        <TouchableOpacity
          style={[
            styles.sendBtn,
            text.trim() && !isLoading && styles.sendBtnActive,
            isDreamMode && styles.sendBtnDream,
            isDaoMode && styles.sendBtnDao,
            isMemoryMode && styles.sendBtnMemory,
            text.trim() && !isLoading && isDreamMode && styles.sendBtnActiveDream,
            text.trim() && !isLoading && isDaoMode && styles.sendBtnActiveDao,
            text.trim() && !isLoading && isMemoryMode && styles.sendBtnActiveMemory,
          ]}
          onPress={handleSend}
          disabled={!text.trim() || isLoading}
          activeOpacity={0.7}
        >
          <Text style={[styles.sendText, text.trim() && !isLoading && styles.sendTextActive]}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E8E8E8',
    backgroundColor: '#FFFFFF',
    paddingBottom: 20,
  },
  wrapperDream: {
    borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  wrapperDao: {
    borderTopColor: 'rgba(237,226,191,0.14)',
    backgroundColor: 'rgba(247,241,223,0.04)',
  },
  wrapperMemory: {
    borderTopColor: '#DDD6CE',
    backgroundColor: '#F5F0EB',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#1A1A1A',
    lineHeight: 21,
    maxHeight: 100,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#F5F5F5',
    borderRadius: 20,
  },
  inputDream: {
    color: 'rgba(238,235,250,0.90)',
    backgroundColor: 'rgba(255,255,255,0.07)',
    fontFamily: 'System',
    fontWeight: '300',
  },
  inputDao: {
    color: '#EDE2BF',
    backgroundColor: 'rgba(247,241,223,0.08)',
  },
  inputMemory: {
    color: '#4A4238',
    backgroundColor: '#F3EDE5',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E8E8E8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  sendBtnActive: {
    backgroundColor: '#E85A4F',
  },
  sendBtnDream: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  sendBtnDao: {
    backgroundColor: 'rgba(247,241,223,0.10)',
  },
  sendBtnMemory: {
    backgroundColor: '#E4DCD3',
  },
  sendBtnActiveDream: {
    backgroundColor: 'rgba(165,140,225,0.4)',
  },
  sendBtnActiveDao: {
    backgroundColor: '#C7A45B',
  },
  sendBtnActiveMemory: {
    backgroundColor: '#8B7E74',
  },
  sendText: {
    fontSize: 18,
    color: '#9B9B9B',
    fontWeight: '600',
  },
  sendTextActive: {
    color: '#FFFFFF',
  },
});
