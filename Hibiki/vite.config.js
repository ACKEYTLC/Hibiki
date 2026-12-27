import {media} from './serve.mjs'
export default {
  plugins:[{name:'hibiki-local',configureServer(s){s.middlewares.use(media)}}],
  server:{host:'127.0.0.1',fs:{deny:['**/library/**','**/.*/**','**/checks/**']}},
  build:{chunkSizeWarningLimit:800,target:'es2022'}
}
