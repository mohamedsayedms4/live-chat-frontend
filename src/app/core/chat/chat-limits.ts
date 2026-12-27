/** Mirrors the server's limits so the client can stop a request it would reject anyway. */
export const MESSAGE_STORAGE_MAX_LENGTH = 4000;
export const MESSAGE_PAGE_SIZE = 30;
export const CONVERSATION_PAGE_SIZE = 30;
export const SEARCH_MAX_LENGTH = 100;

/** Ranges the settings page accepts, the same as the server's. */
export const SETTINGS_RANGES = {
  maxUserMessageLength: { min: 1, max: MESSAGE_STORAGE_MAX_LENGTH },
  maxUserVoiceSeconds: { min: 5, max: 600 },
  inactivityWarningSeconds: { min: 10, max: 3600 },
  inactivityCloseSeconds: { min: 10, max: 3600 },
  maxFileSizeMb: { min: 1, max: 50 },
} as const;

export type SettingsField = keyof typeof SETTINGS_RANGES;
