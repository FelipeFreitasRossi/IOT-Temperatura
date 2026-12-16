import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { ClimaDetalhe } from '../components/clima/ClimaDetalhe';
import { LegendaTemperatura, MapaMundi, PontoMapa } from '../components/clima/MapaMundi';
import { ScreenScaffold } from '../components/efeitos/ScreenScaffold';
import { Card } from '../components/ui/Card';
import { useClima } from '../context/ClimaContext';
import { CIDADES_MUNDO } from '../data/cidadesMundo';
import { bandeira, buscarCidades, Local } from '../services/clima';
import { cores, raio } from '../theme';
import { corDaTemperatura, descreverTempo, horaLocal } from '../utils/tempo';

/**
 * Aba Mundo: clima real do mundo todo.
 * - onde você está (GPS ou estimado pela internet)
 * - mapa-múndi com a temperatura agora em dezenas de cidades
 * - busca de qualquer cidade e favoritas
 */
export function MundoScreen() {
  const clima = useClima();
  const { local, climaAqui, climaMundo, favoritas, atualizarMundo } = clima;

  const [selecionado, setSelecionado] = useState<Local | null>(null);
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<Local[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [erroBusca, setErroBusca] = useState<string | null>(null);

  // Carrega as temperaturas do mapa ao abrir a aba (e quando as favoritas mudam)
  useEffect(() => {
    atualizarMundo();
  }, [atualizarMundo]);

  // Busca com atraso de 400 ms (espera a pessoa parar de digitar)
  useEffect(() => {
    if (busca.trim().length < 2) return;
    const id = setTimeout(async () => {
      setBuscando(true);
      try {
        setResultados(await buscarCidades(busca));
        setErroBusca(null);
      } catch (e) {
        setErroBusca((e as Error).message);
      } finally {
        setBuscando(false);
      }
    }, 400);
    return () => clearTimeout(id);
  }, [busca]);

  const pontos: PontoMapa[] = useMemo(() => {
    const todos = [...CIDADES_MUNDO, ...favoritas.filter((f) => !CIDADES_MUNDO.some((c) => c.id === f.id))];
    return todos.map((c) => ({ ...c, temperatura: climaMundo[c.id]?.temperatura }));
  }, [favoritas, climaMundo]);

  const ranking = useMemo(() => {
    const comTemp = pontos.filter((p) => p.temperatura !== undefined) as Required<PontoMapa>[];
    const ordenado = [...comTemp].sort((a, b) => b.temperatura - a.temperatura);
    return { quentes: ordenado.slice(0, 3), frias: ordenado.slice(-3).reverse() };
  }, [pontos]);

  const escolher = (l: Local) => {
    setSelecionado(l);
    setBusca('');
    setResultados([]);
  };

  return (
    <ScreenScaffold
      subtitulo={local ? `📍 ${local.nome}${local.pais ? `, ${local.pais}` : ''}` : 'Clima em tempo real'}
      titulo="Mundo"
      corFundo={climaAqui ? corDaTemperatura(climaAqui.atual.temperatura) : cores.umidade}
    >
      {/* Busca */}
      <View>
        <View style={styles.busca}>
          <MaterialCommunityIcons name="magnify" size={20} color={cores.textoSuave} />
          <TextInput
            style={styles.buscaInput}
            placeholder="Buscar qualquer cidade do mundo…"
            placeholderTextColor={cores.textoFraco}
            value={busca}
            onChangeText={(t) => {
              setBusca(t);
              if (t.trim().length < 2) setResultados([]);
            }}
            autoCorrect={false}
            returnKeyType="search"
          />
          {buscando ? <ActivityIndicator size="small" color={cores.textoSuave} /> : null}
          {busca ? (
            <Pressable
              onPress={() => {
                setBusca('');
                setResultados([]);
              }}
              hitSlop={8}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={cores.textoFraco} />
            </Pressable>
          ) : null}
        </View>
        {erroBusca && busca ? <Text style={styles.erro}>{erroBusca}</Text> : null}
        {resultados.length > 0 && busca.trim().length >= 2 ? (
          <View style={styles.resultados}>
            {resultados.map((r) => (
              <Pressable key={r.id} style={styles.resultado} onPress={() => escolher(r)}>
                <Text style={styles.resultadoBandeira}>{bandeira(r.codigoPais)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultadoNome}>{r.nome}</Text>
                  <Text style={styles.resultadoSub}>{[r.regiao, r.pais].filter(Boolean).join(', ')}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={18} color={cores.textoFraco} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {/* Cidade escolhida (busca, mapa ou favorita) */}
      {selecionado ? <ClimaDetalhe key={selecionado.id} local={selecionado} onFechar={() => setSelecionado(null)} /> : null}

      {/* Onde você está */}
      <LocalAtualCard onAbrir={() => local && setSelecionado(local)} />

      {/* Mapa */}
      <Card
        titulo="Temperatura agora no mundo"
        direita={
          <Pressable onPress={atualizarMundo} hitSlop={10} accessibilityLabel="Atualizar mapa">
            {clima.carregandoMundo ? (
              <ActivityIndicator size="small" color={cores.textoSuave} />
            ) : (
              <MaterialCommunityIcons name="refresh" size={18} color={cores.textoSuave} />
            )}
          </Pressable>
        }
      >
        <View style={styles.mapaMoldura}>
          <MapaMundi
            pontos={pontos}
            meuLocal={local}
            selecionado={selecionado?.id}
            onSelecionar={(id) => {
              const c = pontos.find((p) => p.id === id);
              if (c) setSelecionado(c);
            }}
          />
        </View>
        <LegendaTemperatura />
        <Text style={styles.ajuda}>Toque num ponto para ver a previsão. O ponto roxo é você.</Text>

        {ranking.quentes.length > 0 && (
          <View style={styles.ranking}>
            <Ranking titulo="🔥 Mais quentes" itens={ranking.quentes} onEscolher={escolher} />
            <Ranking titulo="❄️ Mais frias" itens={ranking.frias} onEscolher={escolher} />
          </View>
        )}
      </Card>

      {/* Favoritas */}
      <Card titulo={`Favoritas (${favoritas.length})`}>
        {favoritas.length === 0 ? (
          <Text style={styles.ajuda}>Busque uma cidade e toque na ⭐ para acompanhar aqui.</Text>
        ) : (
          favoritas.map((f) => {
            const c = climaMundo[f.id];
            const tempo = c ? descreverTempo(c.codigo, c.dia) : null;
            return (
              <Pressable key={f.id} style={styles.favorita} onPress={() => setSelecionado(f)}>
                <Text style={styles.resultadoBandeira}>{bandeira(f.codigoPais)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.resultadoNome}>{f.nome}</Text>
                  <Text style={styles.resultadoSub}>{c ? `${horaLocal(c.utcOffset)} · ${tempo!.texto}` : f.pais}</Text>
                </View>
                {tempo ? <MaterialCommunityIcons name={tempo.icone} size={22} color={cores.texto} /> : null}
                <Text style={[styles.favoritaTemp, { color: c ? corDaTemperatura(c.temperatura) : cores.textoFraco }]}>
                  {c ? `${Math.round(c.temperatura)}°` : '--'}
                </Text>
              </Pressable>
            );
          })
        )}
      </Card>

      <Text style={styles.fonte}>Dados: Open-Meteo (clima) e BigDataCloud (localização). Gratuitos, sem chave.</Text>
    </ScreenScaffold>
  );
}

/** Cartão com a cidade onde o usuário está e o tempo agora. */
export function LocalAtualCard({ onAbrir }: { onAbrir?: () => void }) {
  const { local, origem, climaAqui, localizando, localizar, erro } = useClima();
  const tempo = climaAqui ? descreverTempo(climaAqui.atual.codigo, climaAqui.atual.dia) : null;
  const cor = climaAqui ? corDaTemperatura(climaAqui.atual.temperatura) : cores.textoSuave;

  return (
    <Card titulo="Onde você está">
      {!local ? (
        <View>
          <Text style={styles.textoLocal}>Descubra o clima real da sua cidade e compare com a sua casa.</Text>
          <Pressable style={styles.botaoLocal} onPress={localizar} disabled={localizando}>
            {localizando ? (
              <ActivityIndicator size="small" color="#0b0f14" />
            ) : (
              <MaterialCommunityIcons name="crosshairs-gps" size={18} color="#0b0f14" />
            )}
            <Text style={styles.botaoLocalTexto}>Usar minha localização</Text>
          </Pressable>
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        </View>
      ) : (
        <Pressable onPress={onAbrir} style={styles.localLinha}>
          {tempo ? (
            <MaterialCommunityIcons name={tempo.icone} size={42} color={cor} />
          ) : (
            <ActivityIndicator color={cores.textoSuave} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.localNome}>
              {bandeira(local.codigoPais)} {local.nome}
            </Text>
            <Text style={styles.resultadoSub}>
              {tempo ? `${tempo.texto} · sensação ${Math.round(climaAqui!.atual.sensacao)}°` : 'Carregando clima…'}
            </Text>
            <Text style={styles.origem}>
              {origem === 'gps' ? '📡 pelo GPS' : origem === 'internet' ? '🌐 estimado pela internet' : '✋ escolhido por você'}
            </Text>
          </View>
          <Text style={[styles.localTemp, { color: cor }]}>{climaAqui ? `${Math.round(climaAqui.atual.temperatura)}°` : ''}</Text>
        </Pressable>
      )}
      {local ? (
        <Pressable onPress={localizar} style={styles.relocalizar} disabled={localizando}>
          <MaterialCommunityIcons name="crosshairs-gps" size={14} color={cores.destaque} />
          <Text style={styles.relocalizarTexto}>{localizando ? 'Localizando…' : 'Atualizar localização'}</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

function Ranking({
  titulo,
  itens,
  onEscolher,
}: {
  titulo: string;
  itens: Required<PontoMapa>[];
  onEscolher: (l: Local) => void;
}) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.rankingTitulo}>{titulo}</Text>
      {itens.map((p) => (
        <Pressable key={p.id} style={styles.rankingItem} onPress={() => onEscolher(p)}>
          <Text style={styles.rankingNome} numberOfLines={1}>
            {p.nome}
          </Text>
          <Text style={[styles.rankingTemp, { color: corDaTemperatura(p.temperatura) }]}>{Math.round(p.temperatura)}°</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  busca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: cores.card,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.pilula,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  buscaInput: { flex: 1, color: cores.texto, fontSize: 15, paddingVertical: 10, outlineWidth: 0 },
  resultados: {
    marginTop: 8,
    backgroundColor: cores.cardSolido,
    borderColor: cores.borda,
    borderWidth: 1,
    borderRadius: raio.card,
    overflow: 'hidden',
  },
  resultado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  resultadoBandeira: { fontSize: 22 },
  resultadoNome: { color: cores.texto, fontSize: 15, fontWeight: '700' },
  resultadoSub: { color: cores.textoSuave, fontSize: 12, marginTop: 1 },
  erro: { color: cores.alerta, fontSize: 12, marginTop: 6 },
  mapaMoldura: { borderRadius: raio.pequeno, overflow: 'hidden' },
  ajuda: { color: cores.textoSuave, fontSize: 12, marginTop: 8 },
  ranking: { flexDirection: 'row', gap: 16, marginTop: 14 },
  rankingTitulo: { color: cores.textoSuave, fontSize: 12, fontWeight: '800', marginBottom: 6 },
  rankingItem: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rankingNome: { color: cores.texto, fontSize: 13, flex: 1 },
  rankingTemp: { fontSize: 13, fontWeight: '800' },
  favorita: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  favoritaTemp: { fontSize: 22, fontWeight: '800', minWidth: 44, textAlign: 'right' },
  textoLocal: { color: cores.texto, fontSize: 14, lineHeight: 20, opacity: 0.9 },
  botaoLocal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: cores.destaque,
    borderRadius: raio.pequeno + 4,
    paddingVertical: 13,
    marginTop: 12,
  },
  botaoLocalTexto: { color: '#0b0f14', fontSize: 15, fontWeight: '800' },
  localLinha: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  localNome: { color: cores.texto, fontSize: 17, fontWeight: '800' },
  localTemp: { fontSize: 38, fontWeight: '800' },
  origem: { color: cores.textoFraco, fontSize: 11, marginTop: 3 },
  relocalizar: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  relocalizarTexto: { color: cores.destaque, fontSize: 12, fontWeight: '700' },
  fonte: { color: cores.textoFraco, fontSize: 11, textAlign: 'center' },
});
