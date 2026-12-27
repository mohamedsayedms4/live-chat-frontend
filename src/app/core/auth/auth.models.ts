export type UserRole = 'Admin' | 'User';

export interface CurrentUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly role: UserRole;
}

export interface AuthResponse {
  readonly accessToken: string;
  readonly expiresAt: string;
  readonly user: CurrentUser;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface RegisterRequest {
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
}
