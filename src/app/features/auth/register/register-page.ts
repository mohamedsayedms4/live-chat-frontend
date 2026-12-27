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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthStore } from '../../../core/auth/auth-store';
import { AppPaths } from '../../../core/config/app-paths';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { applyServerErrors } from '../../../core/http/form-errors';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { focusFirstInvalid } from '../../../shared/ui/form-field/focus-first-invalid';
import { FieldSuffix, FormField } from '../../../shared/ui/form-field/form-field';
import { TextInput } from '../../../shared/ui/form-field/text-input';
import { PasswordToggle } from '../../../shared/ui/password-toggle/password-toggle';
import { AuthConstraints } from '../auth-constraints';
import {
  PasswordStrengthMessages,
  passwordStrengthValidator,
} from '../password-strength-validator';

const EMAIL_TAKEN_CODE = 'auth.email_taken';

@Component({
  selector: 'lc-register-page',
  imports: [
    Alert,
    Button,
    FieldSuffix,
    FormField,
    PasswordToggle,
    ReactiveFormsModule,
    RouterLink,
    TextInput,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register-page.html',
})
export class RegisterPage {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly formElement = viewChild.required<ElementRef<HTMLFormElement>>('formElement');

  protected readonly loginPath = AppPaths.login;
  protected readonly passwordMessages = PasswordStrengthMessages;
  protected readonly passwordHint = `At least ${AuthConstraints.passwordMinLength} characters, with a letter and a number.`;
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    fullName: ['', [Validators.required, Validators.maxLength(AuthConstraints.fullNameMaxLength)]],
    email: [
      '',
      [Validators.required, Validators.email, Validators.maxLength(AuthConstraints.emailMaxLength)],
    ],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(AuthConstraints.passwordMinLength),
        Validators.maxLength(AuthConstraints.passwordMaxLength),
        passwordStrengthValidator,
      ],
    ],
  });

  protected submit(): void {
    this.formError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalid(this.formElement().nativeElement, this.injector);
      return;
    }

    this.submitting.set(true);
    this.authStore
      .register(this.form.getRawValue())
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl(this.authStore.homeUrl()),
        error: (error: unknown) => this.showError(toApiError(error)),
      });
  }

  private showError(error: ApiError): void {
    const fieldErrors =
      error.code === EMAIL_TAKEN_CODE ? { email: error.message } : error.fieldErrors;

    if (applyServerErrors(this.form, { ...error, fieldErrors })) {
      focusFirstInvalid(this.formElement().nativeElement, this.injector);
      return;
    }

    this.formError.set(error.message);
  }
}
