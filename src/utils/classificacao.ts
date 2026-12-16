import { cores } from '../theme';
import { FaixasTemperatura, FaixaUmidade, NivelTemperatura } from '../types';

export interface InfoNivel {
  nivel: NivelTemperatura;
  titulo: string;
  mensagem: string;
  icone: 'snowflake' | 'check-circle' | 'alert' | 'fire';
  cor: string;
}

export const COR_NIVEL: Record<NivelTemperatura, string> = {
  frio: cores.frio,
  ideal: cores.ok,
  atencao: cores.aviso,
  critico: cores.alerta,
};

export const NOME_NIVEL: Record<NivelTemperatura, string> = {
  frio: 'Frio',
  ideal: 'Ideal',
  atencao: 'Atenção',
  critico: 'Crítico',
};

export function nivelDaTemperatura(t: number, f: FaixasTemperatura): NivelTemperatura {
  if (t > f.critica) return 'critico';
  if (t > f.idealMax) return 'atencao';
  if (t < f.idealMin) return 'frio';
  return 'ideal';
}

/** Diz em que faixa a temperatura está, com título, mensagem, ícone e cor. */
export function classificarTemperatura(t: number, f: FaixasTemperatura): InfoNivel {
  const nivel = nivelDaTemperatura(t, f);
  const textos: Record<NivelTemperatura, Omit<InfoNivel, 'nivel' | 'cor'>> = {
    frio: { titulo: 'Abaixo do ideal', mensagem: `Menos de ${f.idealMin} °C. O ambiente está frio.`, icone: 'snowflake' },
    ideal: {
      titulo: 'Temperatura ideal',
      mensagem: `Tudo certo: entre ${f.idealMin} e ${f.idealMax} °C.`,
      icone: 'check-circle',
    },
    atencao: { titulo: 'Atenção', mensagem: `Passou de ${f.idealMax} °C. Está esquentando.`, icone: 'alert' },
    critico: { titulo: 'Temperatura crítica!', mensagem: `Acima de ${f.critica} °C. Verifique o ambiente agora.`, icone: 'fire' },
  };
  return { nivel, cor: COR_NIVEL[nivel], ...textos[nivel] };
}

export function descreverUmidade(u: number, faixa: FaixaUmidade): { texto: string; cor: string } {
  if (u < faixa.min) return { texto: 'Ar seco', cor: cores.aviso };
  if (u > faixa.max) return { texto: 'Ar úmido', cor: cores.frio };
  return { texto: 'Confortável', cor: cores.ok };
}
