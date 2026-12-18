package com.codequest.backend.security;

import com.codequest.backend.entity.User;
import com.codequest.backend.exception.ApiException;
import com.codequest.backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

@Service
public class CustomUserDetailsService implements UserDetailsService {

    private final UserRepository users;

    public CustomUserDetailsService(UserRepository users) {
        this.users = users;
    }

    @Override
    public SecurityUser loadUserByUsername(String username) throws UsernameNotFoundException {
        User user = users.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Unknown user"));
        return new SecurityUser(user);
    }

    /** Load user by id (used for ownership checks with the JWT uid claim). */
    public User loadById(Long id) {
        return users.findById(id)
                .orElseThrow(() -> ApiException.notFound("User not found"));
    }

    public User requireExists(Long id) {
        return users.findById(id)
                .orElseThrow(() -> ApiException.unauthorized("Account no longer exists"));
    }
}
