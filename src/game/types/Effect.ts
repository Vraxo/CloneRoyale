import type { Side } from "./Side";

export interface Effect {
  id: number;
  x: number;
  y: number;
  age: number;
  lifetime: number;
  radius: number;
  style: "hit" | "slash" | "blunt" | "spin" | "arrow-impact" | "cannon-impact" | "explosion" | "fireball" | "arrows" | "deployment" | "zap" | "death";
  side?: Side;
}
