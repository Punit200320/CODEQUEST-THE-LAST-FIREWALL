package com.codequest.backend.repository;

import com.codequest.backend.entity.Level;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LevelRepository extends JpaRepository<Level, Long> {

    List<Level> findAllByOrderByOrderIndexAsc();

    Optional<Level> findByOrderIndex(int orderIndex);

    Optional<Level> findByCode(String code);

    boolean existsByCode(String code);
}
