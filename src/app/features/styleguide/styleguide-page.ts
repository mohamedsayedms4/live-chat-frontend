import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight,
  LucideBell,
  LucideInbox,
  LucideMessagesSquare,
  LucidePlus,
  LucideSearch,
  LucideSend,
  LucideSettings,
} from '@lucide/angular';
import { map } from 'rxjs';
import { AppPaths } from '../../core/config/app-paths';
import { Alert } from '../../shared/ui/alert/alert';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { Badge } from '../../shared/ui/badge/badge';
import { Button } from '../../shared/ui/button/button';
import { Card } from '../../shared/ui/card/card';
import { CharCounter } from '../../shared/ui/char-counter/char-counter';
import { DialogService } from '../../shared/ui/dialog/dialog-service';
import { EmptyState, EmptyStateIcon } from '../../shared/ui/empty-state/empty-state';
import { FieldSuffix, FormField } from '../../shared/ui/form-field/form-field';
import { TextInput } from '../../shared/ui/form-field/text-input';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Logo } from '../../shared/ui/logo/logo';
import { PasswordToggle } from '../../shared/ui/password-toggle/password-toggle';
import { Skeleton } from '../../shared/ui/skeleton/skeleton';
import { ToastService, ToastTone } from '../../core/notifications/toast-service';
import { Tooltip } from '../../shared/ui/tooltip/tooltip';
import { ThemePreview } from './theme-preview/theme-preview';
import { ThemeSwitcher } from './theme-switcher/theme-switcher';

const DEMO_MESSAGE_LIMIT = 120;
const DEMO_MESSAGE =
  'Thanks for reaching out! Could you share your order number so I can look into it?';

interface Swatch {
  readonly name: string;
  readonly className: string;
}

@Component({
  selector: 'lc-styleguide-page',
  imports: [
    Alert,
    Avatar,
    Badge,
    Button,
    Card,
    CharCounter,
    EmptyState,
    EmptyStateIcon,
    FieldSuffix,
    FormField,
    IconButton,
    Logo,
    LucideArrowRight,
    LucideBell,
    LucideInbox,
    LucideMessagesSquare,
    LucidePlus,
    LucideSearch,
    LucideSend,
    LucideSettings,
    PasswordToggle,
    ReactiveFormsModule,
    RouterLink,
    Skeleton,
    TextInput,
    ThemePreview,
    ThemeSwitcher,
    Tooltip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './styleguide-page.html',
})
export class StyleguidePage {
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);

  protected readonly homePath = AppPaths.home;
  protected readonly messageLimit = DEMO_MESSAGE_LIMIT;

  protected readonly surfaces: readonly Swatch[] = [
    { name: 'canvas', className: 'bg-canvas' },
    { name: 'surface', className: 'bg-surface' },
    { name: 'surface-subtle', className: 'bg-surface-subtle' },
    { name: 'border', className: 'bg-border' },
    { name: 'border-strong', className: 'bg-border-strong' },
    { name: 'fg', className: 'bg-fg' },
    { name: 'fg-muted', className: 'bg-fg-muted' },
    { name: 'fg-subtle', className: 'bg-fg-subtle' },
  ];

  protected readonly accents: readonly Swatch[] = [
    { name: 'accent', className: 'bg-accent' },
    { name: 'accent-soft', className: 'bg-accent-soft' },
    { name: 'success', className: 'bg-success' },
    { name: 'success-soft', className: 'bg-success-soft' },
    { name: 'warning', className: 'bg-warning' },
    { name: 'warning-soft', className: 'bg-warning-soft' },
    { name: 'danger', className: 'bg-danger' },
    { name: 'danger-soft', className: 'bg-danger-soft' },
  ];

  protected readonly typeScale = [
    { label: '3xl · 32', className: 'text-3xl font-semibold tracking-[-0.025em]' },
    { label: '2xl · 24', className: 'text-2xl font-semibold tracking-[-0.015em]' },
    { label: 'xl · 20', className: 'text-xl font-semibold tracking-[-0.015em]' },
    { label: 'lg · 16', className: 'text-lg font-medium' },
    { label: 'base · 14', className: 'text-base' },
    { label: 'sm · 13', className: 'text-sm text-fg-muted' },
    { label: 'xs · 12', className: 'text-xs text-fg-subtle' },
  ] as const;

  protected readonly people = [
    'Sara Ali',
    'Omar Hassan',
    'Lina Haddad',
    'Youssef Nabil',
    'Maya Saleh',
    'Karim Fahmy',
  ];

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [''],
    email: ['sara@', [Validators.required, Validators.email]],
    readonly: [{ value: 'Support Agent', disabled: true }],
    message: [DEMO_MESSAGE, [Validators.maxLength(DEMO_MESSAGE_LIMIT)]],
    password: ['correct-horse-7'],
  });

  protected readonly messageLength = toSignal(
    this.form.controls.message.valueChanges.pipe(map((value) => value.length)),
    { initialValue: DEMO_MESSAGE.length },
  );

  constructor() {
    this.form.controls.email.markAsTouched();
  }

  protected showToast(tone: ToastTone): void {
    const content: Readonly<Record<ToastTone, { title: string; message: string }>> = {
      info: { title: 'New message', message: 'Sara Ali: Is anyone available?' },
      success: { title: 'Settings saved', message: 'Changes apply to everyone right away.' },
      warning: { title: 'Reconnecting…', message: 'We lost the connection. Retrying.' },
      danger: { title: 'Upload failed', message: 'The file is larger than 10 MB.' },
    };
    this.toastService.show({ tone, ...content[tone] });
  }

  protected openConfirm(): void {
    this.dialogService
      .confirm({
        title: 'Close this conversation?',
        message: "The customer will see that the chat has ended. This can't be undone.",
        confirmLabel: 'Close chat',
        tone: 'danger',
      })
      .subscribe((confirmed) =>
        this.toastService.show(
          confirmed
            ? { tone: 'success', title: 'Conversation closed' }
            : { tone: 'info', title: 'Nothing changed' },
        ),
      );
  }
}
