import { EstadoVentilador, Leitura, StatusEsp32 } from '../types';

/**
 * Leitura das mensagens JSON que chegam pelo MQTT.
 * Ficam separadas do resto para poderem ser testadas sozinhas.
 */

/** Converte o texto recebido no tópico de dados. Ignora mensagens inválidas. */
export function interpretarLeitura(texto: string): Omit<Leitura, 'recebidaEm'> | null {
  try {
    const dados = JSON.parse(texto);
    const temperatura = Number(dados.temperatura);
    const umidade = Number(dados.umidade);
    if (!Number.isFinite(temperatura) || !Number.isFinite(umidade)) return null;
    const alvo = dados.alvo === undefined || dados.alvo === null ? null : Number(dados.alvo);
    return {
      temperatura,
      umidade,
      simulado: dados.simulado === true,
      alvo,
      ventilador: typeof dados.ventilador === 'boolean' ? dados.ventilador : undefined,
    };
  } catch {
    return null;
  }
}

/** Converte a mensagem de status do ESP32. */
export function interpretarStatus(texto: string): StatusEsp32 | null {
  try {
    const d = JSON.parse(texto);
    let ventilador: EstadoVentilador | undefined;
    if (d.ventilador && typeof d.ventilador === 'object') {
      ventilador = {
        ligado: d.ventilador.ligado === true,
        modo: ['auto', 'ligado', 'desligado'].includes(d.ventilador.modo) ? d.ventilador.modo : 'auto',
        setpoint: Number(d.ventilador.setpoint) || 26,
        histerese: Number(d.ventilador.histerese) || 1,
      };
    }
    return {
      online: d.online === true,
      modo: d.modo === 'celular' ? 'celular' : d.modo === 'sensor' ? 'sensor' : undefined,
      alvo: typeof d.alvo === 'number' ? d.alvo : null,
      ventilador,
      intervaloMs:
        typeof d.intervalo_ms === 'number'
          ? d.intervalo_ms
          : typeof d.proximo_envio_min === 'number'
            ? d.proximo_envio_min * 60000
            : undefined,
      ackId: typeof d.ack_id === 'number' ? d.ack_id : undefined,
      ack: typeof d.ack === 'string' ? d.ack : undefined,
      recebidoEm: Date.now(),
    };
  } catch {
    return null;
  }
}
