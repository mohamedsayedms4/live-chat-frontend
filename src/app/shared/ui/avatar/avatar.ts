import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
export type Presence = 'online' | 'offline';

const TONE_CLASSES = [
  'bg-avatar-1 text-avatar-1-fg',
  'bg-avatar-2 text-avatar-2-fg',
  'bg-avatar-3 text-avatar-3-fg',
  'bg-avatar-4 text-avatar-4-fg',
  'bg-avatar-5 text-avatar-5-fg',
  'bg-avatar-6 text-avatar-6-fg',
] as const;

const SIZE_CLASSES: Readonly<Record<AvatarSize, { readonly box: string; readonly dot: string }>> = {
  xs: { box: 'size-6 text-[0.625rem]', dot: 'size-2' },
  sm: { box: 'size-8 text-xs', dot: 'size-2.5' },
  md: { box: 'size-10 text-sm', dot: 'size-3' },
  lg: { box: 'size-12 text-base', dot: 'size-3.5' },
};

const PRESENCE_CLASSES: Readonly<Record<Presence, string>> = {
  online: 'bg-success',
  offline: 'border-2 border-fg-subtle bg-surface',
};

const MAX_INITIALS = 2;

@Component({
  selector: 'lc-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative inline-flex shrink-0',
    role: 'img',
    '[attr.aria-label]': 'accessibleName()',
  },
  template: `
    <span
      class="grid select-none place-items-center overflow-hidden rounded-full font-semibold tracking-wide"
      [class]="boxClasses()"
    >
      @if (src(); as imageUrl) {
        <img [src]="imageUrl" alt="" class="size-full object-cover" />
      } @else {
        {{ initials() }}
      }
    </span>
    @if (presence()) {
      <span
        class="absolute bottom-0 right-0 rounded-full ring-2 ring-surface transition-colors duration-300"
        [class]="dotClasses()"
      ></span>
    }
  `,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly src = input<string | null>(null);
  readonly size = input<AvatarSize>('md');
  readonly presence = input<Presence | null>(null);

  protected readonly initials = computed(() =>
    this.name()
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, MAX_INITIALS)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join(''),
  );

  protected readonly boxClasses = computed(
    () => `${SIZE_CLASSES[this.size()].box} ${TONE_CLASSES[toneIndex(this.name())]}`,
  );

  protected readonly dotClasses = computed(() => {
    const presence = this.presence();
    return presence ? `${SIZE_CLASSES[this.size()].dot} ${PRESENCE_CLASSES[presence]}` : '';
  });

  protected readonly accessibleName = computed(() => {
    const presence = this.presence();
    return presence ? `${this.name()} (${presence})` : this.name();
  });
}

function toneIndex(name: string): number {
  let hash = 0;
  for (const character of name) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return hash % TONE_CLASSES.length;
}
