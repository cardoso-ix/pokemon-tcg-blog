import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { cartao, cartasValiosas, corpoEmHtml, fimDoPost, fotoEm, fotoSegura, linkSeguro, montarSite, paginaDePrecos, produtosComPreco, vitrine } from './gerar.mjs';
import { escolherCartas, POKEMON } from './visual.mjs';

const exemplo = JSON.parse(fs.readFileSync(new URL('./exemplo.json', import.meta.url), 'utf8'));
const produto = {
  id: 'MLB81506699', nome: 'Blister Triplo Reinado Delta', link: 'https://www.mercadolivre.com.br/p/MLB81506699', preco: 29, vistoEm: '2026-12-29T19:36:47Z',
  menorPreco: 27, maiorPreco: 34, imagem: 'https://http2.mlstatic.com/D_NQ_NP_2X_695439-MLA123980324447_122026-P.jpg'
};
const post = { slug: 'post-de-teste', titulo: 'Título', resumo: 'Resumo', categoria: 'guia', corpo: 'Começo.\n\n## Um\n\nA\n\n## Dois\n\nB\n\n## Três\n\nC', publicadoEm: '2026-12-29T12:00:00Z', atualizadoEm: '2026-12-29T12:00:00Z', produtos: [produto] };
const paginaDo = (extra = {}, grupo = []) => montarSite({ posts: [{ ...post, ...extra }], grupo })['post-de-teste/index.html'];

test('texto do post nunca vira HTML', () => {
  const h = corpoEmHtml('## A <img src=x onerror=alert(1)>\n\n**<b>oi</b>**\n\n- "item"', []);
  assert.doesNotMatch(h, /<img|<b>|onerror=alert\(1\)>/);
  assert.match(h, /<h2 id="parte-1">.*<\/h2>/);
  assert.match(h, /<ul>\n<li>.*<\/li>\n<\/ul>/);
});

test('só link do Mercado Livre em HTTPS vira botão, marcado como patrocinado', () => {
  for (const u of ['https://meli.la/abc', 'https://www.mercadolivre.com.br/p/MLB1', 'https://produto.mercadolivre.com.br/MLB-1']) assert.ok(linkSeguro(u), u);
  for (const u of ['javascript:alert(1)', 'http://meli.la/abc', 'https://meli.la.exemplo.com/a', 'https://falsomercadolivre.com.br/a', '', null]) assert.equal(linkSeguro(u), null, String(u));
  assert.match(cartao(produto), /rel="sponsored nofollow noopener"/);
});

test('cartão mostra preço com data e hora de Brasília; sem oferta recente não tem preço nem botão', () => {
  assert.match(cartao(produto), /R\$\s29,00.*29\/12 às 16h36/);
  const sem = cartao({ ...produto, preco: null, vistoEm: null });
  assert.doesNotMatch(sem, /R\$|class="comprar"/);
});

test('site: uma página por post, mapa do site e slug estranho fora', () => {
  const s = montarSite({ posts: [...exemplo.posts, { ...exemplo.posts[0], slug: '../fora' }] });
  assert.deepEqual(Object.keys(s).filter((k) => k !== 'precos/index.html').sort(), ['404.html', 'index.html', 'robots.txt', 'sitemap.xml', ...exemplo.posts.map((p) => `${p.slug}/index.html`)].sort());
  assert.match(s['sitemap.xml'], /exemplo-minilatas-de-30-anos/);
  assert.match(s['exemplo-blister-triplo-ou-quadruplo/index.html'], /links de afiliado/);
  assert.match(montarSite({ posts: [] })['index.html'], /primeiro post sai em breve/);
});

test('foto só do servidor do Mercado Livre; régua só com menor e maior preço', () => {
  assert.ok(fotoSegura('https://http2.mlstatic.com/D_1-F.jpg'));
  for (const u of ['http://http2.mlstatic.com/a.jpg', 'https://mlstatic.com.exemplo.com/a.jpg', 'javascript:alert(1)', null]) assert.equal(fotoSegura(u), null, String(u));
  assert.match(cartao(produto), /class="regua" style="--pos:29%"/);
  assert.doesNotMatch(cartao({ ...produto, maiorPreco: null, imagem: 'https://exemplo.com/x.jpg' }), /regua|<img/);
});

test('carta: post novo não muda a carta dos antigos, vizinhas não repetem e toda carta tem imagem', () => {
  const posts = Array.from({ length: 60 }, (_, i) => ({ slug: `post-${i}`, publicadoEm: new Date(Date.UTC(2026, 0, i + 1)).toISOString() }));
  const antes = escolherCartas(posts.slice(0, 59));
  const depois = escolherCartas(posts);
  for (const [slug, c] of antes) assert.equal(depois.get(slug).numero, c.numero);
  const seq = posts.map((p) => depois.get(p.slug).numero);
  seq.forEach((n, i) => assert.ok(!seq.slice(Math.max(0, i - 12), i).includes(n)));
  for (const n of Object.keys(POKEMON)) assert.ok(fs.existsSync(new URL(`./publico/cartas/${n}.webp`, import.meta.url)), n);
});

test('vitrine com dois produtos ou mais vira tabela de comparação, antes do texto', () => {
  const h = paginaDo({ produtos: [produto, { ...produto, id: 'MLB9', nome: 'Blister Quádruplo', imagem: null, preco: 37 }] });
  const v = h.slice(h.indexOf('class="vitrine comparar"'), h.indexOf('Começo.'));
  assert.match(v, /Compare os preços.*<table class="precos">.*Blister Triplo Reinado Delta.*R\$\s29,00.*Blister Quádruplo.*R\$\s37,00/s);
  assert.equal(v.split('class="comprar"').length - 1, 2);
});

test('vitrine: produtos do post vêm antes do texto; sem oferta recente ou link seguro fica de fora', () => {
  const h = paginaDo({ produtos: [produto, { ...produto, id: 'MLB2', nome: 'Sem oferta', preco: null }, { ...produto, id: 'MLB3', nome: 'Link estranho', link: 'https://exemplo.com' }] });
  const v = h.slice(h.indexOf('class="vitrine"'), h.indexOf('Começo.'));
  assert.match(v, /R\$\s29,00.*Blister Triplo Reinado Delta/);
  assert.doesNotMatch(v, /Sem oferta|Link estranho/);
  assert.doesNotMatch(paginaDo({ produtos: [] }), /class="vitrine"/);
});

test('cartas mais valiosas: menor e maior valor antes do texto, foto só do TCGdex, e nada sem dado', () => {
  const carta = (n, extra = {}) => ({ id: `me05-${n}`, nome: `Carta ${n}`, raridade: 'Ultra Rara', numero: String(n), imagem: `https://assets.tcgdex.net/pt/me/me05/${n}`, minimo: 790, maximo: 1600, ...extra });
  const cartas = [{ colecao: 'Escuridão Absoluta', da: 'da Escuridão Absoluta', em: '2026-12-31T12:00:00Z', itens: [carta(1), carta(2, { minimo: 340, maximo: 340 }), carta(3, { nome: '<b>x</b>', imagem: 'https://exemplo.com/a' })] }];
  const h = paginaDo({ cartas });
  assert.ok(h.indexOf('class="vitrine"') < h.indexOf('class="raras"') && h.indexOf('class="raras"') < h.indexOf('Começo.'));
  assert.match(h, /As 3 cartas mais valiosas da Escuridão Absoluta/);
  assert.match(h, /R\$\s790 a R\$\s1\.600/);
  assert.match(h, /rara-valor">R\$\s340</);
  assert.match(h, /31\/12\/2026/);
  assert.doesNotMatch(h, /exemplo\.com\/a|<b>x<\/b>/);
  for (const vazio of [undefined, [], [{ ...cartas[0], itens: cartas[0].itens.slice(0, 2) }]]) assert.equal(cartasValiosas({ cartas: vazio }), '');
});

test('convite no meio do texto usa a queda real de preço; sem queda não promete valor', () => {
  const h = paginaDo();
  assert.ok(h.indexOf('id="parte-1"') < h.indexOf('class="chamada"') && h.indexOf('class="chamada"') < h.indexOf('id="parte-3"'));
  assert.match(h, /Já saiu por R\$\s27,00 no grupo/);
  assert.doesNotMatch(paginaDo({ produtos: [{ ...produto, menorPreco: 29 }] }), /Já saiu por/);
  assert.match(paginaDo({ categoria: 'lancamentos', produtos: [] }), /primeira oferta do lançamento/);
});

test('grupo ao vivo: mostra as ofertas sem link de compra e escapa o nome', () => {
  const o = { nome: '<b>Box</b>', preco: 186, imagem: 'https://exemplo.com/x.jpg', em: '2026-12-29T20:23:30Z', cupom: true };
  const h = montarSite({ posts: [post], grupo: [o, o, o] })['index.html'];
  assert.match(h, /class="conversa"/);
  assert.doesNotMatch(h, /<b>Box|exemplo\.com\/x/);
  assert.doesNotMatch(montarSite({ posts: [post], grupo: [o] })['index.html'], /class="conversa"/);
});

test('imagem de compartilhamento: a do post é a do site, com o pacote, e não um Pokémon sorteado', () => {
  assert.ok(fs.existsSync(new URL('./publico/social/inicio.jpg', import.meta.url)));
  assert.match(paginaDo(), /og:image" content="https:\/\/blog\.pokemontcgpromo\.online\/social\/inicio\.jpg"/);
});

test('ordem: informação primeiro, promoções fixas depois e o grupo só no fim', () => {
  const s = montarSite(exemplo);
  const emOrdem = (h, marcas) => {
    const lugares = marcas.map((m) => h.indexOf(m));
    assert.ok(lugares.every((n) => n >= 0), `faltou parte: ${lugares}`);
    assert.deepEqual(lugares, [...lugares].sort((a, b) => a - b));
  };
  emOrdem(s['index.html'], ['Os posts mais novos', 'Promoções que sempre voltam', 'id="grupo"']);
  const p = s['exemplo-minilatas-de-30-anos/index.html'];
  emOrdem(p, ['Compare os preços', 'class="chamada"', 'Mais latas no nosso grupo', 'id="grupo"']);
  for (const h of [s['index.html'], p]) assert.equal(h.split('class="celular"').length, 2, 'o celular do grupo aparece uma vez, no fim');
});

test('fim do post: ofertas do mesmo tema no lugar das promoções fixas; com menos de duas, voltam as fixas', () => {
  const x = (n, extra = {}) => ({ ...produto, id: `MLB${n}`, nome: `Lata ${n}`, imagem: `https://http2.mlstatic.com/lata-${n}.jpg`, dias: 20, ...extra });
  const fixas = [x(7, { nome: 'Fixa 7' }), x(8, { nome: 'Fixa 8' }), x(9, { nome: 'Fixa 9' })];
  const pagina = (ofertas) => montarSite({ posts: [{ ...post, tema: { nome: 'latas', ofertas } }], fixas })['post-de-teste/index.html'];
  const h = pagina([x(1), x(2), x(3, { link: 'https://exemplo.com/x' })]);
  assert.match(h, /Mais latas no nosso grupo/);
  assert.match(h, /Lata 1.*Lata 2/s);
  assert.doesNotMatch(h, /Lata 3|Fixa 7/);
  assert.match(pagina([x(1)]), /Promoções que sempre voltam/);
});

test('promoções fixas: não repetem produto do post, só com link seguro, e somem se forem menos de três', () => {
  const fixa = (n, extra = {}) => ({ ...produto, id: `MLB${n}`, nome: `Fixa ${n}`, imagem: `https://http2.mlstatic.com/fixa-${n}.jpg`, dias: 20, ...extra });
  const pagina = (fixas) => montarSite({ posts: [post], fixas })['post-de-teste/index.html'];
  const h = pagina([fixa(1), fixa(2), fixa(3), { ...produto, dias: 40 }, fixa(4, { link: 'https://exemplo.com/x' })]);
  const secao = h.slice(h.indexOf('class="fixas'), h.indexOf('id="grupo"'));
  assert.equal(secao.split('class="comprar"').length, 4);
  assert.doesNotMatch(secao, /Fixa 4|Blister Triplo Reinado Delta/);
  assert.match(secao, /Saiu em 20 dos últimos 90 dias/);
  assert.doesNotMatch(pagina([fixa(1), fixa(2)]), /Promoções que sempre voltam/);
});

test('a página inicial não repete post: até 5 ficam só no leque; com mais, entra a lista de todos; "Comece por aqui" só com os que o leque não mostra', () => {
  const copias = (n) => Array.from({ length: n }, (_, i) => ({ ...exemplo.posts[i % exemplo.posts.length], slug: `post-${i}`, titulo: `Post ${i}` }));
  const h = montarSite({ ...exemplo, posts: copias(5) })['index.html'];
  assert.ok(!h.includes('Todos os posts') && !h.includes('Comece por aqui') && !h.includes('Ver todos os posts'));
  assert.match(h, /class="abre" id="posts"/);
  const seis = montarSite({ ...exemplo, posts: copias(6) })['index.html'];
  assert.ok(seis.includes('Todos os posts') && seis.includes('Ver todos os posts') && !seis.includes('Comece por aqui'));
  assert.equal(seis.split('id="posts"').length - 1, 1);
  const oito = montarSite({ ...exemplo, posts: copias(8) })['index.html'];
  const guias = oito.slice(oito.indexOf('Comece por aqui'), oito.indexOf('Todos os posts'));
  assert.match(guias, /Post 5.*|Post 6.*|Post 7/s);
  assert.doesNotMatch(guias, /Post [0-4]</);
});

test('preço do momento vem grande, o do grupo embaixo; sem leitura ou pausado, volta o do grupo', () => {
  const p = { id: 'MLB1', nome: 'Deck X', link: 'https://meli.la/abc', preco: 79, vistoEm: '2026-12-29T12:00:00Z', menorPreco: 69, maiorPreco: 80, ficha: { dificuldade: 'média', fraqueza: 'Sombrio', torneio: true }, dica: { tipo: 'esperar', texto: 'Vale esperar <b>' } };
  const com = cartao({ ...p, agora: { preco: 115, pausado: false, em: '2026-12-30T02:00:00Z' } });
  assert.match(com, /<strong>R\$\s115,00<\/strong><span>Mercado Livre, 29\/12 às 23h00/);
  assert.match(com, /No grupo: <b>R\$\s79,00<\/b> em 29\/12/);
  assert.match(com, /--pos:100%/);
  assert.match(com, /class="dica esperar">Vale esperar &#60;b&#62;/);
  assert.match(com, /Torneio Standard<\/dt><dd>vale/);
  for (const agora of [null, undefined, { preco: 115, pausado: true, em: '2026-12-30T02:00:00Z' }]) {
    const sem = cartao({ ...p, agora });
    assert.match(sem, /<strong>R\$\s79,00<\/strong><span>no grupo em 29\/12/);
    assert.ok(!sem.includes('class="dica') && !sem.includes('115'));
  }
});

// 30/12/2026: o dono viu a mesma capa três vezes na vitrine e duas ETB de 30 anos no fim do post
test('o mesmo produto em outro anúncio aparece uma vez: na vitrine, no fim do post e nas fixas', () => {
  const p = (n, extra = {}) => ({ ...produto, id: `MLB${n}`, chave: `chave ${n}`, nome: `Produto ${n}`, imagem: `https://http2.mlstatic.com/p-${n}.jpg`, dias: 20, ...extra });
  const vistos = vitrine({ produtos: [p(1), p(2, { chave: 'chave 1' }), p(3, { imagem: 'https://http2.mlstatic.com/p-1.jpg' }), p(4)] });
  assert.equal(vistos.split('class="comprar"').length - 1, 2, 'gêmeo pela chave e gêmeo pela foto ficam de fora');
  assert.match(vistos, /Produto 1.*Produto 4/s);

  const doPost = { ...post, produtos: [p(1)], tema: { nome: 'latas', ofertas: [p(5, { chave: 'chave 1' }), p(6), p(7, { chave: 'chave 6' }), p(8, { agora: { pausado: true, preco: 10, em: '2026-12-30T10:00:00Z' } }), p(9)] } };
  const fim = fimDoPost(doPost, []);
  assert.match(fim, /Produto 6.*Produto 9/s);
  assert.doesNotMatch(fim, /Produto 5|Produto 7|Produto 8/, 'gêmeo do post, gêmeo de outra sugestão e anúncio sem estoque não são sugestão');

  const comFixas = fimDoPost({ ...post, produtos: [p(1)], tema: null }, [p(11, { chave: 'chave 1' }), p(12), p(13), p(14)]);
  assert.doesNotMatch(comFixas, /Produto 11/);
  assert.match(comFixas, /Produto 12/);
});

test('página Preços: um por produto, por tipo, só com oferta e link do Mercado Livre; some quando há poucos produtos', () => {
  const p = (id, nome, extra = {}) => ({ ...produto, id, nome, imagem: null, ...extra });
  const fixas = [p('MLB1', 'Blister Triplo Reinado Delta', { dias: 9 }), p('MLB2', 'Booster Box Reinado Delta', { dias: 3 }), p('MLB3', 'Deck Box Estilo Gameboy'), p('MLB4', 'Blister Quádruplo Seel', { dias: 20 })];
  const posts = [{ ...post, produtos: [p('MLB1', 'Blister Triplo Reinado Delta'), p('MLB5', 'Deck EX Melmetal', { preco: null }), p('MLB6', 'Baralho Umbreon', { link: 'https://exemplo.com/x' })], tema: { nome: 'decks', ofertas: [p('MLB7', 'Lata Charizard')] } }];
  assert.deepEqual(produtosComPreco({ posts, fixas }).map((x) => x.id), ['MLB1', 'MLB2', 'MLB3', 'MLB4', 'MLB7'], 'sem preço e link de fora não entram; repetido entra uma vez');
  const h = paginaDePrecos({ posts, fixas, geradoEm: '2026-12-30T18:00:00Z' });
  assert.deepEqual([...h.matchAll(/<h2 id="tipo-\d+">([^<]+)</g)].map((m) => m[1]), ['Blisters e boosters', 'Boxes e combos', 'Latas', 'Acessórios']);
  assert.ok(h.indexOf('Quádruplo Seel') < h.indexOf('Triplo Reinado'), 'o que mais volta vem primeiro');
  assert.match(h, /rel="sponsored nofollow noopener"/);
  assert.match(h, /Preços lidos em 30\/12 às 15h00/);
  const comTabela = paginaDePrecos({ posts, fixas, tabela: { em: '2026-12-27T23:59:00Z', itens: [p('MLB20', 'Lata Pikachu', { dias: 40 }), p('MLB1', 'Blister Triplo Reinado Delta')] } });
  assert.match(comTabela, /Lata Pikachu/);
  assert.equal(comTabela.split('class="nome">Blister Triplo Reinado Delta<').length - 1, 1, 'o que está na tabela e nas fixas aparece uma vez');
  assert.match(comTabela, /refeita todo domingo à noite; a última foi em 27 de dezembro de 2026/);
  assert.equal(paginaDePrecos({ posts: [], fixas: fixas.slice(0, 2) }), null);
  const site = montarSite({ posts, fixas });
  assert.match(site['index.html'], /href="\/precos\/"/);
  assert.match(site['sitemap.xml'], /\/precos\//);
  assert.doesNotMatch(montarSite({ posts })['index.html'], /href="\/precos\/"/, 'sem a página, o menu não aponta para ela');
});

test('índice do post conta o título que é só um produto, com o nome dele', () => {
  const h = paginaDo({ corpo: 'Começo.\n\n## Um\n\nA\n\n## [[MLB81506699]]\n\nB\n\n## Três\n\nC', produtos: [produto] });
  const indice = [...h.matchAll(/<li><a href="#parte-(\d)">([^<]+)<\/a><\/li>/g)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(indice, ['1 Um', '2 Blister Triplo Reinado Delta', '3 Três']);
});

test('foto do Mercado Livre vem no tamanho em que aparece, e endereço fora do formato fica como veio', () => {
  const base = 'https://http2.mlstatic.com/D_NQ_NP_2X_695439-MLA123980324447_122026-P.jpg';
  assert.equal(fotoEm(base, 'I', true), 'https://http2.mlstatic.com/D_NQ_NP_2X_695439-MLA123980324447_122026-I.webp');
  assert.equal(fotoEm(base, 'O'), 'https://http2.mlstatic.com/D_NQ_NP_695439-MLA123980324447_122026-O.webp');
  assert.equal(fotoEm('https://http2.mlstatic.com/D_Q_NP_1-MLB2_3-F.webp', 'V'), 'https://http2.mlstatic.com/D_Q_NP_1-MLB2_3-V.webp');
  assert.equal(fotoEm('https://http2.mlstatic.com/foto-AB.jpg', 'I', true), 'https://http2.mlstatic.com/foto-AB.jpg');
  assert.equal(fotoEm('https://exemplo.com/D_NQ_NP_1-MLB2_3-F.webp', 'V'), null);
  const tres = [1, 2, 3].map((n) => ({ ...produto, id: `MLB${n}`, chave: `chave ${n}`, nome: `Lata ${n}`, imagem: base.replace('695439', `69543${n}`), dias: 20 }));
  const html = paginaDePrecos({ posts: [], fixas: [], tabela: { em: '2026-12-27T23:59:00Z', itens: tres } }) ?? '';
  assert.ok(html.includes('_NP_2X_695431-MLA123980324447_122026-I.webp'), 'miniatura de 180 px na tabela');
  assert.ok(!html.includes('-P.jpg'), 'a tabela não baixa mais a foto de 500 px para uma miniatura');
});
