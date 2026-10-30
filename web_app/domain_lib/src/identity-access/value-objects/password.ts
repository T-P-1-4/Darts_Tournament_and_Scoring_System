/**
 * Holds the HASH of a password, never the plain text.
 */
export class Password {
  private static readonly MIN_LENGTH = 8;
  private static readonly MAX_LENGTH = 128;

  private constructor(public readonly value: string) {}

  public static fromHash(hash: string): Password {
    if (!hash || hash.trim().length === 0) {
      throw new Error("Password hash must not be empty.");
    }
    return new Password(hash);
  }

  /** Password policy for plain text, checked before hashing. */
  public static assertValidPlain(plain: string): void {
    if (plain.length < Password.MIN_LENGTH || plain.length > Password.MAX_LENGTH) {
      throw new Error(
        `Password has to be ${Password.MIN_LENGTH}-${Password.MAX_LENGTH} characters long.`
      );
    }
  }

  public equals(other: Password): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return "[password-hash]";
  }
}