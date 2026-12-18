package com.codequest.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(
        name = "memory_fragments",
        uniqueConstraints = @UniqueConstraint(name = "uq_fragment_user", columnNames = {"user_id", "fragment_id"}))
public class MemoryFragment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "fragment_id", nullable = false, length = 40)
    private String fragmentId;

    @Column(name = "collected_at", nullable = false, updatable = false)
    private Instant collectedAt;

    public MemoryFragment() {
    }

    @PrePersist
    void prePersist() {
        if (collectedAt == null) collectedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getFragmentId() { return fragmentId; }
    public void setFragmentId(String fragmentId) { this.fragmentId = fragmentId; }
    public Instant getCollectedAt() { return collectedAt; }
    public void setCollectedAt(Instant collectedAt) { this.collectedAt = collectedAt; }
}
