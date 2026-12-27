import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  IsActiveMatchOptions,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { LucideChevronDown, LucideInbox, LucideLogOut, LucideSettings } from '@lucide/angular';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { Badge } from '../../shared/ui/badge/badge';
import { Logo } from '../../shared/ui/logo/logo';
import { ThemeToggle } from '../../shared/ui/theme-toggle/theme-toggle';
import { AuthStore } from '../../core/auth/auth-store';
import { ChatSettingsStore } from '../../core/chat/chat-settings-store';
import { ConversationStores } from '../../core/chat/conversation-stores';
import { AppPaths } from '../../core/config/app-paths';
import { ChatRealtimeService } from '../../core/realtime/chat-realtime';
import { ConnectionBanner } from './connection-banner';

/** The inbox link stays active whichever chat is open (?chat=…). */
const SAME_PAGE: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};

const AGENT_LINKS = [
  { path: AppPaths.admin, label: 'Inbox', icon: 'inbox' },
  { path: AppPaths.adminSettings, label: 'Settings', icon: 'settings' },
] as const;

@Component({
  selector: 'lc-app-shell',
  imports: [
    Avatar,
    Badge,
    CdkMenu,
    CdkMenuItem,
    CdkMenuTrigger,
    ConnectionBanner,
    Logo,
    LucideChevronDown,
    LucideInbox,
    LucideLogOut,
    LucideSettings,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ThemeToggle,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-dvh flex-col' },
  templateUrl: './app-shell.html',
})
export class AppShell {
  protected readonly authStore = inject(AuthStore);
  protected readonly agentLinks = AGENT_LINKS;
  protected readonly samePage = SAME_PAGE;
  private readonly router = inject(Router);

  constructor() {
    // The live connection, the chat limits and event routing last for the whole signed-in session.
    inject(ChatRealtimeService);
    inject(ChatSettingsStore);
    inject(ConversationStores);
  }

  protected signOut(): void {
    this.authStore.endSession();
    void this.router.navigateByUrl(AppPaths.login);
  }
}
