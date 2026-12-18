package com.codequest.backend.repository;

import com.codequest.backend.entity.MemoryFragment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MemoryFragmentRepository extends JpaRepository<MemoryFragment, Long> {

    List<MemoryFragment> findAllByUserId(Long userId);

    boolean existsByUserIdAndFragmentId(Long userId, String fragmentId);

    long countByUserId(Long userId);
}
