package com.codequest.backend.config;

import java.net.URI;
import java.util.HashMap;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Normalizes Render/Neon-style {@code postgres://} or {@code postgresql://}
 * connection strings into a JDBC URL ({@code jdbc:postgresql://...}) before
 * DataSource initialization.
 */
public class PostgresUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    private static final String PROPERTY_SOURCE_NAME = "normalizedPostgresUrl";

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String rawUrl = environment.getProperty("spring.datasource.url");
        if (rawUrl == null || rawUrl.isBlank() || rawUrl.startsWith("jdbc:")) {
            return;
        }
        if (!rawUrl.startsWith("postgres://") && !rawUrl.startsWith("postgresql://")) {
            return;
        }

        URI uri = URI.create(rawUrl);
        String host = uri.getHost();
        if (host == null) {
            return;
        }
        int port = uri.getPort();
        String path = uri.getRawPath();
        String query = uri.getRawQuery();

        StringBuilder jdbc = new StringBuilder("jdbc:postgresql://").append(host);
        if (port > 0) {
            jdbc.append(":").append(port);
        }
        if (path != null && !path.isEmpty()) {
            jdbc.append(path);
        }
        if (query != null && !query.isEmpty()) {
            jdbc.append("?").append(query);
        }

        Map<String, Object> overrides = new HashMap<>();
        overrides.put("spring.datasource.url", jdbc.toString());

        String userInfo = uri.getUserInfo();
        if (userInfo != null && !userInfo.isEmpty()) {
            int colon = userInfo.indexOf(':');
            String user = colon >= 0 ? userInfo.substring(0, colon) : userInfo;
            String pass = colon >= 0 ? userInfo.substring(colon + 1) : "";
            if (isBlank(environment.getProperty("spring.datasource.username"))) {
                overrides.put("spring.datasource.username", user);
            }
            if (isBlank(environment.getProperty("spring.datasource.password")) && !pass.isEmpty()) {
                overrides.put("spring.datasource.password", pass);
            }
        }

        environment.getPropertySources().addFirst(new MapPropertySource(PROPERTY_SOURCE_NAME, overrides));
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
