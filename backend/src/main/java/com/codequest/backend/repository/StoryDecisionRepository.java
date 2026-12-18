package com.codequest.backend.repository;

import com.codequest.backend.entity.StoryDecision;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoryDecisionRepository extends JpaRepository<StoryDecision, Long> {

    List<StoryDecision> findAllByUserIdOrderByMadeAtDesc(Long userId);
}
