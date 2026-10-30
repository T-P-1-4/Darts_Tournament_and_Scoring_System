import { PlayerId } from "../../shared/index.js";


export class PlayerDeleted {
  public readonly type = "PlayerDeleted" as const;

  constructor(
    public readonly playerId: PlayerId,
    public readonly occurredAt: Date = new Date()
  ) {}
}