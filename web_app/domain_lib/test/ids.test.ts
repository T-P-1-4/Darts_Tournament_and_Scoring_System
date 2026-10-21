import { test } from "node:test";
import assert from "node:assert/strict";

import {  
  MatchId, 
  BoardId,
  LegId,
  ChallengeId,
  ParticipantId,
  PlayerId,
  TournamentId

 } from "../dist/shared/index.js";


test("MatchId should generate unique IDs", () => {
  const id1 = MatchId.generate();
  const id2 = MatchId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("BoardId should generate unique IDs", () => {
  const id1 = BoardId.generate();
  const id2 = BoardId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("LegId should generate unique IDs", () => {
  const id1 = LegId.generate();
  const id2 = LegId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("ChallengeId should generate unique IDs", () => {
  const id1 = ChallengeId.generate();
  const id2 = ChallengeId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("ParticipantId should generate unique IDs", () => {
  const id1 = ParticipantId.generate();
  const id2 = ParticipantId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("PlayerId should generate unique IDs", () => {
  const id1 = PlayerId.generate();
  const id2 = PlayerId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});

test("TournamentId should generate unique IDs", () => {
  const id1 = TournamentId.generate();
  const id2 = TournamentId.generate();

  assert.ok(id1);
  assert.ok(id2);
  assert.notEqual(id1, id2);
});
