# 🌡️ climasense-iot

[![CI](https://github.com/SEU-USUARIO/climasense-iot/actions/workflows/ci.yml/badge.svg)](https://github.com/SEU-USUARIO/climasense-iot/actions/workflows/ci.yml)

Sistema IoT completo para **monitorar e controlar a temperatura** de vários cômodos e **comparar com o clima real do mundo todo**:
**ESP32 + DHT22** (real ou simulado no [Wokwi](https://wokwi.com)) → **MQTT** → **app Expo + TypeScript** e **backend Node.js** com histórico, login e notificações push.

<p align="center">
  <img src="docs/demo.gif" width="300" alt="Termostato automático: o quarto passa do crítico, o ventilador liga e a temperatura cai" />
</p>

> No GIF: o quarto passa de 30 °C (crítico), o **ventilador automático** liga, a temperatura cai e o app muda de vermelho para amarelo.

---

## ✨ Funcionalidades

| | |
|---|---|
| 🏠 **Painel** | Cartões de todos os cômodos, medidor com faixas (frio/ideal/atenção/crítico), tendência °C/min, sensação térmica, eventos |
| 🌦️ **Lá fora** | Clima real da sua cidade × temperatura do cômodo, com recomendação ("abra as janelas", "vai chover") |
| 🌍 **Mundo** | Mapa-múndi com a temperatura agora em 44 cidades, busca de **qualquer cidade do mundo**, favoritas, previsão de 24 h e 7 dias |
| 📍 **Onde você está** | Localização pelo GPS; se negado, estimada pela conexão de internet |
| 💧 **Orvalho e mofo** | Ponto de orvalho e risco de mofo/condensação a partir da umidade |
| 📅 **Resumo do dia** | Máxima e mínima com horário, tempo no ideal, tempo crítico e tempo de ventilador ligado |
| 👆 **Gráfico interativo** | Arraste o dedo no gráfico para ver o valor e o horário exatos |
| 👋 **Boas-vindas** | Configuração guiada na primeira abertura |
| 🏠 **Vários cômodos** | Um ESP32 por cômodo; troque pelo seletor no topo. Alerta de qualquer cômodo crítico |
| 💨 **Ventilador + termostato** | Relé no ESP32 com modo **automático** (histerese), ligado ou desligado, controlado pelo app |
| 🎛️ **Controle remoto** | Simula a temperatura pelo celular, envia faixas e termostato; o ESP32 **confirma** cada comando |
| 🌙 **Agendamentos** | Faixas diferentes por horário (ex.: à noite, ideal 19–23 °C), enviadas aos ESP32 automaticamente |
| 📈 **Histórico** | Local (300 leituras por cômodo) ou do servidor: **1 hora, 24 horas, 7 dias** + **exportar CSV** |
| 🔔 **Alertas** | Vibração no app e **notificação push com o app fechado** (via backend) |
| 🔐 **Segurança** | Broker privado com usuário, senha e TLS (HiveMQ Cloud); login no backend (scrypt + JWT) |
| 🎨 **Interface** | Tema escuro com brilho animado que muda com a temperatura, parallax e efeitos de scroll |
| ✅ **Qualidade** | 68 testes automáticos, ESLint, Prettier, TypeScript estrito e GitHub Actions |

<p align="center">
  <img src="docs/painel.png" width="200" />
  <img src="docs/mundo.png" width="200" />
  <img src="docs/previsao.png" width="200" />
  <img src="docs/critico.png" width="200" />
</p>

---

## 🌡️ Testar com dados reais

**1. Clima real da sua cidade (agora, sem comprar nada).** Um "sensor virtual" busca a temperatura e a umidade reais
no [Open-Meteo](https://open-meteo.com) e publica no MQTT como se fosse um ESP32:

```bash
npm run sensor-clima -- "Campinas"        # qualquer cidade do mundo
```

No app: **Ajustes → Cômodos → Adicionar "Lá fora" (clima real)**. Pronto: o cartão "Lá fora" aparece na casa, com
histórico, gráficos de 24 h / 7 dias (com o backend), CSV e alertas, tudo com dados reais. Deixe rodando junto com o backend
para acumular histórico.

**2. ESP32 de verdade (mede o seu cômodo).** ESP32 DevKit + DHT22 custam por volta de R$ 55–90 no Mercado Livre.
Use o mesmo `wokwi/sketch.ino` trocando só o Wi-Fi (veja [ESP32 de verdade](#-esp32-de-verdade)).

**3. O clima do mundo todo** já vem pronto na aba **Mundo**, direto do Open-Meteo, sem nenhuma configuração.

---

## 🧭 Arquitetura

```mermaid
flowchart LR
    subgraph Cômodos
      E1[ESP32 Sala<br/>DHT22 · LCD · LEDs · relé]
      E2[ESP32 Quarto]
    end
    B[(Broker MQTT<br/>HiveMQ)]
    A[App Expo<br/>Android · iOS · Web]
    S[Backend Node.js<br/>SQLite · API · Push]
    X[Expo Push]
    M[Open-Meteo<br/>clima do mundo]
    V[Sensor virtual<br/>clima real]

    E1 -- dados / status --> B
    E2 -- dados / status --> B
    B -- comandos --> E1
    B -- comandos --> E2
    B <--> A
    B --> S
    A -- login · histórico · CSV --> S
    S -- alerta crítico --> X --> A
    M --> A
    M --> V -- dados --> B
```

### Protocolo MQTT

Cada cômodo usa 3 tópicos: `iot-temperatura/1faisr/<cômodo>/...`

| Tópico | De → Para | Exemplo |
|---|---|---|
| `.../dados` | ESP32 → app/backend | `{"temperatura":24.5,"umidade":60,"simulado":false,"alvo":null,"ventilador":false}` |
| `.../comandos` | app → ESP32 | `{"acao":"simular","temperatura":34,"id":123}` |
| `.../status` | ESP32 → app/backend | `{"online":true,"modo":"sensor","ventilador":{"ligado":true,"modo":"auto","setpoint":26,"histerese":1},"ack_id":123}` |

Comandos: `simular`, `parar_simulacao`, `faixas`, `ventilador` (`auto`/`ligado`/`desligado`), `termostato` (`setpoint`, `histerese`).
O ESP32 devolve o `id` do comando em `ack_id` (confirmação). Se cair, o broker publica `{"online":false}` (*last will*).

---

## 📁 Estrutura

```
climasense-iot/
├── App.tsx                      # Provedores + 4 abas
├── src/
│   ├── config/padroes.ts        # Broker, cômodos, faixas e agendamentos padrão
│   ├── context/                 # Ajustes, Sensor (MQTT), Api (backend), Clima (Open-Meteo + localização)
│   ├── screens/                 # Boas-vindas, Painel, Mundo, Histórico, Controle, Ajustes
│   ├── components/              # Cartões da casa, Lá fora, mapa-múndi, previsão, gráfico, ventilador, efeitos…
│   ├── services/clima.ts        # Open-Meteo (clima e busca de cidades) + BigDataCloud (onde você está)
│   ├── data/                    # Contorno do mapa-múndi e cidades do mapa
│   └── utils/                   # Classificação, estatísticas, orvalho, resumo do dia, recomendações (+ testes)
├── backend/                     # API Node.js + TypeScript + SQLite (ver seção Backend)
├── wokwi/
│   ├── sketch.ino               # ESP32 completo (LCD, LEDs, buzzer, relé, comandos, TLS, OTA)
│   ├── diagram.json             # Circuito
│   └── variante-bateria/        # Versão com deep sleep para pilha/bateria
├── scripts/
│   ├── simular-sensor.mjs       # ESP32 "de mentira" no computador (vários cômodos)
│   └── sensor-clima.mjs         # Sensor virtual com o clima REAL de uma cidade
├── docs/                        # GIF e imagens do README
├── eas.json                     # Build do APK
└── .github/workflows/ci.yml     # Testes automáticos a cada push
```

---

## 🚀 Começo rápido (5 minutos, sem hardware)

Pré-requisitos: [Node.js 22 LTS ou mais novo](https://nodejs.org) e o app **Expo Go** no celular.

```bash
npm install
npx expo start          # escaneie o QR Code com o Expo Go (ou aperte "w" para o navegador)
```

Em **outro terminal**, ligue um ESP32 simulado:

```bash
npm run simular                     # cômodo "sala", temperatura normal
npm run simular -- calor quarto     # cômodo "quarto" esquentando (o ventilador automático entra em ação)
```

> Sem nada disso, dá para ver o app funcionando em **Ajustes → Fonte dos dados → Calor**.

---

## 🔌 ESP32 no Wokwi

1. [wokwi.com](https://wokwi.com) → **ESP32** → modelo **ESP32 (Arduino)**.
2. Aba **sketch.ino** ← conteúdo de [`wokwi/sketch.ino`](wokwi/sketch.ino).
3. Aba **diagram.json** ← conteúdo de [`wokwi/diagram.json`](wokwi/diagram.json) (sem as crases ```` ``` ````).
4. **Library Manager** → adicione: `PubSubClient`, `DHT sensor library for ESPx`, `ArduinoJson`, `LiquidCrystal I2C`.
5. ▶ **Start**. O Serial Monitor mostra `Ouvindo comandos em: .../sala/comandos`.

| Componente | Pino | Função |
|---|---|---|
| DHT22 | GPIO 15 | Temperatura e umidade (clique nele para mudar os valores) |
| LCD 16x2 I2C | SDA 21, SCL 22 | Temperatura, faixa, quem controla e ventilador |
| LED verde / amarelo / vermelho | 26 / 27 / 25 | Ideal / atenção ou frio / crítico |
| Buzzer | 13 | Apita no crítico |
| Relé | 4 | Liga o ventilador |
| LED azul | 2 | Ventilador ligado |

**Vários cômodos:** abra outro projeto no Wokwi, mude só `COMODO = "quarto"` no `sketch.ino` e, no app, adicione o cômodo **Quarto** em **Ajustes → Cômodos**.

> O controle deslizante do DHT22 não se move pelo código. Quando o celular controla a temperatura, o valor aparece no **LCD**.

---

## 🖥️ Backend (histórico, login, CSV e push)

```bash
cd backend
npm install
cp .env.example .env        # no Windows: copy .env.example .env  — depois troque o JWT_SEGREDO
npm run dev
```

O terminal mostra os endereços, por exemplo `http://192.168.0.10:3000`. No app:
**Ajustes → Servidor e conta** → cole o endereço → **Testar conexão** → **Criar conta**.

Com isso o app ganha **Histórico → 1 hora / 24 horas / 7 dias**, **Exportar CSV** (abre no Excel) e as notificações push.

| Rota | O que faz |
|---|---|
| `GET /api/saude` | Status do servidor e do MQTT |
| `POST /api/auth/registrar` · `/api/auth/entrar` | Conta e login (token JWT) |
| `GET /api/leituras?topico=&periodo=1h\|24h\|7d` | Pontos para o gráfico |
| `GET /api/exportar.csv?topico=&periodo=` | Planilha |
| `POST /api/push/registrar` | Token de push do celular |
| `GET /api/alertas` | Últimos alertas enviados |

- O backend escuta **todos os cômodos** (`iot-temperatura/1faisr/+/dados`), salva tudo em `backend/dados/iot.db` (SQLite embutido no Node 22+) e apaga leituras com mais de 30 dias.
- Ele aprende as faixas que o app envia e manda push quando um cômodo **entra** no crítico ou um ESP32 fica **offline** (no máximo 1 aviso a cada 10 min por cômodo).
- Depois de criar sua conta, mude `PERMITIR_CADASTRO=false` no `.env`.

---

## 🔐 Broker privado (HiveMQ Cloud, grátis)

O broker público é ótimo para testar, mas **qualquer um que souber o tópico vê os dados e controla seu ESP32**.

1. Crie uma conta em [console.hivemq.cloud](https://console.hivemq.cloud) e um cluster **Serverless (Free)**.
2. Em **Access Management**, crie um usuário e uma senha.
3. Copie o **host** do cluster (ex.: `abc123.s1.eu.hivemq.cloud`) e configure as três partes:

| Onde | Configuração |
|---|---|
| **App** → Ajustes → Broker MQTT | host do cluster · porta **8884** · caminho `/mqtt` · TLS **ligado** · usuário e senha → **Aplicar** |
| **ESP32** → `sketch.ino` | `#define USAR_TLS 1` e preencha `MQTT_SERVER`, `MQTT_USUARIO`, `MQTT_SENHA` (porta **8883**) |
| **Backend** → `.env` | `MQTT_URL=mqtts://abc123.s1.eu.hivemq.cloud:8883`, `MQTT_USUARIO`, `MQTT_SENHA` |
| **Simulador** | `MQTT_URL=mqtts://...:8883 MQTT_USUARIO=... MQTT_SENHA=... npm run simular` |

---

## 📱 Gerar o APK (e ativar as notificações push)

O Expo Go **não recebe push**. Para isso, gere um APK instalável (grátis no plano básico da Expo):

```bash
npm install -g eas-cli
eas login                 # crie a conta em expo.dev
eas init                  # liga o projeto à sua conta (grava o projectId no app.json)
npm run apk               # gera o APK na nuvem; no fim aparece um link/QR Code para instalar
```

Instale o APK, entre na sua conta em **Ajustes → Servidor e conta** e a mensagem **"Notificações push ativas"** aparece.

---

## 🌐 Publicar a versão web

```bash
npm run build:web          # gera a pasta dist/
```

- **Netlify:** arraste a pasta `dist` em [app.netlify.com/drop](https://app.netlify.com/drop), ou conecte o repositório (o `netlify.toml` já está pronto).
- **Vercel:** importe o repositório em [vercel.com/new](https://vercel.com/new) (o `vercel.json` já está pronto).

> Um site publicado usa **https**, então o backend também precisa de **https** (ex.: hospedado no Render/Railway ou exposto com Cloudflare Tunnel). O MQTT funciona direto, porque usa `wss://`.

---

## 🔧 ESP32 de verdade

**Peças (≈ R$ 80–120):** ESP32 DevKit V1 · sensor DHT22 · display LCD 16x2 com módulo I2C · módulo relé 5V · 4 LEDs (verde, amarelo, vermelho, azul) + resistores de 220 Ω · buzzer ativo · protoboard e jumpers.

- As ligações são as mesmas da tabela do Wokwi.
- No `sketch.ino`, coloque o nome e a senha do seu Wi-Fi em `WIFI_SSID` e `WIFI_PASS`.
- ⚠️ **Relé com tomada (127/220 V) é perigoso.** Para testar, ligue no relé um ventilador USB de 5 V. Para ligar aparelhos de tomada, peça ajuda a quem entende de elétrica.
- **Atualização sem cabo (OTA):** com `#define HABILITAR_OTA 1`, depois do primeiro envio pelo cabo, o ESP32 aparece como **porta de rede** na Arduino IDE.
- **Na bateria:** use [`wokwi/variante-bateria/sketch.ino`](wokwi/variante-bateria/sketch.ino). Ele acorda, mede, envia e dorme 5 minutos. Dormindo, o chip gasta só ~10 µA (a placa DevKit gasta mais por causa do regulador e do USB; para pilha, prefira placas "low power"). Nesse modo não recebe comandos.

---

## ✅ Qualidade

```bash
npm run verificar          # TypeScript + ESLint + testes do app
npm run format             # formata o código (Prettier)
cd backend && npm test     # testes do backend (login, banco, alertas, API)
```

O **GitHub Actions** roda tudo isso a cada push e gera a versão web (`.github/workflows/ci.yml`).
Troque `SEU-USUARIO` no selo do topo deste README pelo seu usuário do GitHub.

---

## 🛠️ Problemas comuns

Primeiro, abra a aba **Controle**. O cartão **Comunicação com o ESP32** mostra em qual etapa está o problema.

| Sintoma | Solução |
|---|---|
| App em "Conectando…" | Internet do celular. Algumas redes bloqueiam a porta 8884: teste no 4G. |
| "Usuário ou senha do broker incorretos" | Confira o usuário e a senha em Ajustes → Broker MQTT. |
| "Nenhum sinal do ESP32" | Clique em ▶ no Wokwi; confira `PREFIXO` e `COMODO` no sketch e o tópico em Ajustes → Cômodos. |
| "Recebendo leituras, mas sem confirmação" | O Wokwi está com um `sketch.ino` antigo. |
| Wokwi: `xxx.h: No such file` | Falta biblioteca no Library Manager (são 4). |
| Servidor: "Não foi possível falar com o servidor" | Backend ligado? Celular e computador no mesmo Wi-Fi? Use o IP que o backend mostra, não `localhost`. Libere a porta 3000 no firewall do Windows. |
| Push: "No Expo Go não há push" | Normal. Gere o APK (seção acima). |
| Rodou `npm run simular` e o Wokwi juntos | Os dois publicam no mesmo cômodo. Pare um deles ou use cômodos diferentes. |

---

## 🗺️ Próximos passos

- [ ] Widget na tela inicial (exige código nativo: `expo prebuild`)
- [ ] Qualidade do ar (Open-Meteo Air Quality) no cartão Lá fora
- [ ] Modo claro
- [ ] Hospedar o backend na nuvem (Render, Railway, Fly.io)
- [ ] Gráfico comparando cômodos
- [ ] Controle por voz (Alexa/Google Home via backend)

---

## 🙏 Dados e créditos

- Clima e busca de cidades: [Open-Meteo](https://open-meteo.com) (gratuito para uso não comercial, sem chave)
- Nome do lugar a partir do GPS / da conexão: [BigDataCloud](https://www.bigdatacloud.com) (API gratuita do lado do cliente)
- Contorno do mapa-múndi: [Natural Earth](https://www.naturalearthdata.com) (domínio público), via pacote `world-atlas`
