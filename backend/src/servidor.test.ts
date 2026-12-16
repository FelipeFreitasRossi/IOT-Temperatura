import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

import { abrirBanco, salvarLeitura } from './banco.js';
import { criarServidor } from './servidor.js';

const db = abrirBanco(':memory:');
const app = criarServidor(db, { mqttConectado: () => true });
let base = '';
let token = '';
const servidor = app.listen(0);

before(() => {
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});
after(() => servidor.close());

const post = (caminho: string, corpo: unknown, t?: string) =>
  fetch(`${base}${caminho}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: JSON.stringify(corpo),
  });

test('saúde responde sem login', async () => {
  const r = await fetch(`${base}/api/saude`);
  assert.deepEqual(await r.json(), { ok: true, mqtt: true, leituras: 0 });
});

test('cadastro, login e senha errada', async () => {
  const r1 = await post('/api/auth/registrar', { nome: 'Vitor', email: 'Vitor@Ex.com', senha: '123456' });
  assert.equal(r1.status, 200);
  const r2 = await post('/api/auth/registrar', { nome: 'Outro', email: 'vitor@ex.com', senha: '123456' });
  assert.equal(r2.status, 409);
  const r3 = await post('/api/auth/entrar', { email: 'vitor@ex.com', senha: 'errada' });
  assert.equal(r3.status, 401);
  const r4 = await post('/api/auth/entrar', { email: 'vitor@ex.com', senha: '123456' });
  const corpo = (await r4.json()) as { token: string; usuario: { nome: string } };
  assert.equal(corpo.usuario.nome, 'Vitor');
  token = corpo.token;
});

test('leituras exigem login', async () => {
  const r = await fetch(`${base}/api/leituras?topico=a/dados&periodo=1h`);
  assert.equal(r.status, 401);
});

test('leituras e CSV com login', async () => {
  salvarLeitura(db, { topico: 'iot/x/sala/dados', em: Date.now() - 5000, temperatura: 23.4, umidade: 55 });
  const r = await fetch(`${base}/api/leituras?topico=iot/x/sala/dados&periodo=1h`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const corpo = (await r.json()) as { pontos: unknown[]; resumo: { total: number } };
  assert.equal(corpo.pontos.length, 1);
  assert.equal(corpo.resumo.total, 1);

  const csv = await fetch(`${base}/api/exportar.csv?topico=iot/x/sala/dados&periodo=24h&token=${token}`);
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-disposition') ?? '', /sala-24h\.csv/);
  assert.match(await csv.text(), /23,4;55,0/);
});

test('período inválido', async () => {
  const r = await fetch(`${base}/api/leituras?topico=a/dados&periodo=1ano`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(r.status, 400);
});

test('registro de token de push', async () => {
  const ruim = await post('/api/push/registrar', { token: 'abc' }, token);
  assert.equal(ruim.status, 400);
  const bom = await post('/api/push/registrar', { token: 'ExponentPushToken[xxxxxxxx]' }, token);
  assert.equal(bom.status, 200);
});
