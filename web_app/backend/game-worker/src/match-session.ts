import {
  BoardId,
  Leg,
  Match,
  MatchConfig,
  MatchId,
  Participant,
  ParticipantId,
  PlayerId,
  ScoringRuleService,
  TournamentId
} from 'domain-lib';

export type Command =
  | { type: 'visit'; score: number; usedDarts: number; isRest: boolean }
  | { type: 'undo' }
  | { type: 'switchPlayer' };

export interface ParticipantDto {
  participantId: string;
  playerId: string | null;   // null: player without account (tournament)
  displayName: string;
}

export interface MatchSetup {
  matchId: string;
  gameMode: string;
  participantA: ParticipantDto;
  participantB: ParticipantDto;
  // only tournament games: the referee and where the match is played
  referee?: ParticipantDto | null;
  tournament?: { tournamentId: string; boardId: string; boardNumber: number };
}

const scoringRuleService = new ScoringRuleService();
const rules = {
  evaluateVisit: (gameMode: string, remaining: number, score: number) =>
    scoringRuleService.evaluateVisit(gameMode, remaining, score) 
};

// the GameController reads these directly; replace with getters if the domain objects have them
type Internals = { _legOutcomes: unknown[]; _config: MatchConfig; _isFinished: boolean };
const inner = (m: Match) => m as unknown as Internals;

const toParticipant = (p: ParticipantDto) =>
  Participant.create({
    participantId: ParticipantId.create(p.participantId),
    playerId: p.playerId ? PlayerId.create(p.playerId) : null,
    displayName: p.displayName
  });


 // Same logic as buildMatch / createLeg / applyVisit in the GameController
export class MatchSession {
  readonly match: Match;
  leg: Leg;

  constructor(setup: MatchSetup) {
    this.match = Match.create({
      matchId: MatchId.create(setup.matchId),
      tournamentId: setup.tournament ? TournamentId.create(setup.tournament.tournamentId) : null,
      config: MatchConfig.create({ gameMode: setup.gameMode }),
      participantA: toParticipant(setup.participantA),
      participantB: toParticipant(setup.participantB),
      referee: setup.referee ? toParticipant(setup.referee) : null,
      boardIds: setup.tournament ? [BoardId.create(setup.tournament.boardId)] : []
    });
    this.match.start();
    this.leg = this.createLeg(null);
  }

  get isFinished(): boolean {
    return inner(this.match)._isFinished;
  }

  // Throws if the input is illegal (state stays as it was). Returns the leg's domain events
  apply(command: Command) {
    if (this.isFinished) throw new Error('Match is already Finbished.');

    switch (command.type) {
      case 'visit': {
        if (!Number.isInteger(command.usedDarts) || command.usedDarts < 1 || command.usedDarts > 3) {
          throw new Error('Ungültige Anzahl Darts.');
        }
        this.leg.recordVisit({
          score: Number(command.score),
          usedDarts: command.usedDarts,
          isRest: Boolean(command.isRest)
        });

        const events = this.leg.pullDomainEvents();
        for (const event of events) {
          if (event.type === 'LegFinished') {
            this.match.recordLegOutcome({
              legNumber: event.legNumber,
              winnerId: event.winnerId,
              checkoutScore: event.checkoutScore,
              usedDarts: event.usedDarts
            });
            if (!this.isFinished) this.leg = this.createLeg(this.leg.startingParticipant);
          }
        }
        return events;
      }
      case 'undo':
        this.leg.deleteLastVisit();
        return [];
      case 'switchPlayer':
        this.leg.changeStartingParticipant();
        return [];
      default:
        throw new Error('Unbekanntes Kommando.');
    }
  }

  private createLeg(lastStarter: ParticipantId | null): Leg {
    const { match } = this;
    const legNumber = inner(match)._legOutcomes.length + 1;
    
    var starter = null;
    if (!lastStarter){
      starter = legNumber % 2 === 1 ? match.participantA : match.participantB;
    }else{
      starter = lastStarter === match.participantB.participantId? match.participantA : match.participantB;
    } 

    return Leg.create({
      matchId: match.matchId,
      legNumber,
      matchConfig: inner(match)._config,
      startingParticipant: starter.participantId,
      participantA: match.participantA.participantId,
      participantB: match.participantB.participantId,
      boardIdA: null,
      boardIdB: null,
      rules
    });
  }
}