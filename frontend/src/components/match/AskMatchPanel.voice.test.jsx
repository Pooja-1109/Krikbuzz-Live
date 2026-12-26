import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AskMatchPanel } from "./AskMatchPanel.jsx";

let latestRecognition = null;

function installMockSpeechRecognition() {
  class MockSpeechRecognition {
    constructor() {
      this.lang = "en-IN";
      this.continuous = false;
      this.interimResults = true;
      this.onstart = null;
      this.onresult = null;
      this.onerror = null;
      this.onend = null;
      this.start = vi.fn(() => {
        this.onstart?.();
      });
      this.stop = vi.fn(() => {
        this.onend?.();
      });
      this.abort = vi.fn();
      latestRecognition = this;
    }
  }
  window.SpeechRecognition = MockSpeechRecognition;
  delete window.webkitSpeechRecognition;
}

function removeSpeechRecognition() {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  latestRecognition = null;
}

beforeEach(() => {
  latestRecognition = null;
  removeSpeechRecognition();
});

afterEach(() => {
  cleanup();
  removeSpeechRecognition();
});

describe("Voice Ask Match", () => {
  it("captures recognized speech into editable input WITHOUT auto-sending, lets user edit, and displays Answer Ready", async () => {
    installMockSpeechRecognition();
    const askFn = vi.fn().mockResolvedValue({
      answer: "The current run rate is 8.50 from 10.0 overs.",
      source: "calculated",
    });

    render(<AskMatchPanel matchId="demo" askFn={askFn} />);

    // Start listening
    fireEvent.click(screen.getByRole("button", { name: "Speak your question" }));
    expect(await screen.findByText("Listening")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop Listening" })).toBeInTheDocument();

    // Deliver recognized transcript
    act(() => {
      latestRecognition.onresult({
        resultIndex: 0,
        results: [
          {
            isFinal: true,
            0: { transcript: "What is the current run" },
          },
        ],
      });
      latestRecognition.onend();
    });

    // Must NOT auto-send
    expect(askFn).not.toHaveBeenCalled();

    const input = screen.getByLabelText("Ask a question about this match");
    expect(input).toHaveValue("What is the current run");
    expect(screen.getByText(/Review or edit your question below/i)).toBeInTheDocument();

    // User edits recognized text before sending
    fireEvent.change(input, { target: { value: "What is the current run rate?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    await waitFor(() => {
      expect(askFn).toHaveBeenCalledWith("demo", "What is the current run rate?", "en");
    });

    expect(await screen.findByText("The current run rate is 8.50 from 10.0 overs.")).toBeInTheDocument();
    expect(screen.getByText("Answer Ready")).toBeInTheDocument();
  });

  it("stops listening cleanly when Stop Listening button is clicked", async () => {
    installMockSpeechRecognition();
    render(<AskMatchPanel matchId="demo" askFn={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Speak your question" }));
    expect(await screen.findByText("Listening")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Stop Listening" }));
    expect(latestRecognition.stop).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByText("Listening")).not.toBeInTheDocument();
    });
  });

  it("shows clear message when microphone permission is denied and keeps text fallback working", async () => {
    installMockSpeechRecognition();
    const askFn = vi.fn().mockResolvedValue({
      answer: "India are 84/2 in 9.0 overs (run rate 9.33).",
      source: "calculated",
    });

    render(<AskMatchPanel matchId="demo" askFn={askFn} />);

    fireEvent.click(screen.getByRole("button", { name: "Speak your question" }));
    act(() => {
      latestRecognition.onerror({ error: "not-allowed" });
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Microphone permission was denied/i
    );

    // Text fallback still works seamlessly
    fireEvent.change(screen.getByLabelText("Ask a question about this match"), {
      target: { value: "What is the score?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(await screen.findByText(/India are 84\/2/i)).toBeInTheDocument();
  });

  it("handles unsupported browsers gracefully without crashing", async () => {
    removeSpeechRecognition();
    render(<AskMatchPanel matchId="demo" askFn={vi.fn()} />);

    expect(
      screen.getByText(/Voice input unavailable in this browser/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Speak your question" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Voice input is not supported in this browser/i
    );
  });

  it("displays all required grounded cricket question suggestions", () => {
    render(<AskMatchPanel matchId="demo" askFn={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Who is batting right now?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "How many runs are needed?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "What is the current run rate?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Who took the last wicket?" })).toBeInTheDocument();
  });
});
