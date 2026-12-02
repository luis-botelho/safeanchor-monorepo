import assert from "node:assert/strict";
import test from "node:test";

import { filterProviders, getProviders } from "../src/services/providerService.js";

test("filtros padrão não escondem todos os prestadores", async () => {
  const all = await getProviders();
  const filtered = await filterProviders({ speciality: "Todas", location: "Todas" });

  assert.ok(all.length > 0);
  assert.equal(filtered.length, all.length);
});
