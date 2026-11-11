import type { TournamentAddressSnapshot } from '../contracts/tournament-snapshot.js';

export class TournamentAddress {
  private constructor(
    readonly zipCode: string,
    readonly street: string,
    readonly houseNumber: string,
    readonly city: string,
  ) {}

  static create(input: TournamentAddressSnapshot): TournamentAddress {
    const zipCode = input.zipCode.trim();
    const street = input.street.trim();
    const houseNumber = input.houseNumber.trim();
    const city = input.city.trim();
    if (!zipCode || !street || !houseNumber || !city) {
      throw new Error('Address needs zip code, street, house number and city');
    }
    return new TournamentAddress(zipCode, street, houseNumber, city);
  }

  toSnapshot(): TournamentAddressSnapshot {
    return {
      zipCode: this.zipCode,
      street: this.street,
      houseNumber: this.houseNumber,
      city: this.city,
    };
  }
}