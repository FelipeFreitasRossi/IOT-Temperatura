/** Uma leitura do sensor DHT22 enviada pelo ESP32. */
export interface Leitura {
  temperatura: number; // °C
  umidade: number; // %
  recebidaEm: number; // timestamp (ms) de quando o app recebeu
  simulado?: boolean; // true = valor controlado pelo celular (aba Controle), não pelo sensor
  alvo?: number | null; // temperatura alvo da simulação
  ventilador?: boolean; // ventilador ligado nessa leitura
}

export type ModoVentilador = 'auto' | 'ligado' | 'desligado';

/** Comandos que o app envia ao ESP32 pelo tópico ".../comandos". */
export type Comando =
  | { acao: 'simular'; temperatura: number }
  | { acao: 'parar_simulacao' }
  | { acao: 'faixas'; idealMin: number; idealMax: number; critica: number }
  | { acao: 'ventilador'; modo: ModoVentilador }
  | { acao: 'termostato'; setpoint: number; histerese: number };

export interface ComandoEnviado {
  id: number;
  comodoId: string;
  comando: Comando;
  em: number;
  /** Quando o ESP32 confirmou que recebeu (null = ainda não confirmou). */
  confirmadoEm: number | null;
}

export interface EstadoVentilador {
  ligado: boolean;
  modo: ModoVentilador;
  setpoint: number;
  histerese: number;
}

/** O que o ESP32 publica no tópico ".../status". */
export interface StatusEsp32 {
  online: boolean;
  modo?: 'sensor' | 'celular';
  alvo?: number | null;
  ventilador?: EstadoVentilador;
  /** Intervalo entre leituras informado pelo sensor (ms), ex.: sensor de clima a cada 5 min. */
  intervaloMs?: number;
  ackId?: number;
  ack?: string;
  recebidoEm: number;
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

/** Um cômodo = um ESP32. Cada um tem o seu tópico de dados (ex.: ".../quarto/dados"). */
export interface Comodo {
  id: string;
  nome: string;
  topico: string;
}

/** Período do dia com faixas próprias (ex.: "Noite 22:00–06:00, ideal 20–23 °C"). */
export interface Agendamento {
  id: string;
  nome: string;
  inicio: number; // minutos desde 00:00 (ex.: 22:00 = 1320)
  fim: number;
  faixas: FaixasTemperatura;
  ativo: boolean;
}

/** Conexão com o broker MQTT. O padrão é o broker público da HiveMQ (sem senha). */
export interface ConfigBroker {
  host: string;
  porta: number; // porta WebSocket (8884 com TLS no HiveMQ)
  caminho: string; // normalmente "/mqtt"
  tls: boolean;
  usuario: string;
  senha: string;
}

/** Tudo que o usuário pode mudar na aba Ajustes (fica salvo no celular). */
export interface Ajustes {
  comodos: Comodo[];
  comodoAtivo: string;
  faixas: FaixasTemperatura;
  umidade: FaixaUmidade;
  agendamentos: Agendamento[];
  vibrar: boolean;
  fonte: Fonte;
  broker: ConfigBroker;
  /** Endereço do backend (ex.: http://192.168.0.10:3000). Vazio = sem backend. */
  servidorUrl: string;
}

/** Registro de quando a temperatura mudou de faixa. */
export interface Evento {
  nivel: NivelTemperatura;
  temperatura: number;
  em: number; // timestamp
}

export type Tendencia = 'subindo' | 'descendo' | 'estavel';
