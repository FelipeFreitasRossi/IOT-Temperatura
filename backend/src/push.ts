import type { Banco } from './banco.js';

/**
 * Envia notificações push pelo serviço gratuito da Expo
 * (https://docs.expo.dev/push-notifications/sending-notifications/).
 * Os tokens ("ExponentPushToken[...]") são registrados pelo app depois do login.
 */
export function registrarToken(db: Banco, usuarioId: number, token: string) {
  db.prepare(
    `INSERT INTO push_tokens (token, usuario_id, criado_em) VALUES (?, ?, ?)
     ON CONFLICT(token) DO UPDATE SET usuario_id = excluded.usuario_id`,
  ).run(token, usuarioId, Date.now());
}

export function tokenValido(token: string) {
  return /^(ExponentPushToken|ExpoPushToken)\[.+\]$/.test(token);
}

export async function enviarPushParaTodos(db: Banco, titulo: string, corpo: string, dados: Record<string, unknown> = {}) {
  const tokens = (db.prepare('SELECT token FROM push_tokens').all() as Array<{ token: string }>).map((t) => t.token);
  if (tokens.length === 0) return { enviados: 0 };

  const mensagens = tokens.map((to) => ({
    to,
    title: titulo,
    body: corpo,
    data: dados,
    sound: 'default',
    priority: 'high',
    channelId: 'alertas',
  }));

  try {
    // A Expo aceita até 100 mensagens por requisição
    for (let i = 0; i < mensagens.length; i += 100) {
      const resp = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(mensagens.slice(i, i + 100)),
      });
      const resultado = (await resp.json().catch(() => ({}))) as {
        data?: Array<{ status: string; details?: { error?: string } }>;
      };
      // Remove tokens de aparelhos que desinstalaram o app
      resultado.data?.forEach((r, j) => {
        if (r.status === 'error' && r.details?.error === 'DeviceNotRegistered') {
          db.prepare('DELETE FROM push_tokens WHERE token = ?').run(mensagens[i + j].to);
        }
      });
    }
    return { enviados: tokens.length };
  } catch (e) {
    console.error('Falha ao enviar push:', (e as Error).message);
    return { enviados: 0, erro: (e as Error).message };
  }
}
