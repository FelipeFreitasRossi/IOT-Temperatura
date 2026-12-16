/**
 * Decide QUANDO mandar um alerta (lógica pura, sem rede — fácil de testar):
 * - quando um cômodo ENTRA no nível crítico (não a cada leitura)
 * - quando um ESP32 fica offline
 * - sem repetir o mesmo alerta do mesmo cômodo antes do intervalo mínimo
 */
export interface EstadoAlertas {
  /** último estado conhecido por tópico: crítico ou não */
  critico: Map<string, boolean>;
  /** último alerta enviado por "tópico:tipo" (timestamp) */
  ultimoEnvio: Map<string, number>;
}

export function novoEstadoAlertas(): EstadoAlertas {
  return { critico: new Map(), ultimoEnvio: new Map() };
}

export function avaliarLeitura(
  estado: EstadoAlertas,
  topico: string,
  temperatura: number,
  critica: number,
  intervaloMs: number,
  agora = Date.now(),
): boolean {
  const estaCritico = temperatura > critica;
  const estavaCritico = estado.critico.get(topico) ?? false;
  estado.critico.set(topico, estaCritico);
  if (!estaCritico || estavaCritico) return false;
  return podeEnviar(estado, `${topico}:critico`, intervaloMs, agora);
}

export function avaliarOffline(estado: EstadoAlertas, topico: string, intervaloMs: number, agora = Date.now()): boolean {
  return podeEnviar(estado, `${topico}:offline`, intervaloMs, agora);
}

function podeEnviar(estado: EstadoAlertas, chave: string, intervaloMs: number, agora: number) {
  const ultimo = estado.ultimoEnvio.get(chave);
  if (ultimo !== undefined && agora - ultimo < intervaloMs) return false;
  estado.ultimoEnvio.set(chave, agora);
  return true;
}

/** "iot-temperatura/1faisr/quarto-do-bebe/dados" → "Quarto do bebe" */
export function nomeDoTopico(topico: string) {
  const partes = topico.split('/');
  const slug = partes.length >= 2 ? partes[partes.length - 2] : topico;
  const texto = slug.replace(/-/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
