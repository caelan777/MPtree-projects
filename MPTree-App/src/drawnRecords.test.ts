import { describe, expect, it } from "vitest";
import { DRAWN_RECORDS, drawnRecordSvg, fingerprint } from "./drawnRecords";
import { RECORD_PRINTS } from "./recordPrints";

// The pictures in public/records/ are made from the drawings by
// scripts/records.mjs. A drawing changed without running it again would leave
// the app showing the old picture: this says so.
const files = Object.keys(import.meta.glob("../public/records/*.webp"));

describe("drawn records", () => {
  it.each(DRAWN_RECORDS)("%s has pictures made from its drawing (else: node scripts/records.mjs)", key => {
    expect(RECORD_PRINTS[key]).toBe(fingerprint(drawnRecordSvg(key)));
    expect(files).toContain(`../public/records/${key}.webp`);
    expect(files).toContain(`../public/records/${key}-s.webp`);
  });
});
