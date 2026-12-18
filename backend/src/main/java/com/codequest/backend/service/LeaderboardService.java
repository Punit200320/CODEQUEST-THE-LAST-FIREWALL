package com.codequest.backend.service;

import com.codequest.backend.dto.ApiDtos.ScoreEntryDto;
import com.codequest.backend.entity.Level;
import com.codequest.backend.entity.Score;
import com.codequest.backend.repository.ScoreRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeaderboardService {

    private final ScoreRepository scores;

    public LeaderboardService(ScoreRepository scores) {
        this.scores = scores;
    }

    @Transactional(readOnly = true)
    public List<ScoreEntryDto> top20() {
        List<Score> all = scores.findTop20ByOrderByPointsDesc();
        List<ScoreEntryDto> out = new ArrayList<>();
        for (int i = 0; i < all.size(); i++) {
            Score s = all.get(i);
            Level l = s.getLevel();
            out.add(new ScoreEntryDto((long) (i + 1), s.getUser().getUsername(), s.getPoints(),
                    s.getKills(), l == null ? null : l.getId(), l == null ? null : l.getName(),
                    s.getCreatedAt()));
        }
        return out;
    }
}
