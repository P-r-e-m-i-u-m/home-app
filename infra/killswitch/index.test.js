const { test } = require("node:test");
const assert = require("node:assert");
const Module = require("node:module");

// Stub cloud deps so the pure logic can be tested without installing them.
const load = Module._load;
Module._load = (req, ...rest) => {
  if (req === "@google-cloud/functions-framework") return { cloudEvent() {} };
  if (req === "google-auth-library") return { GoogleAuth: class {} };
  return load(req, ...rest);
};
const { shouldDisable } = require("./index.js");

test("disables when cost reaches budget", () => {
  assert.equal(shouldDisable({ costAmount: 20, budgetAmount: 20 }), true);
  assert.equal(shouldDisable({ costAmount: 25.5, budgetAmount: 20 }), true);
});

test("keeps billing under budget", () => {
  assert.equal(shouldDisable({ costAmount: 19.99, budgetAmount: 20 }), false);
});

test("ignores malformed messages", () => {
  assert.equal(shouldDisable({ budgetAmount: 20 }), false);
});
