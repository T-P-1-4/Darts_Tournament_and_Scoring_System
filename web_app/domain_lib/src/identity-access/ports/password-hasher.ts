// Port for password hashing, Implemented in the backend worker (see Pbkdf2PasswordHasher)
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}