import { create } from 'zustand';
import { generateId } from '../utils/uuid';
import { Folder, Note, Attachment, DisplayMode, ChatMessage } from '../types';
import * as db from '../services/database';
import * as storage from '../services/storage';
import * as ai from '../services/ai';
import { getNextReviewTime } from '../utils/spacedRepetition';

interface AppState {
  folders: Folder[];
  notes: Note[];
  currentFolderId: string | null;
  currentNote: Note | null;
  isLoading: boolean;
  searchQuery: string;
  searchResults: Note[];

  // Chat
  chatMessages: ChatMessage[];
  chatIsLoading: boolean;
  chatError: string | null;

  // Actions
  loadFolders: () => Promise<void>;
  loadNotes: (folderId: string) => Promise<void>;
  loadNotesForMemoryReview: (folderId: string) => Promise<void>;
  loadNotesForRegularMode: (folderId: string, weekDay: number) => Promise<void>;
  setFolderDisplayMode: (folderId: string, mode: DisplayMode) => Promise<void>;
  createFolder: (name: string, color?: string, displayMode?: DisplayMode) => Promise<Folder>;
  updateFolder: (folder: Folder) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
  createNote: (folderId: string) => Promise<Note>;
  updateNote: (note: Note) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  toggleStar: (noteId: string) => Promise<void>;
  setCurrentNote: (note: Note | null) => void;
  setCurrentFolderId: (id: string | null) => void;
  search: (query: string) => Promise<void>;
  addAttachment: (noteId: string, attachment: Attachment) => Promise<void>;
  removeAttachment: (noteId: string, attachmentId: string) => Promise<void>;
  exportData: () => Promise<string>;
  importData: (jsonString: string) => Promise<void>;
  getNoteCount: (folderId: string) => number;
  markNoteReviewed: (noteId: string) => Promise<void>;
  postponeNote: (noteId: string) => Promise<void>;
  getCurrentDisplayMode: () => DisplayMode;

  // Chat actions
  sendChatMessage: (content: string) => Promise<void>;
  clearChat: () => void;
  retryLastMessage: () => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
  folders: [],
  notes: [],
  currentFolderId: null,
  currentNote: null,
  isLoading: false,
  searchQuery: '',
  searchResults: [],

  chatMessages: [],
  chatIsLoading: false,
  chatError: null,

  getCurrentDisplayMode: () => {
    const { folders, currentFolderId } = get();
    const folder = folders.find(f => f.id === currentFolderId);
    return folder?.displayMode || 'all';
  },

  setFolderDisplayMode: async (folderId: string, mode: DisplayMode) => {
    const folder = get().folders.find(f => f.id === folderId);
    if (folder) {
      const updated = { ...folder, displayMode: mode, updatedAt: Date.now() };
      await db.updateFolder(updated);
      set(state => ({
        folders: state.folders.map(f => f.id === folderId ? updated : f),
      }));
    }
  },

  loadFolders: async () => {
    let folders = await db.getFolders();
    if (folders.length === 0) {
      const now = Date.now();
      const defaultSpace: Folder = {
        id: generateId(),
        name: '我的灵感',
        color: '#007AFF',
        displayMode: 'all',
        createdAt: now,
        updatedAt: now,
        order: 0,
      };
      await db.createFolder(defaultSpace);
      folders = [defaultSpace];
    }
    set({ folders });
  },

  loadNotes: async (folderId: string) => {
    const notes = await db.getNotesByFolder(folderId);
    set({ notes, currentFolderId: folderId });
  },

  loadNotesForMemoryReview: async (folderId: string) => {
    try {
      const notes = await db.getNotesDueForReview(folderId);
      set({ notes, currentFolderId: folderId });
    } catch (error) {
      console.error('loadNotesForMemoryReview error:', error);
      set({ notes: [], currentFolderId: folderId });
    }
  },

  loadNotesForRegularMode: async (folderId: string, weekDay: number) => {
    try {
      const allNotes = await db.getNotesByFolder(folderId);
      const today = new Date();
      const dayOfMonth = today.getDate();
      const month = today.getMonth() + 1;
      const filtered = allNotes.filter(n => {
        const rt = n.recurrenceType || 'none';
        switch (rt) {
          case 'daily':
            return true;
          case 'weekdays':
            return weekDay >= 1 && weekDay <= 5;
          case 'weekly':
            return (n.weekDays || []).includes(weekDay);
          case 'monthly':
            return (n.weekDays || [])[0] === dayOfMonth;
          case 'yearly': {
            const wd = n.weekDays || [];
            return wd[0] === month && wd[1] === dayOfMonth;
          }
          case 'none':
          default:
            if (n.weekDays && n.weekDays.length > 0) {
              return n.weekDays.includes(weekDay);
            }
            return false;
        }
      });
      set({ notes: filtered, currentFolderId: folderId });
    } catch (error) {
      console.error('loadNotesForRegularMode error:', error);
      set({ notes: [], currentFolderId: folderId });
    }
  },

  createFolder: async (name: string, color: string = '#007AFF', displayMode: DisplayMode = 'all') => {
    try {
      const now = Date.now();
      const folder: Folder = {
        id: generateId(),
        name,
        color,
        displayMode,
        createdAt: now,
        updatedAt: now,
        order: get().folders.length,
      };
      await db.createFolder(folder);
      set(state => ({ folders: [...state.folders, folder] }));
      return folder;
    } catch (error) {
      console.error('createFolder error:', error);
      throw error;
    }
  },

  updateFolder: async (folder: Folder) => {
    const updated = { ...folder, updatedAt: Date.now() };
    await db.updateFolder(updated);
    set(state => ({
      folders: state.folders.map(f => (f.id === folder.id ? updated : f)),
    }));
  },

  deleteFolder: async (id: string) => {
    const notes = get().notes.filter(n => n.folderId === id);
    for (const note of notes) {
      await storage.deleteAttachmentsForNote(note.id);
    }
    await db.deleteFolder(id);
    set(state => ({
      folders: state.folders.filter(f => f.id !== id),
      notes: state.notes.filter(n => n.folderId !== id),
    }));
  },

  createNote: async (folderId: string) => {
    let targetFolderId = folderId;
    const folders = get().folders;
    if (!folders.find(f => f.id === folderId)) {
      if (folderId === 'default') {
        const defaultFolder = await get().createFolder('My Notes', '#007AFF');
        targetFolderId = defaultFolder.id;
      } else {
        throw new Error(`Folder ${folderId} not found`);
      }
    }

    const now = Date.now();
    const note: Note = {
      id: generateId(),
      folderId: targetFolderId,
      content: '',
      isStarred: false,
      attachments: [],
      createdAt: now,
      updatedAt: now,
      lastReviewedAt: 0,
      reviewCount: 0,
      reviewStage: 0,
      nextReviewAt: 0,
      weekDays: [],
      recurrenceType: 'none',
    };
    set(state => ({ notes: [note, ...state.notes] }));
    return note;
  },

  updateNote: async (note: Note) => {
    const updated = { ...note, updatedAt: Date.now() };
    const existing = await db.getNote(note.id);
    if (existing) {
      await db.updateNote(updated);
    } else {
      await db.createNote(updated);
    }
    // Fire-and-forget embedding generation
    if (updated.content.trim()) {
      ai.generateAndStoreNoteEmbedding(updated.id, updated.content).catch(() => {});
    }
    set(state => ({
      notes: state.notes.map(n => (n.id === note.id ? updated : n)),
      currentNote: state.currentNote?.id === note.id ? updated : state.currentNote,
    }));
  },

  deleteNote: async (id: string) => {
    await storage.deleteAttachmentsForNote(id);
    await db.deleteNote(id);
    set(state => ({
      notes: state.notes.filter(n => n.id !== id),
      currentNote: state.currentNote?.id === id ? null : state.currentNote,
    }));
  },

  toggleStar: async (noteId: string) => {
    const note = get().notes.find(n => n.id === noteId);
    if (note) {
      await get().updateNote({ ...note, isStarred: !note.isStarred });
    }
  },

  setCurrentNote: (note: Note | null) => {
    set({ currentNote: note });
  },

  setCurrentFolderId: (id: string | null) => {
    set({ currentFolderId: id });
  },

  search: async (query: string) => {
    set({ searchQuery: query });
    if (!query.trim()) {
      set({ searchResults: [] });
      return;
    }
    const results = await db.searchNotes(query);
    set({ searchResults: results });
  },

  addAttachment: async (noteId: string, attachment: Attachment) => {
    const note = get().notes.find(n => n.id === noteId);
    if (note) {
      const updated = {
        ...note,
        attachments: [...note.attachments, attachment],
        updatedAt: Date.now(),
      };
      await db.updateNote(updated);
      set(state => ({
        notes: state.notes.map(n => (n.id === noteId ? updated : n)),
        currentNote: state.currentNote?.id === noteId ? updated : state.currentNote,
      }));
    }
  },

  removeAttachment: async (noteId: string, attachmentId: string) => {
    const note = get().notes.find(n => n.id === noteId);
    if (note) {
      const attachment = note.attachments.find(a => a.id === attachmentId);
      if (attachment) {
        await storage.deleteAttachment(attachment.uri);
      }
      const updated = {
        ...note,
        attachments: note.attachments.filter(a => a.id !== attachmentId),
        updatedAt: Date.now(),
      };
      await db.updateNote(updated);
      set(state => ({
        notes: state.notes.map(n => (n.id === noteId ? updated : n)),
        currentNote: state.currentNote?.id === noteId ? updated : state.currentNote,
      }));
    }
  },

  exportData: async () => {
    const { folders, notes } = await db.getAllFoldersAndNotes();
    const exportData = {
      version: '1.0',
      exportedAt: Date.now(),
      folders,
      notes,
    };
    const uri = await storage.exportAllDataAsJson(exportData);
    return uri;
  },

  importData: async (jsonString: string) => {
    const data = JSON.parse(jsonString);
    await db.importData(data.folders, data.notes);
    await get().loadFolders();
  },

  markNoteReviewed: async (noteId: string) => {
    const note = get().notes.find(n => n.id === noteId);
    if (note) {
      const newStage = Math.min(note.reviewStage + 1, 7);
      const newReviewCount = note.reviewCount + 1;
      const nextReviewAt = getNextReviewTime(newStage);
      await db.updateNoteReview(noteId, newStage, newReviewCount, nextReviewAt);
      set(state => ({
        notes: state.notes.map(n =>
          n.id === noteId
            ? { ...n, reviewStage: newStage, reviewCount: newReviewCount, lastReviewedAt: Date.now(), nextReviewAt }
            : n
        ),
      }));
    }
  },

  postponeNote: async (noteId: string) => {
    const note = get().notes.find(n => n.id === noteId);
    if (note) {
      const nextReviewAt = Date.now() + 24 * 60 * 60 * 1000;
      await db.updateNoteReview(noteId, 1, note.reviewCount, nextReviewAt);
      set(state => ({
        notes: state.notes.map(n =>
          n.id === noteId
            ? { ...n, reviewStage: 1, lastReviewedAt: Date.now(), nextReviewAt }
            : n
        ),
      }));
    }
  },

  getNoteCount: (folderId: string) => {
    return get().notes.filter(n => n.folderId === folderId).length;
  },

  // ── Chat actions ──

  sendChatMessage: async (content: string) => {
    const apiKey = await ai.getApiKey();
    if (!apiKey) {
      set({ chatError: '请先在设置中配置 API 密钥' });
      return;
    }

    const provider = await ai.getProvider();
    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    set(state => ({
      chatMessages: [...state.chatMessages, userMsg],
      chatIsLoading: true,
      chatError: null,
    }));

    try {
      const { chatMessages } = get();

      // Try streaming first
      let streamedContent = '';
      let streamHadError = false;
      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        isStreaming: true,
      };

      set(state => ({
        chatMessages: [...state.chatMessages, assistantMsg],
      }));

      await ai.sendMessageStream(
        chatMessages.filter(m => !m.isStreaming),
        content,
        apiKey,
        provider,
        (chunk) => {
          streamedContent += chunk;
          set(state => ({
            chatMessages: state.chatMessages.map(m =>
              m.id === assistantMsg.id
                ? { ...m, content: streamedContent }
                : m
            ),
          }));
        },
        async () => {
          // If streaming produced no content, fall back to non-streaming
          if (!streamedContent) {
            try {
              const fallbackContent = await ai.sendMessage(
                chatMessages.filter(m => !m.isStreaming && !m.isError),
                content,
                apiKey,
                provider,
              );
              set(state => ({
                chatMessages: state.chatMessages.map(m =>
                  m.id === assistantMsg.id
                    ? { ...m, content: fallbackContent || '(empty response)', isStreaming: false }
                    : m
                ),
                chatIsLoading: false,
              }));
            } catch (fallbackErr: any) {
              set(state => ({
                chatMessages: state.chatMessages.map(m =>
                  m.id === assistantMsg.id
                    ? { ...m, content: `错误: ${fallbackErr.message}`, isStreaming: false, isError: true }
                    : m
                ),
                chatIsLoading: false,
                chatError: fallbackErr.message,
              }));
            }
          } else {
            set(state => ({
              chatMessages: state.chatMessages.map(m =>
                m.id === assistantMsg.id
                  ? { ...m, isStreaming: false }
                  : m
              ),
              chatIsLoading: false,
            }));
          }
        },
        (error) => {
          streamHadError = true;
          set(state => ({
            chatMessages: state.chatMessages.map(m =>
              m.id === assistantMsg.id
                ? { ...m, content: `错误: ${error.message}`, isStreaming: false, isError: true }
                : m
            ),
            chatIsLoading: false,
            chatError: error.message,
          }));
        },
      );
    } catch (error: any) {
      set(state => ({
        chatIsLoading: false,
        chatError: error.message || '发送失败',
      }));
    }
  },

  clearChat: () => {
    set({ chatMessages: [], chatError: null });
  },

  retryLastMessage: async () => {
    const { chatMessages } = get();
    const lastUserMsg = [...chatMessages].reverse().find(m => m.role === 'user');
    if (!lastUserMsg) return;

    // Remove last assistant message
    const filtered = chatMessages.filter(m =>
      !(m.role === 'assistant' && m.timestamp >= lastUserMsg.timestamp)
    );
    set({ chatMessages: filtered });

    // Resend
    await get().sendChatMessage(lastUserMsg.content);
  },
}));
