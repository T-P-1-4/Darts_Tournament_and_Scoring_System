import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  Username,
  Password,
  Role,
  parseRole,
} from "../dist/identity-access/index.js";

describe("Identity Access Tests", () => {

  describe("Username Tests", () => {
    test("should trim the input and keep the original spelling", () => {
      const username = Username.create("  User_01  ");

      assert.equal(username.value, "User_01");
    });

    test("should compare case-insensitive", () => {
      const a = Username.create("User");
      const b = Username.create("user");

      assert.ok(a.equals(b));
    });

    test("should reject invalid input", () => {
      assert.throws(() => Username.create("ab"), Error);
      assert.throws(() => Username.create("a".repeat(21)), Error);
      assert.throws(() => Username.create("user!"), Error);
    });
  });

  describe("Password Tests", () => {
    test("should accept a valid plain password", () => {
      assert.doesNotThrow(() => Password.assertValidPlain("safe1234"));
    });

    test("should reject a too short or too long plain password", () => {
      assert.throws(() => Password.assertValidPlain("short"), Error);
      assert.throws(() => Password.assertValidPlain("a".repeat(129)), Error);
    });

    test("should reject an empty hash", () => {
      assert.throws(() => Password.fromHash(""), Error);
    });
  });

  describe("Role Tests", () => {
    test("parseRole should return known roles", () => {
      assert.equal(parseRole("PLAYER"), Role.PLAYER);
      assert.equal(parseRole("TOURNAMENT_HOST"), Role.TOURNAMENT_HOST);
    });

    test("parseRole should reject unknown roles", () => {
      assert.throws(() => parseRole("ADMIN"), Error);
    });
  });

});