import {
  computed,
  DestroyRef,
  DOCUMENT,
  effect,
  inject,
  Injectable,
  signal,
  untracked,
} from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  HttpTransportType,
  LogLevel,
} from '@microsoft/signalr';
import { Observable, Subject } from 'rxjs';
import { AuthStore } from '../auth/auth-store';
import {
  ConversationClosed,
  ConversationSummary,
  MessageDto,
  MessageStatusChange,
  PresenceChange,
  PublicChatSettings,
  SendTextRequest,
  TypingChange,
} from '../chat/chat.models';
import { API_BASE_URL } from '../config/app-config';
import { nextRetryDelay } from './retry-policy';

export const CHAT_HUB_PATH = '/hubs/chat';

/** idle: signed out. offline: the browser has no network. */
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'offline';

const NOT_CONNECTED_MESSAGE = 'The connection is not ready.';

/**
 * Server-sent events are left out on purpose: some proxies hold each event back until the next one
 * arrives, which delays messages by seconds. Long polling has no such problem when WebSockets are blocked.
 */
const HUB_TRANSPORTS = HttpTransportType.WebSockets | HttpTransportType.LongPolling;

/**
 * The one SignalR connection of a signed-in session. It starts and stops with the session,
 * reconnects with backoff for as long as it takes, and tells listeners each time it is
 * (re)connected so they can fetch what they missed.
 */
@Injectable({ providedIn: 'root' })
export class ChatRealtimeService {
  private readonly authStore = inject(AuthStore);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly window = inject(DOCUMENT).defaultView;

  private readonly connectionState = signal<ConnectionStatus>('idle');
  private readonly browserOnline = signal(this.window?.navigator.onLine ?? true);
  private connection: HubConnection | null = null;
  private startAttempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly messageReceived = new Subject<MessageDto>();
  private readonly messageStatusChanged = new Subject<MessageStatusChange>();
  private readonly conversationUpdated = new Subject<ConversationSummary>();
  private readonly conversationClosed = new Subject<ConversationClosed>();
  private readonly presenceChanged = new Subject<PresenceChange>();
  private readonly typingChanged = new Subject<TypingChange>();
  private readonly settingsChanged = new Subject<PublicChatSettings>();
  private readonly connected = new Subject<void>();

  /** The browser knows it lost the network before the socket notices, so that wins. */
  readonly status = computed<ConnectionStatus>(() => {
    const state = this.connectionState();
    return state !== 'idle' && !this.browserOnline() ? 'offline' : state;
  });

  readonly messageReceived$: Observable<MessageDto> = this.messageReceived.asObservable();
  readonly messageStatusChanged$: Observable<MessageStatusChange> =
    this.messageStatusChanged.asObservable();
  readonly conversationUpdated$: Observable<ConversationSummary> =
    this.conversationUpdated.asObservable();
  readonly conversationClosed$: Observable<ConversationClosed> =
    this.conversationClosed.asObservable();
  readonly presenceChanged$: Observable<PresenceChange> = this.presenceChanged.asObservable();
  readonly typingChanged$: Observable<TypingChange> = this.typingChanged.asObservable();
  readonly settingsChanged$: Observable<PublicChatSettings> = this.settingsChanged.asObservable();
  /** Emits after every successful connect and reconnect: the moment to re-sync. */
  readonly connected$: Observable<void> = this.connected.asObservable();

  constructor() {
    effect(() => {
      const userId = this.authStore.user()?.id ?? null;
      untracked(() => (userId ? void this.connect() : void this.disconnect()));
    });

    const goOnline = (): void => {
      this.browserOnline.set(true);
      this.retryNow();
    };
    const goOffline = (): void => this.browserOnline.set(false);
    this.window?.addEventListener('online', goOnline);
    this.window?.addEventListener('offline', goOffline);

    inject(DestroyRef).onDestroy(() => {
      this.window?.removeEventListener('online', goOnline);
      this.window?.removeEventListener('offline', goOffline);
      void this.disconnect();
    });
  }

  sendText(request: SendTextRequest): Promise<MessageDto> {
    return this.invoke<MessageDto>('SendText', request);
  }

  markDelivered(conversationId: string, upToMessageId: string): Promise<void> {
    return this.invoke<void>('MarkDelivered', conversationId, upToMessageId);
  }

  markSeen(conversationId: string, upToMessageId: string): Promise<void> {
    return this.invoke<void>('MarkSeen', conversationId, upToMessageId);
  }

  setTyping(conversationId: string, isTyping: boolean): Promise<void> {
    return this.invoke<void>('Typing', conversationId, isTyping);
  }

  private invoke<TResult>(method: string, ...args: unknown[]): Promise<TResult> {
    const connection = this.connection;
    if (!connection || connection.state !== HubConnectionState.Connected) {
      return Promise.reject(new Error(NOT_CONNECTED_MESSAGE));
    }
    return connection.invoke<TResult>(method, ...args);
  }

  private async connect(): Promise<void> {
    await this.disconnect();

    const connection = new HubConnectionBuilder()
      .withUrl(`${this.baseUrl}${CHAT_HUB_PATH}`, {
        accessTokenFactory: () => this.authStore.accessToken() ?? '',
        transport: HUB_TRANSPORTS,
      })
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (context) => nextRetryDelay(context.previousRetryCount),
      })
      .configureLogging(LogLevel.None)
      .build();

    connection.on('MessageReceived', (payload: MessageDto) => this.messageReceived.next(payload));
    connection.on('MessageStatusChanged', (payload: MessageStatusChange) =>
      this.messageStatusChanged.next(payload),
    );
    connection.on('ConversationUpdated', (payload: ConversationSummary) =>
      this.conversationUpdated.next(payload),
    );
    connection.on('ConversationClosed', (payload: ConversationClosed) =>
      this.conversationClosed.next(payload),
    );
    connection.on('PresenceChanged', (payload: PresenceChange) =>
      this.presenceChanged.next(payload),
    );
    connection.on('TypingChanged', (payload: TypingChange) => this.typingChanged.next(payload));
    connection.on('SettingsChanged', (payload: PublicChatSettings) =>
      this.settingsChanged.next(payload),
    );

    connection.onreconnecting(() => this.connectionState.set('reconnecting'));
    connection.onreconnected(() => void this.markConnected(connection));
    connection.onclose(() => {
      if (this.connection === connection) {
        this.connectionState.set('reconnecting');
        this.scheduleStart(connection);
      }
    });

    this.connection = connection;
    this.startAttempts = 0;
    this.connectionState.set('connecting');
    await this.start(connection);
  }

  private async start(connection: HubConnection): Promise<void> {
    if (this.connection !== connection || connection.state !== HubConnectionState.Disconnected) {
      return;
    }

    try {
      await connection.start();
      if (this.connection === connection) {
        this.startAttempts = 0;
        await this.markConnected(connection);
      }
    } catch {
      if (this.connection === connection) {
        this.connectionState.set('reconnecting');
        this.scheduleStart(connection);
      }
    }
  }

  private scheduleStart(connection: HubConnection): void {
    this.clearRetryTimer();
    this.startAttempts += 1;
    this.retryTimer = setTimeout(
      () => void this.start(connection),
      nextRetryDelay(this.startAttempts),
    );
  }

  private retryNow(): void {
    const connection = this.connection;
    if (connection && this.retryTimer !== null) {
      this.clearRetryTimer();
      void this.start(connection);
    }
  }

  /**
   * The handshake completes before the server has put the connection in its groups. Ready only
   * returns after that, so listeners re-sync with no gap before the first live event.
   */
  private async markConnected(connection: HubConnection): Promise<void> {
    try {
      await connection.invoke('Ready');
    } catch {
      // Dropped again: the reconnect brings us back here.
      return;
    }
    if (this.connection === connection) {
      this.connectionState.set('connected');
      this.connected.next();
    }
  }

  private async disconnect(): Promise<void> {
    this.clearRetryTimer();
    const connection = this.connection;
    this.connection = null;
    this.connectionState.set('idle');
    await connection?.stop();
  }

  private clearRetryTimer(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }
}
