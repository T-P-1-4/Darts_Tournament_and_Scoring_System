export class Standing {
  private constructor(readonly value: number) {}

  static create(value: number): Standing {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error('Standing must be an integer >= 1');
    }
    return new Standing(value);
  }
}