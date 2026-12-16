/**
 * IOT Temperatura — ESP32 + DHT22 + LCD + relé (ventilador), com MQTT nos dois sentidos
 *
 * TÓPICOS (<prefixo>/<comodo>/...):
 *   .../dados     ESP32 → App   {"temperatura":24.5,"umidade":60.2,"simulado":false,"alvo":null,"ventilador":false}
 *   .../comandos  App → ESP32   {"acao":"simular","temperatura":34,"id":1}
 *                               {"acao":"parar_simulacao","id":2}
 *                               {"acao":"faixas","idealMin":18,"idealMax":26,"critica":30,"id":3}
 *                               {"acao":"ventilador","modo":"auto"|"ligado"|"desligado","id":4}
 *                               {"acao":"termostato","setpoint":26,"histerese":1,"id":5}
 *   .../status    ESP32 → App   {"online":true,"modo":"sensor","ventilador":{...},"ack_id":1}
 *
 * NO WOKWI:
 *   - LCD: temperatura, faixa, quem controla e o ventilador
 *   - LEDs: verde = ideal, amarelo = atenção/frio, vermelho = crítico (+ buzzer)
 *   - Relé + LED azul = ventilador
 *
 * TERMOSTATO (modo automático): liga o ventilador acima de (setpoint + histerese)
 * e desliga abaixo de (setpoint − histerese). Com a temperatura controlada pelo
 * celular, o ventilador ligado "esfria" o ambiente simulado.
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <LiquidCrystal_I2C.h>
#include "DHTesp.h"

// ============================================================================
// CONFIGURAÇÃO — ajuste aqui
// ============================================================================

// ---------- Wi-Fi ---------- (no Wokwi: "Wokwi-GUEST" sem senha)
const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";

// ---------- Cômodo ----------
// Para ter vários cômodos, rode um ESP32 por cômodo mudando só COMODO.
// O tópico de dados fica: iot-temperatura/1faisr/<COMODO>/dados (igual ao app em Ajustes → Cômodos)
const char* PREFIXO = "iot-temperatura/1faisr";
const char* COMODO  = "sala";

// ---------- Broker MQTT ----------
// 0 = broker público (broker.hivemq.com:1883, sem senha)
// 1 = broker privado com TLS (ex.: HiveMQ Cloud na porta 8883, com usuário e senha)
#define USAR_TLS 0
#if USAR_TLS
const char* MQTT_SERVER  = "SEU-CLUSTER.s1.eu.hivemq.cloud";
const int   MQTT_PORT    = 8883;
const char* MQTT_USUARIO = "seu-usuario";
const char* MQTT_SENHA   = "sua-senha";
#else
const char* MQTT_SERVER  = "broker.hivemq.com";
const int   MQTT_PORT    = 1883;
const char* MQTT_USUARIO = "";
const char* MQTT_SENHA   = "";
#endif

// ---------- Atualização pelo Wi-Fi (OTA) ----------
// Só para ESP32 de verdade (no Wokwi não faz sentido). Com 1, dá para enviar um
// código novo pela Arduino IDE escolhendo a "porta de rede" do ESP32, sem cabo.
#define HABILITAR_OTA 0
const char* OTA_SENHA = "troque-esta-senha";

// ---------- Pinos ----------
const int DHT_PIN         = 15;
const int LED_VERDE       = 26;  // ideal
const int LED_AMARELO     = 27;  // atenção (ou frio)
const int LED_VERMELHO    = 25;  // crítico
const int BUZZER_PIN      = 13;  // apita no crítico
const int RELE_PIN        = 4;   // relé do ventilador
const int LED_VENTILADOR  = 2;   // LED azul: ventilador ligado
// LCD I2C: SDA = GPIO 21, SCL = GPIO 22

const unsigned long INTERVALO_MS = 2000;  // uma leitura a cada 2 s
const float PASSO_SIMULACAO      = 1.0;   // a temperatura simulada anda 1 °C por leitura
const float RESFRIAMENTO_VENT    = 6.0;   // quanto o ventilador "esfria" o ambiente simulado (°C)

// ============================================================================

#if USAR_TLS
#include <WiFiClientSecure.h>
WiFiClientSecure rede;
#else
WiFiClient rede;
#endif
#if HABILITAR_OTA
#include <ArduinoOTA.h>
#endif

PubSubClient mqtt(rede);
DHTesp dht;
LiquidCrystal_I2C lcd(0x27, 16, 2);

String topicoDados, topicoComandos, topicoStatus;

// Faixas (o app envia os valores atualizados)
float idealMin = 18.0, idealMax = 26.0, critica = 30.0;

// Simulação controlada pelo celular
bool  simulando = false;
float alvoSimulacao = 0, tempSimulada = 0, ultimaTempReal = 24.0;

// Ventilador
enum ModoVent { AUTO, LIGADO, DESLIGADO };
ModoVent modoVent = AUTO;
float setpoint = 26.0, histerese = 1.0;
bool  ventLigado = false;

bool lerAgora = false;
String avisoLcd = "";
unsigned long avisoAte = 0;

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const char* nomeModoVent() { return modoVent == AUTO ? "auto" : modoVent == LIGADO ? "ligado" : "desligado"; }

void lcdLinha(int linha, String texto) {
  while (texto.length() < 16) texto += " ";
  lcd.setCursor(0, linha);
  lcd.print(texto.substring(0, 16));
}

void mostrarAviso(String texto, unsigned long duracaoMs) {
  avisoAte = millis() + duracaoMs;
  lcdLinha(1, texto);
}

const char* nomeFaixa(float t) {
  if (t > critica) return "CRITICO";
  if (t > idealMax) return "ATENCAO";
  if (t < idealMin) return "FRIO";
  return "IDEAL";
}

void aplicarVentilador(bool ligar) {
  ventLigado = ligar;
  digitalWrite(RELE_PIN, ligar ? HIGH : LOW);
  digitalWrite(LED_VENTILADOR, ligar ? HIGH : LOW);
}

/** Termostato: decide se o ventilador fica ligado (com histerese para não ficar liga-desliga). */
void atualizarVentilador(float t) {
  if (modoVent == LIGADO) aplicarVentilador(true);
  else if (modoVent == DESLIGADO) aplicarVentilador(false);
  else if (t > setpoint + histerese) aplicarVentilador(true);
  else if (t < setpoint - histerese) aplicarVentilador(false);
  // entre os dois limites: mantém como está
}

void sinalizarFaixa(float t) {
  bool critico = t > critica;
  bool atencao = !critico && (t > idealMax || t < idealMin);
  digitalWrite(LED_VERDE,    (!critico && !atencao) ? HIGH : LOW);
  digitalWrite(LED_AMARELO,  atencao ? HIGH : LOW);
  digitalWrite(LED_VERMELHO, critico ? HIGH : LOW);
  if (critico) tone(BUZZER_PIN, 1000, 200);
  else noTone(BUZZER_PIN);
}

// ---------------------------------------------------------------------------
// Status / confirmação para o app
// ---------------------------------------------------------------------------
void publicarStatus(long ackId, const char* ack) {
  JsonDocument doc;
  doc["online"] = true;
  doc["comodo"] = COMODO;
  doc["modo"] = simulando ? "celular" : "sensor";
  if (simulando) doc["alvo"] = alvoSimulacao;
  else doc["alvo"] = nullptr;
  doc["idealMin"] = idealMin;
  doc["idealMax"] = idealMax;
  doc["critica"] = critica;
  JsonObject v = doc["ventilador"].to<JsonObject>();
  v["ligado"] = ventLigado;
  v["modo"] = nomeModoVent();
  v["setpoint"] = setpoint;
  v["histerese"] = histerese;
  if (ackId != 0) doc["ack_id"] = ackId;
  if (ack != nullptr) doc["ack"] = ack;

  char buffer[320];
  serializeJson(doc, buffer, sizeof(buffer));
  mqtt.publish(topicoStatus.c_str(), buffer, true);  // retain
}

// ---------------------------------------------------------------------------
// Comandos vindos do app
// ---------------------------------------------------------------------------
void aoReceberComando(char* topico, byte* payload, unsigned int tamanho) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, tamanho)) {
    Serial.println(">> Comando invalido (JSON)");
    return;
  }
  const char* acao = doc["acao"] | "";
  long id = doc["id"] | 0L;
  Serial.printf(">> Comando recebido do celular: %s\n", acao);

  if (strcmp(acao, "simular") == 0) {
    alvoSimulacao = doc["temperatura"] | 25.0f;
    if (!simulando) tempSimulada = ultimaTempReal;
    simulando = true;
    mostrarAviso("Celular: " + String(alvoSimulacao, 1) + "C", 2500);

  } else if (strcmp(acao, "parar_simulacao") == 0) {
    simulando = false;
    mostrarAviso("Volta ao sensor", 2500);

  } else if (strcmp(acao, "faixas") == 0) {
    idealMin = doc["idealMin"] | idealMin;
    idealMax = doc["idealMax"] | idealMax;
    critica  = doc["critica"]  | critica;
    Serial.printf("   Faixas: ideal %.0f-%.0f, critico > %.0f\n", idealMin, idealMax, critica);
    mostrarAviso("Faixas atualiz.", 2000);

  } else if (strcmp(acao, "ventilador") == 0) {
    const char* modo = doc["modo"] | "auto";
    modoVent = strcmp(modo, "ligado") == 0 ? LIGADO : strcmp(modo, "desligado") == 0 ? DESLIGADO : AUTO;
    Serial.printf("   Ventilador: modo %s\n", nomeModoVent());
    mostrarAviso(String("Vent: ") + nomeModoVent(), 2000);

  } else if (strcmp(acao, "termostato") == 0) {
    setpoint  = doc["setpoint"]  | setpoint;
    histerese = doc["histerese"] | histerese;
    Serial.printf("   Termostato: %.1f +/- %.1f C\n", setpoint, histerese);
    mostrarAviso("Termo " + String(setpoint, 1) + "C", 2000);

  } else {
    Serial.println("   (acao desconhecida, ignorada)");
    return;
  }

  publicarStatus(id, acao);  // confirma para o app
  lerAgora = true;           // atualiza tudo imediatamente
}

// ---------------------------------------------------------------------------
// Conexões
// ---------------------------------------------------------------------------
void conectarWiFi() {
  lcdLinha(0, "IOT Temperatura");
  lcdLinha(1, "Conectando WiFi");
  Serial.print("Conectando ao Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
    Serial.print(".");
  }
  Serial.println("\nWi-Fi conectado! IP: " + WiFi.localIP().toString());
}

void conectarMQTT() {
  while (!mqtt.connected()) {
    lcdLinha(1, "Conectando MQTT");
    Serial.print("Conectando ao broker MQTT... ");
    String clientId = "esp32-" + String(COMODO) + "-" + String(esp_random(), HEX);
    const char* usuario = strlen(MQTT_USUARIO) ? MQTT_USUARIO : nullptr;
    const char* senha   = strlen(MQTT_SENHA)   ? MQTT_SENHA   : nullptr;

    // "Last will": se o ESP32 cair, o broker avisa sozinho que ele ficou offline
    if (mqtt.connect(clientId.c_str(), usuario, senha, topicoStatus.c_str(), 1, true, "{\"online\":false}")) {
      Serial.println("conectado!");
      mqtt.subscribe(topicoComandos.c_str(), 1);
      Serial.printf("Ouvindo comandos em: %s\n", topicoComandos.c_str());
      publicarStatus(0, nullptr);
      mostrarAviso("MQTT conectado!", 2000);
    } else {
      Serial.printf("falhou (codigo %d). Tentando de novo em 2 s\n", mqtt.state());
      delay(2000);
    }
  }
}

// ---------------------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  int saidas[] = {LED_VERDE, LED_AMARELO, LED_VERMELHO, BUZZER_PIN, RELE_PIN, LED_VENTILADOR};
  for (int p : saidas) pinMode(p, OUTPUT);
  aplicarVentilador(false);

  lcd.init();
  lcd.backlight();
  dht.setup(DHT_PIN, DHTesp::DHT22);

  String base = String(PREFIXO) + "/" + COMODO;
  topicoDados    = base + "/dados";
  topicoComandos = base + "/comandos";
  topicoStatus   = base + "/status";

  conectarWiFi();

#if USAR_TLS
  rede.setInsecure();  // aceita o certificado do broker sem verificar (simples para começar)
#endif
#if HABILITAR_OTA
  ArduinoOTA.setHostname(("iot-temperatura-" + String(COMODO)).c_str());
  ArduinoOTA.setPassword(OTA_SENHA);
  ArduinoOTA.begin();
  Serial.println("OTA pronto: atualize pela rede na Arduino IDE");
#endif

  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  mqtt.setCallback(aoReceberComando);
  mqtt.setBufferSize(512);
}

void loop() {
#if HABILITAR_OTA
  ArduinoOTA.handle();
#endif
  if (!mqtt.connected()) conectarMQTT();
  mqtt.loop();

  static unsigned long ultimaLeitura = 0;
  if (!lerAgora && millis() - ultimaLeitura < INTERVALO_MS) return;
  lerAgora = false;
  ultimaLeitura = millis();

  TempAndHumidity d = dht.getTempAndHumidity();
  if (isnan(d.temperature) || isnan(d.humidity)) {
    Serial.println("Erro ao ler o DHT22");
    lcdLinha(1, "Erro no DHT22");
    return;
  }
  ultimaTempReal = d.temperature;

  // Quem manda na temperatura: o sensor ou o celular?
  float temperatura = d.temperature;
  if (simulando) {
    // Ventilador ligado "esfria" o ambiente simulado
    float alvoEfetivo = ventLigado ? alvoSimulacao - RESFRIAMENTO_VENT : alvoSimulacao;
    float diferenca = alvoEfetivo - tempSimulada;
    if (fabs(diferenca) <= PASSO_SIMULACAO) tempSimulada = alvoEfetivo;
    else tempSimulada += (diferenca > 0 ? PASSO_SIMULACAO : -PASSO_SIMULACAO);
    temperatura = tempSimulada;
  }

  bool ventAntes = ventLigado;
  atualizarVentilador(temperatura);
  if (ventLigado != ventAntes) {
    Serial.printf("   Ventilador %s (%.1f C)\n", ventLigado ? "LIGOU" : "DESLIGOU", temperatura);
    publicarStatus(0, nullptr);  // avisa o app na hora
  }
  sinalizarFaixa(temperatura);

  // LCD — linha 1: temperatura e faixa | linha 2: quem controla + ventilador
  lcdLinha(0, String(temperatura, 1) + "C " + nomeFaixa(temperatura));
  if (millis() > avisoAte) {
    String vent = ventLigado ? " V:ON" : " V:--";
    if (simulando) lcdLinha(1, "Cel>" + String(alvoSimulacao, 1) + vent);
    else lcdLinha(1, "U:" + String(d.humidity, 0) + "%" + vent);
  }

  // Publica para o app
  char json[160];
  if (simulando) {
    snprintf(json, sizeof(json),
             "{\"temperatura\":%.1f,\"umidade\":%.1f,\"simulado\":true,\"alvo\":%.1f,\"ventilador\":%s}",
             temperatura, d.humidity, alvoSimulacao, ventLigado ? "true" : "false");
  } else {
    snprintf(json, sizeof(json),
             "{\"temperatura\":%.1f,\"umidade\":%.1f,\"simulado\":false,\"alvo\":null,\"ventilador\":%s}",
             temperatura, d.humidity, ventLigado ? "true" : "false");
  }
  mqtt.publish(topicoDados.c_str(), json);
  Serial.printf("[%s]%s%s %s\n", nomeFaixa(temperatura), simulando ? "[CELULAR]" : "", ventLigado ? "[VENT]" : "", json);
}
