package com.codequest.backend.service;

import com.codequest.backend.dto.ApiDtos.AchievementDto;
import com.codequest.backend.dto.ApiDtos.EndingDto;
import com.codequest.backend.dto.ApiDtos.FragmentDto;
import com.codequest.backend.dto.ApiDtos.ProgressDto;
import com.codequest.backend.dto.ApiDtos.ScoreEntryDto;
import com.codequest.backend.dto.ApiDtos.UserProfileDto;
import com.codequest.backend.entity.Achievement;
import com.codequest.backend.entity.Level;
import com.codequest.backend.entity.PlayerProgress;
import com.codequest.backend.entity.Score;
import com.codequest.backend.entity.User;
import com.codequest.backend.mapper.UserMapper;
import com.codequest.backend.repository.AchievementRepository;
import com.codequest.backend.repository.LevelRepository;
import com.codequest.backend.repository.MemoryFragmentRepository;
import com.codequest.backend.repository.PlayerProgressRepository;
import com.codequest.backend.repository.ScoreRepository;
import com.codequest.backend.repository.UnlockedEndingRepository;
import com.codequest.backend.repository.UserAchievementRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PlayerService {

    private final LevelRepository levels;
    private final PlayerProgressRepository progress;
    private final ScoreRepository scores;
    private final MemoryFragmentRepository fragments;
    private final AchievementRepository achievements;
    private final UserAchievementRepository userAchievements;
    private final UnlockedEndingRepository endings;

    public PlayerService(LevelRepository levels, PlayerProgressRepository progress,
            ScoreRepository scores, MemoryFragmentRepository fragments,
            AchievementRepository achievements, UserAchievementRepository userAchievements,
            UnlockedEndingRepository endings) {
        this.levels = levels;
        this.progress = progress;
        this.scores = scores;
        this.fragments = fragments;
        this.achievements = achievements;
        this.userAchievements = userAchievements;
        this.endings = endings;
    }

    @Transactional(readOnly = true)
    public UserProfileDto profile(User user) {
        return UserMapper.toProfile(user,
                fragments.countByUserId(user.getId()),
                endings.findAllByUserIdOrderByUnlockedAtDesc(user.getId()).size());
    }

    @Transactional(readOnly = true)
    public List<ProgressDto> progress(User user) {
        List<Level> all = levels.findAllByOrderByOrderIndexAsc();
        List<ProgressDto> out = new ArrayList<>();
        boolean previousCompleted = true;
        for (Level l : all) {
            boolean unlocked = previousCompleted;
            PlayerProgress p = progress.findByUserIdAndLevelId(user.getId(), l.getId()).orElse(null);
            boolean completed = p != null && p.isCompleted();
            int best = p == null ? 0 : p.getBestScore();
            out.add(new ProgressDto(l.getId(), l.getCode(), l.getName(), l.getOrderIndex(),
                    unlocked, completed, best));
            previousCompleted = completed;
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<ScoreEntryDto> myScores(User user) {
        List<Score> mine = scores.findByUserIdOrderByPointsDesc(user.getId());
        List<ScoreEntryDto> out = new ArrayList<>();
        for (int i = 0; i < mine.size(); i++) {
            Score s = mine.get(i);
            Level l = s.getLevel();
            out.add(new ScoreEntryDto((long) (i + 1), user.getUsername(), s.getPoints(),
                    s.getKills(), l == null ? null : l.getId(), l == null ? null : l.getName(),
                    s.getCreatedAt()));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<AchievementDto> achievements(User user) {
        List<Achievement> all = achievements.findAllByOrderByTitleAsc();
        List<AchievementDto> out = new ArrayList<>();
        for (Achievement a : all) {
            boolean unlocked = userAchievements.existsByUserIdAndAchievementCode(user.getId(), a.getCode());
            out.add(new AchievementDto(a.getCode(), a.getTitle(), a.getDescription(), unlocked, null));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<EndingDto> endings(User user) {
        return endings.findAllByUserIdOrderByUnlockedAtDesc(user.getId()).stream()
                .map(e -> new EndingDto(e.getEndingCode().name(), e.getUnlockedAt()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<FragmentDto> fragments(User user) {
        return fragments.findAllByUserId(user.getId()).stream()
                .map(f -> new FragmentDto(f.getFragmentId(), f.getCollectedAt()))
                .toList();
    }
}
