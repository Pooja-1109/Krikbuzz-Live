import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InstallAppButton } from "./InstallAppButton.jsx";

afterEach(() => {
  cleanup();
});

describe("InstallAppButton", () => {
  it("triggers the native beforeinstallprompt dialog when available", async () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const installEvent = new Event("beforeinstallprompt");
    installEvent.preventDefault = vi.fn();
    installEvent.prompt = promptMock;
    installEvent.userChoice = Promise.resolve({ outcome: "accepted" });

    render(<InstallAppButton variant="navbar" />);

    act(() => {
      window.dispatchEvent(installEvent);
    });

    const btn = screen.getByRole("button", { name: "Install Krikbuzz Live app" });
    expect(btn).toHaveAttribute("data-install-ready", "true");

    fireEvent.click(btn);

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("App Ready")).toBeInTheDocument();
  });

  it("opens honest browser install instructions when native prompt is unavailable", async () => {
    render(<InstallAppButton variant="mobile" />);

    fireEvent.click(screen.getByRole("button", { name: "Install Krikbuzz Live app" }));

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Desktop \(Chrome \/ Edge\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Android \(Chrome\)/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
