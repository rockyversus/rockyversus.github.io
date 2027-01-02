(() => {
function readingLink(url) {
  try {
    const data = JSON.parse(localStorage.getItem('kiselev-fragments-351-357-reader-v1'));
    if (!data) return url;
    const {pos, mode, scale} = data;
    const {id, k, noteY} = pos;
    if (!/^[a-zA-Z0-9-]{1,15}$/.test(id) || ![0,1,2].includes(mode) ||
        ![100,125,150,175,200].includes(scale) || !Number.isFinite(k) || k<0 || k>1 ||
        !(noteY == null || (Number.isFinite(noteY) && noteY>=0 && noteY<=1))) return url;
    const fields = encodeURIComponent(JSON.stringify([id,k,noteY,mode,scale]));
    const dest = new URL(url);
    dest.hash = 'k1914-v1=' + fields + '&' + dest.hash.slice(1);
    return dest.href;
  } catch (_) { return url; }
}
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.origin !== 'https://kiselev1914.github.io') return;
  const link = readingLink(a.href);
  if (link !== a.href) { e.preventDefault(); location.assign(link); }
});
})();
