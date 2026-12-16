import { Leitura } from '../../types';
import { calcularTendencia, descreverComando, detectarEventos, formatarNumero, resumir, tempoPorFaixa } from '../estatisticas';

const faixas = { idealMin: 18, idealMax: 26, critica: 30 };
const leitura = (temperatura: number, minuto: number, umidade = 50): Leitura => ({
  temperatura,
  umidade,
  recebidaEm: minuto * 60_000,
});

describe('resumir', () => {
  it('sem leituras devolve nulos', () => {
    expect(resumir([]).tempMedia).toBeNull();
  });
  it('mínimo, máximo e média', () => {
    const r = resumir([leitura(20, 0), leitura(30, 1), leitura(25, 2)]);
    expect(r).toMatchObject({ total: 3, tempMin: 20, tempMax: 30, tempMedia: 25 });
  });
});

describe('calcularTendencia', () => {
  it('estável com poucas leituras', () => {
    expect(calcularTendencia([leitura(20, 0)]).tendencia).toBe('estavel');
  });
  it('subindo 1 °C por minuto', () => {
    const r = calcularTendencia([0, 1, 2, 3, 4].map((m) => leitura(20 + m, m)));
    expect(r.tendencia).toBe('subindo');
    expect(r.porMinuto).toBeCloseTo(1);
  });
  it('caindo', () => {
    expect(calcularTendencia([0, 1, 2, 3].map((m) => leitura(30 - m, m))).tendencia).toBe('descendo');
  });
});

describe('tempoPorFaixa', () => {
  it('porcentagem de leituras em cada faixa', () => {
    const r = tempoPorFaixa([leitura(20, 0), leitura(22, 1), leitura(28, 2), leitura(31, 3)], faixas);
    expect(r).toEqual({ frio: 0, ideal: 50, atencao: 25, critico: 25 });
  });
});

describe('detectarEventos', () => {
  it('registra só as mudanças de faixa, da mais recente para a mais antiga', () => {
    const eventos = detectarEventos([leitura(20, 0), leitura(21, 1), leitura(28, 2), leitura(31, 3), leitura(32, 4)], faixas);
    expect(eventos.map((e) => e.nivel)).toEqual(['critico', 'atencao', 'ideal']);
  });
});

describe('formatação', () => {
  it('número com vírgula', () => {
    expect(formatarNumero(24.56)).toBe('24,6');
    expect(formatarNumero(null)).toBe('--');
  });
  it('descreve comandos', () => {
    expect(descreverComando({ acao: 'ventilador', modo: 'auto' })).toBe('Ventilador: automático');
    expect(descreverComando({ acao: 'termostato', setpoint: 26, histerese: 1 })).toBe('Termostato 26,0 °C ±1,0');
  });
});
