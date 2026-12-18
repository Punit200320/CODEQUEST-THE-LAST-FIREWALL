package com.codequest.backend.security;

import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Reads a Bearer JWT and populates the security context. */
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;

    public JwtAuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {

        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            try {
                Claims claims = jwtService.parse(token);
                String username = claims.getSubject();
                Number uid = claims.get("uid", Number.class);
                if (username != null && SecurityContextHolder.getContext().getAuthentication() == null) {
                    var authorities = java.util.List.of(
                            new SimpleGrantedAuthority("ROLE_" + String.valueOf(claims.get("role", String.class))));
                    var auth = new UsernamePasswordAuthenticationToken(new AuthPrincipal(username, uid.longValue()),
                            null, authorities);
                    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (Exception ignored) {
                // Invalid/expired token -> leave unauthenticated (403/401 handled downstream).
            }
        }
        chain.doFilter(request, response);
    }

    /** Minimal authenticated principal: username + user id. */
    public record AuthPrincipal(String username, long userId) {
    }
}
