import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UpcomingMatchCard } from "./UpcomingMatchCard.jsx";

afterEach(() => {
  cleanup();
});

const SAMPLE_UPCOMING = {
  id: "up-101",
  name: "Thailand vs Uzbekistan, 3rd T20I, Uzbekistan tour of Thailand, 2026",
  matchType: "t20",
  classification: "UPCOMING",
  status: "Match starts at Dec 25, 02:30 GMT",
  venue: "Terdthai Cricket Ground, Bangkok",
  date: "2026-12-25",
  dateTimeGMT: "2026-12-25T02:30:00",
  teams: ["Thailand", "Uzbekistan"],
  teamInfo: [
    { name: "Thailand", shortname: "THAI", img: "https://g.cricapi.com/iapi/661-637873698140793668.webp?w=48" },
    { name: "Uzbekistan", img: "https://h.cricapi.com/img/icon512.png" },
  ],
};

describe("UpcomingMatchCard", () => {
  it("renders teams, VS, format, tournament, venue, verified logo, and ignores placeholder icon512.png", () => {
    render(<UpcomingMatchCard match={SAMPLE_UPCOMING} />);

    expect(screen.getByText("VS")).toBeTruthy();
    expect(screen.getByText("Thailand")).toBeTruthy();
    expect(screen.getByText("Uzbekistan")).toBeTruthy();
    expect(screen.getByText("T20")).toBeTruthy();
    expect(screen.getByText("Uzbekistan tour of Thailand, 2026")).toBeTruthy();
    expect(screen.getByText("Terdthai Cricket Ground, Bangkok")).toBeTruthy();

    // Only Thailand's verified logo renders as <img>; Uzbekistan's icon512.png falls back to TeamCrest
    const logos = screen.getAllByRole("img");
    expect(logos).toHaveLength(1);
    expect(logos[0].getAttribute("src")).toContain("g.cricapi.com");
    expect(logos[0].getAttribute("src")).toContain("w=240");
  });

  it("supports clicking the card and individual team buttons", () => {
    const onSelect = vi.fn();
    const onTeamClick = vi.fn();
    render(
      <UpcomingMatchCard
        match={SAMPLE_UPCOMING}
        onSelect={onSelect}
        onTeamClick={onTeamClick}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /View Thailand fixture preview/i }));
    expect(onTeamClick).toHaveBeenCalledWith(SAMPLE_UPCOMING, "Thailand");
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Preview Thailand vs Uzbekistan/i }));
    expect(onSelect).toHaveBeenCalledWith(SAMPLE_UPCOMING);
  });
});
