const paths={
 search:'<circle cx="10" cy="10" r="7.2"/><path d="m15.5 15.5 6 6"/>',
 bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
 play:'<path d="M6 3.6v16.8c0 .85.61 1.2 1.35.77l14-8.38a.91.91 0 0 0 0-1.58l-14-8.38C6.61 2.4 6 2.75 6 3.6" fill="currentColor" stroke="none"/>',
 pause:'<path d="M6 4h4v16H6zm8 0h4v16h-4z" fill="currentColor" stroke="none"/>',
 prev:'<path d="M5 4v16" stroke-width="2"/><path d="M19 4 7 12l12 8z" fill="currentColor"/>',
 next:'<path d="M19 4v16" stroke-width="2"/><path d="M5 4l12 8-12 8z" fill="currentColor"/>',
 left:'<path d="M28 12H2m8-8-8 8 8 8"/>',
 right:'<path d="M2 12h26m-8-8 8 8-8 8"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>',
 list:'<path d="M7 5h15M7 12h15M7 19h15M2 5h.5M2 12h.5M2 19h.5" stroke-width="1.8"/>',
 settings:'<path d="M3 7h9m4 0h5M3 17h5m4 0h9"/><circle cx="14" cy="7" r="2.4"/><circle cx="10" cy="17" r="2.4"/>',
 full:'<path d="M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5"/>',
 small:'<path d="M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"/>',
 headphone:'<path d="M3 16v-4a9 9 0 0 1 18 0v4M7 13H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h2zm10 0h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2z"/>',
 volume:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"/>',
 pure:'<path d="M1.2 12s3.6-7 10.8-7 10.8 7 10.8 7-3.6 7-10.8 7S1.2 12 1.2 12Z"/><circle cx="12" cy="12" r="3.3"/>',
 open:'<path d="M5 19 19 5M5 5h14v14"/>',
 gem:'<path fill="currentColor" stroke="none" d="M12 0Q13 11 24 12 13 13 12 24 11 13 0 12 11 11 12 0Z"/>'
}
export const icon=n=>`<svg aria-hidden="true" viewBox="0 0 ${['left','right'].includes(n)?30:24} 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${paths[n]}</svg>`
document.querySelectorAll('[data-i]').forEach(n=>{
  n.innerHTML=icon(n.dataset.i)
  if(n.title)n.setAttribute('aria-label',n.title)
})
