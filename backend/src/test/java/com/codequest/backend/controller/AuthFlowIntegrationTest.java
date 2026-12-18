package com.codequest.backend.controller;

import com.codequest.backend.dto.ApiDtos;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end auth + protected-resource flow against an in-memory H2 database
 * (Flyway migrations applied). The JWT secret is overridden by application-h2.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("h2")
class AuthFlowIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper om;

    private String register(String username) throws Exception {
        String body = om.writeValueAsString(new ApiDtos.RegisterRequest(username, username + "@test.dev", "password123"));
        String token = mvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        return om.readTree(token).get("token").asText();
    }

    @Test
    void registerLoginAndAccessProtectedProfile() throws Exception {
        String uname = "player_" + System.nanoTime();
        String token = register(uname);

        // Duplicate username -> conflict.
        String dup = om.writeValueAsString(new ApiDtos.RegisterRequest(uname, "other@test.dev", "password123"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(dup))
                .andExpect(status().isConflict());

        // Login -> 200 token.
        String loginBody = om.writeValueAsString(new ApiDtos.LoginRequest(uname, "password123"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(loginBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());

        // Wrong password -> 401.
        String badLogin = om.writeValueAsString(new ApiDtos.LoginRequest(uname, "wrongpass"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(badLogin))
                .andExpect(status().isUnauthorized());

        // Protected endpoint with token -> 200 profile.
        mvc.perform(get("/api/player/profile").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(uname))
                .andExpect(jsonPath("$.email").value(uname + "@test.dev"));

        // Protected endpoint without token -> 4xx.
        mvc.perform(get("/api/player/profile")).andExpect(status().is4xxClientError());
    }

    @Test
    void fullGameFlowStartsAndCompletesSession() throws Exception {
        String token = register("gamer_" + System.nanoTime());

        // Start chapter 1.
        String start = mvc.perform(post("/api/game/start/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"difficultyLevel\":1}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String sessionId = om.readTree(start).get("sessionId").asText();

        // Save a checkpoint.
        mvc.perform(post("/api/game/" + sessionId + "/checkpoint")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"data\":\"{\\\"x\\\":1}\"}"))
                .andExpect(status().isOk());

        // Complete with a valid score + fragment.
        String complete = "{\"score\":4500,\"kills\":7,\"durationSeconds\":320,\"difficultyLevel\":1,"
                + "\"memoryFragments\":[\"frag_1\"],\"decision\":\"RESTORE\"}";
        mvc.perform(post("/api/game/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(complete))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(4500))
                .andExpect(jsonPath("$.unlockedAchievements").isArray());

        // Duplicate completion -> 400 (session no longer active).
        mvc.perform(post("/api/game/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(complete))
                .andExpect(status().isBadRequest());

        // Leaderboard visible to an authenticated user.
        mvc.perform(get("/api/leaderboard").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].points").value(4500));

        // Ending/decision recorded — but only at the final chapters, so chapter 1
        // must unlock no endings yet.
        mvc.perform(get("/api/player/endings").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void rejectsLockedLevel() throws Exception {
        String token = register("probe_" + System.nanoTime());
        // Chapter 2 requires chapter 1 completion -> forbidden.
        mvc.perform(post("/api/game/start/2")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectsInvalidFragmentId() throws Exception {
        String token = register("fragger_" + System.nanoTime());
        String start = mvc.perform(post("/api/game/start/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String sessionId = om.readTree(start).get("sessionId").asText();

        String bad = "{\"score\":10,\"kills\":0,\"durationSeconds\":5,\"memoryFragments\":[\"not_real\"]}";
        mvc.perform(post("/api/game/" + sessionId + "/complete")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(bad))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsStoryDecisionOnEarlyChapter() throws Exception {
        String token = register("decider_" + System.nanoTime());
        String start = mvc.perform(post("/api/game/start/1")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String sessionId = om.readTree(start).get("sessionId").asText();

        // Decision is only an allowed transition at the final chapters -> 400.
        mvc.perform(post("/api/game/" + sessionId + "/decision")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"RESTORE\"}"))
                .andExpect(status().isBadRequest());
    }
}
