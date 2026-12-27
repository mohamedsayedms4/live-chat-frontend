# Live Chat – Frontend

Angular 22 app for the live chat: the customer chat, the agent inbox and the settings page. It is
zoneless and built from standalone components and signals, styled with Tailwind CSS v4 and its own
design system, and talks to the backend over REST and SignalR.

## Run it

The backend must be running on http://localhost:5080 (see [the backend README](../backend/README.md)).

```bash
npm install
npm start          # http://localhost:4200
```

| Command                                         | What it does                                                               |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `npm start`                                     | Dev server on http://localhost:4200. API calls go to http://localhost:5080 |
| `npx ng test --watch=false`                     | Unit tests (Vitest)                                                        |
| `npm run build`                                 | Production build in `dist/live-chat-client/browser`                        |
| `npx prettier --write "src/**/*.{ts,html,css}"` | Format the code                                                            |

Requires Node.js 22.22+ (or 24). There is no global Angular CLI; use `npx ng`.

**API address:** in development, the API URL comes from `src/environments/environment.development.ts`.
The production build calls the API on its own origin (`apiUrl: ''`), so serve it behind a proxy that
forwards `/api`, `/hubs` and `/health` to the API. On Vercel, `vercel.json` does this with rewrites.
Vercel can't forward WebSockets, so the chat falls back to long polling there.

## Screens

| Route                 | Who      | What                                                                             |
| --------------------- | -------- | -------------------------------------------------------------------------------- |
| `/login`, `/register` | guests   | Sign in and sign up                                                              |
| `/chat`               | customer | Start a chat, talk to support, see the inactivity countdown                      |
| `/admin`              | agent    | Inbox: conversation list, stats, chats as tabs, two side by side on wide screens |
| `/admin/settings`     | agent    | Chat limits; changes reach every client live                                     |
| `/styleguide`         | anyone   | Every design-system component in light and dark                                  |

## Structure

Imports flow one way: `features/` → `shared/` → `core/`. Code in `core/` never imports from `shared/`
or `features/`.

```
src/app/
  core/            app-wide services and state, no UI
    auth/          AuthStore, guards, the token interceptor, SessionLifecycle (expiry, other tabs)
    realtime/      ChatRealtimeService (SignalR, reconnect with backoff), hub errors
    chat/          ChatApi, ConversationStores / ConversationStore (one store per chat),
                   ChatSettingsStore, AttachmentLoader, attachment rules, models
    notifications/ ToastService
    a11y/ browser/ config/ http/ theme/ time/
  shared/
    ui/            design system: button, icon button, form field, avatar, badge, card, dialog,
                   toast, tooltip, skeleton, empty state, ...
    chat/          chat components both sides use: message list, message bubble, composer,
                   typing indicator, attachments, voice recorder and player
  features/
    auth/          login and register pages
    shell/         the signed-in layout and the connection banner
    user-chat/     the customer's chat page
    admin/         inbox (list, tabs, alerts) and settings
    styleguide/    the design system page
src/styles/        tokens.css (colours and other design tokens per theme), base.css
```

## How the chat works

- **`ChatRealtimeService`** opens one SignalR connection per signed-in user and reconnects with
  backoff. It uses WebSockets, or long polling where a proxy blocks them; server-sent events are left
  out because some proxies hold each event back. It exposes the connection state as a signal and hub
  events as observables. After every (re)connect, it calls the hub's `Ready()` before saying it is
  connected, so the data reloaded next can't miss an event.
- **`ConversationStore`** holds one chat as signals: messages, summary, typing, draft and scroll
  position.
  - Sending is optimistic: a message shows as _sending_ at once, then _sent_, _delivered_ and _seen_.
    Receipts only ever move forward.
  - A failed message can be retried with the same client id, so the server never stores it twice.
    Messages that failed while offline go out again once the connection is back.
- **`ConversationStores`** creates and shares those stores and routes every real-time event to the
  right one. After a reconnect, it reloads every open store.

## Conventions

- Standalone components, `ChangeDetectionStrategy.OnPush`, signals, built-in control flow
  (`@if`/`@for`), typed reactive forms, no `any`.
- **Colours:**
  - Never use raw colour values. Use the tokens in `src/styles/tokens.css` (`--lc-*`, defined per
    `[data-theme]`).
  - The tokens are mapped to Tailwind in `src/styles.css`, and the default Tailwind palette is
    removed.
  - Text tokens meet WCAG AA contrast in both themes.
- **Icons:** `@lucide/angular`, one standalone component per icon (`<svg lucideSend />`).
- **Buttons:** `lcButton` and `lcIconButton` default to `type="button"`.
- **Test fakes** live in `src/**/testing/` and are excluded from the app build.
# live-chat-frontend
