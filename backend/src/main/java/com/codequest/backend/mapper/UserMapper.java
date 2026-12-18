package com.codequest.backend.mapper;

import com.codequest.backend.dto.ApiDtos.UserProfileDto;
import com.codequest.backend.entity.User;

public final class UserMapper {

    private UserMapper() {
    }

    public static UserProfileDto toProfile(User u, long fragments, int endings) {
        return new UserProfileDto(u.getId(), u.getUsername(), u.getEmail(),
                u.getRole().name(), fragments, endings);
    }
}
