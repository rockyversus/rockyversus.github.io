// Optional image links. Only ask a known retailer after the search and ranking.
// Do not let any caller or model supply a URL for a server-side fetch.
import {safeUrl,jsonCall} from './sources.js';
const shop='www.beansmotobooth.com';
export function productPage(raw){
  const url=safeUrl(raw);if(!url)return false;
  const u=new URL(url);
  return u.hostname===shop&&/^\/(?:collections\/[^/]+\/)?products\/[\w%.+-]+\/?$/.test(u.pathname);
}
function key(url) {
  if(!productPage(url))return '';
  return decodeURIComponent(new URL(url).pathname.split('/products/')[1]).replace(/\/$/,'').toLowerCase();
}
export function mediaFor(link,rows) {
  const handle=key(link);
  if(!handle||!Array.isArray(rows))return [];
  const p=rows.find(x=>key(x?.url)===handle);
  if(!Array.isArray(p?.media))return [];
  return [...new Set(p.media.filter(m=>m.type==='image').map(m=>safeUrl(m.url))
    .filter(url=>url&&['cdn.shopify.com',shop].includes(new URL(url).hostname)&&/\.(?:png|jpe?g|avif|webp)(?:$|\?)/i.test(url)))].slice(0,4);
}
export async function photoLinks(row) {
  if(!productPage(row.sourceUrl))return [];
  const catalog={query:row.brand&&row.model?row.brand+' '+row.model:row.title.slice(0,90)};
  const meta={'ucp-agent':{profile:'https://rockyversus.github.io/motorpg-web-lab/catalog-profile.json'}};
  const result=await jsonCall('https://www.beansmotobooth.com/api/ucp/mcp',{jsonrpc:'2.0',id:1,method:'tools/call',
      params:{name:'search_catalog',arguments:{meta,catalog}}},true);
  if(result.error||result.result?.isError)throw Error('provider_error');
  const payload=result.result?.structuredContent;
  return mediaFor(row.sourceUrl,payload?.products||payload?.catalog?.products);
}
