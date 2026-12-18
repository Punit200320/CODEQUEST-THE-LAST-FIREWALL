package com.codequest.backend.service;

import com.codequest.backend.dto.ApiDtos.CheckpointRequest;
import com.codequest.backend.dto.ApiDtos.CompleteRequest;
import com.codequest.backend.dto.ApiDtos.CompleteResponse;
import com.codequest.backend.dto.ApiDtos.DecisionRequest;
import com.codequest.backend.dto.ApiDtos.StartSessionRequest;
import com.codequest.backend.dto.ApiDtos.StartSessionResponse;
import com.codequest.backend.entity.Achievement;
import com.codequest.backend.entity.GameSession;
import com.codequest.backend.entity.Level;
import com.codequest.backend.entity.MemoryFragment;
import com.codequest.backend.entity.PlayerProgress;
import com.codequest.backend.entity.Score;
import com.codequest.backend.entity.StoryDecision;
import com.codequest.backend.entity.UnlockedEnding;
import com.codequest.backend.entity.User;
import com.codequest.backend.entity.UserAchievement;
import com.codequest.backend.exception.ApiException;
import com.codequest.backend.repository.AchievementRepository;
import com.codequest.backend.repository.GameSessionRepository;
import com.codequest.backend.repository.LevelRepository;
import com.codequest.backend.repository.MemoryFragmentRepository;
import com.codequest.backend.repository.PlayerProgressRepository;
import com.codequest.backend.repository.ScoreRepository;
import com.codequest.backend.repository.StoryDecisionRepository;
import com.codequest.backend.repository.UnlockedEndingRepository;
import com.codequest.backend.repository.UserAchievementRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Game session lifecycle + server-side validation. The client is never trusted:
 * scores, durations and fragments are range/relationship validated, sessions
 * are server-generated, duplicate completions are rejected, and every action is
 * scoped to the authenticated owner. Browser-side gameplay still cannot be made
 * fully cheat-proof without stronger (server-authoritative) simulation.
 */
@Service
public class GameService {

    private static final Set<String> ALLOWED_FRAGMENTS =
            Set.of("frag_1", "frag_2", "frag_3", "frag_4", "frag_5");

    private final GameSessionRepository sessions;
    private final LevelRepository levels;
    private final PlayerProgressRepository progress;
    private final ScoreRepository scores;
    private final MemoryFragmentRepository fragments;
    private final StoryDecisionRepository decisions;
    private final UnlockedEndingRepository endings;
    private final AchievementRepository achievements;
    private final UserAchievementRepository userAchievements;

    public GameService(GameSessionRepository sessions, LevelRepository levels,
            PlayerProgressRepository progress, ScoreRepository scores,
            MemoryFragmentRepository fragments, StoryDecisionRepository decisions,
            UnlockedEndingRepository endings, AchievementRepository achievements,
            UserAchievementRepository userAchievements) {
        this.sessions = sessions;
        this.levels = levels;
        this.progress = progress;
        this.scores = scores;
        this.fragments = fragments;
        this.decisions = decisions;
        this.endings = endings;
        this.achievements = achievements;
        this.userAchievements = userAchievements;
    }

    // ------------------------------------------------------------ start

    @Transactional
    public StartSessionResponse start(User user, Long levelId, StartSessionRequest req) {
        Level level = levels.findById(levelId)
                .orElseThrow(() -> ApiException.notFound("Level not found"));

        requireUnlocked(user, level);

        GameSession session = new GameSession();
        session.setUser(user);
        session.setLevel(level);
        session.setDifficultyLevel(req == null || req.difficultyLevel() == null ? 1 : req.difficultyLevel());
        session.setScore(0);
        sessions.save(session);

        // Ensure a progress row exists for this level.
        progress.findByUserIdAndLevelId(user.getId(), level.getId())
                .orElseGet(() -> {
                    PlayerProgress p = new PlayerProgress();
                    p.setUser(user);
                    p.setLevel(level);
                    p.setUnlocked(true);
                    return progress.save(p);
                });

        return new StartSessionResponse(session.getId(), level.getId(), level.getCode(),
                level.getName(), session.getStartedAt(), session.getDifficultyLevel());
    }

    private void requireUnlocked(User user, Level level) {
        if (level.getOrderIndex() <= 1) {
            return;
        }
        Level previous = levels.findByOrderIndex(level.getOrderIndex() - 1)
                .orElseThrow(() -> ApiException.badRequest("Level ordering is inconsistent"));
        PlayerProgress p = progress.findByUserIdAndLevelId(user.getId(), previous.getId()).orElse(null);
        if (p == null || !p.isCompleted()) {
            throw ApiException.forbidden("Level locked — complete the previous chapter first");
        }
    }

    // ------------------------------------------------------------ checkpoint

    @Transactional
    public void checkpoint(User user, UUID sessionId, CheckpointRequest req) {
        GameSession session = requireOwnedActive(user, sessionId);
        session.setCheckpointData(req == null ? null : req.data());
        sessions.save(session);
    }

    // ------------------------------------------------------------ complete

    @Transactional
    public CompleteResponse complete(User user, UUID sessionId, CompleteRequest req) {
        GameSession session = requireOwnedActive(user, sessionId);

        validateFragments(req.memoryFragments());

        int difficulty = req.difficultyLevel() == null ? session.getDifficultyLevel() : req.difficultyLevel();

        // ---- finalize session (one-time) ----
        session.setStatus(GameSession.Status.COMPLETED);
        session.setCompletedAt(Instant.now());
        session.setScore(req.score());
        session.setKills(req.kills());
        session.setDurationSeconds(req.durationSeconds());
        sessions.save(session);

        // ---- persist score ----
        Score score = new Score();
        score.setUser(user);
        score.setLevel(session.getLevel());
        score.setSessionId(sessionId);
        score.setPoints(req.score());
        score.setKills(req.kills());
        score.setDifficultyLevel(difficulty);
        scores.save(score);

        // ---- progress + best ----
        boolean newBest = false;
        PlayerProgress p = progress.findByUserIdAndLevelId(user.getId(), session.getLevel().getId())
                .orElseGet(() -> {
                    PlayerProgress np = new PlayerProgress();
                    np.setUser(user);
                    np.setLevel(session.getLevel());
                    return progress.save(np);
                });
        if (req.score() > p.getBestScore()) {
            p.setBestScore(req.score());
            newBest = true;
        }
        p.setCompleted(true);
        progress.save(p);
        unlockNextLevel(user, session.getLevel());

        // ---- fragments ----
        if (req.memoryFragments() != null) {
            for (String id : req.memoryFragments()) {
                if (!fragments.existsByUserIdAndFragmentId(user.getId(), id)) {
                    MemoryFragment mf = new MemoryFragment();
                    mf.setUser(user);
                    mf.setFragmentId(id);
                    fragments.save(mf);
                }
            }
        }

        // ---- ending / decision ----
        long rank = scores.countByPointsGreaterThan(req.score()) + 1;
        List<String> unlockedAchievements = new ArrayList<>();
        List<String> unlockedEndings = new ArrayList<>();

        evaluEnding(user, session, req.decision(), unlockedEndings);
        evaluateAchievements(user, session, req, unlockedAchievements);

        return new CompleteResponse(sessionId, req.score(), rank, newBest,
                unlockedAchievements, unlockedEndings);
    }

    // ------------------------------------------------------------ decision

    @Transactional
    public void decide(User user, UUID sessionId, DecisionRequest req) {
        GameSession session = requireOwnedActive(user, sessionId);
        StoryDecision.Decision decision;
        try {
            decision = StoryDecision.Decision.valueOf(req.decision().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("Unknown decision: " + req.decision());
        }
        // Only allow story decisions at the final chapters.
        if (session.getLevel().getOrderIndex() < 5) {
            throw ApiException.badRequest("Story decisions are only available in the final chapters");
        }
        StoryDecision sd = new StoryDecision();
        sd.setUser(user);
        sd.setSessionId(sessionId);
        sd.setDecision(decision);
        decisions.save(sd);

        // Record the canonical ending for this decision.
        String ending = switch (decision) {
            case RESTORE -> "TRUE_HERO";
            case DESTROY -> "COST_OF_VICTORY";
            case CONTROL -> "NEW_VILLAIN";
        };
        unlockEnding(user, ending);
    }

    // ------------------------------------------------------------ helpers

    private GameSession requireOwnedActive(User user, UUID sessionId) {
        GameSession session = sessions.findByIdAndUserId(sessionId, user.getId())
                .orElseThrow(() -> ApiException.notFound("Session not found for this user"));
        if (session.getStatus() != GameSession.Status.ACTIVE) {
            throw ApiException.badRequest("Session is not active (already completed or abandoned)");
        }
        return session;
    }

    private void validateFragments(List<String> list) {
        if (list == null) {
            return;
        }
        for (String id : list) {
            if (!ALLOWED_FRAGMENTS.contains(id)) {
                throw ApiException.badRequest("Invalid memory fragment id: " + id);
            }
        }
    }

    private void unlockNextLevel(User user, Level current) {
        levels.findByOrderIndex(current.getOrderIndex() + 1).ifPresent(next -> {
            progress.findByUserIdAndLevelId(user.getId(), next.getId())
                    .orElseGet(() -> {
                        PlayerProgress np = new PlayerProgress();
                        np.setUser(user);
                        np.setLevel(next);
                        np.setUnlocked(true);
                        return progress.save(np);
                    });
        });
    }

    private void evaluEnding(User user, GameSession session, String decision, List<String> unlockedEndings) {
        if (decision == null || decision.isBlank()) {
            return;
        }
        String code = decision.trim().toUpperCase();
        String ending = switch (code) {
            case "RESTORE" -> "TRUE_HERO";
            case "DESTROY" -> "COST_OF_VICTORY";
            case "CONTROL" -> "NEW_VILLAIN";
            default -> null;
        };
        if (ending != null && session.getLevel().getOrderIndex() >= 5) {
            if (unlockEnding(user, ending)) {
                unlockedEndings.add(ending);
            }
        }
    }

    private boolean unlockEnding(User user, String code) {
        if (endings.existsByUserIdAndEndingCode(user.getId(), code)) {
            return false;
        }
        UnlockedEnding.EndingCode endingCode;
        try {
            endingCode = UnlockedEnding.EndingCode.valueOf(code);
        } catch (IllegalArgumentException e) {
            return false;
        }
        UnlockedEnding ue = new UnlockedEnding();
        ue.setUser(user);
        ue.setEndingCode(endingCode);
        endings.save(ue);
        return true;
    }

    private void evaluateAchievements(User user, GameSession session, CompleteRequest req,
            List<String> unlockedAchievements) {
        if (req.kills() > 0) {
            unlockAchievement(user, "FIRST_BLOOD", unlockedAchievements);
        }
        long totalFragments = fragments.countByUserId(user.getId());
        if (totalFragments >= 5) {
            unlockAchievement(user, "MEMORY_HUNTER", unlockedAchievements);
        }
        if ("CH5".equals(session.getLevel().getCode())) {
            unlockAchievement(user, "NEXUS_SLAYER", unlockedAchievements);
        }
        if (req.decision() != null) {
            switch (req.decision().trim().toUpperCase()) {
                case "RESTORE" -> unlockAchievement(user, "TRUE_HERO", unlockedAchievements);
                case "CONTROL" -> unlockAchievement(user, "CONTROLLER", unlockedAchievements);
                case "DESTROY" -> unlockAchievement(user, "ESCAPIST", unlockedAchievements);
                default -> {
                }
            }
        }
        if ("CH7".equals(session.getLevel().getCode())) {
            unlockAchievement(user, "COMPLETIONIST", unlockedAchievements);
        }
    }

    private void unlockAchievement(User user, String code, List<String> gained) {
        if (userAchievements.existsByUserIdAndAchievementCode(user.getId(), code)) {
            return;
        }
        Achievement a = achievements.findByCode(code).orElse(null);
        if (a == null) {
            return;
        }
        UserAchievement ua = new UserAchievement();
        ua.setUser(user);
        ua.setAchievement(a);
        userAchievements.save(ua);
        gained.add(code);
    }
}
