/**
 * Troca o booster da página inicial quando sai uma coleção nova. Só roda no computador (precisa do sharp).
 * Uso: `node blog/booster.mjs "Reinado Delta" frente.png [outro.png ...]`
 * A primeira foto é o pacote que rasga; as outras (até 3) flutuam atrás dele. Foto de frente, em fundo branco ou
 * transparente, com 900 px de altura ou mais. Depois rode `node blog/social.mjs inicio`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pasta = path.join(aqui, 'publico', 'arte', 'boosters');
const [nome, ...fotos] = process.argv.slice(2);
if (!nome || !fotos.length) throw new Error('Use: node blog/booster.mjs "Nome da coleção" frente.png [outro.png ...]');

/** Tira o fundo branco a partir das bordas, linha por linha, sem furar o branco de dentro da arte. */
async function recortar(foto) {
  const { data, info } = await sharp(foto).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: L, height: A } = info;
  const vazio = (x, y) => {
    const i = (y * L + x) * 4;
    return data[i + 3] < 20 || Math.min(data[i], data[i + 1], data[i + 2]) > 243;
  };
  const jaRecortada = [0, L - 1, (A - 1) * L, A * L - 1].some((p) => data[p * 4 + 3] < 20);
  for (let y = 0; y < A && !jaRecortada; y++) {
    for (const [de, passo] of [[0, 1], [L - 1, -1]]) {
      for (let x = de; x >= 0 && x < L && vazio(x, y); x += passo) data[(y * L + x) * 4 + 3] = 0;
    }
  }
  return sharp(data, { raw: { width: L, height: A, channels: 4 } }).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer();
}

const recortes = await Promise.all(fotos.slice(0, 4).map(recortar));
fs.rmSync(pasta, { recursive: true, force: true });
fs.mkdirSync(pasta, { recursive: true });
const tamanhos = await Promise.all(recortes.map((r, i) => sharp(r).resize({ width: i ? 520 : 900, withoutEnlargement: true }).webp({ quality: i ? 80 : 88, alphaQuality: 95 }).toFile(path.join(pasta, `${i + 1}.webp`))));
const colecao = { nome, boosters: recortes.length, proporcao: Number((tamanhos[0].height / tamanhos[0].width).toFixed(3)) };
fs.writeFileSync(path.join(aqui, 'colecao.json'), `${JSON.stringify(colecao, null, 2)}\n`);
console.log(colecao, tamanhos.map((t) => `${Math.round(t.size / 1024)} KB`).join(', '));
