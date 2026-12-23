import { EventEmitter } from "node:events";

const EVENT_NAME = "match_event";

export function createEventBus() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(0);

  return {
    publish(matchId, event) {
      emitter.emit(EVENT_NAME, matchId, event);
    },

    subscribe(handler) {
      emitter.on(EVENT_NAME, handler);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        emitter.off(EVENT_NAME, handler);
      };
    },

    listenerCount() {
      return emitter.listenerCount(EVENT_NAME);
    },

    close() {
      emitter.removeAllListeners(EVENT_NAME);
    },
  };
}
