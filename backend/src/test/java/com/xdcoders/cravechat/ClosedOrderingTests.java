package com.xdcoders.cravechat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"ORDERING_ENABLED=false", "KITCHEN_ACCESS_KEY="})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class ClosedOrderingTests {
    @Autowired MockMvc mvc;

    @Test
    void closedKitchenRejectsOrdersAndStaffAccess() throws Exception {
        mvc.perform(get("/api/orders/availability")).andExpect(jsonPath("$.acceptingOrders").value(false));
        mvc.perform(post("/api/orders/place").header("Idempotency-Key", UUID.randomUUID())
                .contentType("application/json").content("""
                {"menuItemId":1,"clientId":"%s"}
                """.formatted(UUID.randomUUID()))).andExpect(status().isServiceUnavailable());
        mvc.perform(get("/api/orders").header("Authorization","Bearer ")).andExpect(status().isUnauthorized());
    }
}
