package com.codequest.backend.mapper;

import com.codequest.backend.dto.ApiDtos.LevelDto;
import com.codequest.backend.entity.Level;

public final class LevelMapper {

    private LevelMapper() {
    }

    public static LevelDto toDto(Level l, boolean unlocked, boolean completed) {
        return new LevelDto(l.getId(), l.getCode(), l.getName(), l.getOrderIndex(),
                l.getZone(), unlocked, completed);
    }
}
