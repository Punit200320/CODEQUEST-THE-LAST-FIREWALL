package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos.CheckpointRequest;
import com.codequest.backend.dto.ApiDtos.CompleteRequest;
import com.codequest.backend.dto.ApiDtos.CompleteResponse;
import com.codequest.backend.dto.ApiDtos.DecisionRequest;
import com.codequest.backend.dto.ApiDtos.StartSessionRequest;
import com.codequest.backend.dto.ApiDtos.StartSessionResponse;
import com.codequest.backend.entity.User;
import com.codequest.backend.security.CustomUserDetailsService;
import com.codequest.backend.security.SecurityUtils;
import com.codequest.backend.service.GameService;
import jakarta.validation.Valid;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/game")
public class GameController {

    private final GameService gameService;
    private final CustomUserDetailsService users;

    public GameController(GameService gameService, CustomUserDetailsService users) {
        this.gameService = gameService;
        this.users = users;
    }

    private User me(Authentication auth) {
        return users.loadById(SecurityUtils.currentUserId(auth));
    }

    @PostMapping("/start/{levelId}")
    public StartSessionResponse start(Authentication auth, @PathVariable Long levelId,
            @RequestBody(required = false) StartSessionRequest req) {
        return gameService.start(me(auth), levelId, req);
    }

    @PostMapping("/{sessionId}/checkpoint")
    public Map<String, Object> checkpoint(Authentication auth, @PathVariable UUID sessionId,
            @RequestBody(required = false) CheckpointRequest req) {
        gameService.checkpoint(me(auth), sessionId, req);
        return Map.of("sessionId", sessionId.toString(), "status", "saved");
    }

    @PostMapping("/{sessionId}/complete")
    public CompleteResponse complete(Authentication auth, @PathVariable UUID sessionId,
            @Valid @RequestBody CompleteRequest req) {
        return gameService.complete(me(auth), sessionId, req);
    }

    @PostMapping("/{sessionId}/decision")
    public Map<String, Object> decide(Authentication auth, @PathVariable UUID sessionId,
            @Valid @RequestBody DecisionRequest req) {
        gameService.decide(me(auth), sessionId, req);
        return Map.of("sessionId", sessionId.toString(), "decision", req.decision());
    }
}
