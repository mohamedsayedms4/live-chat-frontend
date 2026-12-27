import { MessageType } from './chat.models';

const BYTES_PER_MB = 1024 * 1024;

/** The upload whitelist the server also enforces (by extension and by the file's first bytes). */
const ATTACHABLE_EXTENSIONS: Readonly<Record<string, Extract<MessageType, 'Image' | 'Document'>>> =
  {
    '.jpg': 'Image',
    '.jpeg': 'Image',
    '.png': 'Image',
    '.webp': 'Image',
    '.gif': 'Image',
    '.pdf': 'Document',
    '.docx': 'Document',
    '.xlsx': 'Document',
    '.pptx': 'Document',
    '.txt': 'Document',
  };

/** For the file picker. Voice notes come from the recorder, which also measures their length. */
export const ATTACHMENT_ACCEPT = Object.keys(ATTACHABLE_EXTENSIONS).join(',');

export const ALLOWED_TYPES_LABEL = 'JPG, PNG, WEBP, GIF, PDF, DOCX, XLSX, PPTX or TXT';

export type AttachmentRejection = 'type' | 'size' | 'empty';

export function attachmentKind(fileName: string): 'Image' | 'Document' | null {
  return ATTACHABLE_EXTENSIONS[extensionOf(fileName)] ?? null;
}

export function checkAttachment(file: File, maxFileSizeMb: number): AttachmentRejection | null {
  if (!attachmentKind(file.name)) {
    return 'type';
  }
  if (file.size === 0) {
    return 'empty';
  }
  return file.size > maxFileSizeMb * BYTES_PER_MB ? 'size' : null;
}

export function rejectionMessage(rejection: AttachmentRejection, maxFileSizeMb: number): string {
  switch (rejection) {
    case 'type':
      return `Only ${ALLOWED_TYPES_LABEL} files can be sent.`;
    case 'size':
      return `Files can be up to ${maxFileSizeMb} MB.`;
    case 'empty':
      return 'This file is empty.';
  }
}

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot < 0 ? '' : fileName.slice(dot).toLowerCase();
}

const SIZE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;
const BYTES_PER_UNIT = 1024;

/** "820 KB", "1.4 MB" */
export function formatFileSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= BYTES_PER_UNIT && unit < SIZE_UNITS.length - 1) {
    value /= BYTES_PER_UNIT;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${value.toFixed(digits)} ${SIZE_UNITS[unit]}`;
}
