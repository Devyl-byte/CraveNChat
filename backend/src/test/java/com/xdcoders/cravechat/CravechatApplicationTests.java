package com.xdcoders.cravechat;

import com.xdcoders.cravechat.entity.MenuItem;
import com.xdcoders.cravechat.repository.MenuRepository;
import com.xdcoders.cravechat.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class CravechatApplicationTests {
    @Autowired MockMvc mvc;
    @Autowired MenuRepository menus;
    @Autowired OrderRepository orders;

    @BeforeEach
    void clearOrders() {
        orders.deleteAll();
    }

    @Test
    void servesSeededMenuAndDeniesUnlistedPaths() throws Exception {
        mvc.perform(get("/api/menu/available"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Samosa (2pcs)"));
        mvc.perform(get("/api/admin")).andExpect(status().isForbidden());
    }

    @Test
    void pricesOrdersFromTheMenuAndListsDemoOrders() throws Exception {
        MenuItem item = menus.findAll().stream().filter(MenuItem::isAvailable).findFirst().orElseThrow();
        mvc.perform(post("/api/orders/place").contentType(MediaType.APPLICATION_JSON).content("""
                {"menuItemId":%d,"clientId":"%s","totalAmount":1,"studentId":"injected"}
                """.formatted(item.getId(), UUID.randomUUID())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalAmount").value(item.getPrice()))
                .andExpect(jsonPath("$.studentId").value(startsWith("Guest-")));
        mvc.perform(get("/api/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].items").value(item.getName()));
    }

    @Test
    void rejectsInvalidAndUnavailableItems() throws Exception {
        mvc.perform(post("/api/orders/place").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/orders/place").contentType(MediaType.APPLICATION_JSON).content("""
                {"menuItemId":999999,"clientId":"%s"}
                """.formatted(UUID.randomUUID())))
                .andExpect(status().isNotFound());
    }
}
