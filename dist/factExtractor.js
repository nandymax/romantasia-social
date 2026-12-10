"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FactExtractor = void 0;
class FactExtractor {
    patterns = [
        /\b(?:eu\s+)?(?:gosto|amo|adoro|curto)\s+(?:de\s+|muito\s+de\s+)?([^.!?]{3,90})/i,
        /\b(?:eu\s+)?(?:odeio|detesto|não\s+gosto\s+de)\s+([^.!?]{3,90})/i,
        /\b(?:meu\s+livro\s+favorito|minha\s+série\s+favorita|meu\s+personagem\s+favorito)\s+(?:é|e)\s+([^.!?]{3,90})/i,
        /\b(?:eu\s+)?(?:trabalho\s+com|sou\s+(?:enfermeira|farmacêutica|programadora|desenvolvedora|estudante))\s+([^.!?]{0,90})/i,
        /\b(?:eu\s+)?(?:moro\s+em|sou\s+de)\s+([^.!?]{3,70})/i,
    ];
    normalizeFact(raw) {
        const cleaned = raw
            .trim()
            .replace(/\s+/g, " ")
            .replace(/[,;]+$/g, "");
        if (!cleaned)
            return "";
        return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    }
    extractFactString(fact) {
        if (typeof fact === "string") {
            return fact;
        }
        if (fact && typeof fact === "object") {
            const obj = fact;
            for (const key of ["text", "content", "fact", "value", "description"]) {
                if (typeof obj[key] === "string") {
                    return obj[key];
                }
            }
            return JSON.stringify(fact);
        }
        return String(fact ?? "");
    }
    extractAndSave(engine, userMessage) {
        const addedFacts = [];
        const currentState = engine.getState();
        const existingLower = new Set((currentState.facts ?? [])
            .map((f) => this.extractFactString(f).trim().toLowerCase())
            .filter((s) => s.length > 0));
        for (const regex of this.patterns) {
            const match = userMessage.match(regex);
            if (!match)
                continue;
            const fullMatch = match[0].trim();
            const factCandidate = this.normalizeFact(fullMatch);
            if (factCandidate.length < 4 || factCandidate.length > 120)
                continue;
            const lowerKey = factCandidate.toLowerCase();
            if (!existingLower.has(lowerKey)) {
                engine.addFact(factCandidate);
                existingLower.add(lowerKey);
                addedFacts.push(factCandidate);
            }
        }
        return addedFacts;
    }
}
exports.FactExtractor = FactExtractor;
