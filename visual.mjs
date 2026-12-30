/** Cada post vira uma carta: escolhe o Pokémon e as cores. Arte oficial em `publico/cartas/<número>.webp`. */
const FOGO = ['#ff8a3d', '#57180a'];
const AGUA = ['#4fb4ff', '#07305e'];
const PLANTA = ['#79d86b', '#0d3f22'];
const RAIO = ['#ffd42e', '#4d3602'];
const PSIQUICO = ['#ff86b4', '#4f1033'];
const GELO = ['#8be4f5', '#0b3d50'];
const TERRA = ['#e9b778', '#46280f'];
const NOITE = ['#f4c451', '#1b1d2b'];

export const POKEMON = {
  6: FOGO, 25: RAIO, 94: ['#ff6d7a', '#2a1730'], 9: AGUA, 3: PLANTA, 150: PSIQUICO, 149: ['#ffa95e', '#0e4a4a'], 197: NOITE,
  133: TERRA, 131: GELO, 59: FOGO, 384: PLANTA, 448: AGUA, 38: ['#ffc98a', '#5a2410'], 145: RAIO, 130: AGUA, 151: PSIQUICO,
  248: ['#b8cd74', '#2c3514'], 146: FOGO, 658: AGUA, 212: ['#ff6a55', '#4a0f12'], 282: ['#7fe3ab', '#123f33'], 249: GELO, 445: ['#ff9a63', '#14304f'],
  143: TERRA, 144: GELO, 196: PSIQUICO, 65: RAIO
};
const NUMEROS = Object.keys(POKEMON);

const espalhar = (texto) => {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

/** Do post mais antigo ao mais novo, para a carta de um post não mudar quando sai outro. Não repete nas 12 vizinhas. */
export function escolherCartas(posts) {
  const cartas = new Map();
  const recentes = [];
  for (const p of [...posts].sort((a, b) => String(a.publicadoEm).localeCompare(String(b.publicadoEm)))) {
    let i = espalhar(p.slug) % NUMEROS.length;
    while (recentes.includes(NUMEROS[i])) i = (i + 1) % NUMEROS.length;
    const numero = NUMEROS[i];
    recentes.push(numero);
    if (recentes.length > 12) recentes.shift();
    cartas.set(p.slug, { numero, cor: POKEMON[numero][0], fundo: POKEMON[numero][1] });
  }
  return cartas;
}
