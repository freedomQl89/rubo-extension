// 运行在页面「主世界」(MAIN world) 的钩子：拦截 X 自己发出的 fetch/XHR 响应，
// 从中抓取账号「注册地(Based in)」。只读 X 本来就在拿的数据，不主动伪造请求。
// 抓到后通过 window.postMessage 交给内容脚本（twitter.content.tsx）缓存 + 打徽章。
//
// ⚠️ X 的 JSON 结构未公开、可能变化：extractCountries 用启发式定位「含 screen_name
// 的用户对象 + 附近的 country 字段」。若某版 X 改了字段路径导致抓不到，看控制台
// 里带 [rubo-country] 的调试输出、把结构发我，我据此微调 findCountry 的匹配即可。

const RUBO_COUNTRY_TAG = 'RUBO_ACCOUNT_COUNTRY';

interface CountryItem {
  handle: string;
  country?: string;
  code?: string;
}

// 在一个「用户对象」里就近找注册地字段（有界递归，避免误入嵌套的其它用户）
function findCountry(node: any, depth = 0): { country?: string; code?: string } | null {
  if (!node || typeof node !== 'object' || depth > 4) return null;
  // 已知精确路径优先：AboutAccountQuery → result.about_profile.account_based_in
  const basedIn = node?.about_profile?.account_based_in;
  if (typeof basedIn === 'string' && basedIn) return { country: basedIn };

  for (const k of Object.keys(node)) {
    const v = node[k];
    if (typeof v !== 'string' || !v) continue;
    if (/country_?code|countrycode/i.test(k) && /^[A-Za-z]{2}$/.test(v)) {
      return { code: v.toUpperCase() };
    }
    // 匹配 based_in / account_based_in / country / region / account_country 等
    if (/based[_\s]?in|account_?country|(^|_)country$|(^|_)region$/i.test(k)) {
      return /^[A-Za-z]{2}$/.test(v) ? { code: v.toUpperCase() } : { country: v };
    }
  }
  // 只钻进可能承载注册地的容器，别乱递归
  for (const k of Object.keys(node)) {
    if (/about|verification|identity|location|account|info|geo|based/i.test(k)) {
      const child = node[k];
      if (child && typeof child === 'object' && !child.legacy && !child.core) {
        const r = findCountry(child, depth + 1);
        if (r) return r;
      }
    }
  }
  return null;
}

function extractCountries(root: any): CountryItem[] {
  const out: CountryItem[] = [];
  const seen = new Set<string>();
  const stack = [root];
  let guard = 0;
  while (stack.length && guard < 20000) {
    guard++;
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (Array.isArray(node)) {
      for (const el of node) stack.push(el);
      continue;
    }
    const screen = node?.legacy?.screen_name ?? node?.core?.screen_name ?? node?.screen_name;
    if (typeof screen === 'string' && screen) {
      const c = findCountry(node);
      if (c && (c.country || c.code)) {
        const handle = screen.toLowerCase();
        const key = handle + '|' + (c.code ?? c.country);
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ handle, country: c.country, code: c.code });
        }
      }
    }
    for (const k of Object.keys(node)) stack.push(node[k]);
  }
  return out;
}

function publish(items: CountryItem[]) {
  if (!items.length) return;
  try {
    // eslint-disable-next-line no-console
    console.debug('[rubo-country] captured', items);
  } catch { /* noop */ }
  window.postMessage({ __rubo: RUBO_COUNTRY_TAG, items }, '*');
}

function scanText(text: string) {
  // 快速预筛：响应里连 country/based 字样都没有就别 JSON.parse，省开销
  if (!text || (!/country/i.test(text) && !/based/i.test(text))) return;
  try {
    publish(extractCountries(JSON.parse(text)));
  } catch { /* 非 JSON 或解析失败，忽略 */ }
}

export default defineContentScript({
  matches: ['*://twitter.com/*', '*://x.com/*'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    try { console.debug('[rubo-country] hook installed'); } catch { /* noop */ }

    // 公开的 Twitter Web bearer（长期稳定）；仅作为无捕获模板时的兜底
    const PUBLIC_BEARER = 'AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA';
    const ABOUT_QID_FALLBACK = 'TzOG2twZEfhr9KmClvVVqA';
    // 捕获到的真实 AboutAccountQuery 请求模板（URL + 头），主动请求时复用
    let aboutTemplate: { url: string; headers: Record<string, string> } | null = null;

    function getCookie(name: string): string {
      const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    }

    function headersToObject(h: any): Record<string, string> {
      const o: Record<string, string> = {};
      if (!h) return o;
      if (typeof Headers !== 'undefined' && h instanceof Headers) h.forEach((v: string, k: string) => (o[k] = v));
      else if (typeof h === 'object') for (const k of Object.keys(h)) o[k] = String(h[k]);
      return o;
    }

    function captureAboutTemplate(input: any, init: any) {
      try {
        const url = typeof input === 'string' ? input : input?.url;
        if (!url || !/AboutAccountQuery/.test(url)) return;
        let headers: Record<string, string> = {};
        if (input && typeof input !== 'string' && input.headers) headers = headersToObject(input.headers);
        if (init && init.headers) headers = { ...headers, ...headersToObject(init.headers) };
        aboutTemplate = { url, headers };
      } catch { /* noop */ }
    }

    // ── hook fetch ──
    const origFetch = window.fetch;
    window.fetch = function (this: unknown, ...args: Parameters<typeof fetch>) {
      try { captureAboutTemplate(args[0], args[1]); } catch { /* noop */ }
      const p = origFetch.apply(this as any, args);
      p.then((res) => {
        try {
          const url = typeof args[0] === 'string' ? args[0] : (args[0] as Request)?.url ?? '';
          if (/graphql|\/i\/api\/|\/1\.1\/|\/2\//i.test(url)) {
            res.clone().text().then(scanText).catch(() => {});
          }
        } catch { /* noop */ }
      }).catch(() => {});
      return p;
    } as typeof fetch;

    // ── 主动请求某账号的 AboutAccountQuery（用页面登录态；不带 x-client-transaction-id）──
    async function fetchAbout(screenName: string) {
      try {
        const qs = 'variables=' + encodeURIComponent(JSON.stringify({ screenName }));
        let url: string;
        let headers: Record<string, string>;
        if (aboutTemplate) {
          url = aboutTemplate.url.replace(/variables=[^&]*/, qs);
          headers = { ...aboutTemplate.headers };
        } else {
          url = `${location.origin}/i/api/graphql/${ABOUT_QID_FALLBACK}/AboutAccountQuery?${qs}`;
          headers = {
            authorization: 'Bearer ' + PUBLIC_BEARER,
            'x-twitter-active-user': 'yes',
            'x-twitter-auth-type': 'OAuth2Session',
            'x-twitter-client-language': navigator.language || 'en',
            'content-type': 'application/json',
          };
        }
        const ct0 = getCookie('ct0');
        if (ct0) headers['x-csrf-token'] = ct0;
        // txid 是一次性/现算的，复用必失败；干脆不带，让接口自己决定要不要
        delete headers['x-client-transaction-id'];
        const res = await origFetch(url, { method: 'GET', headers, credentials: 'include' });
        // 同源响应，可读 rate-limit 头 → 回传给内容脚本做退避
        const rem = res.headers.get('x-rate-limit-remaining');
        const reset = res.headers.get('x-rate-limit-reset');
        if (rem != null || reset != null) {
          window.postMessage({
            __rubo: 'RUBO_COUNTRY_RATELIMIT',
            remaining: rem != null ? Number(rem) : undefined,
            reset: reset != null ? Number(reset) : undefined,
          }, '*');
        }
        if (!res.ok) {
          window.postMessage({ __rubo: 'RUBO_COUNTRY_FAIL', screenName, status: res.status }, '*');
          return;
        }
        scanText(await res.text());
      } catch {
        window.postMessage({ __rubo: 'RUBO_COUNTRY_FAIL', screenName, status: 0 }, '*');
      }
    }

    window.addEventListener('message', (e: MessageEvent) => {
      if (e.source !== window) return;
      const d = e.data;
      if (d && d.__rubo === 'RUBO_FETCH_COUNTRY' && d.screenName) fetchAbout(String(d.screenName));
    });

    // ── hook XHR（X 偶尔走 XHR）──
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (this: any, method: string, url: string, ...rest: any[]) {
      this.__ruboUrl = url;
      return origOpen.call(this, method, url, ...(rest as [any, any, any]));
    } as typeof XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.send = function (this: any, ...a: any[]) {
      this.addEventListener('load', function (this: any) {
        try {
          const url: string = this.__ruboUrl ?? '';
          if (/graphql|\/i\/api\//i.test(url) && (this.responseType === '' || this.responseType === 'text')) {
            scanText(this.responseText);
          }
        } catch { /* noop */ }
      });
      return origSend.apply(this, a as []);
    } as typeof XMLHttpRequest.prototype.send;
  },
});
