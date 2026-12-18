package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos.LevelDto;
import com.codequest.backend.entity.Level;
import com.codequest.backend.entity.PlayerProgress;
import com.codequest.backend.entity.User;
import com.codequest.backend.mapper.LevelMapper;
import com.codequest.backend.repository.LevelRepository;
import com.codequest.backend.repository.PlayerProgressRepository;
import com.codequest.backend.security.CustomUserDetailsService;
import com.codequest.backend.security.SecurityUtils;
import java.util.ArrayList;
import java.util.List;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/levels")
public class LevelController {

    private final LevelRepository levels;
    private final PlayerProgressRepository progress;
    private final CustomUserDetailsService users;

    public LevelController(LevelRepository levels, PlayerProgressRepository progress,
            CustomUserDetailsService users) {
        this.levels = levels;
        this.progress = progress;
        this.users = users;
    }

    @GetMapping
    public List<LevelDto> list(Authentication auth) {
        User user = users.loadById(SecurityUtils.currentUserId(auth));
        boolean previousCompleted = true;
        List<LevelDto> out = new ArrayList<>();
        for (Level l : levels.findAllByOrderByOrderIndexAsc()) {
            boolean unlocked = previousCompleted;
            PlayerProgress p = progress.findByUserIdAndLevelId(user.getId(), l.getId()).orElse(null);
            boolean completed = p != null && p.isCompleted();
            out.add(LevelMapper.toDto(l, unlocked, completed));
            previousCompleted = completed;
        }
        return out;
    }
}
