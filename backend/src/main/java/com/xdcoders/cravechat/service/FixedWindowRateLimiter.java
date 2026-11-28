package com.xdcoders.cravechat.service;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

public final class FixedWindowRateLimiter {
    private final int perClient;
    private final int total;
    private final Map<String, Integer> counts = new HashMap<>();
    private long minute = -1;
    private int accepted;

    public FixedWindowRateLimiter(int perClient, int total) {
        this.perClient = perClient;
        this.total = total;
    }

    public synchronized boolean tryAcquire(String client) {
        long currentMinute = Instant.now().getEpochSecond() / 60;
        if (minute != currentMinute) {
            counts.clear();
            accepted = 0;
            minute = currentMinute;
        }
        int count = counts.getOrDefault(client, 0);
        if (accepted >= total || count >= perClient) {
            return false;
        }
        counts.put(client, count + 1);
        accepted++;
        return true;
    }
}
