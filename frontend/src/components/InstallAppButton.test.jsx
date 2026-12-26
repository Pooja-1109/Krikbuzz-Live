import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPwaInstallStoreForTests } from "../hooks/usePwaInstall.js";
import { InstallAppButton } from "./InstallAppButton.jsx";

function setMatchMediaStandalone(matches) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn((query) => ({
      matches: query.includes("standalone") ? matches : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

function setUserAgent(ua, platform = "Win32", maxTouchPoints = 0) {
  Object.defineProperty(window.navigator, "userAgent", {
    configurable: true,
    value: ua,
  });
  Object.defineProperty(window.navigator, "platform", {
    configurable: true,
    value: platform,
  });
  Object.defineProperty(window.navigator, "maxTouchPoints", {
    configurable: true,
    value: maxTouchPoints,
  });
}

beforeEach(() => {
  __resetPwaInstallStoreForTests();
  setMatchMediaStandalone(false);
  setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0");
});

afterEach(() => {
  cleanup();
  __resetPwaInstallStoreForTests();
  setMatchMediaStandalone(false);
  setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0");
});

describe("InstallAppButton (Desktop, Android Chrome & iPhone/iPad)", () => {
  it("calls native deferredPrompt.prompt() directly on Android Chrome even when button mounts AFTER beforeinstallprompt", async () => {
    setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36");

    // Fire beforeinstallprompt BEFORE the mobile drawer InstallAppButton mounts!
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event("beforeinstallprompt");
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(installEvent);
    expect(installEvent.preventDefault).toHaveBeenCalledTimes(1);

    // Now mount a late button (simulating opening the mobile drawer)
    render(<InstallAppButton variant="mobile" />);
    const btn = screen.getByRole("button", { name: "Install Krikbuzz Live app" });
    expect(btn).toHaveAttribute("data-install-ready", "true");

    fireEvent.click(btn);

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });
    // Must NOT show the custom instructions modal when native prompt exists!
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // Button disappears once accepted/installed
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Install Krikbuzz Live app" })).not.toBeInTheDocument();
    });
  });

  it("shows Android-specific Chrome menu fallback when beforeinstallprompt is unavailable", async () => {
    setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36");

    render(<InstallAppButton variant="mobile" />);
    fireEvent.click(screen.getByRole("button", { name: "Install Krikbuzz Live app" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Chrome menu/i)).toBeInTheDocument();
    expect(within(dialog).getByText("Install app")).toBeInTheDocument();
    // Must NOT show generic Desktop text inside Android fallback modal
    expect(within(dialog).queryByText(/Desktop \(Chrome \/ Edge\)/i)).not.toBeInTheDocument();
  });

  it("triggers native beforeinstallprompt on Desktop Chrome/Edge and clears prompt after use", async () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event("beforeinstallprompt");
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({ outcome: "dismissed" });

    render(<InstallAppButton variant="navbar" />);
    act(() => {
      window.dispatchEvent(installEvent);
    });

    const btn = screen.getByRole("button", { name: "Install Krikbuzz Live app" });
    expect(btn).toHaveAttribute("data-install-ready", "true");

    fireEvent.click(btn);
    await waitFor(() => expect(promptMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // After dismissal, deferredPrompt is cleared so button returns to fallback-ready
    await waitFor(() => expect(btn).toHaveAttribute("data-install-ready", "false"));
  });

  it("does NOT display the install button when already installed in standalone mode", () => {
    setMatchMediaStandalone(true);
    const { container } = render(<InstallAppButton variant="navbar" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows iOS Safari instructions portaled to document.body and never captures Android prompt on iPhone", async () => {
    setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1");

    const { container } = render(
      <header>
        <InstallAppButton variant="icon" />
      </header>
    );

    const stray = new Event("beforeinstallprompt");
    stray.preventDefault = vi.fn();
    act(() => {
      window.dispatchEvent(stray);
    });
    expect(stray.preventDefault).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Install Krikbuzz Live app" }));

    const dialog = await screen.findByRole("dialog");
    expect(container.querySelector("[role='dialog']")).toBeNull();
    expect(document.body.contains(dialog)).toBe(true);
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();
    expect(screen.getByText(/installation must happen through/i)).toBeInTheDocument();
  });

  it("detects iPadOS (MacIntel + touch points) and shows Safari instructions", async () => {
    setUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5);

    render(<InstallAppButton variant="mobile" />);
    fireEvent.click(screen.getByRole("button", { name: "Install Krikbuzz Live app" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Add to Home Screen/i)).toBeInTheDocument();
  });
});
