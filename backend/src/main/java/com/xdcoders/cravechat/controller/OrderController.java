package com.xdcoders.cravechat.controller;

import com.xdcoders.cravechat.entity.Order;
import com.xdcoders.cravechat.dto.PlaceOrderRequest;
import com.xdcoders.cravechat.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final SimpMessagingTemplate messagingTemplate;

    public OrderController(OrderService orderService, SimpMessagingTemplate messagingTemplate) {
        this.orderService = orderService;
        this.messagingTemplate = messagingTemplate;
    }

    @PostMapping("/place")
    @ResponseStatus(HttpStatus.CREATED)
    public Order placeOrder(@Valid @RequestBody PlaceOrderRequest request) {
        Order savedOrder = orderService.placeOrder(request);
        messagingTemplate.convertAndSend("/topic/orders", savedOrder);
        return savedOrder;
    }

    @GetMapping
    public List<Order> getAllOrders() {
        return orderService.recentOrders();
    }
}
