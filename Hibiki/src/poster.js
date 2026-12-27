// A small, independent player surface for PCs with no WebGL2 support.
// Keep the album controls, time line, index, playlists and bookmarks usable.
const originals={
  dawn:'dawn',post1:'canal',post2:'underpass',post3:'lanternbank',post4:'river',
  post5:'snow',post6:'inland',cut:'wing',feather:'cloud',seasons:'hillside',
  clouds:'bay',stars:'roofs',pigment:'garden'
}
export function poster(canvas,focus){
  const cover=new Image()
  cover.id='flat-cover';cover.alt=''
  canvas.after(cover)
  canvas.style.background='center / cover no-repeat #251b16'
  const deck=()=>{cover.src='/covers/'+focus().id+'.webp'}
  return {
    quality:'low',flat:true,
    resize(){},
    album:deck,
    live:{pick(x,y){
      const b=cover.getBoundingClientRect()
      return x>=b.left&&x<b.right&&y>=b.top&&y<b.bottom?focus().tracks[0].album:-1
    }},
    async show(_,key){
      const sleeve=key==='collection'||key==='deck'
      cover.hidden=!sleeve
      if(sleeve)deck()
      const path=originals[key]?'/prints/'+originals[key]+'.png':'/minis/'+key+'.webp'
      canvas.style.backgroundImage=sleeve?'radial-gradient(ellipse at 51% 42%,#88593e,#1b110e)':('url("'+path+'")')
    }
  }
}
