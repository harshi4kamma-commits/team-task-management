import bcrypt from 'bcryptjs';

// Cost factor 12: adaptive work factor balancing brute-force resistance against
// login latency. bcrypt salts each hash automatically.
const BCRYPT_COST = 12;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
