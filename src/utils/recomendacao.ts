import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ClimaCompleto } from '../services/clima';
import { cores } from '../theme';
import { FaixasTemperatura } from '../types';
import { formatarNumero } from './estatisticas';
import { vaiChover } from './tempo';

/**
 * Compara a temperatura do cômodo com a de fora (clima real da cidade)
 * e sugere o que fazer: abrir ou fechar janelas, ligar o ventilador…
 */
export function recomendar(
  dentro: number | null,
  clima: ClimaCompleto,
  faixas: FaixasTemperatura,
): { icone: keyof typeof MaterialCommunityIcons.glyphMap; texto: string; cor: string } {
  const fora = clima.atual.temperatura;
  const chuvaEmBreve = clima.horas.slice(0, 3).some((h) => vaiChover(h.codigo) || h.chanceChuva >= 60);
  if (vaiChover(clima.atual.codigo) || chuvaEmBreve) {
    return {
      icone: 'weather-pouring',
      texto: 'Chuva agora ou nas próximas horas: deixe as janelas fechadas.',
      cor: cores.umidade,
    };
  }
  if (dentro === null)
    return { icone: 'information-outline', texto: 'Sem leitura do cômodo para comparar.', cor: cores.textoSuave };

  const diferenca = fora - dentro;
  if (dentro > faixas.idealMax && diferenca <= -2) {
    return {
      icone: 'window-open-variant',
      texto: `Lá fora está ${formatarNumero(-diferenca)} °C mais fresco: abra as janelas para refrescar.`,
      cor: cores.ok,
    };
  }
  if (dentro > faixas.idealMax && diferenca > -2) {
    return {
      icone: 'fan',
      texto: 'Lá fora não está mais fresco: feche as janelas e use o ventilador ou o ar.',
      cor: cores.aviso,
    };
  }
  if (dentro < faixas.idealMin && diferenca >= 2) {
    return { icone: 'window-open-variant', texto: 'Lá fora está mais quente: abrir as janelas ajuda a aquecer.', cor: cores.ok };
  }
  if (diferenca >= 3) {
    return { icone: 'window-closed-variant', texto: 'Lá fora está mais quente: mantenha as janelas fechadas.', cor: cores.aviso };
  }
  return { icone: 'check-circle-outline', texto: 'Dentro e fora estão parecidos. Tudo tranquilo.', cor: cores.ok };
}
