import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFeed, showSlug } from "../lib/feed.js";

const record = { key: "rec/test.mp3", start: "2026-12-03T10:00:00Z", show_id: "timer:vikerraadio-test", show: "Test & saade", size: 123 };
for (const slug of ["koik", showSlug(record.show_id), "empty-show"]) {
  test(`domain migration: ${slug}`, () => {
    const options = { base: "https://old.example.com", token: "test-token", slug };
    const old = buildFeed([record], options);
    const xml = buildFeed([record], { ...options, migrationUrl: "https://new.example.com/" });
    assert.ok(!old.includes("<itunes:new-feed-url>"));
    assert.ok(xml.includes(`<itunes:new-feed-url>https://new.example.com/feed/test-token/${slug}.xml</itunes:new-feed-url>`));
    assert.ok(!xml.includes("old.example.com"));
    assert.deepEqual([...xml.matchAll(/<guid[^>]*>.*?<\/guid>/g)].map(m => m[0]), [...old.matchAll(/<guid[^>]*>.*?<\/guid>/g)].map(m => m[0]));
    if (slug !== "empty-show") assert.ok(xml.includes('url="https://new.example.com/feed/test-token/audio/rec/test.mp3"'));
  });
}
test("migration rejects non-origin targets", () => {
  for (const migrationUrl of ["http://new.example.com", "https://new.example.com/feed", "https://user:pass@new.example.com"]) {
    assert.throws(() => buildFeed([], { base: "https://old.example", token: "test", slug: "koik", migrationUrl }));
  }
});
