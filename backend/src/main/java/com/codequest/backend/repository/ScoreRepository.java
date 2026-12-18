package com.codequest.backend.repository;

import com.codequest.backend.entity.Score;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ScoreRepository extends JpaRepository<Score, Long> {

    List<Score> findTop20ByOrderByPointsDesc();

    List<Score> findByUserIdOrderByPointsDesc(Long userId);

    /** Number of scores strictly better than the given points (for ranking). */
    long countByPointsGreaterThan(int points);
}
