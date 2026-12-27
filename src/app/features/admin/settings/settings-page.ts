import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ChatApi } from '../../../core/chat/chat-api';
import { SETTINGS_RANGES, SettingsField } from '../../../core/chat/chat-limits';
import { ChatSettings } from '../../../core/chat/chat.models';
import { toApiError } from '../../../core/http/api-error';
import { applyServerErrors } from '../../../core/http/form-errors';
import { ToastService } from '../../../core/notifications/toast-service';
import { ChatRealtimeService } from '../../../core/realtime/chat-realtime';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { focusFirstInvalid } from '../../../shared/ui/form-field/focus-first-invalid';
import { FormField } from '../../../shared/ui/form-field/form-field';
import { TextInput } from '../../../shared/ui/form-field/text-input';
import { ValidationMessages } from '../../../shared/ui/form-field/validation-messages';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';

interface FieldInfo {
  readonly name: SettingsField;
  readonly label: string;
  readonly unit: string;
  readonly hint: string;
}

interface FieldGroup {
  readonly title: string;
  readonly description: string;
  readonly fields: readonly FieldInfo[];
}

const GROUPS: readonly FieldGroup[] = [
  {
    title: 'Messages and files',
    description: 'Limits for what customers can send. Agents are not limited by these.',
    fields: [
      {
        name: 'maxUserMessageLength',
        label: 'Longest customer message',
        unit: 'characters',
        hint: 'The counter in the customer’s composer follows this.',
      },
      {
        name: 'maxUserVoiceSeconds',
        label: 'Longest customer voice message',
        unit: 'seconds',
        hint: 'Recording stops on its own at this length.',
      },
      {
        name: 'maxFileSizeMb',
        label: 'Largest file',
        unit: 'MB',
        hint: 'Applies to images, documents and voice messages from everyone.',
      },
    ],
  },
  {
    title: 'Inactivity',
    description:
      'When an agent has replied and the customer goes quiet, the chat warns them and then closes.',
    fields: [
      {
        name: 'inactivityWarningSeconds',
        label: 'Warn after',
        unit: 'seconds',
        hint: 'Time without a customer reply before the warning is sent.',
      },
      {
        name: 'inactivityCloseSeconds',
        label: 'Close after the warning',
        unit: 'seconds',
        hint: 'If the customer still doesn’t reply, the chat closes.',
      },
    ],
  },
];

type SettingsForm = Record<SettingsField, FormControl<number | null>>;

function wholeNumber(control: AbstractControl<number | null>): ValidationErrors | null {
  const value = control.value;
  return value === null || Number.isInteger(value) ? null : { wholeNumber: true };
}

@Component({
  selector: 'lc-settings-page',
  imports: [Alert, Button, FormField, ReactiveFormsModule, Skeleton, TextInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './settings-page.html',
})
export class SettingsPage {
  private readonly api = inject(ChatApi);
  private readonly toasts = inject(ToastService);
  private readonly injector = inject(Injector);
  private readonly formElement = viewChild<ElementRef<HTMLFormElement>>('formElement');

  protected readonly groups = GROUPS;
  protected readonly ranges = SETTINGS_RANGES;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly saving = signal(false);
  protected readonly changedElsewhere = signal(false);

  protected readonly form = inject(FormBuilder).group(
    Object.fromEntries(
      (Object.keys(SETTINGS_RANGES) as SettingsField[]).map((field) => [
        field,
        new FormControl<number | null>(null, [
          Validators.required,
          Validators.min(SETTINGS_RANGES[field].min),
          Validators.max(SETTINGS_RANGES[field].max),
          wholeNumber,
        ]),
      ]),
    ) as SettingsForm,
  );

  constructor() {
    const subscription = inject(ChatRealtimeService).settingsChanged$.subscribe((settings) => {
      if (this.form.dirty) {
        this.changedElsewhere.set(true);
      } else {
        this.form.reset(settings);
      }
    });
    inject(DestroyRef).onDestroy(() => subscription.unsubscribe());

    void this.load();
  }

  protected messagesFor(field: SettingsField): ValidationMessages {
    const { min, max } = SETTINGS_RANGES[field];
    const range = `Enter a whole number from ${min} to ${max}.`;
    return { required: range, min: range, max: range, wholeNumber: range };
  }

  protected async load(): Promise<void> {
    this.state.set('loading');
    try {
      this.form.reset(await firstValueFrom(this.api.getSettings()));
      this.changedElsewhere.set(false);
      this.state.set('ready');
    } catch {
      this.state.set('error');
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusFirstInvalid();
      return;
    }

    this.saving.set(true);
    try {
      const saved = await firstValueFrom(
        this.api.updateSettings(this.form.getRawValue() as ChatSettings),
      );
      this.form.reset(saved);
      this.changedElsewhere.set(false);
      this.toasts.show({
        tone: 'success',
        title: 'Settings saved',
        message: 'Every open chat uses them right away.',
      });
    } catch (error) {
      const apiError = toApiError(error);
      if (applyServerErrors(this.form, apiError)) {
        this.focusFirstInvalid();
      } else {
        this.toasts.show({ tone: 'danger', title: apiError.message });
      }
    } finally {
      this.saving.set(false);
    }
  }

  private focusFirstInvalid(): void {
    const element = this.formElement()?.nativeElement;
    if (element) {
      focusFirstInvalid(element, this.injector);
    }
  }
}
