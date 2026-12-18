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
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "scores")
public class Score {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "level_id")
    private Level level;

    @Column(name = "session_id", columnDefinition = "uuid")
    private UUID sessionId;

    @Column(nullable = false)
    private int points;

    @Column(nullable = false)
    private int kills = 0;

    @Column(name = "difficulty_level", nullable = false)
    private int difficultyLevel = 1;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public Score() {
    }

    public Score(Long id, User user, Level level, UUID sessionId, int points, int kills, int difficultyLevel, Instant createdAt) {
        this.id = id;
        this.user = user;
        this.level = level;
        this.sessionId = sessionId;
        this.points = points;
        this.kills = kills;
        this.difficultyLevel = difficultyLevel;
        this.createdAt = createdAt;
    }

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Level getLevel() { return level; }
    public void setLevel(Level level) { this.level = level; }
    public UUID getSessionId() { return sessionId; }
    public void setSessionId(UUID sessionId) { this.sessionId = sessionId; }
    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = points; }
    public int getKills() { return kills; }
    public void setKills(int kills) { this.kills = kills; }
    public int getDifficultyLevel() { return difficultyLevel; }
    public void setDifficultyLevel(int difficultyLevel) { this.difficultyLevel = difficultyLevel; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
