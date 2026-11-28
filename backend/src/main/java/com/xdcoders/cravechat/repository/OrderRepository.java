package com.xdcoders.cravechat.repository;

import java.util.Optional;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.transaction.annotation.Transactional;
import com.xdcoders.cravechat.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrderRepository extends JpaRepository<Order, Long> {
    Optional<Order> findByRequestId(java.util.UUID requestId);
    List<Order> findByStatusOrderByIdAsc(String status);

    @Transactional
    @Modifying
    @Query("update KitchenOrder o set o.status = 'COMPLETED' where o.id = :id and o.status = 'PENDING'")
    int complete(@Param("id") long id);
}
