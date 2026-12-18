package com.codequest.backend.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * API data-transfer objects. Explicitly NOT JPA entities, so sensitive fields
 * (e.g. password hashes) can never leak to clients.
 */
public final class ApiDtos {

    private ApiDtos() {
    }

    // ------------------------------------------------------------ auth

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 50) String username,
            @NotBlank @Email @Size(max = 120) String email,
            @NotBlank @Size(min = 8, max = 72) String password) {
    }

    public record LoginRequest(
            @NotBlank String username,
            @NotBlank String password) {
    }

    public record AuthResponse(String token, String username, String email, String role) {
    }

    public record UserProfileDto(Long id, String username, String email, String role,
            long fragmentCount, int endingsUnlocked) {
    }

    // ------------------------------------------------------------ levels

    public record LevelDto(Long id, String code, String name, int orderIndex, String zone,
            boolean unlocked, boolean completed) {
    }

    // ------------------------------------------------------------ game

    public record StartSessionRequest(@Min(1) @Max(10) Integer difficultyLevel) {
    }

    public record StartSessionResponse(UUID sessionId, Long levelId, String levelCode,
            String levelName, Instant startedAt, int difficultyLevel) {
    }

    public record CheckpointRequest(@Size(max = 64_000) String data) {
    }

    public record CompleteRequest(
            @Min(0) @Max(1_000_000) int score,
            @Min(0) @Max(100_000) int kills,
            @Min(0) @Max(86_400) int durationSeconds,
            @Min(1) @Max(10) Integer difficultyLevel,
            @Size(max = 5) List<@NotBlank String> memoryFragments,
            String decision) {
    }

    public record CompleteResponse(UUID sessionId, int score, long rank, boolean newBest,
            List<String> unlockedAchievements, List<String> unlockedEndings) {
    }

    // ------------------------------------------------------------ scores / leaderboard

    public record ScoreEntryDto(Long rank, String username, int points, int kills,
            Long levelId, String levelName, Instant createdAt) {
    }

    // ------------------------------------------------------------ progress / meta

    public record ProgressDto(Long levelId, String code, String name, int orderIndex,
            boolean unlocked, boolean completed, int bestScore) {
    }

    public record AchievementDto(String code, String title, String description,
            boolean unlocked, Instant unlockedAt) {
    }

    public record EndingDto(String endingCode, Instant unlockedAt) {
    }

    public record FragmentDto(String fragmentId, Instant collectedAt) {
    }

    public record DecisionRequest(@NotBlank String decision) {
    }

    // ------------------------------------------------------------ errors

    public record ErrorBody(int status, String error, String message, String path) {
    }
}
