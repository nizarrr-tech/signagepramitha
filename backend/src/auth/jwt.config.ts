export function getJwtAccessSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_ACCESS_SECRET env var is required in production');
    }
    return 'dev-local-jwt-secret-not-for-prod';
  }
  return secret;
}
