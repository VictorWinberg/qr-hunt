type Handler = (payload?) => void;

const handlers: Record<string, Handler[]> = {};

// Keeps the $on/$off/$emit shape of the Vue instance it replaces.
const EventBus = {
  $on(event: string, handler: Handler): void {
    (handlers[event] = handlers[event] || []).push(handler);
  },
  $off(event: string, handler: Handler): void {
    handlers[event] = (handlers[event] || []).filter(h => h !== handler);
  },
  $emit(event: string, payload?): void {
    (handlers[event] || []).slice().forEach(handler => handler(payload));
  }
};

export default EventBus;
