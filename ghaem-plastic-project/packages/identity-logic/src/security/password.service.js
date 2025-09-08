import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

export const hashPassword = (plainPassword) => {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
};

export const comparePassword = (plainPassword, hash) => {
  return bcrypt.compare(plainPassword, hash);
};