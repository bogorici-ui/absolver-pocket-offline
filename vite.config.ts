import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({
 root:fileURLToPath(new URL('.',import.meta.url)),base:'./',plugins:[react()],
 resolve:{alias:{'@':fileURLToPath(new URL('.',import.meta.url))}},
 build:{outDir:'docs',assetsDir:'pwa',emptyOutDir:true,rolldownOptions:{output:{
  strictExecutionOrder:true,
  codeSplitting:{groups:[
   {name:'move-data',test:/\/lib\/data\//,maxSize:250000,priority:20},
   {name:'vendor',test:/node_modules/,maxSize:250000,priority:10}
  ]}
 }}},
 server:{host:'0.0.0.0',allowedHosts:['terminal.local']}
});
