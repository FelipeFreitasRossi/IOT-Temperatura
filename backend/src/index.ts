import { networkInterfaces } from 'node:os';

import { abrirBanco, apagarAntigas } from './banco.js';
import { iniciarColetor } from './coletor.js';
import { config } from './config.js';
import { criarServidor } from './servidor.js';

/**
 * Ponto de entrada do backend:
 *   1. abre o banco SQLite
 *   2. liga o coletor MQTT (salva leituras e manda alertas)
 *   3. sobe a API HTTP para o app
 */
const db = abrirBanco(config.arquivoBanco);
const coletor = iniciarColetor(db);
const app = criarServidor(db, { mqttConectado: coletor.conectado });

// Limpeza diária das leituras antigas
const limpar = () => {
  const n = apagarAntigas(db, config.retencaoDias);
  if (n > 0) console.log(`🧹 ${n} leituras com mais de ${config.retencaoDias} dias apagadas`);
};
limpar();
setInterval(limpar, 24 * 60 * 60 * 1000).unref();

const servidor = app.listen(config.porta, '0.0.0.0', () => {
  console.log(`\n✅ Backend no ar na porta ${config.porta}`);
  console.log('   Use um destes endereços no app (Ajustes → Servidor):');
  console.log(`   • http://localhost:${config.porta}  (navegador neste computador)`);
  for (const ip of ipsDaRede()) console.log(`   • http://${ip}:${config.porta}  (celular no mesmo Wi-Fi)`);
  console.log('');
});

function ipsDaRede() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address);
}

// Desliga com calma no Ctrl+C
const desligar = async () => {
  console.log('\nDesligando…');
  servidor.close();
  await coletor.parar();
  db.close();
  process.exit(0);
};
process.on('SIGINT', desligar);
process.on('SIGTERM', desligar);
