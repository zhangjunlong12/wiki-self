import * as SQLite from 'expo-sqlite';
import { Folder, Note, DisplayMode } from '../types';

let db: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<void> | null = null;

interface NoteRow {
  id: string;
  folderId: string;
  content: string;
  isStarred: number;
  attachments: string;
  createdAt: number;
  updatedAt: number;
  lastReviewedAt: number;
  reviewCount: number;
  reviewStage: number;
  nextReviewAt: number;
  weekDays: string;
  recurrenceType: string;
  embedding: string | null;
}

interface FolderRow {
  id: string;
  name: string;
  color: string;
  displayMode: string;
  createdAt: number;
  updatedAt: number;
  order: number;
}

function mapNoteRow(row: NoteRow): Note {
  return {
    id: row.id,
    folderId: row.folderId,
    content: row.content,
    isStarred: row.isStarred === 1,
    attachments: JSON.parse(row.attachments || '[]'),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastReviewedAt: row.lastReviewedAt || 0,
    reviewCount: row.reviewCount || 0,
    reviewStage: row.reviewStage || 0,
    nextReviewAt: row.nextReviewAt || 0,
    weekDays: JSON.parse(row.weekDays || '[]'),
    recurrenceType: (row.recurrenceType as Note['recurrenceType']) || 'none',
    embedding: row.embedding ? JSON.parse(row.embedding) : null,
  };
}

function mapFolderRow(row: FolderRow): Folder {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    displayMode: (row.displayMode as DisplayMode) || 'all',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    order: row.order,
  };
}

export async function initDatabase(): Promise<void> {
  if (db) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    db = await SQLite.openDatabaseAsync('inspiration.db');
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        "order" INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY,
        folderId TEXT NOT NULL,
        content TEXT NOT NULL,
        isStarred INTEGER NOT NULL DEFAULT 0,
        attachments TEXT NOT NULL DEFAULT '[]',
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL,
        FOREIGN KEY (folderId) REFERENCES folders(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_notes_folderId ON notes(folderId);
      CREATE INDEX IF NOT EXISTS idx_notes_starred ON notes(isStarred);
    `);

    const newColumns = [
      ['notes', 'lastReviewedAt', 'INTEGER DEFAULT 0'],
      ['notes', 'reviewCount', 'INTEGER DEFAULT 0'],
      ['notes', 'nextReviewAt', 'INTEGER DEFAULT 0'],
      ['folders', 'displayMode', 'TEXT DEFAULT "all"'],
      ['notes', 'reviewStage', 'INTEGER DEFAULT 0'],
      ['notes', 'weekDays', 'TEXT DEFAULT "[]"'],
      ['notes', 'recurrenceType', 'TEXT DEFAULT "none"'],
      ['notes', 'embedding', 'TEXT DEFAULT NULL'],
    ];

    for (const [table, column, type] of newColumns) {
      try {
        await db!.runAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      } catch (e) {
        // Column may already exist
      }
    }
  })();

  return initPromise;
}

export async function getFolders(): Promise<Folder[]> {
  if (!db) await initDatabase();
  const result = await db!.getAllAsync<FolderRow>('SELECT * FROM folders ORDER BY "order" ASC');
  return result.map(mapFolderRow);
}

export async function getFolder(id: string): Promise<Folder | null> {
  if (!db) await initDatabase();
  const result = await db!.getFirstAsync<FolderRow>('SELECT * FROM folders WHERE id = ?', [id]);
  return result ? mapFolderRow(result) : null;
}

export async function createFolder(folder: Folder): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'INSERT INTO folders (id, name, color, displayMode, createdAt, updatedAt, "order") VALUES (?, ?, ?, ?, ?, ?, ?)',
    [folder.id, folder.name, folder.color, folder.displayMode || 'all', folder.createdAt, folder.updatedAt, folder.order]
  );
}

export async function updateFolder(folder: Folder): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'UPDATE folders SET name = ?, color = ?, displayMode = ?, updatedAt = ?, "order" = ? WHERE id = ?',
    [folder.name, folder.color, folder.displayMode || 'all', folder.updatedAt, folder.order, folder.id]
  );
}

export async function deleteFolder(id: string): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync('DELETE FROM notes WHERE folderId = ?', [id]);
  await db!.runAsync('DELETE FROM folders WHERE id = ?', [id]);
}

export async function getNotesByFolder(folderId: string): Promise<Note[]> {
  if (!db) await initDatabase();
  const result = await db!.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE folderId = ? ORDER BY updatedAt DESC',
    [folderId]
  );
  return result.map(mapNoteRow);
}

export async function getAllNotes(): Promise<Note[]> {
  if (!db) await initDatabase();
  const result = await db!.getAllAsync<NoteRow>('SELECT * FROM notes ORDER BY updatedAt DESC');
  return result.map(mapNoteRow);
}

export async function getNote(id: string): Promise<Note | null> {
  if (!db) await initDatabase();
  const result = await db!.getFirstAsync<NoteRow>('SELECT * FROM notes WHERE id = ?', [id]);
  if (!result) return null;
  return mapNoteRow(result);
}

export async function createNote(note: Note): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'INSERT INTO notes (id, folderId, content, isStarred, attachments, createdAt, updatedAt, lastReviewedAt, reviewCount, reviewStage, nextReviewAt, weekDays, recurrenceType, embedding) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      note.id, note.folderId, note.content, note.isStarred ? 1 : 0,
      JSON.stringify(note.attachments), note.createdAt, note.updatedAt,
      note.lastReviewedAt || 0, note.reviewCount || 0, note.reviewStage || 0,
      note.nextReviewAt || 0, JSON.stringify(note.weekDays || []), note.recurrenceType || 'none',
      note.embedding ? JSON.stringify(note.embedding) : null,
    ]
  );
}

export async function updateNote(note: Note): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'UPDATE notes SET folderId = ?, content = ?, isStarred = ?, attachments = ?, updatedAt = ?, lastReviewedAt = ?, reviewCount = ?, reviewStage = ?, nextReviewAt = ?, weekDays = ?, recurrenceType = ?, embedding = ? WHERE id = ?',
    [
      note.folderId, note.content, note.isStarred ? 1 : 0,
      JSON.stringify(note.attachments), note.updatedAt,
      note.lastReviewedAt || 0, note.reviewCount || 0, note.reviewStage || 0,
      note.nextReviewAt || 0, JSON.stringify(note.weekDays || []), note.recurrenceType || 'none',
      note.embedding ? JSON.stringify(note.embedding) : null, note.id,
    ]
  );
}

export async function deleteNote(id: string): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}

export async function searchNotes(query: string): Promise<Note[]> {
  if (!db) await initDatabase();
  const result = await db!.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE content LIKE ? ORDER BY updatedAt DESC',
    [`%${query}%`]
  );
  return result.map(mapNoteRow);
}

export async function getNotesDueForReview(folderId: string): Promise<Note[]> {
  if (!db) await initDatabase();
  const now = Date.now();
  const result = await db!.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE folderId = ? AND reviewStage < 7 AND (reviewStage = 0 OR (reviewStage > 0 AND nextReviewAt <= ?)) ORDER BY reviewStage ASC, nextReviewAt ASC',
    [folderId, now]
  );
  return result.map(mapNoteRow);
}

export async function getLongTermMemoryNotes(folderId: string): Promise<Note[]> {
  if (!db) await initDatabase();
  const result = await db!.getAllAsync<NoteRow>(
    'SELECT * FROM notes WHERE folderId = ? AND reviewStage >= 7 ORDER BY RANDOM() LIMIT 10',
    [folderId]
  );
  return result.map(mapNoteRow);
}

export async function updateNoteEmbedding(noteId: string, embedding: number[]): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'UPDATE notes SET embedding = ?, updatedAt = ? WHERE id = ?',
    [JSON.stringify(embedding), Date.now(), noteId]
  );
}

export async function updateNoteReview(noteId: string, reviewStage: number, reviewCount: number, nextReviewAt: number): Promise<void> {
  if (!db) await initDatabase();
  await db!.runAsync(
    'UPDATE notes SET lastReviewedAt = ?, reviewStage = ?, reviewCount = ?, nextReviewAt = ?, updatedAt = ? WHERE id = ?',
    [Date.now(), reviewStage, reviewCount, nextReviewAt, Date.now(), noteId]
  );
}

export async function getNoteCountByFolder(folderId: string): Promise<number> {
  if (!db) await initDatabase();
  const result = await db!.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM notes WHERE folderId = ?',
    [folderId]
  );
  return result?.count || 0;
}

export async function getAllFoldersAndNotes(): Promise<{ folders: Folder[]; notes: Note[] }> {
  const folders = await getFolders();
  const notes = await getAllNotes();
  return { folders, notes };
}

export async function importData(folders: Folder[], notes: Note[]): Promise<void> {
  if (!db) await initDatabase();

  for (const folder of folders) {
    await db!.runAsync(
      'INSERT OR REPLACE INTO folders (id, name, color, displayMode, createdAt, updatedAt, "order") VALUES (?, ?, ?, ?, ?, ?, ?)',
      [folder.id, folder.name, folder.color, folder.displayMode || 'all', folder.createdAt, folder.updatedAt, folder.order]
    );
  }

  for (const note of notes) {
    await db!.runAsync(
      'INSERT OR REPLACE INTO notes (id, folderId, content, isStarred, attachments, createdAt, updatedAt, lastReviewedAt, reviewCount, reviewStage, nextReviewAt, weekDays, recurrenceType, embedding) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        note.id, note.folderId, note.content, note.isStarred ? 1 : 0,
        JSON.stringify(note.attachments), note.createdAt, note.updatedAt,
        note.lastReviewedAt || 0, note.reviewCount || 0, note.reviewStage || 0,
        note.nextReviewAt || 0, JSON.stringify(note.weekDays || []), note.recurrenceType || 'none',
        note.embedding ? JSON.stringify(note.embedding) : null,
      ]
    );
  }
}
