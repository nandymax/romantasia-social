"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StateStore = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
class StateStore {
    storageDir;
    constructor(storageDir) {
        this.storageDir = storageDir ?? path_1.default.resolve(process.cwd(), "storage");
    }
    getFilePath(characterId, userName) {
        const safeUser = userName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
        const safeChar = characterId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
        return path_1.default.join(this.storageDir, `${safeChar}_${safeUser}.json`);
    }
    save(state) {
        fs_1.default.mkdirSync(this.storageDir, { recursive: true });
        const filePath = this.getFilePath(state.characterId, state.userName);
        fs_1.default.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf-8");
    }
    load(characterId, userName) {
        const filePath = this.getFilePath(characterId, userName);
        if (!fs_1.default.existsSync(filePath)) {
            return null;
        }
        try {
            const raw = fs_1.default.readFileSync(filePath, "utf-8");
            if (!raw.trim())
                return null;
            return JSON.parse(raw);
        }
        catch {
            return null;
        }
    }
}
exports.StateStore = StateStore;
