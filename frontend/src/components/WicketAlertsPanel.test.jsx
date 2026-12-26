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

function removePushApis() {
  delete window.Notification;
  delete window.PushManager;
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: undefined,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: "Mozilla/5.0 Chrome/120.0.0.0",
  });
  Object.defineProperty(window.navigator, "standalone", {
    configurable: true,
    value: false,
  });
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
  it("requests permission ONLY on click, confirms backend save, shows Enabled, and turns off cleanly", async () => {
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
    expect(screen.getByText(/Wicket alerts enabled!/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Turn Off Wicket Alerts" }));
    await waitFor(() => {
      expect(apiMocks.unsubscribePush).toHaveBeenCalledWith(
        "https://fcm.googleapis.com/fcm/send/test-device"
      );
    });
    expect(subObj.unsubscribe).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Disabled")).toBeInTheDocument();
    expect(screen.getByText(/Wicket alerts turned off/i)).toBeInTheDocument();
  });

  it("does NOT show Enabled if backend fails to save subscription", async () => {
    installMockPushBrowser({ permission: "default" });
    apiMocks.subscribePush.mockRejectedValueOnce(new Error("DB error"));

    render(<WicketAlertsPanel matchId="demo" />);
    fireEvent.click(await screen.findByRole("button", { name: "Enable Wicket Alerts" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not update wicket alerts right now/i
    );
    expect(screen.queryByText("Enabled")).not.toBeInTheDocument();
  });

  it("shows friendly Unavailable status without leaking env var names when backend lacks VAPID keys", async () => {
    installMockPushBrowser({ permission: "default" });
    apiMocks.fetchPushPublicKey.mockResolvedValue({ configured: false, publicKey: null });

    render(<WicketAlertsPanel matchId="demo" />);

    expect(await screen.findByText("Unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/VAPID_PRIVATE_KEY/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enable Wicket Alerts" })).not.toBeInTheDocument();
  });

  it("shows Blocked state when browser permission is denied", async () => {
    installMockPushBrowser({ permission: "denied" });

    render(<WicketAlertsPanel matchId="demo" />);

    expect(await screen.findByText("Blocked")).toBeInTheDocument();
    expect(screen.getByText(/Notifications are blocked in your browser/i)).toBeInTheDocument();
  });

  it("shows exact Home Screen message on iPhone Safari tabs even if Notification API exists", () => {
    installMockPushBrowser({ permission: "default" });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1",
    });
    Object.defineProperty(window.navigator, "standalone", {
      configurable: true,
      value: false,
    });

    render(<WicketAlertsPanel matchId="demo" />);

    expect(screen.getByText("Add to Home")).toBeInTheDocument();
    expect(
      screen.getByText(/Add Krikbuzz Live to your Home Screen first to enable wicket notifications\./i)
    ).toBeInTheDocument();
  });

  it("allows enabling Wicket Alerts on iOS 16.4+ when launched from Home Screen (standalone)", async () => {
    installMockPushBrowser({ permission: "default" });
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1",
    });
    Object.defineProperty(window.navigator, "standalone", {
      configurable: true,
      value: true,
    });

    render(<WicketAlertsPanel matchId="demo" />);
    const btn = await screen.findByRole("button", { name: "Enable Wicket Alerts" });
    fireEvent.click(btn);
    expect(await screen.findByText("Enabled")).toBeInTheDocument();
  });

  it("shows Unsupported message when browser lacks Push API", () => {
    removePushApis();

    render(<WicketAlertsPanel matchId="demo" />);

    expect(screen.getByText("Unsupported")).toBeInTheDocument();
    expect(screen.getByText(/does not support Web Push notifications/i)).toBeInTheDocument();
  });

  it("renders compact scoreboard variant with Alert Wicket, Alerts On, Blocked, and Unsupported states", async () => {
    const { notifMock } = installMockPushBrowser({ permission: "default" });
    const { unmount } = render(<WicketAlertsPanel variant="scoreboard" matchId="demo" />);

    const enableBtn = await screen.findByRole("button", { name: "Alert Wicket" });
    expect(enableBtn).toHaveTextContent("Alert Wicket");
    expect(screen.queryByText(/Alert Preview/i)).not.toBeInTheDocument();

    fireEvent.click(enableBtn);
    await waitFor(() => expect(notifMock.requestPermission).toHaveBeenCalledTimes(1));
    const enabledBtn = await screen.findByRole("button", { name: "Turn off wicket alerts" });
    expect(enabledBtn).toHaveTextContent("Alerts On");

    fireEvent.click(enabledBtn);
    expect(await screen.findByRole("button", { name: "Alert Wicket" })).toHaveTextContent("Alert Wicket");
    unmount();

    installMockPushBrowser({ permission: "denied" });
    const { unmount: unmountDenied } = render(<WicketAlertsPanel variant="scoreboard" matchId="demo" />);
    expect(await screen.findByText("Blocked")).toBeInTheDocument();
    unmountDenied();

    removePushApis();
    render(<WicketAlertsPanel variant="scoreboard" matchId="demo" />);
    expect(screen.getByText("Unsupported")).toBeInTheDocument();
  });
});
