package com.codequest.backend.service;

import com.codequest.backend.dto.ApiDtos.AuthResponse;
import com.codequest.backend.dto.ApiDtos.LoginRequest;
import com.codequest.backend.dto.ApiDtos.RegisterRequest;
import com.codequest.backend.entity.User;
import com.codequest.backend.exception.ApiException;
import com.codequest.backend.repository.UserRepository;
import com.codequest.backend.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (users.existsByUsername(req.username())) {
            throw ApiException.conflict("Username is already taken");
        }
        if (users.existsByEmail(req.email())) {
            throw ApiException.conflict("Email is already registered");
        }
        User user = new User();
        user.setUsername(req.username());
        user.setEmail(req.email());
        user.setPasswordHash(encoder.encode(req.password()));
        user.setRole(User.Role.PLAYER);
        users.save(user);
        return new AuthResponse(jwt.generate(user), user.getUsername(), user.getEmail(), user.getRole().name());
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User user = users.findByUsername(req.username())
                .orElseThrow(() -> ApiException.unauthorized("Invalid credentials"));
        if (!encoder.matches(req.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid credentials");
        }
        return new AuthResponse(jwt.generate(user), user.getUsername(), user.getEmail(), user.getRole().name());
    }
}
