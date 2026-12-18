package com.codequest.backend.security;

import com.codequest.backend.exception.ApiException;
import org.springframework.security.core.Authentication;

public final class SecurityUtils {

    private SecurityUtils() {
    }

    /** Extract the authenticated user's id from the security context. */
    public static Long currentUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getPrincipal() == null) {
            throw ApiException.unauthorized("Not authenticated");
        }
        if (auth.getPrincipal() instanceof JwtAuthFilter.AuthPrincipal p) {
            return p.userId();
        }
        if (auth.getPrincipal() instanceof SecurityUser su) {
            return su.getUser().getId();
        }
        throw ApiException.unauthorized("Unrecognized principal");
    }
}
