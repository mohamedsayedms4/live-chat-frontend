import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export const APP_NAME = 'Live Chat';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
