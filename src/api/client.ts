export interface ApiSettings {
  baseUrl: string; // "" means Vite dev proxy in dev, or default DO/Dev URL in production
  knoxToken: string;
  username?: string;
}

export const API_ENV_PRESETS = [
  {
    id: 'dev',
    label: 'DO / Dev',
    url: 'https://hrms-dev.vsolv.net/api',
    hint: 'https://hrms-dev.vsolv.net/api/',
  },
  {
    id: 'sit',
    label: 'SIT',
    url: 'https://hrms-sit.vsolv.net/api',
    hint: 'https://hrms-sit.vsolv.net/api/',
  },
  {
    id: 'prod',
    label: 'Production',
    url: 'https://hrmsapi.vsolv.co.in',
    hint: 'https://hrmsapi.vsolv.co.in/',
  },
  {
    id: 'local',
    label: 'Localhost DO',
    url: 'http://127.0.0.1:8080',
    hint: 'http://127.0.0.1:8080',
  },
] as const;

const STORAGE_KEY = 'wisefin_report_hub_settings';
const DEV_PROXY_TARGET = 'https://hrms-dev.vsolv.net/api';

function getProductionFallbackUrl(): string {
  const envTarget = (import.meta.env.VITE_API_TARGET || '').trim().replace(/\/+$/, '');
  return envTarget || DEV_PROXY_TARGET;
}

export function normalizeBaseUrl(rawBaseUrl?: string): string {
  return (rawBaseUrl || '').trim().replace(/\/+$/, '');
}

export function resolveDisplayBaseUrl(rawBaseUrl?: string): string {
  const normalized = normalizeBaseUrl(rawBaseUrl);
  return normalized || getProductionFallbackUrl();
}

function resolveEffectiveBaseUrl(rawBaseUrl: string): string {
  const normalized = normalizeBaseUrl(rawBaseUrl);
  if (import.meta.env.DEV) {
    if (!normalized || normalized.toLowerCase() === DEV_PROXY_TARGET) {
      return '';
    }
    return normalized;
  }
  return normalized || getProductionFallbackUrl();
}

async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err: any) {
    const detail = err?.message || 'Network or CORS error';
    throw new Error(
      `Failed to reach ${url} (${detail}). Check the selected Environment URL in DO API Settings.`,
    );
  }
}

export function getApiSettings(): ApiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
        knoxToken: typeof parsed.knoxToken === 'string' ? parsed.knoxToken : '',
        username: typeof parsed.username === 'string' ? parsed.username : undefined,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    baseUrl: '',
    knoxToken: '',
  };
}

export function saveApiSettings(next: ApiSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export function clearAuthToken(): ApiSettings {
  const current = getApiSettings();
  const next: ApiSettings = { baseUrl: current.baseUrl, knoxToken: '', username: undefined };
  saveApiSettings(next);
  return next;
}

export function buildUrl(
  path: string,
  queryParams?: Record<string, string | number | boolean | undefined | null>,
): string {
  const settings = getApiSettings();
  const prefix = resolveEffectiveBaseUrl(settings.baseUrl);
  const urlPath = path.startsWith('/') ? path : `/${path}`;
  const full = `${prefix}${urlPath}`;

  if (!queryParams) return full;
  const sp = new URLSearchParams();
  Object.entries(queryParams).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      sp.set(k, String(v));
    }
  });
  const qs = sp.toString();
  return qs ? `${full}?${qs}` : full;
}

export async function loginToDoApi(
  username: string,
  password: string,
  baseUrlOverride?: string,
): Promise<{ token: string; name?: string; code?: string }> {
  const current = getApiSettings();
    const base = resolveEffectiveBaseUrl(baseUrlOverride !== undefined ? baseUrlOverride : current.baseUrl);
    const resp = await safeFetch(`${base}/usrserv/auth_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });

    const text = await resp.text();
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Login failed (HTTP ${resp.status}): Non-JSON response from ${base || 'local proxy'}/usrserv/auth_token`);
    }

  if(!resp.ok || !parsed?.token) {
      const errMsg = parsed?.description || parsed?.message || parsed?.detail || `Login failed (HTTP ${resp.status})`;
  throw new Error(errMsg);
}

const label = parsed.name ? `${parsed.name} (${parsed.code || username.trim()})` : username.trim();
saveApiSettings({
  baseUrl: baseUrlOverride !== undefined ? baseUrlOverride : current.baseUrl,
  knoxToken: parsed.token,
  username: label,
});

return { token: parsed.token, name: parsed.name, code: parsed.code };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    params?: Record<string, string | number | boolean | undefined | null>;
    body?: Record<string, unknown>;
  } = {},
): Promise<T> {
  const settings = getApiSettings();
  if (!settings.knoxToken.trim()) {
    throw new Error('Not authenticated. Please sign in to the Wisefin DO API or paste a valid Knox token.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Token ${settings.knoxToken.trim()}`,
  };

  const method = options.method || (options.body ? 'POST' : 'GET');
  const url = buildUrl(path, method === 'GET' || method === 'DELETE' ? options.params : undefined);
  const hasBody = method === 'POST' || method === 'PATCH' || method === 'PUT';

    const resp = await safeFetch(url, {
      method,
      headers,
      body: hasBody ? JSON.stringify(options.body || {}) : undefined,
    });

    const text = await resp.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`HTTP ${resp.status}: Non-JSON response received from ${url}`);
    }

  if(!resp.ok) {
      const msg = parsed?.message || parsed?.description || parsed?.detail || `HTTP ${resp.status}`;
  throw new Error(msg);
}
return parsed as T;
}

export async function downloadExcelBlob(
  path: string,
  payload: Record<string, unknown>,
  fallbackFilename: string,
): Promise<void> {
  const settings = getApiSettings();
  if (!settings.knoxToken.trim()) {
    throw new Error('Not authenticated. Please sign in to the Wisefin DO API before exporting Excel.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Token ${settings.knoxToken.trim()}`,
  };

  const isGetOnly = path.includes('sprint_story_report');
  const bodyPayload = { ...payload, format: 'excel' };
  let url = buildUrl(path);
  let fetchOpts: RequestInit = {
    method: 'POST',
    headers,
    body: JSON.stringify(bodyPayload),
  };

  if (isGetOnly) {
    const query: Record<string, string> = { action: 'download' };
    Object.entries(payload).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query[k] = String(v);
    });
    url = buildUrl(path, query);
    fetchOpts = { method: 'GET', headers };
  }

  const resp = await safeFetch(url, fetchOpts);
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Excel download failed (${resp.status}): ${errText.slice(0, 200)}`);
  }

  const blob = await resp.blob();
  const disp = resp.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function uploadMultipart<T>(path: string, formData: FormData): Promise<T> {
  const settings = getApiSettings();
  if (!settings.knoxToken.trim()) {
    throw new Error('Not authenticated. Please sign in to the Wisefin DO API before uploading files.');
  }
  const url = buildUrl(path);
    const resp = await safeFetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Token ${settings.knoxToken.trim()}`,
      },
      body: formData,
    });
    const text = await resp.text();
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`HTTP ${resp.status}: Non-JSON response received from ${url}`);
    }
  if(!resp.ok) {
      throw new Error(parsed?.message || parsed?.description || parsed?.detail || `Upload failed (${resp.status})`);
}
return parsed as T;
}

export async function downloadFileGet(
  path: string,
  params: Record<string, string | number | undefined | null> | undefined,
  fallbackFilename: string,
): Promise<void> {
  const settings = getApiSettings();
  if (!settings.knoxToken.trim()) {
    throw new Error('Not authenticated. Please sign in to the Wisefin DO API before downloading files.');
  }
  const url = buildUrl(path, params);
    const resp = await safeFetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Token ${settings.knoxToken.trim()}`,
      },
    });
    if(!resp.ok) {
      const errText = await resp.text();
  throw new Error(`File download failed (${resp.status}): ${errText.slice(0, 200)}`);
}
const blob = await resp.blob();
const disp = resp.headers.get('Content-Disposition') || '';
const match = disp.match(/filename="?([^"]+)"?/i);
const filename = match ? match[1] : fallbackFilename;

const objectUrl = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = objectUrl;
a.download = filename;
document.body.appendChild(a);
a.click();
a.remove();
URL.revokeObjectURL(objectUrl);
}

export async function guestApiRequest<T>(
  path: string,
  accessToken?: string,
  options: {
    method?: 'GET' | 'POST';
    params?: Record<string, string | number | boolean | undefined | null>;
    body?: Record<string, unknown>;
  } = {},
): Promise<T> {
  const method = options.method || (options.body ? 'POST' : 'GET');
  const tok = accessToken?.trim();
  const mergedParams =
    method === 'GET'
      ? { ...(options.params || {}), ...(tok ? { access_token: tok } : {}) }
      : tok
        ? { access_token: tok }
        : undefined;
  const url = buildUrl(path, mergedParams);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (tok && url.startsWith('/')) {
    headers['X-Sheet-Access-Token'] = tok;
  }

    const resp = await safeFetch(url, {
      method,
      headers,
      body: method === 'POST' ? JSON.stringify({ ...(options.body || {}), ...(tok ? { access_token: tok } : {}) }) : undefined,
    });

    const text = await resp.text();
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`HTTP ${resp.status}: Non-JSON response received from ${url}`);
    }
  if(!resp.ok) {
      throw new Error(parsed?.message || parsed?.description || parsed?.detail || `HTTP ${resp.status}`);
}
return parsed as T;
}

export async function guestDownloadFileGet(
  path: string,
  accessToken: string,
  params: Record<string, string | number | undefined | null> | undefined,
  fallbackFilename: string,
): Promise<void> {
  const tok = accessToken.trim();
  const url = buildUrl(path, { ...(params || {}), ...(tok ? { access_token: tok } : {}) });
    const resp = await safeFetch(url, {
      method: 'GET',
      headers: url.startsWith('/') && tok ? { 'X-Sheet-Access-Token': tok } : {},
    });
    if(!resp.ok) {
      const errText = await resp.text();
  throw new Error(`File download failed (${resp.status}): ${errText.slice(0, 200)}`);
}
const blob = await resp.blob();
const disp = resp.headers.get('Content-Disposition') || '';
const match = disp.match(/filename="?([^"]+)"?/i);
const filename = match ? match[1] : fallbackFilename;

const objectUrl = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = objectUrl;
a.download = filename;
document.body.appendChild(a);
a.click();
a.remove();
URL.revokeObjectURL(objectUrl);
}
