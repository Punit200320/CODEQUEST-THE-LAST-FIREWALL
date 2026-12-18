package com.codequest.backend.repository;

import com.codequest.backend.entity.UnlockedEnding;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UnlockedEndingRepository extends JpaRepository<UnlockedEnding, Long> {

    List<UnlockedEnding> findAllByUserIdOrderByUnlockedAtDesc(Long userId);

    boolean existsByUserIdAndEndingCode(Long userId, String endingCode);
}
