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
import { toApiError } from '../../../core/http/api-error';
import { applyServerErrors } from '../../../core/http/form-errors';
import { Alert } from '../../../shared/ui/alert/alert';
import { Button } from '../../../shared/ui/button/button';
import { focusFirstInvalid } from '../../../shared/ui/form-field/focus-first-invalid';
import { FieldSuffix, FormField } from '../../../shared/ui/form-field/form-field';
import { TextInput } from '../../../shared/ui/form-field/text-input';
import { PasswordToggle } from '../../../shared/ui/password-toggle/password-toggle';
import { AuthConstraints } from '../auth-constraints';

@Component({
  selector: 'lc-login-page',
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
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly formElement = viewChild.required<ElementRef<HTMLFormElement>>('formElement');

  protected readonly registerPath = AppPaths.register;
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: [
      '',
      [Validators.required, Validators.email, Validators.maxLength(AuthConstraints.emailMaxLength)],
    ],
    password: ['', [Validators.required, Validators.maxLength(AuthConstraints.passwordMaxLength)]],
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
      .login(this.form.getRawValue())
      .pipe(
        finalize(() => this.submitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl(this.authStore.homeUrl()),
        error: (error: unknown) => {
          const apiError = toApiError(error);
          if (applyServerErrors(this.form, apiError)) {
            focusFirstInvalid(this.formElement().nativeElement, this.injector);
            return;
          }
          this.formError.set(apiError.message);
        },
      });
  }
}
