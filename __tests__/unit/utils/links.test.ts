import { cleanLink, linkHref } from "@/lib/links";

describe("cleanLink", () => {
  it("keeps full addresses and completes short ones", () => {
    expect(cleanLink("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(cleanLink(" github.com/someone ")).toBe("https://github.com/someone");
    expect(cleanLink("example.com:8080/x")).toBe("https://example.com:8080/x");
  });
  it("returns null for an empty field", () => {
    expect(cleanLink("  ")).toBeNull();
    expect(cleanLink(null)).toBeNull();
  });
  it("refuses text that isn't a web address", () => {
    for (const bad of ["my portfolio", "not a url şğ", "portfolio", "javascript:alert(1)", "ftp://example.com", "https://", "https://user:pw@example.com"]) {
      expect(cleanLink(bad)).toBeUndefined();
    }
  });
  it("gives no link for bad saved text", () => {
    expect(linkHref("my portfolio")).toBeUndefined();
    expect(linkHref(undefined)).toBeUndefined();
  });
});
