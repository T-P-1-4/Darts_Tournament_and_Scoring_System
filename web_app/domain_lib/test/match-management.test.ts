import { describe, test } from "node:test";
import assert from "node:assert/strict";


import {
    MatchId,
    Match,
    Participant,
    ParticipantId,
    TournamentId,
    MatchStatus,
    MatchConfig,
    PlayerId,
    BoardId,
    Challenge,
    ChallengeStatus,
    ChallengeId,
} from "../dist/index.js";

describe("Match-Management Tests", () => {

    describe("Participant Tests", () => {

        test("Participant creation with PlayerId", () => {
            const participant = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: 'Spieler 1',
                playerId: PlayerId.generate()
            });

            assert.equal(participant.isRegisteredPlayer, true);
        });

        test("Participant creation without PlayerId", () => {
            const participant = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: 'Spieler 1'
            });

            assert.equal(participant.isRegisteredPlayer, false);
        });

        test("Participant euqal", () => {
            const participant = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: 'Spieler 1'
            });

            assert.equal(participant.equals(participant), true);
        });

        test("Participant not euqal", () => {
            const participantA = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: 'Spieler 1'
            });

            const participantB = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: 'Spieler 2'
            });

            assert.equal(participantA.equals(participantB), false);
        });

        test("displayname empty", () => {
            assert.throws(
                () => Participant.create({
                    participantId: ParticipantId.generate(),
                    displayName: ""
                }),
                {
                    name: "Error"
                }
            );
        });
    });

    describe("Match Class tests", () => {

        const participantA = Participant.create({
            participantId: ParticipantId.generate(),
            displayName: "Spieler 1"
        });

        const participantB = Participant.create({
            participantId: ParticipantId.generate(),
            displayName: "Spieler 2"
        });

        const createConfig = () =>
            MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

        const createMatch = () =>
            Match.create({
                matchId: MatchId.generate(),
                tournamentId: TournamentId.generate(),
                config: createConfig(),
                participantA,
                participantB,
                referee: null
            });

        test("Create Match", () => {
            const match = createMatch();

            assert.equal(match._status, MatchStatus.LOBBY);
            assert.equal(match._isFinished, false);
            assert.equal(match._result, null);
        });

        test("Create Match with referee", () => {
            const referee = Participant.create({
                participantId: ParticipantId.generate(),
                displayName: "Schiedsrichter"
            });

            const match = Match.create({
                matchId: MatchId.generate(),
                tournamentId: TournamentId.generate(),
                config: createConfig(),
                participantA,
                participantB,
                referee
            });

            assert.equal(match._status, MatchStatus.LOBBY);
        });

        test("Create Match with board IDs", () => {
            const boardId = BoardId.generate();

            const match = Match.create({
                matchId: MatchId.generate(),
                tournamentId: TournamentId.generate(),
                config: createConfig(),
                participantA,
                participantB,
                referee: null,
                boardIds: [boardId]
            });

            assert.deepEqual(match._boardIds, [boardId]);
        });

        test("Start Match", () => {
            const match = createMatch();

            match.start();

            assert.equal(match._status, MatchStatus.RUNNING);
        });

        test("Cannot start a match twice", () => {
            const match = createMatch();

            match.start();

            assert.throws(() => match.start());
        });

        test("Set config while match is in LOBBY", () => {
            const match = createMatch();
            const newConfig = MatchConfig.create({
                gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
            });

            match.setConfig(newConfig);

            assert.equal(match._config, newConfig);
        });

        test("Cannot change config after match has started", () => {
            const match = createMatch();
            const newConfig = MatchConfig.create({
                gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
            });

            match.start();

            assert.throws(
                () => match.setConfig(newConfig),
                {
                    name: "Error"
                }
            );
        });

        test("Add board while match is in LOBBY", () => {
            const match = createMatch();
            const boardId = BoardId.generate();

            match.addBoard(boardId);

            assert.ok(match._boardIds.includes(boardId));
        });

        test("Remove board while match is in LOBBY", () => {
            const boardId = BoardId.generate();
            const match = Match.create({
                matchId: MatchId.generate(),
                tournamentId: TournamentId.generate(),
                config: createConfig(),
                participantA,
                participantB,
                referee: null,
                boardIds: [boardId]
            });

            match.removeBoard(boardId);

            assert.ok(!match._boardIds.includes(boardId));
        });

        test("Cannot add board after match has started", () => {
            const match = createMatch();
            const boardId = BoardId.generate();

            match.start();

            assert.throws(
                () => match.addBoard(boardId),
                {
                    name: "Error"
                }
            );
        });

        test("Cannot remove board after match has started", () => {
            const boardId = BoardId.generate();
            const match = Match.create({
                matchId: MatchId.generate(),
                tournamentId: TournamentId.generate(),
                config: createConfig(),
                participantA,
                participantB,
                referee: null,
                boardIds: [boardId]
            });

            match.start();

            assert.throws(
                () => match.removeBoard(boardId),
                {
                    name: "Error"
                }
            );
        });

        test("Registered participant should have a player ID", () => {
            const registeredParticipant = Participant.create({
                participantId: ParticipantId.generate(),
                playerId: PlayerId.generate(),
                displayName: "Registrierter Spieler"
            });

            assert.equal(registeredParticipant.isRegisteredPlayer, true);
        });

        test("Guest participant should not have a player ID", () => {
            assert.equal(participantA.isRegisteredPlayer, false);
        });

    });


    describe("Challenge Tests", () => {

        test("Challenge creation", () => {
            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challenger: PlayerId.generate(),
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            assert.equal(challenge.status, ChallengeStatus.OPEN);
        });

        test("Challenge accept and event", () => {
            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challenger: PlayerId.generate(),
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            challenge.accept(PlayerId.generate());

            assert.equal(challenge.status, ChallengeStatus.ACCEPTED);

            const events = challenge.pullDomainEvents();

            assert.equal(events.length, 1);
            assert.equal(events[0].type, "ChallengeAccepted");
        });

        test("Challenge cancel and event", () => {
            const challengerId = PlayerId.generate();

            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challengerId,
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            challenge.cancel(challengerId);

            assert.equal(challenge.status, ChallengeStatus.CANCELLED);

            const events = challenge.pullDomainEvents();

            assert.equal(events.length, 1);
            assert.equal(events[0].type, "ChallengeCancelled");
        });

        test("Only challenger can cancel challenge", () => {
            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challenger: PlayerId.generate(),
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            assert.throws(
                () => challenge.cancel(PlayerId.generate()),
                {
                    name: "Error"
                }
            );
        });

        test("Accepted challenge cannot be accepted again", () => {
            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challenger: PlayerId.generate(),
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            challenge.accept(PlayerId.generate());

            assert.throws(
                () => challenge.accept(PlayerId.generate()),
                {
                    name: "Error"
                }
            );
        });

        test("Challenge restore from snapshot", () => {
            const challenge = Challenge.create({
                challengeId: ChallengeId.generate(),
                challengerId: PlayerId.generate(),
                config: MatchConfig.create({
                    gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
                })
            });

            const snapshot = challenge.toSnapshot();
            const restoredChallenge = Challenge.restore(snapshot);

            assert.equal(restoredChallenge.status, ChallengeStatus.OPEN);
            assert.equal(restoredChallenge.challengeId, challenge.challengeId);
            assert.equal(restoredChallenge.pullDomainEvents().length, 0);
        });

    });

});