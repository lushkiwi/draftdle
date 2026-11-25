import type { DataSource } from "../game/data";
import type { Champion, DailyFile, IndexFile } from "../game/types";

export interface AppData {
  source: DataSource;
  champions: Champion[];
  champs: Map<string, Champion>;
  index: IndexFile;
  daily: DailyFile | null;
}
