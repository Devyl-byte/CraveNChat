package com.xdcoders.cravechat.service;

import com.xdcoders.cravechat.dto.PlaceOrderRequest;
import com.xdcoders.cravechat.entity.MenuItem;
import com.xdcoders.cravechat.entity.Order;
import com.xdcoders.cravechat.repository.MenuRepository;
import com.xdcoders.cravechat.repository.OrderRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

@Service
public class OrderService {
    private final MenuRepository menuRepository;
    private final OrderRepository orderRepository;
    private final DemoRateLimiter rateLimiter = new DemoRateLimiter(5, 60);

    public OrderService(MenuRepository menuRepository, OrderRepository orderRepository) {
        this.menuRepository = menuRepository;
        this.orderRepository = orderRepository;
    }

    public Order placeOrder(PlaceOrderRequest request) {
        if (!rateLimiter.tryAcquire(request.clientId())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Demo order limit reached");
        }
        MenuItem item = menuRepository.findById(request.menuItemId())
                .filter(MenuItem::isAvailable)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Menu item is unavailable"));

        Order order = new Order();
        order.setStudentId("Guest-" + shortHash(request.clientId()));
        order.setItems(item.getName());
        order.setTotalAmount(item.getPrice());
        order.setStatus("PENDING");
        return orderRepository.save(order);
    }

    public List<Order> recentOrders() {
        return orderRepository.findTop50ByOrderByIdDesc();
    }

    private String shortHash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest, 0, 3).toUpperCase();
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }
}
