package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos.ScoreEntryDto;
import com.codequest.backend.service.LeaderboardService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {

    private final LeaderboardService leaderboardService;

    public LeaderboardController(LeaderboardService leaderboardService) {
        this.leaderboardService = leaderboardService;
    }

    @GetMapping
    public List<ScoreEntryDto> top() {
        return leaderboardService.top20();
    }
}
