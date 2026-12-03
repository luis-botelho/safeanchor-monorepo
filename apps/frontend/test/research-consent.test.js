import assert from "node:assert/strict";
import test from "node:test";

import {
  CONSENT_CHANGED_EVENT,
  RESEARCH_CONSENT_KEY,
  RESEARCH_CONSENT_VERSION,
  clearResearchConsent,
  isResearchCaptureAllowed,
  readResearchConsent,
  saveResearchConsent,
} from "../src/services/researchConsent.js";

const store = new Map();
let dispatched = [];

globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.window = {
  dispatchEvent: (event) => dispatched.push(event.detail),
};

test.beforeEach(() => {
  store.clear();
  dispatched = [];
});

test("guarda e lê a escolha de consentimento", () => {
  const saved = saveResearchConsent("accepted");

  assert.equal(saved.decision, "accepted");
  assert.equal(saved.version, RESEARCH_CONSENT_VERSION);
  assert.deepEqual(dispatched, [saved]);
  assert.equal(readResearchConsent().decision, "accepted");
});

test("recusa é registrada e nunca libera captura", () => {
  const saved = saveResearchConsent("declined");

  assert.equal(saved.decision, "declined");
  assert.equal(isResearchCaptureAllowed(saved), false);
});

test("decisão inválida é ignorada", () => {
  assert.equal(saveResearchConsent("talvez"), null);
  assert.equal(store.has(RESEARCH_CONSENT_KEY), false);
});

test("versão antiga do consentimento exige nova escolha", () => {
  store.set(
    RESEARCH_CONSENT_KEY,
    JSON.stringify({ decision: "accepted", version: "2020-01-01", answeredAt: "2020-01-01" }),
  );

  assert.equal(readResearchConsent().decision, "accepted");
  assert.equal(isResearchCaptureAllowed(readResearchConsent()), false);
});

test("JSON corrompido ou decisão desconhecida é tratado como ausente", () => {
  store.set(RESEARCH_CONSENT_KEY, "{quebrado");
  assert.equal(readResearchConsent(), null);

  store.set(RESEARCH_CONSENT_KEY, JSON.stringify({ decision: "outro", answeredAt: "x" }));
  assert.equal(readResearchConsent(), null);
});

test("revogar remove a escolha e avisa os ouvintes", () => {
  saveResearchConsent("accepted");
  store.set("safeanchor.cookieConsent", "answered");

  clearResearchConsent();

  assert.equal(readResearchConsent(), null);
  assert.equal(store.has(RESEARCH_CONSENT_KEY), false);
  assert.deepEqual(dispatched.at(-1), null);
  assert.equal(CONSENT_CHANGED_EVENT, "safeanchor:consent-change");
});
