package com.codequest.backend.repository;

import com.codequest.backend.entity.Achievement;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AchievementRepository extends JpaRepository<Achievement, Long> {

    List<Achievement> findAllByOrderByTitleAsc();

    Optional<Achievement> findByCode(String code);
}
