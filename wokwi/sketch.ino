/**
 * IOT Temperatura — ESP32 + DHT22 publicando via MQTT
 *
 * Roda no simulador Wokwi (wokwi.com) ou num ESP32 de verdade.
 * Envia a cada 3 segundos uma mensagem JSON:
 *   {"temperatura": 24.5, "umidade": 60.2}
 */
#include <WiFi.h>
#include <PubSubClient.h>
#include "DHTesp.h"

// ---------- Wi-Fi ----------
// No Wokwi use "Wokwi-GUEST" sem senha.
// Num ESP32 real, coloque o nome e a senha da sua rede.
const char* WIFI_SSID = "Wokwi-GUEST";
const char* WIFI_PASS = "";

// ---------- MQTT ----------
// Precisa ser o MESMO tópico de src/config/mqtt.ts no app.
const char* MQTT_SERVER = "broker.hivemq.com";
const int   MQTT_PORT   = 1883;
const char* MQTT_TOPICO = "iot-temperatura/1faisr/sala/dados";

// ---------- Sensor ----------
const int DHT_PIN = 15;
const unsigned long INTERVALO_MS = 3000;

DHTesp dht;
WiFiClient espClient;
PubSubClient mqtt(espClient);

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
    } else {
      Serial.print("falhou (codigo ");
      Serial.print(mqtt.state());
      Serial.println("). Tentando de novo em 2 s");
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  dht.setup(DHT_PIN, DHTesp::DHT22);
  conectarWiFi();
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
}

void loop() {
  if (!mqtt.connected()) conectarMQTT();
  mqtt.loop();

  static unsigned long ultimoEnvio = 0;
  if (millis() - ultimoEnvio >= INTERVALO_MS) {
    ultimoEnvio = millis();

    TempAndHumidity d = dht.getTempAndHumidity();
    if (isnan(d.temperature) || isnan(d.humidity)) {
      Serial.println("Erro ao ler o DHT22");
      return;
    }

    char json[64];
    snprintf(json, sizeof(json), "{\"temperatura\":%.1f,\"umidade\":%.1f}",
             d.temperature, d.humidity);
    mqtt.publish(MQTT_TOPICO, json);
    Serial.println(String("Enviado: ") + json);
  }
}
