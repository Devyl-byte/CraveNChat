package com.xdcoders.cravechat.controller;

import com.xdcoders.cravechat.service.AiService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotBlank;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    @Autowired
    private AiService aiService;

    @GetMapping("/ask")
    public String askCraveBot(@RequestParam @NotBlank @Size(min = 2, max = 80) String query) {
        return aiService.getRecommendation(query);
    }
}
