# 🌡️ climasense-iot

App mobile em **Expo + TypeScript** para monitorar temperatura e umidade em tempo real via **MQTT**.
Recebe dados de um **ESP32** com sensor **DHT22** (simulado no [Wokwi](https://wokwi.com)) e exibe leituras, gráfico e alertas.

```
[ESP32 + DHT22 no Wokwi] ──publica──▶ [Broker MQTT HiveMQ] ──entrega──▶ [App Expo]
        (porta 1883)                    broker.hivemq.com              (WebSocket 8884)
```

---

## 📚 MQTT em 1 minuto

MQTT é o "correio" mais usado em IoT. Tem três peças:

| Peça | O que é | Neste projeto |
|---|---|---|
| **Broker** | O servidor que recebe e distribui as mensagens | `broker.hivemq.com` (público e gratuito) |
| **Tópico** | O "endereço" da mensagem, como uma pasta | `iot-temperatura/1faisr/sala/dados` |
| **Publicar / Assinar** | Quem envia *publica*; quem quer receber *assina* | O ESP32 publica, o app assina |

O ESP32 e o app nunca falam diretamente: os dois só conversam com o broker.
Por isso **o tópico precisa ser exatamente igual dos dois lados**.

Formato da mensagem enviada:

```json
{ "temperatura": 24.5, "umidade": 60.2 }
```

---

## ✅ Pré-requisitos

- [Node.js](https://nodejs.org) versão LTS instalado
- App **Expo Go** no celular (Play Store / App Store), ou só o navegador
- Uma conta gratuita no [Wokwi](https://wokwi.com) (opcional, para simular o ESP32)

---

## 🚀 Passo 1 — Rodar o app

No terminal, dentro da pasta do projeto:

```bash
npm install
npx expo start
```

- **Celular:** escaneie o QR Code com o Expo Go (Android) ou com a câmera (iPhone).
  O celular e o computador precisam estar na mesma rede Wi-Fi.
- **Navegador:** aperte `w` no terminal.

O app deve mostrar **"Conectado"** e "Aguardando leituras do ESP32…".

---

## 🧪 Passo 2 — Teste rápido, sem Wokwi

Abra **outro terminal** na pasta do projeto e rode:

```bash
npm run simular
```

Esse script finge ser o sensor e publica leituras aleatórias a cada 3 segundos.
O app deve começar a mostrar os números e o gráfico. Para parar, aperte `Ctrl + C`.

---

## 🔌 Passo 3 — Simular o ESP32 no Wokwi

1. Acesse [wokwi.com](https://wokwi.com) → **New Project** → **ESP32**.
2. Na aba **sketch.ino**, apague tudo e cole o conteúdo de [`wokwi/sketch.ino`](wokwi/sketch.ino).
3. Na aba **diagram.json**, apague tudo e cole [`wokwi/diagram.json`](wokwi/diagram.json).
   Isso já coloca o DHT22 ligado ao ESP32 (dados no GPIO 15).
4. Na aba **Library Manager** (ou no arquivo `libraries.txt`), adicione:
   - `PubSubClient`
   - `DHT sensor library for ESPx`
5. Clique em **▶ Start**. No Serial Monitor deve aparecer:
   ```
   Wi-Fi conectado!
   Conectando ao broker MQTT... conectado!
   Enviado: {"temperatura":24.5,"umidade":60.0}
   ```
6. Com a simulação rodando, **clique no sensor DHT22** e arraste os controles de temperatura e umidade.
   O app atualiza em tempo real. Passe de 30 °C para ver o alerta.

---

## ⚙️ Configuração

Tudo fica em [`src/config/mqtt.ts`](src/config/mqtt.ts):

| Opção | Padrão | Para que serve |
|---|---|---|
| `hostname` | `broker.hivemq.com` | Endereço do broker |
| `port` | `8884` | Porta WebSocket segura (o app usa WebSocket) |
| `topic` | `iot-temperatura/1faisr/sala/dados` | Tópico assinado |
| `ALERTA_TEMPERATURA` | `30` | Limite do alerta (°C) |
| `MAX_PONTOS` | `40` | Leituras mostradas no gráfico |

> ⚠️ **Mudou o tópico?** Altere também em `wokwi/sketch.ino` e `scripts/simular-sensor.mjs`.

> 🔒 **Segurança:** o broker público não tem senha, então qualquer pessoa que souber o tópico vê os dados.
> Para testes não tem problema. Num projeto real, use um broker com login
> (por exemplo, o plano gratuito do [HiveMQ Cloud](https://www.hivemq.com/mqtt/free-mqtt-broker/)).

---

## 📁 Estrutura

```
IOT-Temperatura/
├── App.tsx                      # Tela principal
├── src/
│   ├── config/mqtt.ts           # ⚙️ Broker, tópico e limites
│   ├── hooks/useSensorMqtt.ts   # Conexão MQTT e leituras
│   ├── components/
│   │   ├── SensorCard.tsx       # Cartão de temperatura/umidade
│   │   ├── HistoryChart.tsx     # Gráfico (SVG)
│   │   └── StatusBadge.tsx      # Indicador de conexão
│   ├── theme.ts                 # Cores
│   └── types.ts                 # Tipos TypeScript
├── wokwi/
│   ├── sketch.ino               # Código do ESP32
│   ├── diagram.json             # Circuito (ESP32 + DHT22)
│   └── libraries.txt            # Bibliotecas do Wokwi
└── scripts/simular-sensor.mjs   # Sensor falso para testes
```

---

## 🛠️ Problemas comuns

| Sintoma | Solução |
|---|---|
| App fica em "Conectando…" | Verifique a internet. Algumas redes (empresa/faculdade) bloqueiam a porta 8884; teste no 4G. |
| App "Conectado", mas sem dados | O tópico do app e o do ESP32/simulador estão diferentes. |
| Wokwi: `falhou (codigo -2)` | Broker fora do ar momentaneamente; ele tenta de novo sozinho. |
| Wokwi: "Erro ao ler o DHT22" | Confira se o fio de dados (SDA) está no pino 15. |
| QR Code não abre no celular | Use `npx expo start --tunnel`. |

---

## 🗺️ Próximos passos

- [ ] Notificação push quando passar do limite (`expo-notifications`)
- [ ] Guardar histórico num back-end (Node.js + banco de dados)
- [ ] Tela de configurações para trocar o tópico pelo app
- [ ] Vários sensores (um tópico por cômodo: `.../sala/dados`, `.../quarto/dados`)
- [ ] Montar com ESP32 e DHT22 reais (o mesmo `sketch.ino` funciona; só troque o Wi-Fi)
