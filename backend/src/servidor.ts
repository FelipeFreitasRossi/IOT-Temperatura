import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';

import { conferirSenha, criarToken, DadosToken, emailValido, gerarHashSenha, verificarToken } from './auth.js';
import {
  Banco,
  buscarLeiturasBrutas,
  buscarPontos,
  contarLeituras,
  listarTopicos,
  Periodo,
  PERIODOS,
  resumoPeriodo,
} from './banco.js';
import { config } from './config.js';
import { gerarCsv } from './csv.js';
import { registrarToken, tokenValido } from './push.js';

type RequisicaoAutenticada = Request & { usuario?: DadosToken };

/**
 * API REST do backend.
 *   GET  /api/saude                     — está no ar? (sem login)
 *   POST /api/auth/registrar            — cria conta { nome, email, senha }
 *   POST /api/auth/entrar               — login { email, senha } → { token, usuario }
 *   GET  /api/eu                        — usuário logado
 *   GET  /api/comodos                   — cômodos com a última leitura
 *   GET  /api/leituras?topico=&periodo= — pontos para o gráfico (1h | 24h | 7d)
 *   GET  /api/exportar.csv?topico=&periodo=&token=  — planilha CSV
 *   POST /api/push/registrar            — salva o token de push do celular
 *   GET  /api/alertas                   — últimos alertas enviados
 */
export function criarServidor(db: Banco, opcoes: { mqttConectado?: () => boolean } = {}) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '50kb' }));

  // ---------- autenticação ----------
  const exigirLogin = (req: RequisicaoAutenticada, res: Response, next: NextFunction) => {
    const cabecalho = req.headers.authorization ?? '';
    const token = cabecalho.startsWith('Bearer ') ? cabecalho.slice(7) : String(req.query.token ?? '');
    const dados = token ? verificarToken(token, config.jwtSegredo) : null;
    if (!dados) {
      res.status(401).json({ erro: 'Faça login novamente.' });
      return;
    }
    req.usuario = dados;
    next();
  };

  const responderLogin = (res: Response, usuario: { id: number; nome: string; email: string }) => {
    res.json({ token: criarToken(usuario, config.jwtSegredo, config.jwtDias), usuario });
  };

  app.get('/api/saude', (_req, res) => {
    res.json({ ok: true, mqtt: opcoes.mqttConectado?.() ?? false, leituras: contarLeituras(db) });
  });

  app.post('/api/auth/registrar', (req, res) => {
    if (!config.permitirCadastro) {
      res.status(403).json({ erro: 'Cadastro de novas contas está desativado neste servidor.' });
      return;
    }
    const nome = String(req.body?.nome ?? '').trim();
    const email = String(req.body?.email ?? '')
      .trim()
      .toLowerCase();
    const senha = String(req.body?.senha ?? '');
    if (!nome || !emailValido(email)) {
      res.status(400).json({ erro: 'Informe nome e um e-mail válido.' });
      return;
    }
    if (senha.length < 6) {
      res.status(400).json({ erro: 'A senha precisa ter pelo menos 6 caracteres.' });
      return;
    }
    if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(email)) {
      res.status(409).json({ erro: 'Já existe uma conta com esse e-mail.' });
      return;
    }
    const r = db
      .prepare('INSERT INTO usuarios (nome, email, senha_hash, criado_em) VALUES (?, ?, ?, ?)')
      .run(nome, email, gerarHashSenha(senha), Date.now());
    responderLogin(res, { id: Number(r.lastInsertRowid), nome, email });
  });

  app.post('/api/auth/entrar', (req, res) => {
    const email = String(req.body?.email ?? '')
      .trim()
      .toLowerCase();
    const senha = String(req.body?.senha ?? '');
    const u = db.prepare('SELECT id, nome, email, senha_hash FROM usuarios WHERE email = ?').get(email) as
      { id: number; nome: string; email: string; senha_hash: string } | undefined;
    if (!u || !conferirSenha(senha, u.senha_hash)) {
      res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
      return;
    }
    responderLogin(res, { id: u.id, nome: u.nome, email: u.email });
  });

  app.get('/api/eu', exigirLogin, (req: RequisicaoAutenticada, res) => {
    const u = db.prepare('SELECT id, nome, email FROM usuarios WHERE id = ?').get(req.usuario!.sub);
    if (!u) {
      res.status(404).json({ erro: 'Usuário não encontrado.' });
      return;
    }
    res.json(u);
  });

  // ---------- dados ----------
  const lerPeriodo = (req: Request, res: Response): { topico: string; periodo: Periodo } | null => {
    const topico = String(req.query.topico ?? '');
    const periodo = String(req.query.periodo ?? '24h') as Periodo;
    if (!topico) {
      res.status(400).json({ erro: 'Informe o tópico.' });
      return null;
    }
    if (!(periodo in PERIODOS)) {
      res.status(400).json({ erro: 'Período inválido (use 1h, 24h ou 7d).' });
      return null;
    }
    return { topico, periodo };
  };

  app.get('/api/comodos', exigirLogin, (_req, res) => {
    res.json(listarTopicos(db));
  });

  app.get('/api/leituras', exigirLogin, (req, res) => {
    const p = lerPeriodo(req, res);
    if (!p) return;
    res.json({ pontos: buscarPontos(db, p.topico, p.periodo), resumo: resumoPeriodo(db, p.topico, p.periodo) });
  });

  app.get('/api/exportar.csv', exigirLogin, (req, res) => {
    const p = lerPeriodo(req, res);
    if (!p) return;
    const linhas = buscarLeiturasBrutas(db, p.topico, Date.now() - PERIODOS[p.periodo].janelaMs);
    const nome = p.topico.split('/').slice(-2, -1)[0] || 'leituras';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nome}-${p.periodo}.csv"`);
    res.send(gerarCsv(linhas));
  });

  app.get('/api/alertas', exigirLogin, (_req, res) => {
    res.json(db.prepare('SELECT topico, tipo, temperatura, em FROM alertas ORDER BY em DESC LIMIT 50').all());
  });

  // ---------- push ----------
  app.post('/api/push/registrar', exigirLogin, (req: RequisicaoAutenticada, res) => {
    const token = String(req.body?.token ?? '');
    if (!tokenValido(token)) {
      res.status(400).json({ erro: 'Token de push inválido.' });
      return;
    }
    registrarToken(db, req.usuario!.sub, token);
    res.json({ ok: true });
  });

  // ---------- erros ----------
  app.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ erro: 'Erro interno no servidor.' });
  });

  return app;
}
