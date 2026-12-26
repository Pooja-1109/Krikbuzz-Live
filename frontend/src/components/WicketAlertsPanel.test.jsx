import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WicketAlertsPanel } from "./WicketAlertsPanel.jsx";

const apiMocks = vi.hoisted(() => ({
  fetchPushPublicKey: vi.fn(),
  subscribePush: vi.fn(),
  unsubscribePush: vi.fn(),
}));

vi.mock("../services/api.js", () => ({
  fetchPushPublicKey: apiMocks.fetchPushPublicKey,
  subscribePush: apiMocks.subscribePush,
  unsubscribePush: apiMocks.unsubscribePush,
}));

function installMockPushBrowser({ permission = "default", existingSub = null } = {}) {
  let currentSub = existingSub;
  const subObj = {
    endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
    toJSON: () => ({
      endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
      keys: { p256dh: "p256-test", auth: "auth-test" },
    }),
    unsubscribe: vi.fn(async () => {
      currentSub = null;
      return true;
    }),
  };

  const registration = {
    pushManager: {
      getSubscription: vi.fn(async () => currentSub),
      subscribe: vi.fn(async () => {
        currentSub = subObj;
        return subObj;
      }),
    },
  };

  const notifMock = {
    permission,
    requestPermission: vi.fn(async () => {
      notifMock.permission = "granted";
      return "granted";
    }),
  };

  Object.defineProperty(window, "Notification", {
    configurable: true,
    value: notifMock,
  });
  Object.defineProperty(window, "PushManager", {
    configurable: true,
    value: function PushManager() {},
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      getRegistration: vi.fn(async () => registration),
      register: vi.fn(async () => registration),
      ready: Promise.resolve(registration),
    },
  });

  return { notifMock, registration, subObj };
}

beforeEach(() => {
  vi.clearAllMocks();
  apiMocks.fetchPushPublicKey.mockResolvedValue({
    configured: true,
    publicKey: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
  });
  apiMocks.subscribePush.mockResolvedValue({ subscribed: true, matchId: "demo" });
  apiMocks.unsubscribePush.mockResolvedValue({ unsubscribed: true });
});

afterEach(() => {
  cleanup();
});

describe("WicketAlertsPanel", () => {
  it("requests permission ONLY on click, subscribes, enables alerts, and turns them off", async () => {
    const { notifMock, subObj } = installMockPushBrowser({ permission: "default" });

    render(<WicketAlertsPanel matchId="demo" matchLabel="India vs Australia" />);

    const enableBtn = await screen.findByRole("button", { name: "Enable Wicket Alerts" });
    expect(notifMock.requestPermission).not.toHaveBeenCalled();

    fireEvent.click(enableBtn);

    await waitFor(() => {
      expect(notifMock.requestPermission).toHaveBeenCalledTimes(1);
    });
    expect(apiMocks.subscribePush).toHaveBeenCalledWith({
      matchId: "demo",
      endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
      keys: { p256dh: "p256-test", auth: "auth-test" },
    });
    expect(await screen.findByText("Enabled")).toBeInTheDocument();

    // Disable alerts cleanly
    fireEvent.click(screen.getByRole("button", { name: "Turn Off Wicket Alerts" }));
    await waitFor(() => {
      expect(apiMocks.unsubscribePush).toHaveBeenCalledWith(
        "https://fcm.googleapis.com/fcm/send/test-device"
      );
    });
    expect(subObj.unsubscribe).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Disabled")).toBeInTheDocument();
  });

  it("shows honest Not Configured status when backend VAPID keys are absent", async () => {
    installMockPushBrowser({ permission: "default" });
    apiMocks.fetchPushPublicKey.mockResolvedValue({ configured: false, publicKey: null });

    render(<WicketAlertsPanel matchId="demo" />);

    expect(await screen.findByText("Not Configured")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enable Wicket Alerts" })).not.toBeInTheDocument();
  });

  it("shows Blocked state when browser permission is denied", async () => {
    installMockPushBrowser({ permission: "denied" });

    render(<WicketAlertsPanel matchId="demo" />);

    expect(await screen.findByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText(/Notifications are blocked in your browser/i)).toBeInTheDocument();
  });
});
