import {safeUrl} from './sources.js';
// We expose outbound links only. Do not download, embed or republish product photos.
export function productPage(raw){
  const url=safeUrl(raw);if(!url)return false;
  const u=new URL(url);
  return !u.search && ((u.hostname==='www.beansmotobooth.com'&&/^\/(?:collections\/motorcycle-boots\/)?products\/[\w%.+-]+\/?$/.test(u.pathname))
    ||(['www.scoyco.com.cn','scoyco.com.cn'].includes(u.hostname)&&/^\/en\/product\/\d+\/?$/.test(u.pathname)));
}
export async function photoLinks(row){
  if(!productPage(row.url))return [];
  const links=new Map(),base=new URL(row.url);
  function add(raw){
    if(!raw||links.size>=4)return;
    try{
      const u=new URL(raw,base);
      if(!safeUrl(u.href)||![base.hostname,'cdn.shopify.com'].includes(u.hostname)||
         !/\.(jpg|jpeg|webp|png|avif)$/i.test(u.pathname)||/logo|favicon|placeholder|banner/i.test(u.pathname))return;
      const key=u.pathname.replace(/(_\d+x\d*|_large|_medium|_small|_grande|_compact)(?=\.)/gi,'');
      if(!links.has(key))links.set(key,u.href);
    }catch{}
  }
  try{
    const r=await fetch(base.href,{redirect:'manual',headers:{Accept:'text/html'},signal:AbortSignal.timeout(4200),
      cf:{cacheTtl:1800,cacheEverything:true}});
    if(!r.ok||!r.headers.get('content-type')?.includes('text/html')){await r.body?.cancel();return []}
    let ld='';
    const h=new HTMLRewriter().on('meta[property="og:image"]',{element(e){add(e.getAttribute('content'))}})
      .on('script[type="application/ld+json"]',{element(e){
        ld='';e.onEndTag(()=>{
          if(ld.length>75000)return;
          try{
            const data=JSON.parse(ld);
            for(const obj of [data,...(Array.isArray(data)?data:data['@graph']||[])]){
              if(!['Product','ProductGroup'].includes(obj?.['@type']))continue;
              for(const img of [obj.image].flat().slice(0,8))add(img?.url||img?.contentUrl||img);
            }
          }catch{}
        });
      },text(t){if(ld.length<75000)ld+=t.text}})
      .on('img[data-zoom-image], [data-product-media] img, .product-single__photos img, .product-media img, .product-img-box img, .product-gallery img',{
        element(e){add(e.getAttribute('data-zoom-image')||e.getAttribute('data-src')||e.getAttribute('src'))}
      });
    await h.transform(r).body.pipeTo(new WritableStream({write(){}}));
  } catch{}
  return [...links.values()];
}
