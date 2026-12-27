import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/app-config';
import {
  ChatSettings,
  ConversationListQuery,
  ConversationPage,
  ConversationSummary,
  InboxStats,
  MessageDto,
  MessagePage,
  PublicChatSettings,
  SupportStatus,
} from './chat.models';

export interface UploadRequest {
  readonly conversationId: string;
  readonly clientMessageId: string;
  readonly file: Blob;
  readonly fileName: string;
  readonly durationSeconds?: number;
}

@Injectable({ providedIn: 'root' })
export class ChatApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getConversations(query: ConversationListQuery): Observable<ConversationPage> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<ConversationPage>(`${this.baseUrl}/api/conversations`, { params });
  }

  getConversation(conversationId: string): Observable<ConversationSummary> {
    return this.http.get<ConversationSummary>(
      `${this.baseUrl}/api/conversations/${conversationId}`,
    );
  }

  getMessages(conversationId: string, limit: number, before?: string): Observable<MessagePage> {
    let params = new HttpParams().set('limit', limit);
    if (before) {
      params = params.set('before', before);
    }
    return this.http.get<MessagePage>(
      `${this.baseUrl}/api/conversations/${conversationId}/messages`,
      { params },
    );
  }

  startConversation(): Observable<ConversationSummary> {
    return this.http.post<ConversationSummary>(`${this.baseUrl}/api/conversations`, null);
  }

  closeConversation(conversationId: string): Observable<ConversationSummary> {
    return this.http.post<ConversationSummary>(
      `${this.baseUrl}/api/conversations/${conversationId}/close`,
      null,
    );
  }

  getInboxStats(): Observable<InboxStats> {
    return this.http.get<InboxStats>(`${this.baseUrl}/api/conversations/stats`);
  }

  getSupportStatus(): Observable<SupportStatus> {
    return this.http.get<SupportStatus>(`${this.baseUrl}/api/presence/support`);
  }

  getPublicSettings(): Observable<PublicChatSettings> {
    return this.http.get<PublicChatSettings>(`${this.baseUrl}/api/settings/public`);
  }

  getSettings(): Observable<ChatSettings> {
    return this.http.get<ChatSettings>(`${this.baseUrl}/api/settings`);
  }

  updateSettings(settings: ChatSettings): Observable<ChatSettings> {
    return this.http.put<ChatSettings>(`${this.baseUrl}/api/settings`, settings);
  }

  uploadAttachment(request: UploadRequest): Observable<HttpEvent<MessageDto>> {
    const form = new FormData();
    form.append('file', request.file, request.fileName);
    form.append('clientMessageId', request.clientMessageId);
    if (request.durationSeconds !== undefined) {
      form.append('durationSeconds', request.durationSeconds.toFixed(2));
    }

    return this.http.post<MessageDto>(
      `${this.baseUrl}/api/conversations/${request.conversationId}/attachments`,
      form,
      { observe: 'events', reportProgress: true },
    );
  }

  downloadAttachment(messageId: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/api/attachments/${messageId}`, { responseType: 'blob' });
  }
}
