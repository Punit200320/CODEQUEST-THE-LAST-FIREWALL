package com.codequest.backend.repository;

import com.codequest.backend.entity.PlayerProgress;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlayerProgressRepository extends JpaRepository<PlayerProgress, Long> {

    Optional<PlayerProgress> findByUserIdAndLevelId(Long userId, Long levelId);

    List<PlayerProgress> findAllByUserId(Long userId);

    boolean existsByUserIdAndLevelId(Long userId, Long levelId);
}
