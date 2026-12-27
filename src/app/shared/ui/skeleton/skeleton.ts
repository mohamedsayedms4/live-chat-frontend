import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonShape = 'text' | 'circle' | 'block';

const SHAPE_CLASSES: Readonly<Record<SkeletonShape, string>> = {
  text: 'h-3 rounded-full',
  circle: 'rounded-full',
  block: 'rounded-lg',
};

/** A loading placeholder. Size it with utility classes; wrap groups in an element with aria-busy="true". */
@Component({
  selector: 'lc-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'lc-shimmer block animate-shimmer',
    'aria-hidden': 'true',
    '[class]': 'shapeClasses()',
  },
  template: ``,
})
export class Skeleton {
  readonly shape = input<SkeletonShape>('text');

  protected readonly shapeClasses = computed(() => SHAPE_CLASSES[this.shape()]);
}
