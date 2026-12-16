import assert from 'node:assert/strict';
import { test } from 'node:test';

import { avaliarLeitura, avaliarOffline, nomeDoTopico, novoEstadoAlertas } from './alertas.js';

const T = 'iot/x/sala/dados';
const DEZ_MIN = 10 * 60 * 1000;

test('alerta só quando ENTRA no crítico, não a cada leitura', () => {
  const e = novoEstadoAlertas();
  assert.equal(avaliarLeitura(e, T, 25, 30, DEZ_MIN, 0), false);
  assert.equal(avaliarLeitura(e, T, 31, 30, DEZ_MIN, 1000), true); // entrou
  assert.equal(avaliarLeitura(e, T, 32, 30, DEZ_MIN, 2000), false); // continua crítico
});

test('não repete o alerta antes do intervalo, mesmo saindo e voltando', () => {
  const e = novoEstadoAlertas();
  assert.equal(avaliarLeitura(e, T, 31, 30, DEZ_MIN, 0), true);
  avaliarLeitura(e, T, 25, 30, DEZ_MIN, 60_000); // saiu
  assert.equal(avaliarLeitura(e, T, 31, 30, DEZ_MIN, 120_000), false); // voltou cedo demais
  avaliarLeitura(e, T, 25, 30, DEZ_MIN, DEZ_MIN + 1);
  assert.equal(avaliarLeitura(e, T, 31, 30, DEZ_MIN, DEZ_MIN + 2), true);
});

test('cada cômodo tem o seu próprio alerta', () => {
  const e = novoEstadoAlertas();
  assert.equal(avaliarLeitura(e, T, 31, 30, DEZ_MIN, 0), true);
  assert.equal(avaliarLeitura(e, 'iot/x/quarto/dados', 31, 30, DEZ_MIN, 0), true);
});

test('offline respeita o intervalo', () => {
  const e = novoEstadoAlertas();
  assert.equal(avaliarOffline(e, 'iot/x/sala', DEZ_MIN, 0), true);
  assert.equal(avaliarOffline(e, 'iot/x/sala', DEZ_MIN, 1000), false);
});

test('nome do cômodo a partir do tópico', () => {
  assert.equal(nomeDoTopico('iot-temperatura/1faisr/quarto-do-bebe/dados'), 'Quarto do bebe');
});
