package com.codequest.backend.security;

import com.codequest.backend.entity.User;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String SECRET = "unit-test-secret-key-for-hs256-signing-32bytes-min";

    private final JwtService jwt = new JwtService(SECRET, 3_600_000L);

    private User user() {
        return new User(1L, "aryan", "aryan@test.dev", "hash", User.Role.PLAYER, null);
    }

    @Test
    void generatesTokenWithSubject() {
        String token = jwt.generate(user());
        assertThat(token).isNotBlank();
        assertThat(jwt.parse(token).getSubject()).isEqualTo("aryan");
        assertThat(jwt.parse(token).get("uid", Number.class).longValue()).isEqualTo(1L);
    }

    @Test
    void tokenValidForCorrectUser() {
        String token = jwt.generate(user());
        assertThat(jwt.isValid(token, "aryan")).isTrue();
        assertThat(jwt.isValid(token, "intruder")).isFalse();
    }

    @Test
    void rejectsTamperedToken() {
        String token = jwt.generate(user()) + "tampered";
        assertThat(jwt.isValid(token, "aryan")).isFalse();
    }
}
