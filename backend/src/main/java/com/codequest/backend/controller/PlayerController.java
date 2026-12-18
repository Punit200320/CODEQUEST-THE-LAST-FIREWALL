package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos.AchievementDto;
import com.codequest.backend.dto.ApiDtos.EndingDto;
import com.codequest.backend.dto.ApiDtos.FragmentDto;
import com.codequest.backend.dto.ApiDtos.ProgressDto;
import com.codequest.backend.dto.ApiDtos.ScoreEntryDto;
import com.codequest.backend.dto.ApiDtos.UserProfileDto;
import com.codequest.backend.entity.User;
import com.codequest.backend.security.CustomUserDetailsService;
import com.codequest.backend.security.SecurityUtils;
import com.codequest.backend.service.PlayerService;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/player")
public class PlayerController {

    private final PlayerService playerService;
    private final CustomUserDetailsService users;

    public PlayerController(PlayerService playerService, CustomUserDetailsService users) {
        this.playerService = playerService;
        this.users = users;
    }

    private User me(Authentication auth) {
        return users.loadById(SecurityUtils.currentUserId(auth));
    }

    @GetMapping("/profile")
    public UserProfileDto profile(Authentication auth) {
        return playerService.profile(me(auth));
    }

    @GetMapping("/progress")
    public List<ProgressDto> progress(Authentication auth) {
        return playerService.progress(me(auth));
    }

    @GetMapping("/fragments")
    public List<FragmentDto> fragments(Authentication auth) {
        return playerService.fragments(me(auth));
    }

    @GetMapping("/endings")
    public List<EndingDto> endings(Authentication auth) {
        return playerService.endings(me(auth));
    }
}
