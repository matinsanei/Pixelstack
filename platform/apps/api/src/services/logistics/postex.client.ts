// platform/apps/api/src/services/logistics/postex.client.ts
// Enterprise Postex Shipping Quotes client — mirrors postex_advanced 1.1.2 behaviour.
// Endpoint: POST https://api.postex.ir/api/v1/shipping/quotes (x-api-key)

import { logger } from '../../utils/logger.js';
import { redisClient } from '../../config/redis-sentinel.js';
import { getSecret } from '../secret-store.service.js';
import { RequestContextStore } from '../../core/request-context.js';

// Phase-1 multi-tenancy: shipping config (couriers, margins, COD) is
// per-shop, so identical route quotes differ per shop. Shop-prefix the key.
function shopPrefix(): string {
  try {
    return RequestContextStore.get()?.shopId || 'default';
  } catch {
    return 'default';
  }
}

import { logisticsConfig } from '../../config/shop-settings.js';

function apiBase(): string {
  return logisticsConfig().postexBase || process.env.POSTEX_API_BASE || 'https://api.postex.ir/api/v1';
}
const QUOTES_PATH = '/shipping/quotes';

export interface PostexQuoteRequest {
  from_city_code: number;
  to_city_code: number;
  total_weight: number; // grams
  total_value: number; // IRR
  height?: number; // cm
  width?: number;
  length?: number;
  box_type_id?: number;
  is_fragile?: boolean;
  is_liquid?: boolean;
  payment_type?: string; // SENDER | RECEIVER
  collect_type?: string; // PICKUP | DROP_OFF (WP uses collect_type)
  coupon_code?: string;
}

export interface PostexServicePrice {
  courierCode: string;
  courierLogo?: string;
  serviceName: string;
  serviceType: string;
  slaDays: string;
  initPrice: number;
  totalPrice: number;
}
export interface PostexQuoteResult {
  shipping_prices: Array<{ custom_parcel_id: string; service_price: PostexServicePrice[]; value_added_service_price?: any[] }>;
  pickup_price: number;
  cached?: boolean;
  raw?: any;
}

// circuit breaker 5 failures -> 60s open
let failures = 0; let openUntil = 0; const TH = 5; const OPEN_MS = 60_000;
function isOpen(): boolean { if (openUntil && Date.now() < openUntil) return true; if (openUntil && Date.now() >= openUntil) { openUntil=0; failures=0; } return false; }
function ok(){ failures=0; openUntil=0; }
function fail(){ failures+=1; if (failures>=TH){ openUntil=Date.now()+OPEN_MS; logger.warn(`[Postex] Circuit OPEN ${OPEN_MS/1000}s after ${failures} failures`);} }

function cacheKey(req: PostexQuoteRequest): string {
  const bt = req.box_type_id ?? 0;
  const pt = req.payment_type ?? 'SENDER';
  const ct = req.collect_type ?? 'PICKUP';
  return `postex:quote:${shopPrefix()}:${req.from_city_code}:${req.to_city_code}:${req.total_weight}:${req.total_value}:${req.height||0}x${req.width||0}x${req.length||0}:${bt}:${pt}:${ct}`;
}
async function getCached(k:string): Promise<PostexQuoteResult|null>{ try{ const r=await redisClient.get(k); if(!r) return null; return JSON.parse(r);}catch{ return null; } }
async function setCached(k:string,v:PostexQuoteResult,ttl=600){ try{ await redisClient.set(k, JSON.stringify(v), 'EX', ttl);}catch{} }

export function normalizeWeightGramsPostex(w:number): number { const n=Math.round(Number(w)||0); return Math.max(10, n); }

export async function fetchPostexQuote(req: PostexQuoteRequest, opts:{ timeoutMs?: number; useCache?: boolean }={}): Promise<PostexQuoteResult|null>{
  const timeoutMs=Math.min(20000, Math.max(1000, opts.timeoutMs??5000));
  if (isOpen()){ logger.warn('[Postex] Circuit OPEN — skip'); return null; }
  const key=cacheKey(req);
  if (opts.useCache!==false){ const hit=await getCached(key); if(hit){ logger.info(`[Postex] cache HIT ${key}`); return {...hit,cached:true}; } }
  const apiKey=getSecret('POSTEX_API_KEY');
  if (!apiKey){ logger.warn('[Postex] POSTEX_API_KEY not set — skip'); return null; }
  const body = {
    from_city_code: req.from_city_code,
    coupon_code: req.coupon_code ?? '',
    collection_type: req.collect_type ?? 'PICKUP',
    courier: { courier_code: '', service_type: '' },
    parcels: [{
      custom_parcel_id: '',
      to_city_code: req.to_city_code,
      payment_type: req.payment_type ?? 'SENDER',
      parcel_properties: {
        height: Number(req.height||0),
        width: Number(req.width||0),
        length: Number(req.length||0),
        box_type_id: Number(req.box_type_id||0),
        is_fragile: Boolean(req.is_fragile),
        is_liquid: Boolean(req.is_liquid),
        total_weight: normalizeWeightGramsPostex(req.total_weight),
        total_value: Math.round(Number(req.total_value||0)),
        total_value_currency: 'IRR',
      },
    }],
    value_added_service: {
      handling_fee: 0,
      request_label: false,
      request_packaging: false,
      request_sms_notification: false,
      optional_insurance: false,
      request_email_notification: false,
      print_logo: false,
    },
    channel: 'wp-plugin',
    appName: 'version-1.1.2-enterprise',
  };
  const ctrl=new AbortController(); const t=setTimeout(()=>ctrl.abort(), timeoutMs);
  try{
    logger.info('[Postex] POST quotes', { from: req.from_city_code, to: req.to_city_code, weight: req.total_weight, value: req.total_value });
    const res=await fetch(`${apiBase()}${QUOTES_PATH}`, { method:'POST', headers:{ 'x-api-key': apiKey, 'Accept':'application/json','Content-Type':'application/json' }, body:JSON.stringify(body), signal: ctrl.signal });
    if(!res.ok){ const txt=await res.text().catch(()=> ''); logger.error(`[Postex] HTTP ${res.status} ${txt.slice(0,500)}`); fail(); return null; }
    const json:any=await res.json().catch(()=>null);
    if(!json){ logger.error('[Postex] invalid JSON'); fail(); return null; }
    if(json.IsSuccess===false || json.isSuccess===false){ logger.error('[Postex] API IsSuccess false', { msg: json.Message||json.message }); fail(); return null; }
    // WP expects shipping_prices array
    const sp = json.shipping_prices || json.data?.shipping_prices || json.result?.shipping_prices;
    if(!Array.isArray(sp) || sp.length===0){ logger.warn('[Postex] no shipping_prices', { body: JSON.stringify(json).slice(0,600)}); fail(); return null; }
    const pickup = Number(json.pickup_price ?? json.data?.pickup_price ?? 0);
    const result: PostexQuoteResult={ shipping_prices: sp, pickup_price: pickup, raw: json };
    ok(); await setCached(key,result); return result;
  }catch(e:any){ const msg=e?.name==='AbortError'?'timeout':(e?.message||String(e)); logger.error(`[Postex] fetch failed: ${msg}`); fail(); return null; } finally{ clearTimeout(t); }
}

export function getPostexCircuitStatus(){ return { open: isOpen(), failures, openUntil }; }
export async function validatePostexKey(key?: string): Promise<boolean>{
  const k = key || getSecret('POSTEX_API_KEY');
  if(!k) return false;
  try{ const r=await fetch(`${apiBase()}/user/whoami`, { headers:{ 'x-api-key': k, 'Accept':'application/json' }}); if(!r.ok) return false; const j:any=await r.json().catch(()=>null); if(j?.IsSuccess===false) return false; return true; }catch{ return false; }
}
