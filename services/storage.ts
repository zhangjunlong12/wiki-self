import { Paths, File, Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Folder, Note } from '../types';

const attachmentsDir = new Directory(Paths.document, 'attachments');

export async function ensureAttachmentsDir(): Promise<void> {
  if (!attachmentsDir.exists) {
    attachmentsDir.create();
  }
}

export async function saveImage(uri: string, noteId: string): Promise<string> {
  await ensureAttachmentsDir();
  const filename = `${noteId}_${Date.now()}.jpg`;
  const destFile = new File(attachmentsDir, filename);
  const sourceFile = new File(uri);
  sourceFile.copy(destFile);
  return destFile.uri;
}

export async function saveVoice(uri: string, noteId: string): Promise<string> {
  await ensureAttachmentsDir();
  const filename = `${noteId}_${Date.now()}.m4a`;
  const destFile = new File(attachmentsDir, filename);
  const sourceFile = new File(uri);
  sourceFile.copy(destFile);
  return destFile.uri;
}

export async function deleteAttachment(uri: string): Promise<void> {
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
}

export async function deleteAttachmentsForNote(noteId: string): Promise<void> {
  await ensureAttachmentsDir();
  const files = attachmentsDir.list();
  for (const file of files) {
    if (file instanceof File && file.name.startsWith(noteId)) {
      file.delete();
    }
  }
}

export async function exportAllDataAsJson(data: object): Promise<string> {
  const filename = `inspiration_backup_${Date.now()}.json`;
  const destFile = new File(Paths.document, filename);
  destFile.write(JSON.stringify(data, null, 2));
  return destFile.uri;
}

export async function exportAllDataAsMd(folders: Folder[], notes: Note[]): Promise<string> {
  let mdContent = '# 灵感速记导出\n\n';
  mdContent += `> 导出时间: ${new Date().toLocaleString('zh-CN')}\n\n`;
  mdContent += `---\n\n`;

  for (const folder of folders) {
    mdContent += `## ${folder.name}\n\n`;
    const folderNotes = notes.filter(n => n.folderId === folder.id);
    if (folderNotes.length === 0) {
      mdContent += `_暂无笔记_\n\n`;
    } else {
      for (const note of folderNotes) {
        mdContent += `### ${new Date(note.createdAt).toLocaleDateString('zh-CN')} ${note.isStarred ? '⭐' : ''}\n\n`;
        if (note.content) {
          mdContent += `${note.content}\n\n`;
        }
        if (note.attachments.length > 0) {
          mdContent += `_${note.attachments.length}个附件_\n\n`;
        }
        mdContent += `---\n\n`;
      }
    }
  }

  const filename = `inspiration_notes_${Date.now()}.md`;
  const destFile = new File(Paths.document, filename);
  destFile.write(mdContent);
  return destFile.uri;
}

export async function shareFile(uri: string): Promise<void> {
  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(uri);
  }
}

export async function getAttachmentSize(uri: string): Promise<number> {
  const file = new File(uri);
  if (file.exists) {
    return file.size;
  }
  return 0;
}
