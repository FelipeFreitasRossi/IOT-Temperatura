import assert from 'node:assert/strict';
import { test } from 'node:test';

import { conferirSenha, criarToken, emailValido, gerarHashSenha, verificarToken } from './auth.js';

test('senha: o hash confere só com a senha certa', () => {
  const hash = gerarHashSenha('segredo123');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(conferirSenha('segredo123', hash), true);
  assert.equal(conferirSenha('errada', hash), false);
});

test('senha: dois hashes da mesma senha são diferentes (sal aleatório)', () => {
  assert.notEqual(gerarHashSenha('abc123'), gerarHashSenha('abc123'));
});

test('token: válido com o segredo certo, inválido com outro', () => {
  const token = criarToken({ id: 7, email: 'a@b.com' }, 'segredo', 1);
  assert.equal(verificarToken(token, 'segredo')?.sub, 7);
  assert.equal(verificarToken(token, 'outro'), null);
});

test('token: expira depois do prazo', () => {
  const agora = Date.now();
  const token = criarToken({ id: 1, email: 'a@b.com' }, 's', 1, agora);
  assert.ok(verificarToken(token, 's', agora + 23 * 3600 * 1000));
  assert.equal(verificarToken(token, 's', agora + 25 * 3600 * 1000), null);
});

test('token: adulterado é rejeitado', () => {
  const token = criarToken({ id: 1, email: 'a@b.com' }, 's', 1);
  const [c, , a] = token.split('.');
  const falso = Buffer.from(JSON.stringify({ sub: 999, email: 'x', exp: 9999999999 })).toString('base64url');
  assert.equal(verificarToken(`${c}.${falso}.${a}`, 's'), null);
});

test('e-mail: validação simples', () => {
  assert.equal(emailValido('vitor@exemplo.com'), true);
  assert.equal(emailValido('sem-arroba'), false);
});
