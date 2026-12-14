# 🌡️ climasense-iot

App mobile em **Expo + TypeScript** para monitorar temperatura e umidade em tempo real via **MQTT**.
Recebe dados de um **ESP32** com sensor **DHT22** (simulado no [Wokwi](https://wokwi.com)) e exibe leituras, gráfico e alertas.

```
                     .../dados  (leituras)
[ESP32 + DHT22] ──────────────────────────▶ [Broker MQTT] ──────▶ [App Expo]
   no Wokwi     ◀────────────────────────── broker.hivemq.com ◀──── (aba Controle)
                     .../comandos (simular temperatura, faixas)
```

## ✨ O que o app faz

O app tem **4 abas**, com fundo animado (brilho que muda de cor conforme a temperatura) e
efeitos de scroll (título que encolhe, parallax no medidor, cartões que surgem em cascata).

**📊 Painel**
- Medidor em meia-lua com 4 faixas: ❄️ frio, ✅ ideal, ⚠️ atenção e 🔥 crítico
- Aviso colorido no topo que **pisca no crítico**, e o celular **vibra**
- **Tendência**: mostra se a temperatura está subindo, caindo ou estável (°C por minuto)
- Mínima, média e máxima
- Umidade com indicação de ar seco, confortável ou úmido
- **% do tempo na faixa ideal**
- Gráfico das últimas leituras e eventos recentes

**📈 Histórico**
- Gráfico completo (até 300 leituras, **salvas no celular**: não somem ao fechar o app)
- Barra de **tempo em cada faixa**
- Estatísticas de temperatura e umidade
- Linha do tempo de eventos ("entrou em Crítico às 20:15")
- **Compartilhar resumo** (WhatsApp, e-mail…) e limpar histórico

**🎛️ Controle** (o celular manda comandos para o ESP32 pelo MQTT)
- **Simular temperatura**: escolha um valor (controle deslizante ou atalhos Frio/Ideal/Atenção/Crítico)
  e o ESP32 passa a reportar essa temperatura, subindo/descendo 1 °C por leitura
- **Voltar ao sensor real**: o ESP32 volta a usar o DHT22
- **Faixas nos LEDs**: os limites dos Ajustes são enviados ao ESP32 automaticamente
- Registro dos comandos enviados

**⚙️ Ajustes** (tudo fica salvo no celular)
- Fonte dos dados: **Ao vivo** (ESP32) ou demonstração **Normal / Calor / Frio**
- Limites das faixas de temperatura e da umidade (botões − e +)
- Ligar/desligar a vibração
- Nome do ambiente e tópico MQTT

---

## 📚 MQTT em 1 minuto

MQTT é o "correio" mais usado em IoT. Tem três peças:

| Peça | O que é | Neste projeto |
|---|---|---|
| **Broker** | O servidor que recebe e distribui as mensagens | `broker.hivemq.com` (público e gratuito) |
| **Tópico** | O "endereço" da mensagem, como uma pasta | `iot-temperatura/1faisr/sala/dados` |
| **Publicar / Assinar** | Quem envia *publica*; quem quer receber *assina* | O ESP32 publica, o app assina |

O ESP32 e o app nunca falam diretamente: os dois só conversam com o broker.
Por isso **os tópicos precisam ser exatamente iguais dos dois lados**.

Este projeto usa **dois tópicos**, um para cada sentido:

| Tópico | Quem publica | Quem assina | Exemplo de mensagem |
|---|---|---|---|
| `iot-temperatura/1faisr/sala/dados` | ESP32 | App | `{"temperatura":24.5,"umidade":60.2,"simulado":false,"alvo":null}` |
| `iot-temperatura/1faisr/sala/comandos` | App | ESP32 | `{"acao":"simular","temperatura":34}` |

Comandos que o ESP32 entende:

```json
{ "acao": "simular", "temperatura": 34 }
{ "acao": "parar_simulacao" }
{ "acao": "faixas", "idealMin": 18, "idealMax": 26, "critica": 30 }
```

> As faixas são enviadas com **retain**: o broker guarda a última mensagem e entrega ao ESP32
> assim que ele liga, então os LEDs já começam com os seus valores.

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

**Opção A, no próprio app:** na aba **Ajustes**, em "Fonte dos dados", toque em **Calor** e volte ao **Painel**.
A temperatura sobe sozinha até ~35 °C e você vê tudo acontecer: ideal → atenção → crítico.
Toque em **Ao vivo** para voltar aos dados reais.

**Opção B, pelo MQTT:** abra **outro terminal** na pasta do projeto e rode:

```bash
npm run simular              # temperatura normal (~22 °C)
npm run simular -- calor     # sobe até ~35 °C (crítico)
npm run simular -- frio      # desce até ~13 °C
```

Esse script finge ser o ESP32: publica pelo broker **e obedece aos comandos da aba Controle**,
então dá para testar o controle pelo celular sem o Wokwi. O app precisa estar em **Ao vivo**.
Para parar, aperte `Ctrl + C`.

---

## 🔌 Passo 3 — Simular o ESP32 no Wokwi

1. Acesse [wokwi.com](https://wokwi.com) → **New Project** → **ESP32**.
2. Na aba **sketch.ino**, apague tudo e cole o conteúdo de [`wokwi/sketch.ino`](wokwi/sketch.ino).
3. Na aba **diagram.json**, apague tudo e cole [`wokwi/diagram.json`](wokwi/diagram.json).
   Isso já coloca o DHT22 ligado ao ESP32 (dados no GPIO 15), 3 LEDs e um buzzer:

   | Componente | Pino | Quando liga |
   |---|---|---|
   | LED verde | GPIO 26 | Temperatura ideal |
   | LED amarelo | GPIO 27 | Atenção ou frio |
   | LED vermelho | GPIO 25 | Crítico (>30 °C) |
   | Buzzer | GPIO 13 | Apita a cada leitura crítica |
4. Na aba **Library Manager** (ou no arquivo `libraries.txt`), adicione:
   - `PubSubClient`
   - `DHT sensor library for ESPx`
   - `ArduinoJson` (para entender os comandos do app)
5. Clique em **▶ Start**. No Serial Monitor deve aparecer:
   ```
   Wi-Fi conectado!
   Conectando ao broker MQTT... conectado!
   Enviado: {"temperatura":24.5,"umidade":60.0}
   ```
6. Com a simulação rodando, **clique no sensor DHT22** e arraste os controles de temperatura e umidade.
   O app atualiza em tempo real. Passe de 30 °C: o LED vermelho acende, o buzzer apita
   e o app mostra o alerta piscando (e vibra, no celular).
7. **Controle pelo celular:** no app, abra a aba **Controle**, toque em **Crítico** e em
   **Enviar para o ESP32**. No Serial Monitor aparece `>> Comando recebido: simular` e a
   temperatura começa a subir sozinha. Toque em **Voltar ao sensor real** para desfazer.

---

## ⚙️ Configuração

Quase tudo dá para mudar pela aba **Ajustes** do app. Os valores padrão ficam em
[`src/config/padroes.ts`](src/config/padroes.ts):

| Opção | Padrão | Para que serve |
|---|---|---|
| `MQTT_BROKER` | `broker.hivemq.com:8884` | Endereço do broker (WebSocket seguro) |
| `topico` | `iot-temperatura/1faisr/sala/dados` | Tópico assinado |
| `faixas` | `18 / 26 / 30` | Ideal mínimo, ideal máximo e crítico (°C) |
| `umidade` | `40–60` | Umidade confortável (%) |
| `MAX_HISTORICO` | `300` | Leituras guardadas no celular |

> ⚠️ **Mudou o tópico?** Altere também `TOPICO_DADOS` e `TOPICO_COMANDOS` em `wokwi/sketch.ino`
> (e em `scripts/simular-sensor.mjs`). As faixas não precisam: o app envia sozinho.

> 🔒 **Segurança:** o broker público não tem senha, então qualquer pessoa que souber o tópico vê os dados.
> Para testes não tem problema. Num projeto real, use um broker com login
> (por exemplo, o plano gratuito do [HiveMQ Cloud](https://www.hivemq.com/mqtt/free-mqtt-broker/)).

---

## 📁 Estrutura

```
IOT-Temperatura/
├── App.tsx                          # Junta tudo: provedores + 3 abas
├── src/
│   ├── config/padroes.ts            # ⚙️ Broker, tópico e faixas padrão
│   ├── context/
│   │   ├── AjustesContext.tsx       # Ajustes do usuário (salvos no celular)
│   │   └── SensorContext.tsx        # MQTT, histórico salvo, modo demo, vibração
│   ├── screens/
│   │   ├── PainelScreen.tsx         # Aba Painel
│   │   ├── HistoricoScreen.tsx      # Aba Histórico
│   │   ├── ControleScreen.tsx       # Aba Controle (envia comandos ao ESP32)
│   │   └── AjustesScreen.tsx        # Aba Ajustes
│   ├── components/
│   │   ├── efeitos/
│   │   │   ├── ScreenScaffold.tsx   # Estrutura das telas: título que encolhe + barra compacta
│   │   │   ├── BackgroundGlow.tsx   # Brilhos animados no fundo (cor do estado)
│   │   │   ├── Parallax.tsx         # Medidor que se afasta ao rolar
│   │   │   └── Entrada.tsx          # Cartões surgindo em cascata
│   │   ├── TemperatureGauge.tsx     # Medidor em meia-lua + tendência
│   │   ├── StatusBanner.tsx         # Aviso colorido (pisca no crítico)
│   │   ├── HumidityCard.tsx         # Umidade
│   │   ├── IdealTimeCard.tsx        # Anel "% no ideal"
│   │   ├── HistoryChart.tsx         # Gráfico SVG
│   │   ├── RangeBar.tsx             # Tempo em cada faixa
│   │   ├── EventList.tsx            # Linha do tempo de eventos
│   │   ├── StatRow.tsx              # Mín / média / máx
│   │   ├── TabBar.tsx               # Barra de abas inferior
│   │   ├── StatusBadge.tsx
│   │   └── ui/ (Card, Segmentado, Stepper)
│   ├── hooks/useAgora.ts            # Relógio de 1 em 1 segundo
│   ├── utils/
│   │   ├── classificacao.ts         # Frio / ideal / atenção / crítico
│   │   └── estatisticas.ts          # Média, tendência, eventos, % por faixa
│   ├── theme.ts                     # Cores e espaçamentos
│   └── types.ts                     # Tipos TypeScript
├── wokwi/
│   ├── sketch.ino                   # Código do ESP32 (LEDs, buzzer e comandos)
│   ├── diagram.json                 # Circuito
│   └── libraries.txt                # Bibliotecas do Wokwi
└── scripts/simular-sensor.mjs       # ESP32 falso (normal/calor/frio + obedece comandos)
```

---

## 🛠️ Problemas comuns

| Sintoma | Solução |
|---|---|
| App fica em "Conectando…" | Verifique a internet. Algumas redes (empresa/faculdade) bloqueiam a porta 8884; teste no 4G. |
| App "Conectado", mas sem dados | O tópico do app e o do ESP32/simulador estão diferentes. |
| Wokwi: `falhou (codigo -2)` | Broker fora do ar momentaneamente; ele tenta de novo sozinho. |
| Wokwi: "Erro ao ler o DHT22" | Confira se o fio de dados (SDA) está no pino 15. |
| Wokwi: `ArduinoJson.h: No such file` | Adicione a biblioteca **ArduinoJson** no Library Manager. |
| Comando enviado, mas nada muda | O ESP32 precisa estar rodando e com o mesmo tópico. Veja no Serial Monitor se aparece `>> Comando recebido`. |
| Botões da aba Controle apagados | O app está em modo demonstração (mude para **Ao vivo** em Ajustes) ou sem conexão. |
| QR Code não abre no celular | Use `npx expo start --tunnel`. |

---

## 🗺️ Próximos passos

- [ ] Notificação push com o app fechado (precisa de backend + `expo-notifications`)
- [ ] Back-end (Node.js + banco de dados) para histórico de dias/semanas e vários celulares
- [ ] Vários sensores (um tópico por cômodo: `.../sala/dados`, `.../quarto/dados`)
- [ ] Montar com ESP32 e DHT22 reais (o mesmo `sketch.ino` funciona; só troque o Wi-Fi)
