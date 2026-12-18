package com.codequest.backend.repository;

import com.codequest.backend.entity.GameSession;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameSessionRepository extends JpaRepository<GameSession, UUID> {

    Optional<GameSession> findByIdAndUserId(UUID id, Long userId);

    List<GameSession> findByUserIdOrderByStartedAtDesc(Long userId);
}
