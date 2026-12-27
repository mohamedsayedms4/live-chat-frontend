import { attachmentKind, checkAttachment, formatFileSize } from './attachment-rules';

const MB = 1024 * 1024;

function file(name: string, size: number): File {
  const file = new File([], name);
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('attachment rules', () => {
  it('knows images from documents by extension, in any case', () => {
    expect(attachmentKind('Photo.JPG')).toBe('Image');
    expect(attachmentKind('report.xlsx')).toBe('Document');
    expect(attachmentKind('setup.exe')).toBeNull();
  });

  it('refuses unknown types, empty files and files over the limit', () => {
    expect(checkAttachment(file('setup.exe', 10), 10)).toBe('type');
    expect(checkAttachment(file('notes.txt', 0), 10)).toBe('empty');
    expect(checkAttachment(file('scan.pdf', 10 * MB + 1), 10)).toBe('size');
    expect(checkAttachment(file('scan.pdf', 10 * MB), 10)).toBeNull();
  });

  it('formats sizes for people', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(12 * MB)).toBe('12 MB');
  });
});
