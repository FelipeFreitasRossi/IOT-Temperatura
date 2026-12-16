import { classificarTemperatura, descreverUmidade, nivelDaTemperatura } from '../classificacao';

const faixas = { idealMin: 18, idealMax: 26, critica: 30 };

describe('nivelDaTemperatura', () => {
  it.each([
    [10, 'frio'],
    [17.9, 'frio'],
    [18, 'ideal'],
    [26, 'ideal'],
    [26.1, 'atencao'],
    [30, 'atencao'],
    [30.1, 'critico'],
  ])('%s °C → %s', (t, esperado) => {
    expect(nivelDaTemperatura(t, faixas)).toBe(esperado);
  });
});

describe('classificarTemperatura', () => {
  it('monta a mensagem com os limites atuais', () => {
    const info = classificarTemperatura(31, faixas);
    expect(info.nivel).toBe('critico');
    expect(info.mensagem).toContain('30');
  });
});

describe('descreverUmidade', () => {
  const faixa = { min: 40, max: 60 };
  it('ar seco, confortável e úmido', () => {
    expect(descreverUmidade(30, faixa).texto).toBe('Ar seco');
    expect(descreverUmidade(50, faixa).texto).toBe('Confortável');
    expect(descreverUmidade(70, faixa).texto).toBe('Ar úmido');
  });
});
