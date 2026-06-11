export type DisplayMode = 'all' | 'memory' | 'dream' | 'regular' | 'dao';
export type RecurrenceType = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';
export type ContextMode = 'keyword' | 'semantic' | 'none';

export interface Folder {
  id: string;
  name: string;
  color: string;
  displayMode: DisplayMode;
  createdAt: number;
  updatedAt: number;
  order: number;
}

export interface Attachment {
  id: string;
  type: 'image' | 'voice';
  uri: string;
  duration?: number;
  transcribedText?: string;
}

export interface Note {
  id: string;
  folderId: string;
  content: string;
  isStarred: boolean;
  attachments: Attachment[];
  createdAt: number;
  updatedAt: number;
  lastReviewedAt: number;
  reviewCount: number;
  reviewStage: number;
  nextReviewAt: number;
  weekDays: number[];
  recurrenceType: RecurrenceType;
  embedding?: number[] | null;
}

export interface ExportData {
  version: string;
  exportedAt: number;
  folders: Folder[];
  notes: Note[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  isError?: boolean;
}
