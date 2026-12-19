import assert from "node:assert/strict";
import { signPayload, verifyPayload } from "./credential.js";
const p = { learner: "L001", skills: { S01: 3, S05: 2 }, issued: "2026-12-20" };
const sig = signPayload(p);
assert.ok(verifyPayload(p, sig), "valid credential verifies");
assert.ok(verifyPayload({ issued: p.issued, skills: { S05: 2, S01: 3 }, learner: "L001" }, sig), "key order is irrelevant");
assert.ok(!verifyPayload({ ...p, skills: { S01: 4, S05: 2 } }, sig), "tampered level is rejected");
console.log("credential tests passed");
