import { Evento, FaixasTemperatura, Leitura, NivelTemperatura, Tendencia } from '../types';
import { nivelDaTemperatura } from './classificacao';

export interface Resumo {
  total: number;
  tempMin: number | null;
  tempMax: number | null;
  tempMedia: number | null;
  umidMin: number | null;
  umidMax: number | null;
  umidMedia: number | null;
}

export function resumir(leituras: Leitura[]): Resumo {
  if (leituras.length === 0) {
    return { total: 0, tempMin: null, tempMax: null, tempMedia: null, umidMin: null, umidMax: null, umidMedia: null };
  }
  const t = leituras.map((l) => l.temperatura);
  const u = leituras.map((l) => l.umidade);
  const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return {
    total: leituras.length,
    tempMin: Math.min(...t),
    tempMax: Math.max(...t),
    tempMedia: media(t),
    umidMin: Math.min(...u),
    umidMax: Math.max(...u),
    umidMedia: media(u),
  };
}

/**
 * Tendência da temperatura: calcula a inclinação (°C por minuto) das últimas
 * leituras com uma regressão linear simples.
 */
export function calcularTendencia(leituras: Leitura[]): { tendencia: Tendencia; porMinuto: number } {
  const ultimas = leituras.slice(-10);
  if (ultimas.length < 3) return { tendencia: 'estavel', porMinuto: 0 };

  const t0 = ultimas[0].recebidaEm;
  const xs = ultimas.map((l) => (l.recebidaEm - t0) / 60000); // minutos
  const ys = ultimas.map((l) => l.temperatura);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const porMinuto = den === 0 ? 0 : num / den;
  const tendencia: Tendencia = porMinuto > 0.3 ? 'subindo' : porMinuto < -0.3 ? 'descendo' : 'estavel';
  return { tendencia, porMinuto };
}

/** Porcentagem das leituras em cada faixa. */
export function tempoPorFaixa(leituras: Leitura[], f: FaixasTemperatura): Record<NivelTemperatura, number> {
  const contagem: Record<NivelTemperatura, number> = { frio: 0, ideal: 0, atencao: 0, critico: 0 };
  for (const l of leituras) contagem[nivelDaTemperatura(l.temperatura, f)]++;
  const total = leituras.length || 1;
  return {
    frio: (contagem.frio / total) * 100,
    ideal: (contagem.ideal / total) * 100,
    atencao: (contagem.atencao / total) * 100,
    critico: (contagem.critico / total) * 100,
  };
}

/** Lista de mudanças de faixa, da mais recente para a mais antiga. */
export function detectarEventos(leituras: Leitura[], f: FaixasTemperatura): Evento[] {
  const eventos: Evento[] = [];
  let anterior: NivelTemperatura | null = null;
  for (const l of leituras) {
    const nivel = nivelDaTemperatura(l.temperatura, f);
    if (nivel !== anterior) {
      eventos.push({ nivel, temperatura: l.temperatura, em: l.recebidaEm });
      anterior = nivel;
    }
  }
  return eventos.reverse();
}

export function formatarHora(ts: number) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatarNumero(v: number | null, casas = 1) {
  return v === null ? '--' : v.toFixed(casas).replace('.', ',');
}
