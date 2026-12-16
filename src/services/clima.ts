/**
 * Clima do mundo todo, sem chave de API:
 *   - Open-Meteo (https://open-meteo.com): tempo atual, previsão por hora e por dia
 *   - Open-Meteo Geocoding: busca de cidades pelo nome, em português
 *   - BigDataCloud (client-side, grátis): nome da cidade a partir das coordenadas,
 *     ou estimado pelo endereço de internet (IP) se o GPS não for permitido
 */

export interface Local {
  id: string;
  nome: string;
  regiao?: string;
  pais?: string;
  codigoPais?: string;
  latitude: number;
  longitude: number;
}

export interface ClimaAtual {
  temperatura: number;
  sensacao: number;
  umidade: number;
  codigo: number;
  dia: boolean;
  vento: number; // km/h
  precipitacao: number; // mm
  /** Deslocamento do fuso horário da cidade em relação ao UTC (segundos). */
  utcOffset: number;
}

export interface PrevisaoHora {
  hora: string; // "14:00"
  temperatura: number;
  codigo: number;
  chanceChuva: number;
  dia: boolean;
}

export interface PrevisaoDia {
  data: string; // "2026-12-15"
  max: number;
  min: number;
  codigo: number;
  chanceChuva: number;
}

export interface ClimaCompleto {
  atual: ClimaAtual;
  horas: PrevisaoHora[];
  dias: PrevisaoDia[];
  atualizadoEm: number;
}

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const VARIAVEIS_ATUAIS =
  'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,precipitation';

async function pegarJson<T>(url: string): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(url);
  } catch {
    throw new Error('Sem conexão com o serviço de clima.');
  }
  if (!resp.ok) throw new Error(`Serviço de clima respondeu ${resp.status}`);
  return (await resp.json()) as T;
}

function lerAtual(c: any, utcOffset: number): ClimaAtual {
  return {
    temperatura: Number(c.temperature_2m),
    sensacao: Number(c.apparent_temperature),
    umidade: Number(c.relative_humidity_2m),
    codigo: Number(c.weather_code),
    dia: c.is_day === 1,
    vento: Number(c.wind_speed_10m),
    precipitacao: Number(c.precipitation ?? 0),
    utcOffset,
  };
}

/** Converte a resposta completa do Open-Meteo (exportada para os testes). */
export function interpretarPrevisao(r: any, agora = Date.now()): ClimaCompleto {
  const utcOffset = Number(r.utc_offset_seconds ?? 0);
  const atual = lerAtual(r.current, utcOffset);

  // Próximas 24 horas a partir da hora atual da cidade
  const horaAtual = String(r.current.time).slice(0, 13); // "2026-12-15T14"
  const tempos: string[] = r.hourly.time;
  let inicio = tempos.findIndex((t) => t.slice(0, 13) >= horaAtual);
  if (inicio < 0) inicio = 0;
  const horas: PrevisaoHora[] = tempos.slice(inicio, inicio + 24).map((t, i) => {
    const h = Number(t.slice(11, 13));
    return {
      hora: t.slice(11, 16),
      temperatura: Number(r.hourly.temperature_2m[inicio + i]),
      codigo: Number(r.hourly.weather_code[inicio + i]),
      chanceChuva: Number(r.hourly.precipitation_probability?.[inicio + i] ?? 0),
      dia: h >= 6 && h < 18,
    };
  });

  const dias: PrevisaoDia[] = (r.daily.time as string[]).map((d, i) => ({
    data: d,
    max: Number(r.daily.temperature_2m_max[i]),
    min: Number(r.daily.temperature_2m_min[i]),
    codigo: Number(r.daily.weather_code[i]),
    chanceChuva: Number(r.daily.precipitation_probability_max?.[i] ?? 0),
  }));

  return { atual, horas, dias, atualizadoEm: agora };
}

/** Tempo atual + 24 horas + 7 dias de um lugar. */
export async function buscarClima(latitude: number, longitude: number): Promise<ClimaCompleto> {
  const url =
    `${FORECAST}?latitude=${latitude.toFixed(4)}&longitude=${longitude.toFixed(4)}` +
    `&current=${VARIAVEIS_ATUAIS}` +
    '&hourly=temperature_2m,weather_code,precipitation_probability' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=7';
  return interpretarPrevisao(await pegarJson(url));
}

/** Tempo atual de vários lugares numa só requisição (o Open-Meteo aceita listas de coordenadas). */
export async function buscarClimaDeVarios(locais: Pick<Local, 'latitude' | 'longitude'>[]): Promise<ClimaAtual[]> {
  if (locais.length === 0) return [];
  const lats = locais.map((l) => l.latitude.toFixed(3)).join(',');
  const lons = locais.map((l) => l.longitude.toFixed(3)).join(',');
  const r = await pegarJson<any>(`${FORECAST}?latitude=${lats}&longitude=${lons}&current=${VARIAVEIS_ATUAIS}&timezone=auto`);
  const lista = Array.isArray(r) ? r : [r];
  return lista.map((x) => lerAtual(x.current, Number(x.utc_offset_seconds ?? 0)));
}

/** Busca cidades pelo nome, em qualquer lugar do mundo (resultados em português). */
export async function buscarCidades(nome: string): Promise<Local[]> {
  const termo = nome.trim();
  if (termo.length < 2) return [];
  const r = await pegarJson<any>(`${GEOCODING}?name=${encodeURIComponent(termo)}&count=8&language=pt&format=json`);
  return interpretarCidades(r);
}

export function interpretarCidades(r: any): Local[] {
  return ((r?.results ?? []) as any[]).map((c) => ({
    id: `geo-${c.id}`,
    nome: c.name,
    regiao: c.admin1,
    pais: c.country,
    codigoPais: c.country_code,
    latitude: Number(c.latitude),
    longitude: Number(c.longitude),
  }));
}

/**
 * Descobre o nome do lugar. Com coordenadas (GPS) usa a posição exata;
 * sem coordenadas, estima pela conexão de internet (IP).
 */
export async function identificarLocal(coordenadas?: { latitude: number; longitude: number }): Promise<Local> {
  const params = coordenadas
    ? `latitude=${coordenadas.latitude}&longitude=${coordenadas.longitude}&localityLanguage=pt`
    : 'localityLanguage=pt';
  const r = await pegarJson<any>(`${REVERSE}?${params}`);
  return interpretarLocalReverso(r, coordenadas);
}

export function interpretarLocalReverso(r: any, coordenadas?: { latitude: number; longitude: number }): Local {
  const nome = r.city || r.locality || r.principalSubdivision || 'Minha localização';
  return {
    id: 'aqui',
    nome,
    regiao: r.principalSubdivision || undefined,
    pais: r.countryName || undefined,
    codigoPais: r.countryCode || undefined,
    latitude: coordenadas?.latitude ?? Number(r.latitude),
    longitude: coordenadas?.longitude ?? Number(r.longitude),
  };
}

/** "BR" → "🇧🇷" */
export function bandeira(codigoPais?: string) {
  if (!codigoPais || codigoPais.length !== 2) return '🌍';
  return String.fromCodePoint(...[...codigoPais.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
