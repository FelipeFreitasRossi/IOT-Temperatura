import assert from 'node:assert/strict';
import { test } from 'node:test';

import { abrirBanco, apagarAntigas, buscarPontos, listarTopicos, resumoPeriodo, salvarLeitura } from './banco.js';
import { gerarCsv } from './csv.js';

const T = 'iot/x/sala/dados';

test('pontos de 1h: média por minuto', () => {
  const db = abrirBanco(':memory:');
  const agora = 10 * 60 * 60 * 1000; // múltiplo de 1 min, facilita a conta
  // dois valores no mesmo minuto + um no minuto seguinte
  salvarLeitura(db, { topico: T, em: agora - 120_000, temperatura: 20, umidade: 50 });
  salvarLeitura(db, { topico: T, em: agora - 110_000, temperatura: 22, umidade: 60 });
  salvarLeitura(db, { topico: T, em: agora - 60_000, temperatura: 30, umidade: 40 });
  const pontos = buscarPontos(db, T, '1h', agora);
  assert.equal(pontos.length, 2);
  assert.deepEqual(pontos[0], { em: agora - 120_000, temperatura: 21, umidade: 55, tempMin: 20, tempMax: 22 });
  assert.equal(pontos[1].temperatura, 30);
});

test('pontos: ignora leituras fora da janela e de outros tópicos', () => {
  const db = abrirBanco(':memory:');
  const agora = Date.now();
  salvarLeitura(db, { topico: T, em: agora - 2 * 3600_000, temperatura: 99, umidade: 50 });
  salvarLeitura(db, { topico: 'iot/x/quarto/dados', em: agora - 1000, temperatura: 88, umidade: 50 });
  salvarLeitura(db, { topico: T, em: agora - 1000, temperatura: 25, umidade: 50 });
  const pontos = buscarPontos(db, T, '1h', agora);
  assert.equal(pontos.length, 1);
  assert.equal(pontos[0].temperatura, 25);
  assert.deepEqual(resumoPeriodo(db, T, '1h', agora), { total: 1, tempMin: 25, tempMax: 25, tempMedia: 25 });
});

test('listarTopicos devolve a última leitura de cada cômodo', () => {
  const db = abrirBanco(':memory:');
  salvarLeitura(db, { topico: T, em: 1, temperatura: 20, umidade: 50 });
  salvarLeitura(db, { topico: T, em: 2, temperatura: 21, umidade: 50 });
  salvarLeitura(db, { topico: 'b/dados', em: 3, temperatura: 30, umidade: 50 });
  const lista = listarTopicos(db);
  assert.equal(lista.length, 2);
  assert.equal(lista.find((l) => l.topico === T)?.temperatura, 21);
});

test('apagarAntigas remove só o que passou da retenção', () => {
  const db = abrirBanco(':memory:');
  const agora = Date.now();
  salvarLeitura(db, { topico: T, em: agora - 40 * 86400_000, temperatura: 20, umidade: 50 });
  salvarLeitura(db, { topico: T, em: agora - 1000, temperatura: 21, umidade: 50 });
  assert.equal(apagarAntigas(db, 30, agora), 1);
});

test('CSV: separador ";" e vírgula decimal (Excel em português)', () => {
  const csv = gerarCsv([
    { topico: T, em: Date.UTC(2026, 11, 15, 15, 0, 0), temperatura: 24.56, umidade: 60, simulado: 0, ventilador: 1 },
  ]);
  const linhas = csv.replace('﻿', '').trim().split('\r\n');
  assert.equal(linhas[0], 'data_hora;temperatura_c;umidade_pct;simulado;ventilador');
  assert.match(linhas[1], /;24,6;60,0;nao;ligado$/);
});
