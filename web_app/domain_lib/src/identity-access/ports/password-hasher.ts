/**
 * Port for password hashing, Implemented in the infrastructure layer
 * (see Pbkdf2PasswordHasher)
 */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}