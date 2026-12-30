/**
 * Cria as imagens de compartilhamento (WhatsApp, Facebook, X) em `publico/social/`: uma por carta e a da página inicial.
 * Só roda no computador, quando entra um Pokémon novo em `visual.mjs`: `node blog/social.mjs` (todas) ou `node blog/social.mjs inicio` (só as citadas). Precisa do Chrome e do sharp.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { POKEMON } from './visual.mjs';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const publico = path.join(path.dirname(fileURLToPath(import.meta.url)), 'publico');
const arquivo = (p) => pathToFileURL(path.join(publico, p)).href;
const saida = path.join(publico, 'social');
const rascunho = fs.mkdtempSync(path.join(os.tmpdir(), 'social-'));
fs.mkdirSync(saida, { recursive: true });

const html = (cor, fundo, arte, lado) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:A;src:url(${arquivo('fontes/archivo.woff2')});font-weight:100 900;font-stretch:62% 125%}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;position:relative;font-family:A;color:#fff;background:radial-gradient(60rem 40rem at 78% 45%,${fundo} 0,#080b16 78%)}
.luz{position:absolute;right:40px;top:15px;width:600px;height:600px;border-radius:50%;background:radial-gradient(closest-side,${cor}aa,${cor}00)}
.arte{position:absolute;right:${lado === 'pacote' ? 150 : 60}px;top:50%;height:${lado === 'pacote' ? 560 : 500}px;max-width:560px;object-fit:contain;translate:0 -50%;filter:drop-shadow(0 24px 30px #000a);${lado === 'pacote' ? 'rotate:7deg' : ''}}
.txt{position:absolute;left:70px;top:70px;bottom:64px;width:620px;display:flex;flex-direction:column}
.marca{display:flex;align-items:center;gap:18px;font-weight:700;font-size:30px}.marca img{width:72px;height:72px;border-radius:50%}
h1{margin:auto 0;font-weight:900;font-stretch:118%;font-size:78px;line-height:.98;letter-spacing:-.02em}h1 b{color:${cor}}
p{max-width:460px;font-size:29px;line-height:1.3;font-weight:600;color:#ffffffe0}
</style><div class="luz"></div><img class="arte" src="${arquivo(arte)}"><div class="txt"><div class="marca"><img src="${arquivo('arte/selo.webp')}">Pokémon TCG Promo</div><h1>Compre <b>melhor</b> no Pokémon TCG</h1><p>Preços reais e ofertas no grupo grátis do WhatsApp</p></div>`;

async function criar(nome, conteudo, vaga) {
  const pagina = path.join(rascunho, `${nome}.html`);
  const foto = path.join(rascunho, `${nome}.png`);
  fs.writeFileSync(pagina, conteudo);
  await promisify(execFile)(CHROME, ['--headless=new', `--user-data-dir=${path.join(rascunho, `perfil${vaga}`)}`, '--allow-file-access-from-files', '--hide-scrollbars', '--window-size=1200,800', '--virtual-time-budget=3000', `--screenshot=${foto}`, pathToFileURL(pagina).href]);
  await sharp(foto).extract({ left: 0, top: 0, width: 1200, height: 630 }).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(saida, `${nome}.jpg`));
}

const pedidos = process.argv.slice(2);
const fila = [['inicio', html('#ffe04a', '#23408f', 'arte/boosters/1.webp', 'pacote')], ...Object.entries(POKEMON).map(([n, [cor, fundo]]) => [n, html(cor, fundo, `cartas/${n}.webp`, 'carta')])].filter(([nome]) => !pedidos.length || pedidos.includes(nome));
const total = fila.length;
await Promise.all([1, 2, 3, 4].map(async (vaga) => {
  while (fila.length) await criar(...fila.shift(), vaga);
}));
fs.rmSync(rascunho, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
console.log(`${total} imagens em ${saida}`);
