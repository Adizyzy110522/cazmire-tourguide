const mockCopies: [string, string][] = [];
const mockCreated: string[] = [];
let mockExisting = new Set<string>();
let mockFailCopy = false;

jest.mock("expo-asset", () => ({
  Asset: {
    fromModule: () => ({ downloadAsync: () => Promise.resolve(), localUri: "file:///cache/asset.pbf" }),
  },
}));
jest.mock("expo-file-system", () => {
  const join = (...parts: (string | { uri: string })[]) =>
    parts.map((p) => (typeof p === "string" ? p : p.uri).replace(/\/$/, "")).join("/");
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(...parts) + "/";
    }
    create() {
      mockCreated.push(this.uri);
    }
  }
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(...parts);
    }
    get exists() {
      return mockExisting.has(this.uri);
    }
    async copy(dest: { uri: string }) {
      if (mockFailCopy) throw new Error("disk full");
      mockCopies.push([this.uri, dest.uri]);
    }
  }
  return { Directory, File, Paths: { document: new Directory("file:///data/files") } };
});

beforeEach(() => {
  jest.resetModules();
  mockCopies.length = 0;
  mockCreated.length = 0;
  mockExisting = new Set();
  mockFailCopy = false;
});

test("copies the bundled font into <documents>/glyphs/<stack>/0-255.pbf and returns the URL template", async () => {
  const { getGlyphsUrl, LABEL_FONT } = require("../glyphs");
  expect(LABEL_FONT).toBe("NotoSansMedium");
  await expect(getGlyphsUrl()).resolves.toBe("file:///data/files/glyphs/{fontstack}/{range}.pbf");
  expect(mockCopies).toEqual([["file:///cache/asset.pbf", "file:///data/files/glyphs/NotoSansMedium/0-255.pbf"]]);
});

test("doesn't copy again when the file is already there", async () => {
  mockExisting.add("file:///data/files/glyphs/NotoSansMedium/0-255.pbf");
  const { getGlyphsUrl } = require("../glyphs");
  await getGlyphsUrl();
  expect(mockCopies).toEqual([]);
});

test("a failed copy rejects, and the next call tries again", async () => {
  const { getGlyphsUrl } = require("../glyphs");
  mockFailCopy = true;
  await expect(getGlyphsUrl()).rejects.toThrow("disk full");
  mockFailCopy = false;
  await expect(getGlyphsUrl()).resolves.toContain("{fontstack}");
});
