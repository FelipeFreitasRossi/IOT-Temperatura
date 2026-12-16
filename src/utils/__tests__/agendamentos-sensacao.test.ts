import { Agendamento } from '../../types';
import { agendamentoAtual, estaNoIntervalo, faixasVigentes, formatarMinutos } from '../agendamentos';
import { sensacaoTermica } from '../sensacao';

const noite: Agendamento = {
  id: 'n',
  nome: 'Noite',
  inicio: 22 * 60,
  fim: 6 * 60,
  faixas: { idealMin: 19, idealMax: 23, critica: 27 },
  ativo: true,
};
const normais = { idealMin: 18, idealMax: 26, critica: 30 };
const as = (h: number, m = 0) => new Date(2026, 11, 15, h, m);

describe('agendamentos', () => {
  it('período que vira a noite (22:00–06:00)', () => {
    expect(estaNoIntervalo(23 * 60, noite.inicio, noite.fim)).toBe(true);
    expect(estaNoIntervalo(3 * 60, noite.inicio, noite.fim)).toBe(true);
    expect(estaNoIntervalo(12 * 60, noite.inicio, noite.fim)).toBe(false);
    expect(estaNoIntervalo(6 * 60, noite.inicio, noite.fim)).toBe(false); // fim não incluso
  });

  it('período dentro do mesmo dia', () => {
    expect(estaNoIntervalo(13 * 60, 12 * 60, 18 * 60)).toBe(true);
    expect(estaNoIntervalo(19 * 60, 12 * 60, 18 * 60)).toBe(false);
  });

  it('usa as faixas do agendamento ativo, senão as normais', () => {
    expect(faixasVigentes(normais, [noite], as(23)).faixas.critica).toBe(27);
    expect(faixasVigentes(normais, [noite], as(14)).faixas.critica).toBe(30);
  });

  it('ignora agendamentos desativados', () => {
    expect(agendamentoAtual([{ ...noite, ativo: false }], as(23))).toBeNull();
  });

  it('formata minutos', () => {
    expect(formatarMinutos(22 * 60 + 30)).toBe('22:30');
    expect(formatarMinutos(0)).toBe('00:00');
  });
});

describe('sensação térmica', () => {
  it('abaixo de 27 °C é a própria temperatura', () => {
    expect(sensacaoTermica(24, 80)).toBe(24);
  });
  it('calor + umidade alta parece mais quente', () => {
    // tabela do NOAA: 32 °C com 70% ≈ 41 °C
    expect(sensacaoTermica(32, 70)).toBeGreaterThan(39);
    expect(sensacaoTermica(32, 70)).toBeLessThan(43);
  });
});
