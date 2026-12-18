package com.codequest.backend.repository;

import com.codequest.backend.entity.UserAchievement;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserAchievementRepository extends JpaRepository<UserAchievement, Long> {

    List<UserAchievement> findAllByUserId(Long userId);

    boolean existsByUserIdAndAchievementCode(Long userId, String code);
}
