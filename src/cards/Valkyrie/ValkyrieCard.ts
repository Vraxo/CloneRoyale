import type { TroopCardDefinition } from "../../game/types";
import { VALKYRIE } from "./Valkyrie";

export const VALKYRIE_CARD: TroopCardDefinition = {
  id: "valkyrie",
  name: "Valkyrie",
  cost: 4,
  deployTime: 1,
  category: "troop",
  count: 1,
  unit: VALKYRIE
};
