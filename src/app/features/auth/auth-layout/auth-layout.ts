import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Logo } from '../../../shared/ui/logo/logo';
import { ThemeToggle } from '../../../shared/ui/theme-toggle/theme-toggle';
import { ChatPreview } from '../chat-preview/chat-preview';

@Component({
  selector: 'lc-auth-layout',
  imports: [ChatPreview, Logo, RouterOutlet, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.html',
})
export class AuthLayout {
  protected readonly year = new Date().getFullYear();
}
