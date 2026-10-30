/**
 * Username is case-insensitive unique: "User" and "user" are the same user.
 * The original spelling is kept for display, `key` is used for comparison.
 */
export class Username {
  private static readonly PATTERN = /^[A-Za-z0-9_-]{3,20}$/;

  private constructor(public readonly value: string) {}

  public static create(raw: string): Username {
    const value = raw.trim();
    if (!Username.PATTERN.test(value)) {
      throw new Error(
        "Username has to be 3-20 characters (letters, digits, '_' or '-')."
      );
    }
    return new Username(value);
  }

  public get key(): string {
    return this.value.toLowerCase();
  }

  public equals(other: Username): boolean {
    return this.key === other.key;
  }

  public toString(): string {
    return this.value;
  }
}