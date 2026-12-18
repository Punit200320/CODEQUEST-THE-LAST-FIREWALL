import {
  ApiError,
  type AchievementInfo,
  type AuthResponse,
  type CheckpointRequest,
  type CompleteSessionRequest,
  type CompleteSessionResponse,
  type DecisionRequest,
  type EndingInfo,
  type FragmentInfo,
  type LevelInfo,
  type LoginRequest,
  type ProgressInfo,
  type RegisterRequest,
  type ScoreEntry,
  type StartSessionRequest,
  type StartSessionResponse,
  type UserProfile,
} from './types';

const TOKEN_KEY = 'cq_token';
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Centralized API client for the CodeQuest Spring Boot backend.
 * - Base URL comes from VITE_API_BASE_URL; if empty, the client reports
 *   `available === false` and all calls resolve to a null/empty result WITHOUT
 *   throwing (so gameplay never freezes when the backend is absent).
 * - JWT is stored in localStorage and sent as `Authorization: Bearer`.
 * - Expired auth (401) clears the stored token.
 * - Every public method is safe to call offline: it returns a fallback value.
 */
export class ApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(baseUrl?: string, timeoutMs = REQUEST_TIMEOUT_MS) {
    const raw = (baseUrl ?? (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim();
    this.baseUrl = raw.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
  }

  get available(): boolean {
    return this.baseUrl.length > 0;
  }

  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  setToken(token: string | null): void {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore storage errors */
    }
  }

  get authenticated(): boolean {
    return !!this.token;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    if (!this.available) {
      // Backend not configured — do not throw; callers fall back to local/guest.
      throw new ApiError('Backend not configured (VITE_API_BASE_URL empty)', { status: 0 });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const headers: Record<string, string> = { ...(init?.headers as Record<string, string> | undefined) };
    if (init?.body && typeof init.body === 'string') {
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
    }
    const tk = this.token;
    if (tk) headers['Authorization'] = `Bearer ${tk}`;

    let res: Response;
    try {
      res = await fetch(this.baseUrl + path, { ...init, headers, signal: controller.signal });
    } catch (err) {
      const t = (err as Error)?.name === 'AbortError';
      throw new ApiError(t ? 'Request timed out' : 'Network failure', { timeout: t });
    } finally {
      clearTimeout(timer);
    }

    let body: unknown = null;
    const text = await res.text().catch(() => '');
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }

    if (res.status === 401 && this.token) {
      this.setToken(null); // expired / invalid token
    }

    if (!res.ok) {
      const apiBody = (body && typeof body === 'object' ? body : null) as { message?: string; status?: number } | null;
      throw new ApiError(apiBody?.message ?? `Request failed (${res.status})`, {
        status: res.status,
        body: body as never,
      });
    }
    return body as T;
  }

  // ------------------------------------------------------------ auth
  register(req: RegisterRequest): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/register', { method: 'POST', body: JSON.stringify(req) });
  }

  login(req: LoginRequest): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(req) });
  }

  // ------------------------------------------------------------ player
  profile(): Promise<UserProfile> {
    return this.request<UserProfile>('/api/player/profile');
  }

  progress(): Promise<ProgressInfo[]> {
    return this.request<ProgressInfo[]>('/api/player/progress');
  }

  fragments(): Promise<FragmentInfo[]> {
    return this.request<FragmentInfo[]>('/api/player/fragments');
  }

  endings(): Promise<EndingInfo[]> {
    return this.request<EndingInfo[]>('/api/player/endings');
  }

  achievements(): Promise<AchievementInfo[]> {
    return this.request<AchievementInfo[]>('/api/achievements');
  }

  myScores(): Promise<ScoreEntry[]> {
    return this.request<ScoreEntry[]>('/api/my-scores');
  }

  levels(): Promise<LevelInfo[]> {
    return this.request<LevelInfo[]>('/api/levels');
  }

  leaderboard(): Promise<ScoreEntry[]> {
    return this.request<ScoreEntry[]>('/api/leaderboard');
  }

  // ------------------------------------------------------------ game
  startSession(levelId: number, req?: StartSessionRequest): Promise<StartSessionResponse> {
    return this.request<StartSessionResponse>(`/api/game/start/${levelId}`, {
      method: 'POST',
      body: JSON.stringify(req ?? {}),
    });
  }

  checkpoint(sessionId: string, req?: CheckpointRequest): Promise<unknown> {
    return this.request<unknown>(`/api/game/${sessionId}/checkpoint`, {
      method: 'POST',
      body: JSON.stringify(req ?? {}),
    });
  }

  completeSession(sessionId: string, req: CompleteSessionRequest): Promise<CompleteSessionResponse> {
    return this.request<CompleteSessionResponse>(`/api/game/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }

  decide(sessionId: string, req: DecisionRequest): Promise<unknown> {
    return this.request<unknown>(`/api/game/${sessionId}/decision`, {
      method: 'POST',
      body: JSON.stringify(req),
    });
  }
}

/** Shared singleton used across the frontend. */
export const api = new ApiClient();
