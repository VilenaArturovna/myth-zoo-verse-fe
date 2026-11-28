export type Role = 'user' | 'reviewer' | 'admin';
export interface User {
  id: string;
  firstName: string | null;
  username: string | null;
  hasPassword: boolean;
  email: string | null;
  emailVerifiedAt: string | null;
  avatarUrl: string | null;
  role: Role;
  totalStitches: number;
  createdAt: string;
  updatedAt: string;
}
export interface Session { accessToken: string; expiresIn: number; user: User }
export interface Credentials { email: string; password: string }
export interface TelegramAttempt { attemptId: string; nonce: string; clientId: string; scope: string[]; expiresAt: string }

export interface Registration extends Credentials { firstName: string; username: string }
