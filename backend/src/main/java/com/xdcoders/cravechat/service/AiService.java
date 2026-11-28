package com.xdcoders.cravechat.service;

import com.xdcoders.cravechat.entity.MenuItem;
import com.xdcoders.cravechat.repository.MenuRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AiService {

    @Autowired
    private MenuRepository menuRepository;

    public String getRecommendation(String userQuery) {
        Set<String> words = Arrays.stream(userQuery.toLowerCase(Locale.ROOT).split("[^a-z]+"))
                .collect(Collectors.toSet());
        return menuRepository.findAll().stream()
                .filter(MenuItem::isAvailable)
                .filter(item -> item.getAiTags() != null && Arrays.stream(item.getAiTags().split(","))
                        .map(tag -> tag.strip().toLowerCase(Locale.ROOT))
                        .anyMatch(words::contains))
                .findFirst()
                .map(item -> "Crave-Bot suggests " + item.getName() + ".")
                .orElse("Try asking for spicy, cheesy, cold, sweet, quick, or popular food.");
    }
}
