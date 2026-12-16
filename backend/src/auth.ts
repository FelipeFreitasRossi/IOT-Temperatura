import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Login sem bibliotecas externas:
 * - senhas guardadas com scrypt (hash lento + "sal" aleatório)
 * - tokens no formato JWT (HS256), assinados com o segredo do .env
 */

export function gerarHashSenha(senha: string): string {
  const sal = randomBytes(16);
  const hash = scryptSync(senha, sal, 64);
  return `scrypt$${sal.toString('base64')}$${hash.toString('base64')}`;
}

export function conferirSenha(senha: string, guardado: string): boolean {
  const [tipo, salB64, hashB64] = guardado.split('$');
  if (tipo !== 'scrypt' || !salB64 || !hashB64) return false;
  const esperado = Buffer.from(hashB64, 'base64');
  const calculado = scryptSync(senha, Buffer.from(salB64, 'base64'), esperado.length);
  return timingSafeEqual(esperado, calculado);
}

const b64url = (dados: Buffer | string) => Buffer.from(dados).toString('base64url');

export interface DadosToken {
  sub: number; // id do usuário
  email: string;
  exp: number; // expiração (segundos)
}

export function criarToken(usuario: { id: number; email: string }, segredo: string, dias: number, agora = Date.now()): string {
  const cabecalho = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const corpo = b64url(
    JSON.stringify({
      sub: usuario.id,
      email: usuario.email,
      exp: Math.floor(agora / 1000) + dias * 24 * 3600,
    } satisfies DadosToken),
  );
  const assinatura = createHmac('sha256', segredo).update(`${cabecalho}.${corpo}`).digest('base64url');
  return `${cabecalho}.${corpo}.${assinatura}`;
}

/** Devolve os dados do token, ou null se for inválido/expirado. */
export function verificarToken(token: string, segredo: string, agora = Date.now()): DadosToken | null {
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  const [cabecalho, corpo, assinatura] = partes;
  const esperada = createHmac('sha256', segredo).update(`${cabecalho}.${corpo}`).digest();
  const recebida = Buffer.from(assinatura, 'base64url');
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString()) as DadosToken;
    if (typeof dados.exp !== 'number' || dados.exp * 1000 < agora) return null;
    return dados;
  } catch {
    return null;
  }
}

export function emailValido(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
