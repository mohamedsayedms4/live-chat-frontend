import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LucideCheckCheck } from '@lucide/angular';
import { Avatar } from '../../../shared/ui/avatar/avatar';

/** A static, decorative preview of the product shown on the sign-in screens. */
@Component({
  selector: 'lc-chat-preview',
  imports: [Avatar, LucideCheckCheck],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  templateUrl: './chat-preview.html',
})
export class ChatPreview {}
