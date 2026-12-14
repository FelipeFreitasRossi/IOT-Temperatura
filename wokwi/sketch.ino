/**
 * IOT Temperatura — ESP32 + DHT22 com MQTT nos dois sentidos
 *
 * ENVIA (a cada 3 s) no tópico .../dados:
 *   {"temperatura":24.5,"umidade":60.2,"simulado":false,"alvo":null}
 *
 * RECEBE comandos do app no tópico .../comandos:
 *   {"acao":"simular","temperatura":34}         → passa a reportar uma temperatura simulada,
 *                                                  que vai subindo/descendo até o alvo
 *   {"acao":"parar_simulacao"}                   → volta a usar o sensor DHT22
 *   {"acao":"faixas","idealMin":18,"idealMax":26,"critica":30}
 *                                                → atualiza os limites dos LEDs
 *
 * LEDs: verde = ideal, amarelo = atenção/frio, vermelho = crítico (+ buzzer apita)
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "DHTesp.h"

// ---------- Wi-Fi ----------
// No Wokwi use "Wokwi-GUEST" sem senha. Num ESP32 real, coloque sua rede.
const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";

// ---------- MQTT ----------
// Precisam bater com o tópico configurado no app (aba Ajustes).
const char* MQTT_SERVER      = "broker.hivemq.com";
const int   MQTT_PORT        = 1883;
const char* TOPICO_DADOS     = "iot-temperatura/1faisr/sala/dados";
const char* TOPICO_COMANDOS  = "iot-temperatura/1faisr/sala/comandos";

// ---------- Faixas de temperatura (°C) ----------
// Valores iniciais. O app envia os valores atualizados pelo MQTT.
float idealMin = 18.0;
float idealMax = 26.0;
float critica  = 30.0;

// ---------- Pinos ----------
const int DHT_PIN      = 15;
const int LED_VERDE    = 26;  // ideal
const int LED_AMARELO  = 27;  // atenção (ou frio)
const int LED_VERMELHO = 25;  // crítico
const int BUZZER_PIN   = 13;  // apita no crítico

const unsigned long INTERVALO_MS = 3000;
const float PASSO_SIMULACAO = 1.0;  // quanto a temperatura simulada anda a cada leitura (°C)

// ---------- Estado da simulação (controlada pelo celular) ----------
bool  simulando = false;
float alvoSimulacao = 0;
float tempSimulada = 0;

DHTesp dht;
WiFiClient espClient;
PubSubClient mqtt(espClient);
float ultimaTempReal = 24.0;

// Chamada sempre que chega uma mensagem no tópico de comandos
void aoReceberComando(char* topico, byte* payload, unsigned int tamanho) {
  JsonDocument doc;
  DeserializationError erro = deserializeJson(doc, payload, tamanho);
  if (erro) {
    Serial.println("Comando invalido (JSON)");
    return;
  }

  const char* acao = doc["acao"] | "";
  Serial.printf(">> Comando recebido: %s\n", acao);

  if (strcmp(acao, "simular") == 0) {
    alvoSimulacao = doc["temperatura"] | 25.0;
    if (!simulando) tempSimulada = ultimaTempReal;  // começa de onde o sensor está
    simulando = true;
    Serial.printf("   Simulando: indo ate %.1f C\n", alvoSimulacao);

  } else if (strcmp(acao, "parar_simulacao") == 0) {
    simulando = false;
    Serial.println("   Voltando ao sensor real (DHT22)");

  } else if (strcmp(acao, "faixas") == 0) {
    idealMin = doc["idealMin"] | idealMin;
    idealMax = doc["idealMax"] | idealMax;
    critica  = doc["critica"]  | critica;
    Serial.printf("   Novas faixas: ideal %.0f-%.0f, critico > %.0f\n", idealMin, idealMax, critica);
  }
}

void conectarWiFi() {
  Serial.print("Conectando ao Wi-Fi");
  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);  // canal 6 deixa a conexão no Wokwi mais rápida
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
    Serial.print(".");
  }
  Serial.println("\nWi-Fi conectado! IP: " + WiFi.localIP().toString());
}

void conectarMQTT() {
  while (!mqtt.connected()) {
    Serial.print("Conectando ao broker MQTT... ");
    String clientId = "esp32_" + String(random(0xffff), HEX);
    if (mqtt.connect(clientId.c_str())) {
      Serial.println("conectado!");
      mqtt.subscribe(TOPICO_COMANDOS);  // passa a ouvir os comandos do app
      Serial.printf("Ouvindo comandos em: %s\n", TOPICO_COMANDOS);
    } else {
      Serial.printf("falhou (codigo %d). Tentando de novo em 2 s\n", mqtt.state());
      delay(2000);
    }
  }
}

/** Acende o LED certo e apita se estiver crítico. Devolve o nome da faixa. */
const char* sinalizarFaixa(float t) {
  bool critico = t > critica;
  bool atencao = !critico && (t > idealMax || t < idealMin);
  bool ideal   = !critico && !atencao;

  digitalWrite(LED_VERDE,    ideal   ? HIGH : LOW);
  digitalWrite(LED_AMARELO,  atencao ? HIGH : LOW);
  digitalWrite(LED_VERMELHO, critico ? HIGH : LOW);

  if (critico) {
    tone(BUZZER_PIN, 1000, 300);  // bipe de 300 ms
    return "CRITICO";
  }
  noTone(BUZZER_PIN);
  if (t < idealMin) return "FRIO";
  if (atencao) return "ATENCAO";
  return "IDEAL";
}

void setup() {
  Serial.begin(115200);
  pinMode(LED_VERDE, OUTPUT);
  pinMode(LED_AMARELO, OUTPUT);
  pinMode(LED_VERMELHO, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  dht.setup(DHT_PIN, DHTesp::DHT22);
  conectarWiFi();
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  mqtt.setCallback(aoReceberComando);
}

void loop() {
  if (!mqtt.connected()) conectarMQTT();
  mqtt.loop();  // processa mensagens recebidas (comandos)

  static unsigned long ultimoEnvio = 0;
  if (millis() - ultimoEnvio < INTERVALO_MS) return;
  ultimoEnvio = millis();

  TempAndHumidity d = dht.getTempAndHumidity();
  if (isnan(d.temperature) || isnan(d.humidity)) {
    Serial.println("Erro ao ler o DHT22");
    return;
  }
  ultimaTempReal = d.temperature;

  float temperatura = d.temperature;
  if (simulando) {
    // Anda até PASSO_SIMULACAO °C por leitura em direção ao alvo (como um ambiente real)
    float diferenca = alvoSimulacao - tempSimulada;
    if (fabs(diferenca) <= PASSO_SIMULACAO) tempSimulada = alvoSimulacao;
    else tempSimulada += (diferenca > 0 ? PASSO_SIMULACAO : -PASSO_SIMULACAO);
    temperatura = tempSimulada + random(-2, 3) / 10.0;  // um pouco de ruído
  }

  const char* faixa = sinalizarFaixa(temperatura);

  char json[128];
  if (simulando) {
    snprintf(json, sizeof(json),
             "{\"temperatura\":%.1f,\"umidade\":%.1f,\"simulado\":true,\"alvo\":%.1f}",
             temperatura, d.humidity, alvoSimulacao);
  } else {
    snprintf(json, sizeof(json),
             "{\"temperatura\":%.1f,\"umidade\":%.1f,\"simulado\":false,\"alvo\":null}",
             temperatura, d.humidity);
  }
  mqtt.publish(TOPICO_DADOS, json);
  Serial.printf("[%s]%s Enviado: %s\n", faixa, simulando ? "[SIMULADO]" : "", json);
}
