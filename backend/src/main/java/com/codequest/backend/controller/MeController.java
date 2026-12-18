package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos.AchievementDto;
import com.codequest.backend.dto.ApiDtos.ScoreEntryDto;
import com.codequest.backend.entity.User;
import com.codequest.backend.security.CustomUserDetailsService;
import com.codequest.backend.security.SecurityUtils;
import com.codequest.backend.service.PlayerService;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Root-level meta endpoints (my scores, achievements). */
@RestController
public class MeController {

    private final PlayerService playerService;
    private final CustomUserDetailsService users;

    public MeController(PlayerService playerService, CustomUserDetailsService users) {
        this.playerService = playerService;
        this.users = users;
    }

    @GetMapping("/api/my-scores")
    public List<ScoreEntryDto> myScores(Authentication auth) {
        User user = users.loadById(SecurityUtils.currentUserId(auth));
        return playerService.myScores(user);
    }

    @GetMapping("/api/achievements")
    public List<AchievementDto> achievements(Authentication auth) {
        User user = users.loadById(SecurityUtils.currentUserId(auth));
        return playerService.achievements(user);
    }
}
