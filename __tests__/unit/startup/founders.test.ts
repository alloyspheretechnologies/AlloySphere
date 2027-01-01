import { cleanFounders, isPersonName } from "@/lib/startup/founders";

describe("founder names", () => {
  it("tidies spaces and drops blanks, repeats and the founder", () => {
    expect(cleanFounders("  Asha   Rao ", ["", " Ravi Iyer", "ravi iyer", "ASHA RAO", "Meera Das"])).toEqual({
      founder_name: "Asha Rao",
      cofounder_names: ["Ravi Iyer", "Meera Das"],
    });
  });
  it("saves nothing when nothing is typed", () => {
    expect(cleanFounders(" ", [" "])).toEqual({ founder_name: null, cofounder_names: [] });
  });
  it("keeps within the database limits", () => {
    const { founder_name, cofounder_names } = cleanFounders("a".repeat(200), Array.from({ length: 20 }, (_, i) => `Person ${i}`));
    expect(founder_name).toHaveLength(80);
    expect(cofounder_names).toHaveLength(10);
  });
  it("notices a person's name in the startup field", () => {
    expect(isPersonName("asha rao ", "Asha Rao")).toBe(true);
    expect(isPersonName("Acme", "Asha Rao")).toBe(false);
    expect(isPersonName("", "")).toBe(false);
  });
});
