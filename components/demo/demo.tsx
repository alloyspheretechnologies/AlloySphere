import {
  ScrollPortraitWall,
  type Speaker,
} from "@/components/ui/scroll-portrait-wall";

// Illustrative network members (not real endorsements); 5 Unsplash photos, cycled.
const speakers: Speaker[] = [
  { name: "Naomi Adeyemi", role: "Founder · Climate tech" },
  { name: "Hugo Marchetti", role: "Principal Engineer" },
  { name: "Priya Nair", role: "Head of AI" },
  { name: "Sebastian Cole", role: "Creative Director" },
  { name: "Mei-Ling Zhao", role: "Staff Designer" },
  { name: "Idris Calloway", role: "Founder · Fintech" },
  { name: "Clara Boström", role: "Angel Investor" },
  { name: "Rafael Ortega", role: "Motion Lead" },
  { name: "Hannah Whitfield", role: "Developer Experience Engineer" },
].map((s, i) => ({
  ...s,
  src: `https://images.unsplash.com/photo-${[
    "1522071820081-009f0129c71c", // Team working at laptop
    "1531482615713-2afd69097998", // Planning/whiteboarding
    "1517048676732-d65bc937f952", // Collaboration/screens
    "1522202176988-66273c2fd55f", // Discussing ideas
    "1552664730-d307ca884978", // Brainstorming
  ][i % 5]}?w=600&h=600&fit=crop&q=80`,
}));

export default function ScrollPortraitWallDemo() {
  return (
    <ScrollPortraitWall
      title="AlloySphere"
      hint="scroll to explore the network"
      date={null}
      speakers={speakers}
      showCaptions={false}
    />
  );
}
