import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NewsCard } from "./NewsCard.jsx";

afterEach(() => {
  cleanup();
});

describe("NewsCard", () => {
  it("renders full article details with publisher link and Read full article CTA", () => {
    render(
      <NewsCard
        article={{
          id: "https://sports.ndtv.com/story-1",
          title: "India clinch Test series",
          description: "A concise match report from the publisher.",
          url: "https://sports.ndtv.com/story-1",
          image: "https://sports.ndtv.com/photo.jpg",
          publishedAt: "2026-12-24T02:24:40Z",
          source: { name: "NDTV Sports", url: "https://sports.ndtv.com" },
        }}
      />
    );

    expect(screen.getByText("India clinch Test series")).toBeTruthy();
    expect(screen.getByText("A concise match report from the publisher.")).toBeTruthy();
    expect(screen.getByText("NDTV Sports").closest("a")?.getAttribute("href")).toBe(
      "https://sports.ndtv.com"
    );
    expect(screen.getByText(/Published/i)).toBeTruthy();
    const cta = screen.getByRole("link", { name: /Read full article/i });
    expect(cta.getAttribute("href")).toBe("https://sports.ndtv.com/story-1");
    expect(cta.getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("img").getAttribute("src")).toBe(
      "https://sports.ndtv.com/photo.jpg"
    );
  });

  it("handles missing image and missing description without inventing placeholders", () => {
    render(
      <NewsCard
        article={{
          id: "https://www.thehindu.com/story-2",
          title: "ICC updates Code of Conduct",
          description: "",
          url: "https://www.thehindu.com/story-2",
          image: null,
          publishedAt: "2026-12-23T21:31:46Z",
          source: { name: "The Hindu", url: null },
        }}
      />
    );

    expect(screen.getByText("ICC updates Code of Conduct")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("The Hindu")).toBeTruthy();
  });
});
