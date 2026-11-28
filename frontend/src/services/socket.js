import { Client, ReconnectionTimeMode } from '@stomp/stompjs';
import { API_BASE_URL } from './api';

const SOCKET_URL = API_BASE_URL.replace(/^http/, 'ws').replace(/\/api\/?$/, '/ws-canteen');
const listeners = new Map();
const topicSubscriptions = new Map();
const statusListeners = new Set();

const setStatus = status => statusListeners.forEach(listener => listener(status));

const subscribeToTopic = topic => {
    if (!client.connected || topicSubscriptions.has(topic)) return;
    topicSubscriptions.set(topic, client.subscribe(topic, payload => {
        try {
            const message = JSON.parse(payload.body);
            listeners.get(topic)?.forEach(listener => listener(message));
        } catch (error) {
            console.error('Invalid WebSocket message:', error);
        }
    }));
};

const client = new Client({
    brokerURL: SOCKET_URL,
    connectionTimeout: 12000,
    reconnectDelay: 3000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    maxReconnectDelay: 30000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    debug: () => {},
    onConnect: () => {
        topicSubscriptions.clear();
        listeners.forEach((_, topic) => subscribeToTopic(topic));
        setStatus('connected');
    },
    onStompError: frame => {
        console.error('WebSocket broker error:', frame.headers.message);
        setStatus('error');
    },
    onWebSocketClose: () => {
        topicSubscriptions.clear();
        setStatus('disconnected');
    }
});

export const connectWebSocket = (onMessageReceived, topic = '/topic/campus-chat', onStatusChange) => {
    const listenerId = Symbol(topic);
    if (!listeners.has(topic)) listeners.set(topic, new Map());
    listeners.get(topic).set(listenerId, onMessageReceived);

    if (onStatusChange) {
        statusListeners.add(onStatusChange);
        onStatusChange(client.connected ? 'connected' : 'connecting');
    }
    if (!client.active) client.activate();
    subscribeToTopic(topic);

    return () => {
        listeners.get(topic)?.delete(listenerId);
        if (listeners.get(topic)?.size === 0) {
            listeners.delete(topic);
            topicSubscriptions.get(topic)?.unsubscribe();
            topicSubscriptions.delete(topic);
        }
        if (onStatusChange) statusListeners.delete(onStatusChange);
        queueMicrotask(() => {
            if (listeners.size === 0 && client.active) void client.deactivate();
        });
    };
};

export const sendChatMessage = (message) => {
    if (!client.connected) return false;
    try {
        client.publish({
            destination: '/app/chat.send',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(message)
        });
        return true;
    } catch {
        return false;
    }
};
