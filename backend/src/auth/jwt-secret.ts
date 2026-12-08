// El secreto viene de una variable de entorno (GitHub Secrets / Render), nunca del repo.
export function jwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      'JWT_SECRET debe estar definido y tener al menos 32 caracteres',
    );
  }
  return secret;
}
