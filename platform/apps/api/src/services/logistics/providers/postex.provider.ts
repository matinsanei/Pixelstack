// platform/apps/api/src/services/logistics/providers/postex.provider.ts
import type { IShippingProvider, CartInfo, AddressInfo, GatewayValidationResult, ShippingCostResult } from '../types.js';
import { getLogisticsSettings } from '../settings.util.js';
import { fetchPostexQuote } from '../postex.client.js';
import { normalizePostexCityId } from '../postex-city-mapper.js';
import { normalizeCityId as normalizeAmadastCityId, getAmadastCityById } from '../amadast-city-mapper.js';
import { logger } from '../../../utils/logger.js';

function displayName(courierCode: string, serviceType: string, serviceName?: string): string {
  if (serviceName) return `${serviceName} (${courierCode})`;
  const map: Record<string,string> = { IR_POST:'پست', DEKAPOST:'دکاپست', CHAPAR:'چاپار', POSTEX_EXPRESS:'پستکس اکسپرس', MAHEX:'ماهکس' };
  return `${map[courierCode]||courierCode}${serviceType? ' - '+serviceType:''}`;
}

// Translate Amadast city id -> Postex city id via name if needed
function resolvePostexCityId(addressCity: string, settingsOriginCityId?: number|null, settingsOriginCityName?: string|null): { toId: number|null; fromId: number|null } {
  let toId = normalizePostexCityId(addressCity);
  if (!toId) { const amId = normalizeAmadastCityId(addressCity); if (amId){ const amCity=getAmadastCityById(amId); if(amCity) toId=normalizePostexCityId(amCity.name); } }
  let fromId: number|null = null;
  if (settingsOriginCityName) fromId = normalizePostexCityId(settingsOriginCityName);
  if (!fromId && settingsOriginCityId) { const amCity=getAmadastCityById(Number(settingsOriginCityId)); if(amCity) fromId=normalizePostexCityId(amCity.name); }
  return { toId, fromId };
}

export class PostexProvider implements IShippingProvider {
  public slug='postex'; public displayName='پستکس (محاسبه آنلاین)';

  public async validate(_cart: CartInfo, address?: AddressInfo): Promise<GatewayValidationResult>{
    const s:any = await getLogisticsSettings();
    if (s.postexEnabled===false) return { isValid:false, reason:'پستکس غیرفعال است' };
    // if postex not configured but key missing, still allow fallback? require key for live quote but allow fallback
    if (!address?.city) return { isValid:false, reason:'شهر مقصد برای پستکس لازم است' };
    const { toId } = resolvePostexCityId(address.city, s.originCityId, s.originCityName);
    if(!toId) return { isValid:false, reason:`شهر "${address.city}" در لیست پستکس یافت نشد` };
    // origin check flexible: if neither postex nor amadast origin, fail
    if(!s.originCityId && !s.postexOriginCityId) return { isValid:false, reason:'مبدا در تنظیمات لجستیک ثبت نشده' };
    return { isValid:true };
  }

  public async calculateCost(cart: CartInfo, address?: AddressInfo): Promise<ShippingCostResult>{
    const s:any = await getLogisticsSettings();
    let fromId:number|null=null; let toId:number|null=null;
    // resolve ids
    if(s.postexOriginCityId) fromId=normalizePostexCityId(s.postexOriginCityId);
    if(!fromId && s.originCityName) fromId=normalizePostexCityId(s.originCityName);
    if(!fromId && s.originCityId){ const am=getAmadastCityById(Number(s.originCityId)); if(am) fromId=normalizePostexCityId(am.name); }
    if(!fromId) fromId=normalizePostexCityId(s.originCityName||'تهران')||26; // fallback 1 تهران? postex id 1
    toId = normalizePostexCityId(address?.city||'');
    if(!toId){ const amId=normalizeAmadastCityId(address?.city||''); if(amId){ const am=getAmadastCityById(amId); if(am) toId=normalizePostexCityId(am.name); } }
    if(!toId || !fromId){
      logger.warn(`[PostexProvider] city resolve failed from=${fromId} to=${toId} city=${address?.city}`);
      // fallback
      const fb = Number(s.postexFallbackCost ?? s.postex_fallback_cost ?? 500000);
      return { price: Math.max(0, Math.ceil(fb/1000)*1000), isPostPaid:false, currency:'IRR' };
    }
    const weight = Math.max(10, Math.round(Number(cart.totalWeightGrams||1000)));
    const value = Math.round(Number(cart.subtotal||0));
    const boxId = Number(s.postexBoxTypeId ?? s.postex_box_type_id ?? 0);
    const paymentType = (s.postexPaymentType==='RECEIVER'?'RECEIVER':'SENDER');
    const collectType = s.postexCollectType || 'PICKUP';
    const isFragile = false; const isLiquid=false;
    const allow = Array.isArray(s.postexAllowCouriers)? s.postexAllowCouriers.map(String) : ['IR_POST','CHAPAR','POSTEX_EXPRESS'];
    const q = await fetchPostexQuote({ from_city_code: fromId, to_city_code: toId, total_weight: weight, total_value: value, height:0,width:0,length:0, box_type_id: boxId, is_fragile:isFragile, is_liquid:isLiquid, payment_type: paymentType, collect_type: collectType, coupon_code: s.postexCouponCode||'' }, { timeoutMs: Number(s.postexTimeoutMs||5000) });
    if(q && q.shipping_prices?.[0]?.service_price?.length){
      // filter allowed
      let cheapest: any=null;
      for(const it of q.shipping_prices[0].service_price){
        if(allow.length && !allow.includes(it.courierCode)) continue;
        const price = Number(it.totalPrice ?? it.initPrice);
        if(!Number.isFinite(price)||price<=0) continue;
        if(!cheapest || price < cheapest.price) cheapest={ it, price };
      }
      if(cheapest){
        let final = cheapest.price + Number(q.pickup_price||0);
        final += Number(s.postexExtraCost||0) + (final * Number(s.postexExtraCostPercent||0)/100);
        final = Math.max(0, Math.ceil(final/1000)*1000);
        if(Number(s.freeShippingThreshold)>0 && Number(cart.subtotal)>=Number(s.freeShippingThreshold)) final=0;
        logger.info(`[PostexProvider] cheapest ${cheapest.it.courierCode} ${cheapest.it.serviceType} price ${final}`);
        return { price: final, isPostPaid: paymentType==='RECEIVER', estimatedDaysMin:2, estimatedDaysMax:5, currency:'IRR' };
      }
    }
    if(s.postexFallbackMode==='message') return { price:0, isPostPaid:false, currency:'IRR' };
    const base=Number(s.postexFallbackCost ?? 500000); let fb=base; if(Number(s.freeShippingThreshold)>0 && Number(cart.subtotal)>=Number(s.freeShippingThreshold)) fb=0; fb=Math.max(0, Math.ceil(fb/1000)*1000); logger.warn(`[PostexProvider] FALLBACK ${fb}`); return { price: fb, isPostPaid:false, currency:'IRR' };
  }

  public async calculateAllCosts(cart: CartInfo, address?: AddressInfo): Promise<Array<{ courierId: string; name: string; price: number; isPostPaid?: boolean }>>{
    const s:any = await getLogisticsSettings();
    let fromId:number|null=null; if(s.postexOriginCityId) fromId=normalizePostexCityId(s.postexOriginCityId); if(!fromId && s.originCityName) fromId=normalizePostexCityId(s.originCityName); if(!fromId && s.originCityId){ const am=getAmadastCityById(Number(s.originCityId)); if(am) fromId=normalizePostexCityId(am.name); }
    let toId=normalizePostexCityId(address?.city||''); if(!toId){ const amId=normalizeAmadastCityId(address?.city||''); if(amId){ const am=getAmadastCityById(amId); if(am) toId=normalizePostexCityId(am.name); } }
    if(!fromId||!toId) return [];
    const weight=Math.max(10, Math.round(Number(cart.totalWeightGrams||0)||1000));
    const value=Math.round(Number(cart.subtotal||0));
    const boxId=Number(s.postexBoxTypeId ?? 0);
    const paymentType=(s.postexPaymentType==='RECEIVER'?'RECEIVER':'SENDER');
    const collectType=s.postexCollectType||'PICKUP';
    const allow=Array.isArray(s.postexAllowCouriers)? s.postexAllowCouriers.map(String): ['IR_POST','CHAPAR','POSTEX_EXPRESS'];
    const q=await fetchPostexQuote({ from_city_code:fromId, to_city_code:toId, total_weight:weight, total_value:value, height:0,width:0,length:0, box_type_id:boxId, payment_type:paymentType, collect_type:collectType, coupon_code: s.postexCouponCode||'' }, { timeoutMs: Number(s.postexTimeoutMs||5000) });
    if(q?.shipping_prices?.[0]?.service_price?.length){
      const out: Array<{ courierId:string; name:string; price:number; isPostPaid?:boolean }>=[];
      const seen=new Map<string, number>();
      for(const it of q.shipping_prices[0].service_price){
        if(allow.length && !allow.includes(it.courierCode)) continue;
        const raw=Number(it.totalPrice ?? it.initPrice); if(!raw||raw<=0) continue;
        let final=raw + Number(q.pickup_price||0) + Number(s.postexExtraCost||0) + (raw * Number(s.postexExtraCostPercent||0)/100);
        final=Math.ceil(final/1000)*1000;
        if(Number(s.freeShippingThreshold)>0 && Number(cart.subtotal)>=Number(s.freeShippingThreshold)) final=0;
        const cid=`${it.courierCode}:${it.serviceType}`;
        const prev=seen.get(cid);
        if(prev==null || final < prev){ seen.set(cid, final); }
      }
      for(const [cid, price] of seen.entries()){
        const parts=cid.split(':');
        const code=parts[0]||'IR_POST'; const type=parts[1]||'';
        const sample=q.shipping_prices[0].service_price.find((x:any)=>x.courierCode===code && x.serviceType===type);
        out.push({ courierId: cid, name: displayName(code,type,sample?.serviceName), price, isPostPaid: paymentType==='RECEIVER' });
      }
      if(out.length) return out.sort((a,b)=>a.price-b.price);
    }
    // fallback single
    if(s.postexFallbackMode==='message') {
      const fallback0 = String(allow[0]||'IR_POST:STANDARD');
      const parts0 = fallback0.split(':');
      return [{ courierId: fallback0, name: displayName(parts0[0]||'IR_POST', parts0[1]||''), price:0 }];
    }
    const base=Number(s.postexFallbackCost||500000); let fb=base; if(Number(s.freeShippingThreshold)>0 && Number(cart.subtotal)>=Number(s.freeShippingThreshold)) fb=0; fb=Math.max(0, Math.ceil(fb/1000)*1000);
    const fallback1 = String(allow[0]||'IR_POST');
    const p1 = fallback1.split(':');
    return [{ courierId: fallback1, name: displayName(p1[0]||'IR_POST',''), price: fb }];
  }
}
