/** Gera public/llms.txt e public/llms-full.txt a partir de data/faq.ts. Rodar: npx tsx scripts/gen-llms.ts */
import { writeFileSync } from 'node:fs';
import { buildLlms, buildLlmsFull } from '../services/llmsText';
writeFileSync(new URL('../public/llms.txt', import.meta.url), buildLlms());
writeFileSync(new URL('../public/llms-full.txt', import.meta.url), buildLlmsFull());
console.log('llms.txt e llms-full.txt atualizados');
