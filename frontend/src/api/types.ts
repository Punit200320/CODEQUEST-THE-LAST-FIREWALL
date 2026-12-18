/**
 * Typed contracts mirroring the Spring Boot backend DTOs (com.codequest.backend.dto.ApiDtos).
 * Keep in sync with backend/src/main/java/com/codequest/backend/dto/ApiDtos.java
 */

export interface AuthResponse {
  token: string;
  username: string;
  email: string;
  role: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  role: string;
  fragmentCount: number;
  endingsUnlocked: number;
}

export interface LevelInfo {
  id: number;
  code: string;
  name: string;
  orderIndex: number;
  zone: string | null;
  unlocked: boolean;
  completed: boolean;
}

export interface ProgressInfo {
  levelId: number;
  code: string;
  name: string;
  orderIndex: number;
  unlocked: boolean;
  completed: boolean;
  bestScore: number;
}

export interface FragmentInfo {
  fragmentId: string;
  collectedAt: string;
}

export interface EndingInfo {
  endingCode: string;
  unlockedAt: string;
}

export interface AchievementInfo {
  code: string;
  title: string;
  description: string | null;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface ScoreEntry {
  rank: number | null;
  username: string;
  points: number;
  kills: number;
  levelId: number | null;
  levelName: string | null;
  createdAt: string;
}

export interface StartSessionRequest {
  difficultyLevel?: number;
}

export interface StartSessionResponse {
  sessionId: string;
  levelId: number;
  levelCode: string;
  levelName: string;
  startedAt: string;
  difficultyLevel: number;
}

export interface CheckpointRequest {
  data?: string;
}

export interface CompleteSessionRequest {
  score: number;
  kills: number;
  durationSeconds: number;
  difficultyLevel?: number;
  memoryFragments?: string[];
  decision?: string;
}

export interface CompleteSessionResponse {
  sessionId: string;
  score: number;
  rank: number;
  newBest: boolean;
  unlockedAchievements: string[];
  unlockedEndings: string[];
}

export interface DecisionRequest {
  decision: string;
}

export interface ApiErrorBody {
  status: number;
  error: string;
  message: string;
  path: string;
}

/** Normalized client error (never throws raw network/JSON). */
export class ApiError extends Error {
  readonly status: number;
  readonly body?: ApiErrorBody;
  readonly timeout: boolean;
  constructor(message: string, opts?: { status?: number; body?: ApiErrorBody; timeout?: boolean }) {
    super(message);
    this.name = 'ApiError';
    this.status = opts?.status ?? 0;
    this.body = opts?.body;
    this.timeout = opts?.timeout ?? false;
  }
}
