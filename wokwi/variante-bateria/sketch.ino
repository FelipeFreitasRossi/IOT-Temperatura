/**
 * IOT Temperatura — VERSÃO BATERIA (deep sleep)
 *
 * Para um ESP32 alimentado por pilha/bateria. Em vez de ficar ligado o tempo todo:
 *   1. acorda
 *   2. conecta no Wi-Fi e no MQTT
 *   3. lê o DHT22 e publica UMA leitura em .../dados
 *   4. volta a dormir por MINUTOS_DORMINDO minutos (o chip gasta ~10 µA dormindo;
 *      placas DevKit gastam mais por causa do regulador e do chip USB)
 *
 * Diferenças para a versão principal (wokwi/sketch.ino):
 *   - NÃO recebe comandos em tempo real (está dormindo quase sempre)
 *   - Sem LCD, LEDs, buzzer e ventilador (economia de energia)
 *   - Publica o status com "online": true e a hora do próximo envio; o app mostra
 *     "ESP32 offline" se ele passar muito tempo sem enviar
 *
 * Usa o mesmo circuito do DHT22 (dados no GPIO 15). No Wokwi dá para testar:
 * a simulação "reinicia" a cada despertar.
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include "DHTesp.h"

const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";

const char* MQTT_SERVER = "broker.hivemq.com";
const int   MQTT_PORT   = 1883;
const char* PREFIXO     = "iot-temperatura/1faisr";
const char* COMODO      = "sala";

const int DHT_PIN = 15;
const uint64_t MINUTOS_DORMINDO = 5;          // intervalo entre leituras
const unsigned long LIMITE_ACORDADO_MS = 15000;  // se não conseguir em 15 s, dorme mesmo assim

// Fica guardado na memória RTC, que não apaga no deep sleep
RTC_DATA_ATTR int contadorDespertares = 0;

DHTesp dht;
WiFiClient rede;
PubSubClient mqtt(rede);

void dormir() {
  Serial.printf("Dormindo %llu min...\n", MINUTOS_DORMINDO);
  Serial.flush();
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  esp_sleep_enable_timer_wakeup(MINUTOS_DORMINDO * 60ULL * 1000000ULL);
  esp_deep_sleep_start();
}

void setup() {
  unsigned long inicio = millis();
  Serial.begin(115200);
  contadorDespertares++;
  Serial.printf("\nDespertar #%d\n", contadorDespertares);

  dht.setup(DHT_PIN, DHTesp::DHT22);
  delay(dht.getMinimumSamplingPeriod());  // o DHT22 precisa de ~2 s depois de ligar
  TempAndHumidity d = dht.getTempAndHumidity();
  if (isnan(d.temperature) || isnan(d.humidity)) {
    Serial.println("Erro ao ler o DHT22");
    dormir();
  }

  WiFi.begin(WIFI_SSID, WIFI_PASS, 6);
  while (WiFi.status() != WL_CONNECTED) {
    if (millis() - inicio > LIMITE_ACORDADO_MS) dormir();
    delay(100);
  }

  String base = String(PREFIXO) + "/" + COMODO;
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  String id = "esp32-bateria-" + String(esp_random(), HEX);
  while (!mqtt.connect(id.c_str())) {
    if (millis() - inicio > LIMITE_ACORDADO_MS) dormir();
    delay(500);
  }

  char json[128];
  snprintf(json, sizeof(json), "{\"temperatura\":%.1f,\"umidade\":%.1f,\"simulado\":false,\"alvo\":null}",
           d.temperature, d.humidity);
  mqtt.publish((base + "/dados").c_str(), json);

  char status[128];
  snprintf(status, sizeof(status), "{\"online\":true,\"modo\":\"sensor\",\"bateria\":true,\"proximo_envio_min\":%llu}",
           MINUTOS_DORMINDO);
  mqtt.publish((base + "/status").c_str(), status, true);

  // Dá tempo para as mensagens saírem antes de desligar
  for (int i = 0; i < 10; i++) {
    mqtt.loop();
    delay(50);
  }
  Serial.printf("Enviado: %s (acordado por %lu ms)\n", json, millis() - inicio);
  mqtt.disconnect();
  dormir();
}

void loop() {
  // nunca chega aqui: o ESP32 dorme no fim do setup()
}
