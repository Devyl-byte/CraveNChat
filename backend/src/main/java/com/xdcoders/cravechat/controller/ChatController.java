package com.xdcoders.cravechat.controller;

import com.xdcoders.cravechat.dto.ChatMessage;
import com.xdcoders.cravechat.dto.ChatRequest;
import com.xdcoders.cravechat.service.FixedWindowRateLimiter;
import jakarta.validation.Valid;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;

import java.util.Map;

@Controller
public class ChatController {
    private final FixedWindowRateLimiter rateLimiter = new FixedWindowRateLimiter(10, 120);

    @MessageMapping("/chat.send")
    @SendTo("/topic/campus-chat")
    public ChatMessage broadcast(@Valid @Payload ChatRequest request, @Header("simpSessionId") String sessionId) {
        if (!rateLimiter.tryAcquire(sessionId)) {
            throw new ChatRateLimitException();
        }
        String alias = "Guest-" + Integer.toUnsignedString(sessionId.hashCode(), 16).toUpperCase();
        return new ChatMessage(request.content().strip(), alias);
    }

    @MessageExceptionHandler
    @SendToUser(value = "/queue/chat-errors", broadcast = false)
    public Map<String, String> handleChatError(Exception exception) {
        String message = exception instanceof ChatRateLimitException
                ? "Chat limit reached. Try again in a minute."
                : "Enter a message between 1 and 280 characters.";
        return Map.of("message", message);
    }

    private static class ChatRateLimitException extends RuntimeException {
    }
}
