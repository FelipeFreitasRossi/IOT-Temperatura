import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Banco de dados SQLite (embutido no Node.js 22+, sem instalar nada).
 * Fica num arquivo só (padrão: dados/iot.db).
 */
export type Banco = DatabaseSync;

export function abrirBanco(arquivo: string): Banco {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS usuarios (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      nome        TEXT NOT NULL,
      email       TEXT NOT NULL UNIQUE,
      senha_hash  TEXT NOT NULL,
      criado_em   INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS leituras (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      topico       TEXT NOT NULL,
      em           INTEGER NOT NULL,       -- timestamp em ms
      temperatura  REAL NOT NULL,
      umidade      REAL NOT NULL,
      simulado     INTEGER NOT NULL DEFAULT 0,
      ventilador   INTEGER                 -- 1 ligado, 0 desligado, NULL desconhecido
    );
    CREATE INDEX IF NOT EXISTS idx_leituras_topico_em ON leituras (topico, em);

    CREATE TABLE IF NOT EXISTS push_tokens (
      token       TEXT PRIMARY KEY,
      usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      criado_em   INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alertas (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      topico      TEXT NOT NULL,
      tipo        TEXT NOT NULL,           -- 'critico' | 'offline'
      temperatura REAL,
      em          INTEGER NOT NULL
    );
  `);
  return db;
}

export interface LinhaLeitura {
  topico: string;
  em: number;
  temperatura: number;
  umidade: number;
  simulado: number;
  ventilador: number | null;
}

export function salvarLeitura(
  db: Banco,
  l: Omit<LinhaLeitura, 'simulado' | 'ventilador'> & { simulado?: boolean; ventilador?: boolean },
) {
  db.prepare('INSERT INTO leituras (topico, em, temperatura, umidade, simulado, ventilador) VALUES (?, ?, ?, ?, ?, ?)').run(
    l.topico,
    l.em,
    l.temperatura,
    l.umidade,
    l.simulado ? 1 : 0,
    l.ventilador === undefined ? null : l.ventilador ? 1 : 0,
  );
}

export type Periodo = '1h' | '24h' | '7d';

/** Janela e tamanho de cada "balde" do gráfico para cada período. */
export const PERIODOS: Record<Periodo, { janelaMs: number; baldeMs: number }> = {
  '1h': { janelaMs: 60 * 60 * 1000, baldeMs: 60 * 1000 }, //          1 ponto por minuto
  '24h': { janelaMs: 24 * 60 * 60 * 1000, baldeMs: 10 * 60 * 1000 }, // 1 ponto a cada 10 min
  '7d': { janelaMs: 7 * 24 * 60 * 60 * 1000, baldeMs: 60 * 60 * 1000 }, // 1 ponto por hora
};

export interface Ponto {
  em: number;
  temperatura: number;
  umidade: number;
  tempMin: number;
  tempMax: number;
}

/** Médias por intervalo de tempo (para gráficos de 1h, 24h, 7 dias). */
export function buscarPontos(db: Banco, topico: string, periodo: Periodo, agora = Date.now()): Ponto[] {
  const { janelaMs, baldeMs } = PERIODOS[periodo];
  const linhas = db
    .prepare(
      `SELECT CAST(em / ? AS INTEGER) * ? AS balde,
              AVG(temperatura) AS temperatura,
              AVG(umidade)     AS umidade,
              MIN(temperatura) AS tempMin,
              MAX(temperatura) AS tempMax
         FROM leituras
        WHERE topico = ? AND em >= ?
        GROUP BY balde
        ORDER BY balde`,
    )
    .all(baldeMs, baldeMs, topico, agora - janelaMs) as Array<Record<string, number>>;
  return linhas.map((l) => ({
    em: Number(l.balde),
    temperatura: arredondar(l.temperatura),
    umidade: arredondar(l.umidade),
    tempMin: arredondar(l.tempMin),
    tempMax: arredondar(l.tempMax),
  }));
}

export function resumoPeriodo(db: Banco, topico: string, periodo: Periodo, agora = Date.now()) {
  const r = db
    .prepare(
      `SELECT COUNT(*) AS total, MIN(temperatura) AS tempMin, MAX(temperatura) AS tempMax, AVG(temperatura) AS tempMedia
         FROM leituras WHERE topico = ? AND em >= ?`,
    )
    .get(topico, agora - PERIODOS[periodo].janelaMs) as Record<string, number | null>;
  return {
    total: Number(r.total ?? 0),
    tempMin: r.tempMin == null ? null : arredondar(r.tempMin),
    tempMax: r.tempMax == null ? null : arredondar(r.tempMax),
    tempMedia: r.tempMedia == null ? null : arredondar(r.tempMedia),
  };
}

export function buscarLeiturasBrutas(db: Banco, topico: string, desde: number, limite = 100000): LinhaLeitura[] {
  return db
    .prepare(
      'SELECT topico, em, temperatura, umidade, simulado, ventilador FROM leituras WHERE topico = ? AND em >= ? ORDER BY em LIMIT ?',
    )
    .all(topico, desde, limite) as unknown as LinhaLeitura[];
}

/** Lista os cômodos (tópicos) que já mandaram dados, com a última leitura. */
export function listarTopicos(db: Banco) {
  return db
    .prepare(
      `SELECT l.topico, l.em, l.temperatura, l.umidade
         FROM leituras l
         JOIN (SELECT topico, MAX(em) AS em FROM leituras GROUP BY topico) u
           ON u.topico = l.topico AND u.em = l.em
        ORDER BY l.topico`,
    )
    .all() as Array<{ topico: string; em: number; temperatura: number; umidade: number }>;
}

export function contarLeituras(db: Banco) {
  return Number((db.prepare('SELECT COUNT(*) AS n FROM leituras').get() as { n: number }).n);
}

export function apagarAntigas(db: Banco, dias: number, agora = Date.now()) {
  const r = db.prepare('DELETE FROM leituras WHERE em < ?').run(agora - dias * 24 * 60 * 60 * 1000);
  return Number(r.changes);
}

function arredondar(v: number) {
  return Math.round(v * 10) / 10;
}
