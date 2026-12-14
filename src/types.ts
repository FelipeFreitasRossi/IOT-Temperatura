/** Uma leitura do sensor DHT22 enviada pelo ESP32. */
export interface Leitura {
  temperatura: number; // °C
  umidade: number; // %
  recebidaEm: number; // timestamp (ms) de quando o app recebeu
  simulado?: boolean; // true = valor controlado pelo celular (aba Controle), não pelo sensor
  alvo?: number | null; // temperatura alvo da simulação
}

/** Comandos que o app envia ao ESP32 pelo tópico ".../comandos". */
export type Comando =
  | { acao: 'simular'; temperatura: number }
  | { acao: 'parar_simulacao' }
  | { acao: 'faixas'; idealMin: number; idealMax: number; critica: number };

export interface ComandoEnviado {
  comando: Comando;
  em: number;
}

export type StatusConexao = 'conectando' | 'conectado' | 'reconectando' | 'offline' | 'erro';

export type NivelTemperatura = 'frio' | 'ideal' | 'atencao' | 'critico';

/** De onde vêm os dados: do broker MQTT (ESP32) ou de um cenário de demonstração. */
export type Fonte = 'ao-vivo' | 'demo-normal' | 'demo-calor' | 'demo-frio';

export interface FaixasTemperatura {
  idealMin: number;
  idealMax: number;
  critica: number;
}

export interface FaixaUmidade {
  min: number;
  max: number;
}

/** Tudo que o usuário pode mudar na aba Ajustes (fica salvo no celular). */
export interface Ajustes {
  topico: string;
  nomeAmbiente: string;
  faixas: FaixasTemperatura;
  umidade: FaixaUmidade;
  vibrar: boolean;
  fonte: Fonte;
}

/** Registro de quando a temperatura mudou de faixa. */
export interface Evento {
  nivel: NivelTemperatura;
  temperatura: number;
  em: number; // timestamp
}

export type Tendencia = 'subindo' | 'descendo' | 'estavel';
