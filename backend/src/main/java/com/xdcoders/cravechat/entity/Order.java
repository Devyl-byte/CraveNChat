package com.xdcoders.cravechat.entity;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "demo_orders")
@Data
public class Order {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String studentId;
    private String items;
    private Double totalAmount;
    private String status;
}
