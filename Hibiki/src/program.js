export const motifs={
  deck:'落针',lake:'月下锦鲤',seasons:'四季列车',clouds:'穿过云海',feather:'轻羽',pigment:'花与水彩',
  stars:'东京星图',breath:'呼吸',cut:'破阵',hanabi:'花火',dawn:'天光',
  post1:'春日来信',post2:'雨桥',post3:'灯火',post4:'黄昏列车',post5:'雪站',post6:'内海'
}
// Same order as each local disc, including the bonus discs and instrumentals.
const sequence={
  modal:'feather deck pigment post3 breath lake cut post1 hanabi breath pigment clouds dawn post6',
  departure:'cut post4 lake clouds post2 cut deck stars breath post5 deck post3 cut post1 feather lake seasons',
  metaphor:'cut breath deck clouds feather post4 post1 cut dawn seasons deck stars hanabi post5 post6',
  hydeout:'seasons clouds post6 post1 dawn stars pigment feather breath post2 post3 feather post5 hanabi',
  spirit:'dawn clouds post4 breath stars seasons dawn deck post2 feather post1 clouds lake post6 dawn cut',
  luv:'post1 post2 post3 post4 post5 post6 deck pigment stars seasons lake breath hanabi post1 post2 post3 post4 post5 post6 deck feather stars seasons lake clouds breath'
}
export function program(albums){
  for(const a of albums){
    const order=sequence[a.id]?.split(' ')
    if(!order||order.length!==a.tracks.length)throw Error('Tracklist has changed: '+a.id)
    for(const [i,t] of a.tracks.entries()){
      t.motif=order[i]
      if(!motifs[t.motif])throw Error(t.id)
      if(t.id==='metaphor-04')t.scene='clouds'
    }
  }
}
