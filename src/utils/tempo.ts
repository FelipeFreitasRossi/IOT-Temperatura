import { MaterialCommunityIcons } from '@expo/vector-icons';

type Icone = keyof typeof MaterialCommunityIcons.glyphMap;

/**
 * Códigos de tempo da OMM (usados pelo Open-Meteo) → descrição em português e ícone.
 * https://open-meteo.com/en/docs (seção "WMO Weather interpretation codes")
 */
const CODIGOS: Record<number, { texto: string; dia: Icone; noite: Icone }> = {
  0: { texto: 'Céu limpo', dia: 'weather-sunny', noite: 'weather-night' },
  1: { texto: 'Poucas nuvens', dia: 'weather-partly-cloudy', noite: 'weather-night-partly-cloudy' },
  2: { texto: 'Parcialmente nublado', dia: 'weather-partly-cloudy', noite: 'weather-night-partly-cloudy' },
  3: { texto: 'Nublado', dia: 'weather-cloudy', noite: 'weather-cloudy' },
  45: { texto: 'Neblina', dia: 'weather-fog', noite: 'weather-fog' },
  48: { texto: 'Neblina com geada', dia: 'weather-fog', noite: 'weather-fog' },
  51: { texto: 'Garoa fraca', dia: 'weather-rainy', noite: 'weather-rainy' },
  53: { texto: 'Garoa', dia: 'weather-rainy', noite: 'weather-rainy' },
  55: { texto: 'Garoa forte', dia: 'weather-rainy', noite: 'weather-rainy' },
  56: { texto: 'Garoa congelante', dia: 'weather-snowy-rainy', noite: 'weather-snowy-rainy' },
  57: { texto: 'Garoa congelante forte', dia: 'weather-snowy-rainy', noite: 'weather-snowy-rainy' },
  61: { texto: 'Chuva fraca', dia: 'weather-rainy', noite: 'weather-rainy' },
  63: { texto: 'Chuva', dia: 'weather-pouring', noite: 'weather-pouring' },
  65: { texto: 'Chuva forte', dia: 'weather-pouring', noite: 'weather-pouring' },
  66: { texto: 'Chuva congelante', dia: 'weather-snowy-rainy', noite: 'weather-snowy-rainy' },
  67: { texto: 'Chuva congelante forte', dia: 'weather-snowy-rainy', noite: 'weather-snowy-rainy' },
  71: { texto: 'Neve fraca', dia: 'weather-snowy', noite: 'weather-snowy' },
  73: { texto: 'Neve', dia: 'weather-snowy', noite: 'weather-snowy' },
  75: { texto: 'Neve forte', dia: 'weather-snowy-heavy', noite: 'weather-snowy-heavy' },
  77: { texto: 'Grãos de neve', dia: 'weather-snowy', noite: 'weather-snowy' },
  80: { texto: 'Pancadas de chuva', dia: 'weather-partly-rainy', noite: 'weather-rainy' },
  81: { texto: 'Pancadas de chuva fortes', dia: 'weather-pouring', noite: 'weather-pouring' },
  82: { texto: 'Pancadas muito fortes', dia: 'weather-pouring', noite: 'weather-pouring' },
  85: { texto: 'Pancadas de neve', dia: 'weather-snowy', noite: 'weather-snowy' },
  86: { texto: 'Pancadas de neve fortes', dia: 'weather-snowy-heavy', noite: 'weather-snowy-heavy' },
  95: { texto: 'Tempestade', dia: 'weather-lightning-rainy', noite: 'weather-lightning-rainy' },
  96: { texto: 'Tempestade com granizo', dia: 'weather-hail', noite: 'weather-hail' },
  99: { texto: 'Tempestade com granizo forte', dia: 'weather-hail', noite: 'weather-hail' },
};

export function descreverTempo(codigo: number, dia = true): { texto: string; icone: Icone } {
  const c = CODIGOS[codigo] ?? { texto: 'Indefinido', dia: 'weather-cloudy-alert', noite: 'weather-cloudy-alert' };
  return { texto: c.texto, icone: dia ? c.dia : c.noite };
}

/** Códigos de chuva, garoa ou tempestade. */
export function vaiChover(codigo: number) {
  return (codigo >= 51 && codigo <= 67) || (codigo >= 80 && codigo <= 82) || codigo >= 95;
}

/** Escala de cores para temperatura (frio azul → quente vermelho), usada no mapa e nas previsões. */
const ESCALA: [number, [number, number, number]][] = [
  [-15, [124, 140, 255]],
  [0, [90, 200, 250]],
  [12, [100, 210, 190]],
  [20, [52, 199, 89]],
  [26, [255, 214, 10]],
  [32, [255, 159, 10]],
  [40, [255, 69, 58]],
];

export function corDaTemperatura(t: number): string {
  if (t <= ESCALA[0][0]) return rgb(ESCALA[0][1]);
  for (let i = 1; i < ESCALA.length; i++) {
    const [t1, c1] = ESCALA[i];
    const [t0, c0] = ESCALA[i - 1];
    if (t <= t1) {
      const f = (t - t0) / (t1 - t0);
      return rgb([0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * f)) as [number, number, number]);
    }
  }
  return rgb(ESCALA[ESCALA.length - 1][1]);
}

function rgb([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Ponto de orvalho (fórmula de Magnus): temperatura em que o ar condensa. */
export function pontoDeOrvalho(temperaturaC: number, umidade: number): number {
  const b = 17.62;
  const c = 243.12;
  const gama = Math.log(Math.max(umidade, 1) / 100) + (b * temperaturaC) / (c + temperaturaC);
  return (c * gama) / (b - gama);
}

export type RiscoMofo = 'baixo' | 'medio' | 'alto';

/** Risco de mofo/condensação a partir da umidade e da distância até o ponto de orvalho. */
export function riscoDeMofo(temperaturaC: number, umidade: number): { risco: RiscoMofo; texto: string } {
  const orvalho = pontoDeOrvalho(temperaturaC, umidade);
  if (umidade >= 80 || temperaturaC - orvalho < 3) {
    return { risco: 'alto', texto: 'Ar muito úmido: risco de mofo e paredes suando. Ventile o ambiente.' };
  }
  if (umidade >= 70) return { risco: 'medio', texto: 'Umidade alta: fique de olho em armários e cantos fechados.' };
  return { risco: 'baixo', texto: 'Sem risco de mofo agora.' };
}

/** Hora local de uma cidade a partir do fuso (deslocamento em segundos em relação ao UTC). */
export function horaLocal(deslocamentoUtcSegundos: number, agora = Date.now()) {
  const d = new Date(agora + deslocamentoUtcSegundos * 1000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}
