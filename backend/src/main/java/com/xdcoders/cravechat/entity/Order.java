package com.xdcoders.cravechat.entity;

import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Data;

@Entity(name = "KitchenOrder")
@Table(name = "kitchen_orders")
@Data
public class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @Column(unique = true)
    private UUID requestId;
    private Long menuItemId;
    private String studentId;
    private String items;
    private Double totalAmount;
    private String status;
}
