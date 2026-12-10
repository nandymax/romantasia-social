import fs from "fs";
import path from "path";
import { RelationshipState } from "./memoryEngine";

export class StateStore {
  private storageDir: string;

  constructor(storageDir?: string) {
    this.storageDir = storageDir ?? path.resolve(process.cwd(), "storage");
  }

  private getFilePath(characterId: string, userName: string): string {
    const safeUser = userName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    const safeChar = characterId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
    return path.join(this.storageDir, `${safeChar}_${safeUser}.json`);
  }

  public save(state: RelationshipState): void {
    fs.mkdirSync(this.storageDir, { recursive: true });
    const filePath = this.getFilePath(state.characterId, state.userName);
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf-8");
  }

  public load(characterId: string, userName: string): RelationshipState | null {
    const filePath = this.getFilePath(characterId, userName);
    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      if (!raw.trim()) return null;
      return JSON.parse(raw) as RelationshipState;
    } catch {
      return null;
    }
  }
}