import { bandeira, interpretarCidades, interpretarLocalReverso, interpretarPrevisao } from '../../services/clima';
import { recomendar } from '../recomendacao';
import { formatarDuracao, resumirDia } from '../resumoDia';
import { corDaTemperatura, descreverTempo, horaLocal, pontoDeOrvalho, riscoDeMofo, vaiChover } from '../tempo';

/** Resposta do Open-Meteo no formato real (resumida). */
function respostaOpenMeteo(atual: Partial<Record<string, number>> = {}) {
  const horas = Array.from({ length: 48 }, (_, i) => `2026-12-15T${String(i % 24).padStart(2, '0')}:00`);
  return {
    utc_offset_seconds: -10800,
    current: {
      time: '2026-12-15T14:15',
      temperature_2m: 28.4,
      relative_humidity_2m: 65,
      apparent_temperature: 31.2,
      is_day: 1,
      weather_code: 2,
      wind_speed_10m: 12,
      precipitation: 0,
      ...atual,
    },
    hourly: {
      time: horas,
      temperature_2m: horas.map((_, i) => 20 + (i % 24) / 2),
      weather_code: horas.map(() => 1),
      precipitation_probability: horas.map(() => 10),
    },
    daily: {
      time: ['2026-12-15', '2026-12-16'],
      temperature_2m_max: [31, 29],
      temperature_2m_min: [19, 18],
      weather_code: [2, 61],
      precipitation_probability_max: [10, 80],
    },
  };
}

describe('Open-Meteo', () => {
  it('lê o tempo atual, as próximas 24 h a partir da hora atual e os dias', () => {
    const c = interpretarPrevisao(respostaOpenMeteo());
    expect(c.atual).toMatchObject({ temperatura: 28.4, umidade: 65, sensacao: 31.2, dia: true, utcOffset: -10800 });
    expect(c.horas).toHaveLength(24);
    expect(c.horas[0].hora).toBe('14:00');
    expect(c.dias[1]).toMatchObject({ max: 29, min: 18, chanceChuva: 80 });
  });

  it('busca de cidades', () => {
    const lista = interpretarCidades({
      results: [
        {
          id: 3448439,
          name: 'São Paulo',
          admin1: 'São Paulo',
          country: 'Brasil',
          country_code: 'BR',
          latitude: -23.5,
          longitude: -46.6,
        },
      ],
    });
    expect(lista[0]).toMatchObject({ id: 'geo-3448439', nome: 'São Paulo', codigoPais: 'BR' });
    expect(interpretarCidades({})).toEqual([]);
  });

  it('local pelo GPS (BigDataCloud) usa as coordenadas do aparelho', () => {
    const l = interpretarLocalReverso(
      { city: 'Campinas', principalSubdivision: 'São Paulo', countryName: 'Brasil', countryCode: 'BR' },
      {
        latitude: -22.9,
        longitude: -47.06,
      },
    );
    expect(l).toMatchObject({ nome: 'Campinas', latitude: -22.9, codigoPais: 'BR' });
  });

  it('local estimado pela internet usa as coordenadas da resposta', () => {
    const l = interpretarLocalReverso({ city: '', locality: 'Lisboa', latitude: 38.7, longitude: -9.1 });
    expect(l).toMatchObject({ nome: 'Lisboa', latitude: 38.7, longitude: -9.1 });
  });

  it('bandeira do país', () => {
    expect(bandeira('BR')).toBe('🇧🇷');
    expect(bandeira(undefined)).toBe('🌍');
  });
});

describe('tempo e umidade', () => {
  it('descrição e ícone dos códigos de tempo', () => {
    expect(descreverTempo(0, true)).toEqual({ texto: 'Céu limpo', icone: 'weather-sunny' });
    expect(descreverTempo(0, false).icone).toBe('weather-night');
    expect(vaiChover(63)).toBe(true);
    expect(vaiChover(2)).toBe(false);
  });

  it('escala de cores vai do azul ao vermelho', () => {
    expect(corDaTemperatura(-30)).toBe('#7c8cff');
    expect(corDaTemperatura(50)).toBe('#ff453a');
    expect(corDaTemperatura(20)).toBe('#34c759');
  });

  it('ponto de orvalho (Magnus): 25 °C e 60% ≈ 16,7 °C', () => {
    expect(pontoDeOrvalho(25, 60)).toBeCloseTo(16.7, 0);
    expect(pontoDeOrvalho(20, 100)).toBeCloseTo(20, 1);
  });

  it('risco de mofo', () => {
    expect(riscoDeMofo(24, 50).risco).toBe('baixo');
    expect(riscoDeMofo(24, 74).risco).toBe('medio');
    expect(riscoDeMofo(24, 85).risco).toBe('alto');
  });

  it('hora local pelo fuso', () => {
    expect(horaLocal(-10800, Date.UTC(2026, 11, 15, 17, 5))).toBe('14:05');
    expect(horaLocal(32400, Date.UTC(2026, 11, 15, 17, 5))).toBe('02:05');
  });
});

describe('recomendação dentro × fora', () => {
  const faixas = { idealMin: 18, idealMax: 26, critica: 30 };
  it('abrir janelas quando dentro está quente e fora mais fresco', () => {
    const clima = interpretarPrevisao(respostaOpenMeteo({ temperature_2m: 22 }));
    expect(recomendar(29, clima, faixas).icone).toBe('window-open-variant');
  });
  it('chuva tem prioridade', () => {
    const clima = interpretarPrevisao(respostaOpenMeteo({ weather_code: 63 }));
    expect(recomendar(29, clima, faixas).icone).toBe('weather-pouring');
  });
  it('fora mais quente: manter fechadas', () => {
    const clima = interpretarPrevisao(respostaOpenMeteo({ temperature_2m: 31 }));
    expect(recomendar(23, clima, faixas).icone).toBe('window-closed-variant');
  });
});

describe('resumo do dia', () => {
  const faixas = { idealMin: 18, idealMax: 26, critica: 30 };
  const hoje = new Date(2026, 11, 15, 12, 0).getTime();
  const min = (m: number) => hoje + m * 60_000;

  it('máxima, tempo crítico e ventilador, ignorando leituras de ontem', () => {
    const r = resumirDia(
      [
        { temperatura: 40, umidade: 50, recebidaEm: hoje - 24 * 3600_000 }, // ontem
        { temperatura: 22, umidade: 50, recebidaEm: min(0) },
        { temperatura: 31, umidade: 50, recebidaEm: min(1), ventilador: true },
        { temperatura: 32, umidade: 50, recebidaEm: min(2), ventilador: true },
        { temperatura: 24, umidade: 50, recebidaEm: min(3) },
      ],
      faixas,
      min(4),
    );
    expect(r.leituras).toBe(4);
    expect(r.max?.valor).toBe(32);
    expect(r.msCritico).toBe(2 * 60_000);
    expect(r.msVentilador).toBe(2 * 60_000);
    expect(r.vezesCritico).toBe(1);
  });

  it('lacunas grandes (ESP32 desligado) contam no máximo 5 min', () => {
    const r = resumirDia([{ temperatura: 31, umidade: 50, recebidaEm: min(0) }], faixas, min(120));
    expect(r.msCritico).toBe(5 * 60_000);
  });

  it('formata durações', () => {
    expect(formatarDuracao(4_500_000)).toBe('1h15');
    expect(formatarDuracao(120_000)).toBe('2 min');
    expect(formatarDuracao(20_000)).toBe('menos de 1 min');
  });
});
