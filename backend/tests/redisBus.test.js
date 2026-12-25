import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { createRedisEventBus } from "../src/events/redisBus.js";

function createInMemoryPubSubBroker() {
  const channels = new Map();

  function makeClient() {
    const emitter = new EventEmitter();
    return {
      on(ev, fn) {
        emitter.on(ev, fn);
      },
      async subscribe(channel) {
        let set = channels.get(channel);
        if (!set) {
          set = new Set();
          channels.set(channel, set);
        }
        set.add(emitter);
      },
      async publish(channel, message) {
        const set = channels.get(channel);
        if (!set) return 0;
        for (const sub of set) {
          sub.emit("message", channel, message);
        }
        return set.size;
      },
      async unsubscribe(channel) {
        channels.get(channel)?.delete(emitter);
      },
      async quit() {},
    };
  }

  return { makeClient };
}

describe("G1: Redis horizontal scaling event bus", () => {
  it("broadcasts ball events across two backend instances with zero duplicates", async () => {
    const broker = createInMemoryPubSubBroker();
    const busA = createRedisEventBus({
      instanceId: "instance-a",
      pubClient: broker.makeClient(),
      subClient: broker.makeClient(),
    });
    const busB = createRedisEventBus({
      instanceId: "instance-b",
      pubClient: broker.makeClient(),
      subClient: broker.makeClient(),
    });

    await busA.init();
    await busB.init();

    const receivedA = [];
    const receivedB = [];
    busA.subscribe((matchId, event) => receivedA.push({ matchId, seq: event.seq }));
    busB.subscribe((matchId, event) => receivedB.push({ matchId, seq: event.seq }));

    busA.publish("demo", { type: "ball", seq: 1 });
    busA.publish("demo", { type: "ball", seq: 2 });
    busB.publish("demo", { type: "ball", seq: 3 });

    expect(receivedA).toEqual([
      { matchId: "demo", seq: 1 },
      { matchId: "demo", seq: 2 },
      { matchId: "demo", seq: 3 },
    ]);
    expect(receivedB).toEqual([
      { matchId: "demo", seq: 1 },
      { matchId: "demo", seq: 2 },
      { matchId: "demo", seq: 3 },
    ]);

    await busA.close();
    await busB.close();
  });

  it("handles Redis publish failures gracefully without breaking local delivery", async () => {
    const failingPub = {
      on() {},
      async publish() {
        throw new Error("Connection lost");
      },
    };
    const sub = {
      on() {},
      async subscribe() {},
    };
    const bus = createRedisEventBus({
      instanceId: "solo",
      pubClient: failingPub,
      subClient: sub,
    });
    await bus.init();

    const local = [];
    bus.subscribe((matchId, event) => local.push({ matchId, event }));
    bus.publish("demo", { type: "ball", seq: 42 });

    expect(local).toEqual([{ matchId: "demo", event: { type: "ball", seq: 42 } }]);
    expect(bus.isReady()).toBe(true); // flips false asynchronously on rejected publish
    await new Promise((r) => setTimeout(r, 10));
    expect(bus.isReady()).toBe(false);
    await bus.close();
  });
});
