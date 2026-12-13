/** Uma leitura do sensor DHT22 enviada pelo ESP32. */
export interface Leitura {
  temperatura: number; // °C
  umidade: number; // %
  recebidaEm: number; // timestamp (ms) de quando o app recebeu
}

export type StatusConexao = 'conectando' | 'conectado' | 'reconectando' | 'offline' | 'erro';

export interface Estatisticas {
  tempMin: number;
  tempMax: number;
  umidMin: number;
  umidMax: number;
  total: number;
}
