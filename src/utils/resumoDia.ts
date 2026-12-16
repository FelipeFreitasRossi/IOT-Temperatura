import { FaixasTemperatura, Leitura } from '../types';
import { nivelDaTemperatura } from './classificacao';

/** Intervalo máximo atribuído a uma leitura (evita contar horas em que o ESP32 ficou desligado). */
const LACUNA_MAXIMA_MS = 5 * 60 * 1000;

export interface ResumoDia {
  leituras: number;
  max: { valor: number; em: number } | null;
  min: { valor: number; em: number } | null;
  /** Tempo (ms) em cada situação, somando o intervalo até a próxima leitura. */
  msIdeal: number;
  msCritico: number;
  msVentilador: number;
  msTotal: number;
  /** Quantas vezes entrou no crítico hoje. */
  vezesCritico: number;
}

/** Resumo das leituras de hoje (desde a meia-noite local). */
export function resumirDia(leituras: Leitura[], faixas: FaixasTemperatura, agora = Date.now()): ResumoDia {
  const meiaNoite = new Date(agora);
  meiaNoite.setHours(0, 0, 0, 0);
  const hoje = leituras.filter((l) => l.recebidaEm >= meiaNoite.getTime() && l.recebidaEm <= agora);

  const r: ResumoDia = {
    leituras: hoje.length,
    max: null,
    min: null,
    msIdeal: 0,
    msCritico: 0,
    msVentilador: 0,
    msTotal: 0,
    vezesCritico: 0,
  };

  let estavaCritico = false;
  hoje.forEach((l, i) => {
    if (!r.max || l.temperatura > r.max.valor) r.max = { valor: l.temperatura, em: l.recebidaEm };
    if (!r.min || l.temperatura < r.min.valor) r.min = { valor: l.temperatura, em: l.recebidaEm };

    const proxima = i < hoje.length - 1 ? hoje[i + 1].recebidaEm : agora;
    const duracao = Math.min(Math.max(proxima - l.recebidaEm, 0), LACUNA_MAXIMA_MS);
    const nivel = nivelDaTemperatura(l.temperatura, faixas);

    r.msTotal += duracao;
    if (nivel === 'ideal') r.msIdeal += duracao;
    if (nivel === 'critico') r.msCritico += duracao;
    if (l.ventilador) r.msVentilador += duracao;

    if (nivel === 'critico' && !estavaCritico) r.vezesCritico++;
    estavaCritico = nivel === 'critico';
  });

  return r;
}

/** 4.500.000 ms → "1h15", 125.000 → "2 min", 30.000 → "menos de 1 min" */
export function formatarDuracao(ms: number) {
  const min = Math.round(ms / 60000);
  if (ms > 0 && min < 1) return 'menos de 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${h}h${String(resto).padStart(2, '0')}` : `${h}h`;
}
