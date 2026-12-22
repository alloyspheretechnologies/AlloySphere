/** Stage as people write it: "Seed", "MVP", "Series A". */
export function stageName(stage?: string | null): string {
  if (!stage) return "";
  if (stage === "mvp") return "MVP";
  if (stage.startsWith("series_")) return `Series ${stage.slice(7).toUpperCase()}`;
  const words = stage.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
