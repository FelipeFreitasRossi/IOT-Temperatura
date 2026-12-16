import { Agendamento, FaixasTemperatura } from '../types';

/** Minutos desde a meia-noite (ex.: 22:30 → 1350). */
export function minutosDoDia(data: Date) {
  return data.getHours() * 60 + data.getMinutes();
}

/** O horário "agora" está entre início e fim? Funciona também para períodos que viram a noite (22:00–06:00). */
export function estaNoIntervalo(agora: number, inicio: number, fim: number) {
  if (inicio === fim) return true; // dia inteiro
  if (inicio < fim) return agora >= inicio && agora < fim;
  return agora >= inicio || agora < fim;
}

/** Primeiro agendamento ativo que vale para o horário informado (ou null). */
export function agendamentoAtual(agendamentos: Agendamento[], data: Date): Agendamento | null {
  const agora = minutosDoDia(data);
  return agendamentos.find((a) => a.ativo && estaNoIntervalo(agora, a.inicio, a.fim)) ?? null;
}

/** Faixas que valem agora: as do agendamento ativo ou, se não houver, as normais. */
export function faixasVigentes(
  normais: FaixasTemperatura,
  agendamentos: Agendamento[],
  data: Date,
): { faixas: FaixasTemperatura; agendamento: Agendamento | null } {
  const ag = agendamentoAtual(agendamentos, data);
  return { faixas: ag ? ag.faixas : normais, agendamento: ag };
}

/** 1320 → "22:00" */
export function formatarMinutos(m: number) {
  const normal = ((m % 1440) + 1440) % 1440;
  const h = Math.floor(normal / 60);
  const min = normal % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
