import { Directive, output, signal } from '@angular/core';

/**
 * Accepts files dropped anywhere on the host and shows a drop state while files are dragged over
 * it. Text and links dragged around the page are ignored.
 */
@Directive({
  selector: '[lcFileDrop]',
  exportAs: 'lcFileDrop',
  host: {
    '(dragenter)': 'onDragEnter($event)',
    '(dragover)': 'onDragOver($event)',
    '(dragleave)': 'onDragLeave($event)',
    '(drop)': 'onDrop($event)',
  },
})
export class FileDrop {
  readonly filesDropped = output<File[]>();

  private readonly draggingState = signal(false);
  readonly dragging = this.draggingState.asReadonly();
  private depth = 0;

  protected onDragEnter(event: DragEvent): void {
    if (!hasFiles(event)) {
      return;
    }
    event.preventDefault();
    this.depth += 1;
    this.draggingState.set(true);
  }

  protected onDragOver(event: DragEvent): void {
    if (hasFiles(event)) {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'copy';
      }
    }
  }

  protected onDragLeave(event: DragEvent): void {
    if (!hasFiles(event)) {
      return;
    }
    this.depth = Math.max(0, this.depth - 1);
    if (this.depth === 0) {
      this.draggingState.set(false);
    }
  }

  protected onDrop(event: DragEvent): void {
    if (!hasFiles(event)) {
      return;
    }
    event.preventDefault();
    this.depth = 0;
    this.draggingState.set(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length > 0) {
      this.filesDropped.emit(files);
    }
  }
}

function hasFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false;
}
