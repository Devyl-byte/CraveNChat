package com.xdcoders.cravechat.controller;

import com.xdcoders.cravechat.entity.Order;
import com.xdcoders.cravechat.dto.PlaceOrderRequest;
import com.xdcoders.cravechat.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orders;
    private final String kitchenKey;
    private final boolean enabled;

    public OrderController(OrderService orders, @Value("${KITCHEN_ACCESS_KEY:}") String kitchenKey,
                           @Value("${ORDERING_ENABLED:false}") boolean enabled) {
        this.orders = orders;
        this.kitchenKey = kitchenKey;
        this.enabled = enabled;
    }

    private boolean acceptingOrders() {
        return enabled && kitchenKey.trim().length() >= 32;
    }

    private void requireStaff(String header) {
        if (kitchenKey.trim().length() < 32 || header == null || !MessageDigest.isEqual(
                ("Bearer " + kitchenKey).getBytes(StandardCharsets.UTF_8), header.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Staff sign-in required");
        }
    }

    @GetMapping("/availability")
    public Map<String, Boolean> availability() {
        return Map.of("acceptingOrders", acceptingOrders());
    }

    @PostMapping("/place")
    @ResponseStatus(HttpStatus.CREATED)
    public Order place(@Valid @RequestBody PlaceOrderRequest request, @RequestHeader("Idempotency-Key") UUID requestId) {
        if (!acceptingOrders()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Ordering is closed");
        return orders.placeOrder(request, requestId);
    }

    @GetMapping
    public List<Order> pending(@RequestHeader(name = "Authorization", required = false) String authorization) {
        requireStaff(authorization);
        return orders.pendingOrders();
    }

    @PostMapping("/{id}/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void complete(@PathVariable long id, @RequestHeader(name = "Authorization", required = false) String authorization) {
        requireStaff(authorization);
        orders.complete(id);
    }
}
