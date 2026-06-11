import React, { useCallback, useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { Paths, File } from 'expo-file-system';
import { useStore } from '../store/useStore';
import { exportAllDataAsMd } from '../services/storage';
import { colors, spacing, typography } from '../constants/theme';
import * as db from '../services/database';
import * as ai from '../services/ai';
import { Folder, Note } from '../types';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { folders, exportData, importData, loadFolders } = useStore();
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingMd, setIsExportingMd] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(new Set());
  const [exportType, setExportType] = useState<'json' | 'md'>('json');

  // AI settings
  const [hasApiKey, setHasApiKey] = useState(false);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [aiProvider, setAiProvider] = useState<ai.AIProvider>('anthropic');
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [contextMode, setContextMode] = useState<ai.ContextMode>('keyword');

  useEffect(() => {
    ai.getApiKey().then(key => setHasApiKey(!!key));
    ai.getProvider().then(p => setAiProvider(p));
    ai.getCustomEndpoint().then(url => setCustomEndpoint(url));
    ai.getCustomModel().then(m => setCustomModel(m));
    ai.getContextMode().then(m => setContextMode(m));
  }, []);

  const handleSaveApiKey = useCallback(async () => {
    const key = apiKeyInput.trim();
    if (!key) return;
    await ai.setApiKey(key);
    setHasApiKey(true);
    setShowApiKeyModal(false);
    setApiKeyInput('');
    Alert.alert('成功', 'API 密钥已保存');
  }, [apiKeyInput]);

  const handleDeleteApiKey = useCallback(async () => {
    await ai.deleteApiKey();
    setHasApiKey(false);
    Alert.alert('已删除', 'API 密钥已移除');
  }, []);

  const handleSaveCustomConfig = useCallback(async (endpoint: string, model: string) => {
    await ai.setCustomEndpoint(endpoint);
    await ai.setCustomModel(model);
    setCustomEndpoint(endpoint);
    setCustomModel(model);
  }, []);

  const handleToggleProvider = useCallback(async () => {
    const providers: ai.AIProvider[] = ['anthropic', 'openai', 'custom'];
    const idx = providers.indexOf(aiProvider);
    const next = providers[(idx + 1) % providers.length];
    await ai.setProvider(next);
    setAiProvider(next);
  }, [aiProvider]);

  const applyContextMode = useCallback(async (mode: ai.ContextMode) => {
    await ai.setContextMode(mode);
    setContextMode(mode);
  }, []);

  const handleToggleContextMode = useCallback(async () => {
    const modes: ai.ContextMode[] = ['keyword', 'semantic', 'none'];
    const idx = modes.indexOf(contextMode);
    const next = modes[(idx + 1) % modes.length];

    if (next === 'semantic') {
      const provider = await ai.getProvider();
      if (provider === 'anthropic') {
        Alert.alert(
          '不支持语义搜索',
          'Anthropic 不提供 Embeddings API，语义搜索将退回到关键词匹配模式。建议切换到 OpenAI 或兼容 OpenAI 的自定义提供商。',
          [
            { text: '仍然切换', onPress: () => applyContextMode(next) },
            { text: '取消', style: 'cancel' },
          ]
        );
        return;
      }
      applyContextMode(next);
      // Kick off batch embedding generation in background
      ai.batchGenerateEmbeddings().catch(() => {});
    } else {
      applyContextMode(next);
    }
  }, [contextMode, applyContextMode]);

  const modeLabel = (m: ai.ContextMode) => {
    switch (m) {
      case 'keyword': return '关键词匹配';
      case 'semantic': return '语义搜索';
      case 'none': return '不使用笔记';
    }
  };

  const handleExportJson = useCallback(async () => {
    setExportType('json');
    setSelectedFolderIds(new Set(folders.map(f => f.id)));
    setShowFolderPicker(true);
  }, [folders]);

  const handleExportMd = useCallback(async () => {
    setExportType('md');
    setSelectedFolderIds(new Set(folders.map(f => f.id)));
    setShowFolderPicker(true);
  }, [folders]);

  const toggleFolderSelection = useCallback((folderId: string) => {
    setSelectedFolderIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(folderId)) {
        newSet.delete(folderId);
      } else {
        newSet.add(folderId);
      }
      return newSet;
    });
  }, []);

  const confirmExport = useCallback(async () => {
    if (selectedFolderIds.size === 0) {
      Alert.alert('提示', '请至少选择一个空间');
      return;
    }
    setShowFolderPicker(false);

    try {
      if (exportType === 'json') {
        setIsExporting(true);
        const { notes } = await db.getAllFoldersAndNotes();
        const selectedFolders = folders.filter(f => selectedFolderIds.has(f.id));
        const selectedNotes = notes.filter(n => selectedFolderIds.has(n.folderId));
        const exportUri = await exportSelectedAsJson(selectedFolders, selectedNotes);
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(exportUri, {
            mimeType: 'application/json',
            dialogTitle: '导出灵感笔记数据',
          });
        } else {
          Alert.alert('导出完成', `数据已保存到:\n${exportUri}`);
        }
      } else {
        setIsExportingMd(true);
        const { notes } = await db.getAllFoldersAndNotes();
        const selectedFolders = folders.filter(f => selectedFolderIds.has(f.id));
        const selectedNotes = notes.filter(n => selectedFolderIds.has(n.folderId));
        const exportUri = await exportAllDataAsMd(selectedFolders, selectedNotes);
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(exportUri, {
            mimeType: 'text/markdown',
            dialogTitle: '导出为 Markdown',
          });
        } else {
          Alert.alert('导出完成', `文件已保存到:\n${exportUri}`);
        }
      }
    } catch (error) {
      Alert.alert('导出失败', '无法导出数据，请重试。');
      console.error('Export error:', error);
    } finally {
      setIsExporting(false);
      setIsExportingMd(false);
    }
  }, [selectedFolderIds, exportType, folders]);

  const exportSelectedAsJson = async (selectedFolders: Folder[], selectedNotes: Note[]) => {
    const exportDataObj = {
      version: '1.0',
      exportedAt: Date.now(),
      folders: selectedFolders,
      notes: selectedNotes,
    };
    const filename = `inspiration_backup_${Date.now()}.json`;
    const destFile = new File(Paths.document, filename);
    destFile.write(JSON.stringify(exportDataObj, null, 2));
    return destFile.uri;
  };

  const handleImport = useCallback(async () => {
    try {
      setIsImporting(true);
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets[0]) {
        setIsImporting(false);
        return;
      }

      const fileUri = result.assets[0].uri;
      const content = await FileSystem.readAsStringAsync(fileUri);

      const data = JSON.parse(content);
      if (!data.folders || !data.notes) {
        throw new Error('Invalid data format');
      }

      await importData(content);
      await loadFolders();

      Alert.alert(
        '导入完成',
        `导入了 ${data.folders.length} 个空间和 ${data.notes.length} 条笔记。`
      );
    } catch (error) {
      Alert.alert('导入失败', '无法导入数据，请检查文件格式。');
      console.error('Import error:', error);
    } finally {
      setIsImporting(false);
    }
  }, [importData, loadFolders]);

  const handleClearData = useCallback(() => {
    Alert.alert(
      '清除所有数据',
      '这将永久删除所有空间和笔记，此操作无法撤销。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '清除全部',
          style: 'destructive',
          onPress: async () => {
            Alert.alert('提示', '请重新安装应用来清除所有数据。');
          },
        },
      ]
    );
  }, []);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹ 返回</Text>
        </TouchableOpacity>
        <Text style={styles.title}>设置</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>数据管理</Text>

          <TouchableOpacity style={styles.row} onPress={handleExportJson} disabled={isExporting}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>📤</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>导出 JSON</Text>
                <Text style={styles.rowSubtitle}>备份所有数据，可用于导入恢复</Text>
              </View>
            </View>
            {isExporting && <ActivityIndicator color={colors.accent} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={handleExportMd} disabled={isExportingMd}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>📝</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>导出 Markdown</Text>
                <Text style={styles.rowSubtitle}>导出为 MD 格式，方便阅读和分享</Text>
              </View>
            </View>
            {isExportingMd && <ActivityIndicator color={colors.accent} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={handleImport} disabled={isImporting}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>📥</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>导入数据</Text>
                <Text style={styles.rowSubtitle}>从 JSON 备份恢复数据</Text>
              </View>
            </View>
            {isImporting && <ActivityIndicator color={colors.accent} />}
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AI 设置</Text>

          <TouchableOpacity style={styles.row} onPress={() => setShowApiKeyModal(true)}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>🔑</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>API 密钥</Text>
                <Text style={styles.rowSubtitle}>
                  {hasApiKey ? '已设置 ✓' : '设置密钥以使用 AI 对话'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          {hasApiKey && (
            <TouchableOpacity style={styles.row} onPress={handleDeleteApiKey}>
              <View style={styles.rowContent}>
                <Text style={styles.rowIcon}>🗑️</Text>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: colors.danger }]}>移除密钥</Text>
                  <Text style={styles.rowSubtitle}>清除已保存的 API 密钥</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.row} onPress={handleToggleProvider}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>🤖</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>AI 提供商</Text>
                <Text style={styles.rowSubtitle}>
                  {aiProvider === 'anthropic' ? 'Anthropic Claude' : aiProvider === 'openai' ? 'OpenAI GPT' : '自定义 (OpenAI 兼容)'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.row} onPress={handleToggleContextMode}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>🔍</Text>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>上下文模式</Text>
                <Text style={styles.rowSubtitle}>{modeLabel(contextMode)}</Text>
              </View>
            </View>
          </TouchableOpacity>

          {aiProvider === 'custom' && (
            <>
              <TouchableOpacity style={styles.row} onPress={() => setShowCustomModal(true)}>
                <View style={styles.rowContent}>
                  <Text style={styles.rowIcon}>🔗</Text>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>API 端点</Text>
                    <Text style={styles.rowSubtitle} numberOfLines={1}>
                      {customEndpoint || 'https://api.deepseek.com/v1/chat/completions'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={() => setShowCustomModal(true)}>
                <View style={styles.rowContent}>
                  <Text style={styles.rowIcon}>🧠</Text>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>模型名称</Text>
                    <Text style={styles.rowSubtitle}>
                      {customModel || 'deepseek-chat'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>危险区域</Text>

          <TouchableOpacity style={styles.row} onPress={handleClearData}>
            <View style={styles.rowContent}>
              <Text style={styles.rowIcon}>🗑️</Text>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, { color: colors.danger }]}>清除所有数据</Text>
                <Text style={styles.rowSubtitle}>删除所有空间和笔记</Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>关于</Text>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>版本</Text>
            <Text style={styles.aboutValue}>1.0.0</Text>
          </View>
          <View style={styles.aboutRow}>
            <Text style={styles.aboutLabel}>应用</Text>
            <Text style={styles.aboutValue}>灵感速记</Text>
          </View>
        </View>
      </ScrollView>

      {/* Folder Selection Modal */}
      <Modal
        visible={showFolderPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFolderPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowFolderPicker(false)}
        >
          <View style={styles.pickerContent} onStartShouldSetResponder={() => true}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                选择要导出的空间 ({selectedFolderIds.size}/{folders.length})
              </Text>
            </View>
            <FlatList
              data={folders}
              keyExtractor={item => item.id}
              style={styles.folderList}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.folderItem}
                  onPress={() => toggleFolderSelection(item.id)}
                >
                  <View style={[styles.folderColor, { backgroundColor: item.color }]} />
                  <Text style={styles.folderName}>{item.name}</Text>
                  <View style={[
                    styles.checkbox,
                    selectedFolderIds.has(item.id) && styles.checkboxSelected
                  ]}>
                    {selectedFolderIds.has(item.id) && (
                      <Text style={styles.checkmark}>✓</Text>
                    )}
                  </View>
                </TouchableOpacity>
              )}
            />
            <View style={styles.pickerButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowFolderPicker(false)}
              >
                <Text style={styles.cancelBtnText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.createBtn}
                onPress={confirmExport}
              >
                <Text style={styles.createBtnText}>导出</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* API Key Input Modal */}
      <Modal
        visible={showApiKeyModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowApiKeyModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowApiKeyModal(false)}
        >
          <View style={styles.pickerContent} onStartShouldSetResponder={() => true}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>输入 API 密钥</Text>
            </View>
            <TextInput
              style={styles.apiKeyInput}
              value={apiKeyInput}
              onChangeText={setApiKeyInput}
              placeholder="sk-ant-... 或 sk-..."
              placeholderTextColor="#9B9B9B"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.apiKeyHint}>
              密钥加密存储在设备中，不会上传到任何服务器。推荐使用 Anthropic Claude (api.anthropic.com) 或 OpenAI (api.openai.com) 的 API 密钥。
            </Text>
            <View style={styles.pickerButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => { setShowApiKeyModal(false); setApiKeyInput(''); }}
              >
                <Text style={styles.cancelBtnText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.createBtn, !apiKeyInput.trim() && { opacity: 0.5 }]}
                onPress={handleSaveApiKey}
                disabled={!apiKeyInput.trim()}
              >
                <Text style={styles.createBtnText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Custom Provider Config Modal */}
      <Modal
        visible={showCustomModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCustomModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCustomModal(false)}
        >
          <View style={styles.pickerContent} onStartShouldSetResponder={() => true}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>自定义 API 配置</Text>
            </View>
            <Text style={[styles.apiKeyHint, { marginTop: 12 }]}>
              API 端点 URL（OpenAI 兼容格式）
            </Text>
            <TextInput
              style={styles.apiKeyInput}
              value={customEndpoint}
              onChangeText={setCustomEndpoint}
              placeholder="https://api.deepseek.com/v1/chat/completions"
              placeholderTextColor="#9B9B9B"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.apiKeyHint}>
              模型名称
            </Text>
            <TextInput
              style={styles.apiKeyInput}
              value={customModel}
              onChangeText={setCustomModel}
              placeholder="deepseek-chat"
              placeholderTextColor="#9B9B9B"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.apiKeyHint}>
              支持所有兼容 OpenAI API 格式的服务，如 DeepSeek、Groq、硅基流动等。
            </Text>
            <View style={styles.pickerButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowCustomModal(false)}
              >
                <Text style={styles.cancelBtnText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.createBtn}
                onPress={() => {
                  handleSaveCustomConfig(customEndpoint, customModel);
                  setShowCustomModal(false);
                }}
              >
                <Text style={styles.createBtnText}>保存</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(20,24,31,0.08)',
    backgroundColor: '#F7F8FA',
  },
  backButton: {
    height: 40,
    minWidth: 62,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  backText: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '800',
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
    color: '#111318',
    fontWeight: '800',
  },
  placeholder: {
    width: 60,
  },
  content: {
    flex: 1,
  },
  contentInner: {
    paddingBottom: 40,
  },
  section: {
    paddingTop: 22,
    paddingHorizontal: spacing.md,
  },
  sectionTitle: {
    fontSize: 13,
    color: '#8A93A3',
    marginBottom: 10,
    marginLeft: spacing.xs,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 22,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
    shadowColor: '#A9B4C7',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.10,
    shadowRadius: 18,
    elevation: 3,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rowIcon: {
    fontSize: 22,
    marginRight: spacing.md,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111318',
  },
  rowSubtitle: {
    fontSize: 12,
    color: '#7A8495',
    marginTop: 4,
    lineHeight: 17,
  },
  aboutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: 22,
    marginBottom: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.08)',
  },
  aboutLabel: {
    ...typography.body,
    color: colors.primary,
  },
  aboutValue: {
    ...typography.body,
    color: colors.secondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  pickerContent: {
    backgroundColor: '#F7F8FA',
    borderRadius: 24,
    width: '100%',
    maxHeight: '70%',
    overflow: 'hidden',
    shadowColor: '#111318',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.20,
    shadowRadius: 30,
    elevation: 12,
  },
  pickerHeader: {
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(20,24,31,0.08)',
  },
  pickerTitle: {
    ...typography.title,
    color: colors.primary,
    textAlign: 'center',
  },
  folderList: {
    maxHeight: 300,
  },
  folderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(20,24,31,0.08)',
  },
  folderColor: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: spacing.sm,
  },
  folderName: {
    ...typography.body,
    color: colors.primary,
    flex: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  pickerButtons: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.sm,
  },
  cancelBtn: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
  },
  cancelBtnText: {
    ...typography.body,
    color: colors.secondary,
  },
  createBtn: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  createBtnText: {
    ...typography.body,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  apiKeyInput: {
    marginHorizontal: 20,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1A1A1A',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,24,31,0.10)',
  },
  apiKeyHint: {
    marginHorizontal: 20,
    marginTop: 10,
    fontSize: 12,
    color: '#9B9B9B',
    lineHeight: 18,
  },
});
