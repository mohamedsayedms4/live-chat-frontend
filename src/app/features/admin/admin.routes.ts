import { Routes } from '@angular/router';
import { InboxPage } from './inbox/inbox-page';
import { SettingsPage } from './settings/settings-page';

export const ADMIN_ROUTES: Routes = [
  { path: '', component: InboxPage, title: 'Inbox' },
  { path: 'settings', component: SettingsPage, title: 'Settings' },
];
