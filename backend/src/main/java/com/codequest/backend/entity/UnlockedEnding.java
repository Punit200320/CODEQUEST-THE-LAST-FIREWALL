package com.codequest.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
        name = "unlocked_endings",
        uniqueConstraints = @UniqueConstraint(name = "uq_ending_user", columnNames = {"user_id", "ending_code"}))
public class UnlockedEnding {

    public enum EndingCode {
        TRUE_HERO, COST_OF_VICTORY, RISE_OF_KAAL, FALLEN_HERO, NEW_VILLAIN, FALSE_VICTORY
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "ending_code", nullable = false, length = 40)
    private EndingCode endingCode;

    @Column(name = "unlocked_at", nullable = false, updatable = false)
    private Instant unlockedAt;

    public UnlockedEnding() {
    }

    @PrePersist
    void prePersist() {
        if (unlockedAt == null) unlockedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public EndingCode getEndingCode() { return endingCode; }
    public void setEndingCode(EndingCode endingCode) { this.endingCode = endingCode; }
    public Instant getUnlockedAt() { return unlockedAt; }
    public void setUnlockedAt(Instant unlockedAt) { this.unlockedAt = unlockedAt; }
}
