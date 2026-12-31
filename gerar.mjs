/**
 * Monta o site do blog em `dist/` a partir dos posts que o dono publicou no painel. Sem dependências.
 * Uso: `node gerar.mjs` (lê o painel) ou `node gerar.mjs exemplo.json` (prévia no computador).
 * Se o painel não responder, falha: o site no ar fica como estava.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { escolherCartas } from './visual.mjs';

const FONTE = 'https://painel.108-174-145-77.sslip.io/blog/publicados.json';
const AVISO_DE_VISITA = 'https://painel.108-174-145-77.sslip.io/api/webhooks/origem';
const SITE = 'https://blog.pokemontcgpromo.online';
const SITE_OFICIAL = 'https://pokemontcgpromo.online';
const GRUPO = 'https://pokemontcgpromo.online/?utm_source=blog&utm_medium=blog&utm_campaign=blog';
const IMAGEM = `${SITE}/social/inicio.jpg`;
const TIPOS = { top: 'Lista', guia: 'Guia', analise: 'Análise', 'vale-a-pena': 'Vale a pena?', lancamentos: 'Lançamentos' };

const aqui = path.dirname(fileURLToPath(import.meta.url));
/** Coleção em destaque: o pacote que rasga e as cores da luz. Trocada por `booster.mjs`. */
const COLECAO = JSON.parse(fs.readFileSync(path.join(aqui, 'colecao.json'), 'utf8'));
/** Escapa para HTML e cola o "R$" no número, para o valor não quebrar de linha. */
const esc = (t) => String(t ?? '').replace(/R\$ (?=\d)/g, 'R$\u00a0').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const quando = (iso, opcoes) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...opcoes }).format(new Date(iso));
const dia = (iso) => quando(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const diaEHora = (iso) => `${quando(iso, { day: '2-digit', month: '2-digit' })} às ${quando(iso, { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}`;

/** Só anúncio do Mercado Livre em HTTPS vira link; qualquer outra coisa é ignorada. */
export function linkSeguro(url) {
  try {
    const u = new URL(url);
    const ok = u.protocol === 'https:' && (u.hostname === 'meli.la' || u.hostname === 'mercadolivre.com.br' || u.hostname.endsWith('.mercadolivre.com.br'));
    return ok ? u.href : null;
  } catch {
    return null;
  }
}

/** Foto do anúncio, só do servidor de imagens do Mercado Livre. */
export function fotoSegura(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'http2.mlstatic.com' ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * A mesma foto do Mercado Livre no tamanho em que ela aparece. O servidor de imagens entrega cada foto em vários
 * tamanhos, trocando a letra do fim: I = 90 px, V = 320 px, O = 500 px; com "2X_" na frente, o dobro. Antes a miniatura
 * de 56 px da tabela baixava 137 KB por foto, e os cartões, 140 KB (30/12/2026). Endereço fora desse formato fica como veio.
 */
export const fotoEm = (url, letra, dobro = false) =>
  fotoSegura(url)?.replace(
    /\/D_(N?Q)_NP_(?:2X_)?([^/]+)-[A-Z]\.(?:jpe?g|webp|png)$/,
    (_, q, id) => `/D_${q}_NP_${dobro ? '2X_' : ''}${id}-${letra}.webp`,
  ) ?? null;
/** 180 px: miniatura das tabelas. */
const fotoMiniatura = (url) => fotoEm(url, 'I', true);
/** 320 px: figura das cartas de post. */
const fotoPequena = (url) => fotoEm(url, 'V');
/** 500 px: mensagens do celular e figura dos guias. */
const fotoMedia = (url) => fotoEm(url, 'O');
/** 640 px: cartões de produto e vitrine. */
const fotoGrande = (url) => fotoEm(url, 'V', true);

/** Preço do momento no Mercado Livre, quando o painel conseguiu ler há pouco. */
const precoAgora = (p) => (p.agora && !p.agora.pausado && p.agora.preco > 0 && p.agora.em ? p.agora : null);

/** Régua do menor ao maior preço dos grupos em 90 dias, com a posição do preço de agora (ou da última oferta). */
function regua(p) {
  const agora = precoAgora(p);
  const preco = agora?.preco ?? p.preco;
  if (!(p.menorPreco > 0 && p.maiorPreco > p.menorPreco) || (!agora && (preco < p.menorPreco || preco > p.maiorPreco))) return '';
  const pos = Math.min(100, Math.max(0, Math.round(((preco - p.menorPreco) / (p.maiorPreco - p.menorPreco)) * 100)));
  return `<div class="regua" style="--pos:${pos}%"><span class="trilho"><i></i></span><span class="pontas"><span>Menor ${reais(p.menorPreco)}</span><span>Maior ${reais(p.maiorPreco)}</span></span></div>`;
}

/** O preço grande é o de agora no Mercado Livre; o do grupo vem embaixo. Sem leitura recente, fica só o do grupo, com a data. */
function blocoDePreco(p) {
  const agora = precoAgora(p);
  if (agora) return `<p class="preco"><strong>${reais(agora.preco)}</strong><span>Mercado Livre, ${diaEHora(agora.em)}</span></p><p class="no-grupo">No grupo: <b>${reais(p.preco)}</b> em ${quando(p.vistoEm, { day: '2-digit', month: '2-digit' })}</p>`;
  return `<p class="preco"><strong>${reais(p.preco)}</strong><span>no grupo em ${diaEHora(p.vistoEm)}</span></p>${p.agora?.pausado ? '<p class="no-grupo">Anúncio sem estoque agora.</p>' : ''}`;
}
const blocoDaDica = (p) => (precoAgora(p) && ['comprar', 'normal', 'esperar'].includes(p.dica?.tipo) ? `<p class="dica ${p.dica.tipo}">${esc(p.dica.texto)}</p>` : '');
/** Resumo da ficha técnica do deck. */
const blocoDaFicha = (p) =>
  p.ficha ? `<dl class="ficha"><div><dt>Dificuldade</dt><dd>${esc(p.ficha.dificuldade)}</dd></div>${p.ficha.fraqueza ? `<div><dt>Fraqueza</dt><dd>${esc(p.ficha.fraqueza)}</dd></div>` : ''}${typeof p.ficha.torneio === 'boolean' ? `<div><dt>Torneio Standard</dt><dd>${p.ficha.torneio ? 'vale' : 'não vale'}</dd></div>` : ''}</dl>` : '';

export function cartao(p) {
  const nome = esc(p.nome ?? 'Produto');
  const link = linkSeguro(p.link);
  if (!(p.preco > 0) || !p.vistoEm || !link) {
    return `<aside class="produto sem-oferta"><h3>${nome}</h3><p>Sem oferta recente nos nossos grupos. <a href="${esc(GRUPO)}">Entre no grupo</a> para saber quando voltar.</p></aside>`;
  }
  const foto = fotoGrande(p.imagem);
  const menor = p.menorPreco > 0 && p.menorPreco < p.preco ? `<p class="menor">Já saiu por ${reais(p.menorPreco)} no grupo nos últimos 90 dias.</p>` : '';
  return `<aside class="produto${foto ? ' com-foto' : ''}">${foto ? `<span class="foto"><img src="${esc(foto)}" alt="" width="480" height="480" loading="lazy" referrerpolicy="no-referrer"></span>` : ''}<div class="dados"><h3>${nome}</h3>${blocoDaFicha(p)}${blocoDePreco(p)}${regua(p) || menor}${blocoDaDica(p)}<a class="comprar" href="${esc(link)}" rel="sponsored nofollow noopener" target="_blank">Ver preço no Mercado Livre</a></div></aside>`;
}

/** Markdown reduzido: título, lista, negrito e `[[MLB...]]`. O texto é escapado antes: HTML nunca passa. */
export function corpoEmHtml(corpo, produtos) {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  const linha = (t) =>
    esc(t)
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[\[(\w+)\]\]/g, (_, id) => `<strong>${esc(porId.get(id)?.nome ?? 'produto')}</strong>`);
  const saida = [];
  let secoes = 0;
  let lista = null;
  const fechar = () => {
    if (lista) saida.push(`</${lista}>`);
    lista = null;
  };
  for (const bruta of String(corpo).split('\n')) {
    const l = bruta.trim();
    const item = l.match(/^(?:([-*])|\d+\.)\s+(.*)/);
    if (item) {
      const tipo = item[1] ? 'ul' : 'ol';
      if (lista !== tipo) {
        fechar();
        saida.push(`<${tipo}>`);
        lista = tipo;
      }
      saida.push(`<li>${linha(item[2])}</li>`);
      continue;
    }
    if (!l) continue;
    fechar();
    const produto = l.match(/^\[\[(\w+)\]\]$/);
    const titulo = l.match(/^(#{1,4})\s+(.*)/);
    if (produto) saida.push(porId.has(produto[1]) ? cartao(porId.get(produto[1])) : '');
    else if (titulo) saida.push(titulo[1].length > 2 ? `<h3>${linha(titulo[2])}</h3>` : `<h2 id="parte-${++secoes}">${linha(titulo[2])}</h2>`);
    else saida.push(`<p>${linha(l)}</p>`);
  }
  fechar();
  return saida.join('\n');
}

// Só conta no endereço de verdade: prévia no computador não entra nos números
const contador = `<script>(function(){if(location.hostname!==${JSON.stringify(new URL(SITE).hostname)})return;var h=${JSON.stringify(AVISO_DE_VISITA)};function o(){try{var u=new URLSearchParams(location.search).get('utm_source');if(u)return u;var r=new URL(document.referrer).hostname;if(r===location.hostname)return'blog';var m=r.match(/(google|instagram|facebook|youtube|tiktok|whatsapp)\\./);return m?m[1]:'direto'}catch(e){return'direto'}}
function s(e){try{navigator.sendBeacon(h,new Blob([JSON.stringify({evento:e,utm_source:o(),utm_medium:'blog',utm_campaign:'blog'})],{type:'text/plain'}))}catch(x){}}
s('page_view');document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;if(a.classList.contains('comprar'))s('clique_ml');else if(a.hostname==='pokemontcgpromo.online')s('clique_grupo')})})()</script>`;

const minutos = (p) => Math.max(1, Math.round(String(p.corpo).split(/\s+/).length / 200));
const tipo = (p) => esc(TIPOS[p.categoria] ?? 'Post');
const cores = (c) => `--cor:${c.cor};--fundo-carta:${c.fundo}`;

/**
 * A figura do post: a foto do primeiro produto dele, em fundo branco, como nos cartões de oferta. Era um Pokémon
 * sorteado, sem relação com o assunto (30/12/2026). Post sem foto de produto usa o selo do grupo.
 */
const capaDoPost = (p) => (p.produtos ?? []).map((x) => fotoSegura(x.imagem)).find(Boolean) ?? null;
const figura = (c, classe, pressa = false) =>
  `<span class="${classe}${c.foto ? ' de-produto' : ' de-selo'}"${classe === 'guia-arte' ? ' aria-hidden="true"' : ''}><img src="${c.foto ? esc(classe === 'carta-arte' ? fotoPequena(c.foto) : fotoMedia(c.foto)) : '/arte/selo.webp'}" alt="" width="480" height="480"${pressa ? '' : ' loading="lazy"'} decoding="async"${c.foto ? ' referrerpolicy="no-referrer"' : ''}></span>`;

/** A carta do post. `nivel` é o título (h2/h3); sem link vira só a figura da página do post. */
function carta(p, c, { nivel = 'h3', link = true, pressa = false } = {}) {
  const frente = `<span class="frente"><span class="carta-topo"><b>${tipo(p)}</b><span>${minutos(p)} min</span></span>${figura(c, 'carta-arte', pressa)}${link ? `<${nivel}>${esc(p.titulo)}</${nivel}>` : ''}<span class="carta-pe"><time datetime="${esc(p.publicadoEm)}">${quando(p.publicadoEm, { day: '2-digit', month: '2-digit', year: 'numeric' })}</time></span><span class="holo"></span></span>`;
  const corpo = `<span class="miolo">${frente}<span class="verso"><img src="/arte/selo.webp" alt="" width="320" height="320" loading="lazy" decoding="async"></span></span>`;
  return link ? `<a class="carta" href="/${esc(p.slug)}/" style="${cores(c)}">${corpo}</a>` : `<div class="carta carta-solta" style="${cores(c)}" aria-hidden="true">${corpo}</div>`;
}

const versao = Date.now().toString(36);
const booster = (n) => `/arte/boosters/${n}.webp?v=${versao}`;
/** Luz de cada parte da página: duas cores, intensidade e onde ela fica na tela. A troca de uma para a outra é gradual. */
/** O céu de cada parte: cor do astro, do alto e do horizonte, brilho, posição (x, y) e tamanho do astro, raios (0 a 1) e noite (0 a 1). */
const luz = (astro, alto, horizonte, brilho, x, y, tamanho, raios = 0, noite = 0) => ` data-luz="${[astro, alto, horizonte, brilho, x, y, tamanho, raios, noite].join(',')}"`;
/** O dia passa com a rolagem: sol atrás do booster, fim de tarde, pôr do sol, anoitecer (astro abaixo da tela) e noite com lua. */
const CEU = {
  sol: luz('#ffd35c', '#0f5fb4', '#f0a04e', 0.94, 0.75, 0.45, 0.28, 0.4),
  tarde: luz('#ffb04a', '#23508c', '#e2703a', 0.82, 0.83, 0.5, 0.14),
  poente: luz('#ff8a40', '#3b2f74', '#e2583a', 0.82, 0.72, 0.72, 0.19),
  anoitecer: luz('#f58d9c', '#131a45', '#5a2f5e', 0.85, 0.6, 1.3, 0.12, 0, 0.55),
  noite: luz('#cfe0ff', '#060c22', '#16305c', 0.95, 0.47, 0.2, 0.075, 0, 1)
};
/** Booster desfocado que passa entre duas partes da página, para elas não terminarem em corte. */
const solto = (n, lado) => (n <= COLECAO.boosters ? `<div class="solto ${lado}" aria-hidden="true"><img src="${booster(n)}" alt="" width="520" height="${Math.round(520 * COLECAO.proporcao)}" loading="lazy" decoding="async"></div>` : '');
/** A página "Preços" só existe com produtos bastantes: sem ela, o menu e os botões não apontam para lá. `montarSite` decide. */
let temPrecos = false;
function pagina({ titulo, descricao, caminho, conteudo, extra = '', classe = '', estilo = '', imagem = IMAGEM }) {
  const url = `${SITE}${caminho}`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#080b16">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(descricao)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${imagem}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="pt_BR"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32"><link rel="icon" href="/favicon.png" type="image/png" sizes="192x192"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fontes/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/estilo.css?v=${versao}">
<script>if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('anima');addEventListener('load',function(){if(!window.cenaPronta)document.documentElement.classList.remove('anima')})</script>
<script defer src="/vendor/gsap.min.js"></script><script defer src="/vendor/ScrollTrigger.min.js"></script><script defer src="/vendor/lenis.min.js"></script><script defer src="/cena.js?v=${versao}"></script>
${extra}</head>
<body class="${classe}"${estilo ? ` style="${estilo}"` : ''}>
<canvas class="luz" aria-hidden="true"></canvas>
<a class="pular" href="#conteudo">Ir para o texto</a>
<header class="topo"><a class="marca" href="/"><img src="/arte/selo.webp" width="44" height="44" alt=""><span>Pokémon <b>TCG Promo</b></span></a><nav class="topo-menu"><a href="/#posts">Posts</a>${temPrecos ? '<a class="menu-precos" href="/precos/">Preços</a>' : ''}<a class="botao" href="${GRUPO}">Entrar no grupo</a></nav></header>
<main id="conteudo">
${conteudo}
</main>
<footer class="rodape">
<p class="rodape-marca"><b>Pokémon <span>TCG Promo</span></b>Curadoria e alertas de cartas Pokémon no WhatsApp.</p>
<nav aria-label="Rodapé"><a href="https://www.mercadolivre.com.br/social/caed1312314" target="_blank" rel="noopener">Loja no Mercado Livre</a><a href="${SITE_OFICIAL}/">Site oficial</a><a href="${SITE_OFICIAL}/privacidade">Privacidade</a><a href="${SITE_OFICIAL}/termos">Termos</a></nav>
<div class="creditos">
<p><strong>Aviso de Isenção:</strong> As transações e pagamentos ocorrem diretamente nas plataformas de destino (Mercado Livre). O Pokémon TCG Promo atua exclusivamente na curadoria e divulgação de ofertas como participante de programas de afiliados oficiais.</p>
<p>Este site e este serviço não possuem qualquer vínculo comercial, patrocínio ou endosso oficial da Meta Platforms, Inc. (Facebook, Instagram, WhatsApp) ou da Nintendo / The Pokémon Company / Creatures Inc. / GAME FREAK inc. Pokémon é marca registrada de seus respectivos detentores.</p>
<p>© ${new Date().getFullYear()} Pokémon TCG Promo. Todos os direitos reservados.</p>
</div>
</footer>
${contador}
</body>
</html>
`;
}

/** Quantos posts o leque da abertura mostra. Com até esse número, a página inicial não lista os mesmos posts de novo. */
const NO_LEQUE = 5;

function abertura(posts, cartas) {
  const novos = posts.slice(0, NO_LEQUE);
  const haMais = posts.length > NO_LEQUE;
  const voam = [2, 3, 4].filter((n) => n <= COLECAO.boosters);
  return `<section class="abre"${haMais ? '' : ' id="posts"'}${CEU.sol} style="--booster:url(${booster(1)});--alto:${COLECAO.proporcao}"><div class="palco">
<div class="voam" aria-hidden="true">${voam.map((n) => `<div class="voa voa${n}"><img src="${booster(n)}" alt="" width="520" height="${Math.round(520 * COLECAO.proporcao)}" decoding="async"></div>`).join('')}</div>
<div class="abre-texto"><h1>O que comprar e quanto pagar em Pokémon TCG</h1><p>Guias e comparações com os preços que já saíram nos nossos grupos.</p><div class="acoes"><a class="botao" href="#ultimos" data-abrir>Abrir o pacote</a>${haMais ? '<a class="botao vazado" href="#posts">Ver todos os posts</a>' : ''}</div></div>
<div class="pacote" aria-hidden="true"><div class="pacote-3d"><div class="rasgo"></div><div class="bolsa"><img src="${booster(1)}" alt="" width="900" height="${Math.round(900 * COLECAO.proporcao)}" fetchpriority="high"><span class="brilho"></span></div><div class="lacre"><img src="${booster(1)}" alt="" width="900" height="${Math.round(900 * COLECAO.proporcao)}"></div><div class="corte"><b></b><u></u></div><i class="clarao"></i></div></div>
<div class="leque" id="ultimos"><h2>Os posts mais novos</h2><div class="leque-cartas">${novos.map((p) => carta(p, cartas.get(p.slug), { pressa: true })).join('')}</div></div>
</div></section>`;
}

const hora = (iso) => quando(iso, { hour: '2-digit', minute: '2-digit' });

/** Uma oferta real como saiu no grupo. O link de compra fica de fora: é o motivo para entrar. */
function mensagem(o) {
  const foto = fotoMedia(o.imagem);
  return `<div class="msg">${foto ? `<img src="${esc(foto)}" alt="" width="500" height="500" loading="lazy" referrerpolicy="no-referrer">` : ''}<p>📦 <b>${esc(o.nome)}</b></p><p>🔥 <b>Por apenas: ${reais(o.preco)}</b></p>${o.cupom ? '<p>🎟️ Com cupom</p>' : ''}<p class="msg-link">🛒 Link de compra no grupo</p><time datetime="${esc(o.em)}">${hora(o.em)}</time></div>`;
}

/** Fim de toda página: o convite para o grupo, com as últimas ofertas de verdade, da mais antiga para a mais nova. */
function convite(grupo) {
  let ultimoDia = '';
  const conversa = [...grupo].reverse().map((o) => {
    const d = quando(o.em, { day: 'numeric', month: 'long' });
    const chip = d === ultimoDia ? '' : `<p class="dia">${d}</p>`;
    ultimoDia = d;
    return chip + mensagem(o);
  });
  const celular = grupo.length < 3 ? '' : `<div class="celular"><div class="conversa-topo"><img src="/arte/selo.webp" alt="" width="40" height="40" loading="lazy"><span><b>Pokémon TCG Promo</b>Grupo de ofertas</span></div><div class="conversa" tabindex="0" role="region" aria-label="Últimas ofertas do grupo"><div class="conversa-trilho">${conversa.join('')}</div></div></div>`;
  return `<section class="convite${celular ? ' com-celular' : ''}" id="grupo"${CEU.noite}><div class="convite-texto"><h2>A oferta chega antes no grupo</h2><p>${celular ? 'Estas foram as últimas a sair no WhatsApp, com o preço e a hora. O link de compra fica lá dentro, e entrar é grátis.' : 'Avisamos no WhatsApp quando o preço cai. É grátis.'}</p><a class="botao" href="${esc(GRUPO)}">Entrar no grupo</a></div>${celular}</section>`;
}

/** Cartão de produto da vitrine e das promoções fixas: foto, preço, nome e botão de compra. */
function cartaoDeCompra(x, detalhe = '') {
  const foto = fotoGrande(x.imagem);
  const baixo = x.menorPreco > 0 && (precoAgora(x)?.preco ?? x.preco) <= x.menorPreco && x.maiorPreco > x.menorPreco;
  return `<li><span class="foto">${foto ? `<img src="${esc(foto)}" alt="" width="480" height="480" loading="lazy" referrerpolicy="no-referrer">` : ''}${baixo ? '<b class="selo">Menor preço em 90 dias no grupo</b>' : ''}</span>${blocoDePreco(x)}<h3>${esc(x.nome)}</h3>${blocoDaDica(x)}${detalhe}<a class="comprar" href="${esc(linkSeguro(x.link))}" rel="sponsored nofollow noopener" target="_blank">Ver no Mercado Livre<span class="so-leitor">: ${esc(x.nome)}</span></a></li>`;
}
const compravel = (x) => x.preco > 0 && x.vistoEm && linkSeguro(x.link);

/** O mesmo produto em outro anúncio (outra loja) aparece uma vez: o painel manda a `chave`, e a mesma foto também conta. */
export function semGemeos(lista, vistos = new Set()) {
  return lista.filter((x) => {
    const marcas = [x.chave ?? x.id, ...(x.imagem ? [`foto:${x.imagem}`] : [])];
    if (marcas.some((m) => vistos.has(m))) return false;
    for (const m of marcas) vistos.add(m);
    return true;
  });
}

/** Produtos do post logo no começo. Produto sem oferta recente fica de fora. */
export function vitrine(p) {
  const lista = semGemeos(p.produtos.filter(compravel)).slice(0, 12);
  if (!lista.length) return '';
  // Dois ou mais: tabela para comparar de uma vez (30/12/2026). A foto grande de cada um continua no texto, no cartão do produto
  if (lista.length > 1) return `<section class="vitrine comparar" aria-labelledby="vitrine"><h2 id="vitrine">Compare os preços</h2><table class="precos">${CABECA_DE_PRECOS}<tbody>${lista.map(linhaDePreco).join('\n')}</tbody></table></section>`;
  return `<section class="vitrine" aria-labelledby="vitrine"><h2 id="vitrine">Produtos deste post</h2><ul class="cartoes">${lista.map((x) => cartaoDeCompra(x)).join('')}</ul></section>`;
}

/** Foto de carta, só do servidor de imagens do TCGdex. O painel manda o endereço sem o tamanho. */
const cartaSegura = (url) => (/^https:\/\/assets\.tcgdex\.net\/[\w./-]+$/.test(String(url ?? '')) ? String(url) : null);
const semCentavos = (v) => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;

/** As cartas mais valiosas da coleção de que o post trata, com o menor e o maior valor. Quem lê o valor é o painel, uma vez por dia. */
export function cartasValiosas(p) {
  return (p.cartas ?? [])
    .map((c, n) => {
      const itens = (c.itens ?? []).filter((x) => x.nome && x.minimo > 0 && x.maximo >= x.minimo);
      if (itens.length < 3 || !c.em) return '';
      const linhas = itens.map((x) => {
        const foto = cartaSegura(x.imagem);
        const valor = x.maximo > x.minimo ? `${semCentavos(x.minimo)} a ${semCentavos(x.maximo)}` : semCentavos(x.minimo);
        const detalhe = [x.raridade, x.numero ? `nº ${x.numero}` : ''].filter(Boolean).join(', ');
        return `<li><span class="rara-foto${foto ? '' : ' sem-foto'}">${foto ? `<img src="${esc(foto)}/low.webp" srcset="${esc(foto)}/low.webp 245w, ${esc(foto)}/high.webp 600w" sizes="(max-width:760px) 40vw, 15rem" alt="" width="245" height="337" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : `<b aria-hidden="true">${esc(x.nome)}</b>`}</span><h3>${esc(x.nome)}</h3><p class="rara-valor">${esc(valor)}</p><p class="rara-tipo">${esc(detalhe)}</p></li>`;
      });
      return `<section class="raras" aria-labelledby="raras-${n + 1}"><h2 id="raras-${n + 1}">As ${itens.length} cartas mais valiosas ${esc(c.da ?? `de ${c.colecao}`)}</h2><ol>${linhas.join('')}</ol><p class="raras-nota">De quanto a quanto cada carta é vendida em média nos Estados Unidos e na Europa, com o valor convertido para reais em ${quando(c.em, { day: '2-digit', month: '2-digit', year: 'numeric' })}. No Brasil, em português, o preço pode ser outro. São cartas raras: a maioria dos pacotes não traz nenhuma delas. Fonte: TCGdex, com preços do TCGplayer e do Cardmarket.</p></section>`;
    })
    .join('');
}

function faixaDeOfertas(titulo, sub, lista) {
  const cartoes = lista.map((x) => cartaoDeCompra(x, `<p class="volta">Saiu em ${x.dias} dos últimos 90 dias</p>${regua(x)}`));
  return `<section class="fixas faixa"${CEU.anoitecer}><h2>${titulo}</h2><p class="sub">${sub}</p><ul class="cartoes">${cartoes.join('')}</ul>${temPrecos ? '<p class="ver-precos"><a class="botao vazado" href="/precos/">Ver a tabela de preços</a></p>' : ''}</section>`;
}

/** Promoções que voltam toda semana nos grupos. No post, só as que ele ainda não mostrou. */
function promocoes(fixas, { fora = [], maximo = 8 } = {}) {
  const lista = fixas.filter((x) => compravel(x) && !fora.includes(x.id)).slice(0, maximo);
  if (lista.length < 3) return '';
  return faixaDeOfertas('Promoções que sempre voltam', 'Os produtos que mais aparecem no nosso grupo. O preço muda várias vezes por dia: confira no anúncio.', lista);
}

/** Fim do post: ofertas do mesmo tipo de produto (post de lata termina com latas). Com menos de duas, entram as promoções fixas. */
export function fimDoPost(p, fixas) {
  // Sem estoque agora não é sugestão; e o que o post já mostra não volta, nem em outro anúncio
  const doPost = new Set();
  semGemeos(p.produtos, doPost);
  const lista = semGemeos((p.tema?.ofertas ?? []).filter((x) => compravel(x) && !x.agora?.pausado), new Set(doPost));
  if (lista.length < 2) return promocoes(semGemeos(fixas, new Set(doPost)), { fora: p.produtos.map((x) => x.id), maximo: 4 });
  return faixaDeOfertas(`Mais ${esc(p.tema.nome)} no nosso grupo`, 'As ofertas mais recentes. O preço muda várias vezes por dia: confira no anúncio.', lista);
}

/** Convite curto no meio do texto, com um motivo que vem do próprio post. */
function chamada(p) {
  const queda = p.produtos
    .filter((x) => x.preco > 0 && x.menorPreco > 0 && x.menorPreco <= x.preco * 0.95)
    .sort((a, b) => a.menorPreco / a.preco - b.menorPreco / b.preco)[0];
  const [titulo, texto] = queda
    ? [`Já saiu por ${reais(queda.menorPreco)} no grupo`, `${queda.nome}: a última oferta foi ${reais(queda.preco)}. Quem está no grupo recebe o aviso assim que o preço cai.`]
    : p.categoria === 'lancamentos'
      ? ['Quer comprar logo que sair?', 'No grupo avisamos assim que aparece a primeira oferta do lançamento.']
      : ['Quer receber as ofertas?', 'Avisamos no WhatsApp quando aparece preço bom em Pokémon TCG.'];
  return `<aside class="chamada"><div><h3>${esc(titulo)}</h3><p>${esc(texto)}</p></div><a class="botao" href="${esc(GRUPO)}">Entrar no grupo grátis</a></aside>`;
}

/** Põe o convite antes da parte do meio; texto com menos de duas partes recebe no fim. */
function comChamada(html, aviso) {
  const partes = [...html.matchAll(/<h2 id="parte-\d+">/g)];
  if (partes.length < 2) return `${html}\n${aviso}`;
  const i = partes[Math.floor(partes.length / 2)].index;
  return `${html.slice(0, i)}${aviso}\n${html.slice(i)}`;
}

/** Partes (títulos) do texto, sem marcação. */
/** Uma entrada por título, na mesma conta do `parte-N` do texto: título que é só um produto leva o nome dele (antes sumia e o índice apontava para a parte errada). */
const partesDo = (p) => {
  const nomes = new Map((p.produtos ?? []).map((x) => [x.id, x.nome]));
  return String(p.corpo)
    .split('\n')
    .map((l) => l.trim().match(/^#{1,2}\s+(.*)/)?.[1])
    .filter((x) => x !== undefined)
    .map((x) => x.replace(/\*\*/g, '').replace(/\[\[(\w+)\]\]/g, (_, id) => nomes.get(id) ?? 'produto').trim() || 'Parte');
};

/** Três posts com resumo e assuntos, para a pessoa já saber o que vai aprender. Guia primeiro; empate fica com o mais novo. */

function comecePorAqui(posts, cartas) {
  const ordem = ['guia', 'analise', 'vale-a-pena', 'top', 'lancamentos'];
  const lista = [...posts].sort((a, b) => ordem.indexOf(a.categoria) - ordem.indexOf(b.categoria)).slice(0, 3);
  const linhas = lista.map((p) => {
    const c = cartas.get(p.slug);
    const partes = partesDo(p).slice(0, 4);
    return `<li style="${cores(c)}">${figura(c, 'guia-arte')}<div class="guia-texto"><p class="guia-tipo">${tipo(p)}, ${minutos(p)} min</p><h3><a href="/${esc(p.slug)}/">${esc(p.titulo)}</a></h3><p>${esc(p.resumo)}</p></div>${partes.length > 1 ? `<div class="guia-partes"><p>Neste post</p><ul>${partes.map((t, n) => `<li><a href="/${esc(p.slug)}/#parte-${n + 1}">${esc(t)}</a></li>`).join('')}</ul></div>` : ''}</li>`;
  });
  return `<section class="guias faixa"${CEU.tarde}><h2>Comece por aqui</h2><ul>${linhas.join('')}</ul></section>`;
}

function fichario(posts, cartas) {
  const usados = Object.keys(TIPOS).filter((t) => posts.some((p) => p.categoria === t));
  const filtros = usados.length > 1 ? `<div class="filtros" role="group" aria-label="Filtrar posts por tipo" hidden><button type="button" aria-pressed="true" data-tipo="">Todos</button>${usados.map((t) => `<button type="button" aria-pressed="false" data-tipo="${t}">${TIPOS[t]}</button>`).join('')}</div>` : '';
  return `${solto(3, 'direita')}<section class="fichario faixa" id="posts"${CEU.poente}><div class="fichario-topo"><h2>Todos os posts</h2>${filtros}</div><ul class="bolsos">${posts.map((p) => `<li data-tipo="${esc(p.categoria)}">${carta(p, cartas.get(p.slug))}</li>`).join('')}</ul></section>`;
}

/** Tipo do produto pelo nome: o painel não manda a categoria. A ordem da conferência importa ("deck box" é acessório, "booster box" é box). */
const TIPOS_DE_PRODUTO = [
  ['Acessórios', /sleeve|top ?loader|fich[aá]rio|[aá]lbum|deck ?box|playmat/i],
  ['Decks', /\bdeck\b|baralho|batalha de liga/i],
  ['Boxes e combos', /bundle|treinador avan|\bbox\b|\bcombo\b/i],
  ['Blisters e boosters', /blister|booster/i],
  ['Latas', /\blata\b/i]
];
const ORDEM_DOS_TIPOS = ['Blisters e boosters', 'Boxes e combos', 'Decks', 'Latas', 'Acessórios', 'Outros'];
const tipoDoProduto = (nome) => TIPOS_DE_PRODUTO.find(([, re]) => re.test(nome))?.[0] ?? 'Outros';

/**
 * A lista da página "Preços": a tabela que o painel refaz todo domingo à noite (`tabela.itens`), mais o que o site já mostra
 * (promoções fixas, produtos dos posts e ofertas do tema). Um por produto.
 */
export function produtosComPreco({ posts, fixas = [], tabela = null }) {
  const todos = [...(tabela?.itens ?? []), ...fixas, ...posts.flatMap((p) => [...(p.produtos ?? []), ...(p.tema?.ofertas ?? [])])];
  return semGemeos(todos.filter(compravel));
}

const CABECA_DE_PRECOS = '<thead><tr><th scope="col">Produto</th><th scope="col">Última no grupo</th><th scope="col">Menor em 90 dias</th><th scope="col">Maior em 90 dias</th><th scope="col">Agora no Mercado Livre</th><th scope="col"><span class="so-leitor">Anúncio</span></th></tr></thead>';

function linhaDePreco(x) {
  const foto = fotoMiniatura(x.imagem);
  const agora = precoAgora(x);
  // Saiu uma vez só (ou sempre pelo mesmo valor): menor e maior são o próprio preço
  const menor = x.menorPreco > 0 ? x.menorPreco : x.preco;
  const maior = x.maiorPreco > 0 ? x.maiorPreco : x.preco;
  return `<tr><th scope="row"><span class="item"><span class="foto">${foto ? `<img src="${esc(foto)}" alt="" width="96" height="96" loading="lazy" referrerpolicy="no-referrer">` : ''}</span><span class="nome">${esc(x.nome)}</span></span></th>
<td data-rotulo="Última no grupo"><b>${reais(x.preco)}</b><small>${quando(x.vistoEm, { day: '2-digit', month: '2-digit' })}</small></td>
<td data-rotulo="Menor em 90 dias">${reais(menor)}</td>
<td data-rotulo="Maior em 90 dias">${reais(maior)}</td>
<td data-rotulo="Agora no Mercado Livre">${agora ? `<b>${reais(agora.preco)}</b><small>${diaEHora(agora.em)}</small>` : `<span class="vazio">${x.agora?.pausado ? 'sem estoque' : 'confira no anúncio'}</span>`}</td>
<td class="acao"><a class="comprar" href="${esc(linkSeguro(x.link))}" rel="sponsored nofollow noopener" target="_blank">Ver anúncio<span class="so-leitor">: ${esc(x.nome)}</span></a></td></tr>`;
}

/** Página "Preços": o que já saiu no grupo, por tipo de produto, do que mais volta para o que menos volta. */
export function paginaDePrecos(dados) {
  const lista = produtosComPreco(dados);
  if (lista.length < 3) return null;
  const blocos = ORDEM_DOS_TIPOS.map((nome) => [nome, lista.filter((x) => tipoDoProduto(x.nome) === nome).sort((a, b) => (b.dias ?? 0) - (a.dias ?? 0))]).filter(([, l]) => l.length);
  const tabelas = blocos.map(
    ([nome, l], i) => `<section class="bloco-precos" aria-labelledby="tipo-${i + 1}"><h2 id="tipo-${i + 1}">${esc(nome)}</h2>
<table class="precos">${CABECA_DE_PRECOS}
<tbody>${l.map(linhaDePreco).join('\n')}</tbody></table></section>`
  );
  return `<section class="precos-topo"><p class="capa-tipo">Tabela de preços</p><h1>Quanto já custou no nosso grupo</h1><p class="resumo">${lista.length} produtos de Pokémon TCG com o preço da última oferta e o menor e o maior valor dos últimos 90 dias. Use para saber se o preço de hoje está bom.</p>${blocos.length > 1 ? `<nav class="precos-atalhos" aria-label="Tipos de produto"><ul>${blocos.map(([nome], i) => `<li><a href="#tipo-${i + 1}">${esc(nome)}</a></li>`).join('')}</ul></nav>` : ''}</section>
${tabelas.join('\n')}
<p class="precos-nota">O preço muda várias vezes por dia: confira no anúncio antes de comprar. Os links são de afiliado. ${dados.tabela?.em ? `A lista de produtos é refeita todo domingo à noite; a última foi em ${dia(dados.tabela.em)}. ` : ''}${dados.geradoEm ? `Preços lidos em ${diaEHora(dados.geradoEm)}.` : ''}</p>`;
}

/** Devolve `{ caminho: conteúdo }` do site inteiro. */
export function montarSite({ posts, grupo = [], fixas = [], geradoEm = null, tabela = null }) {
  const validos = posts.filter((p) => /^[a-z0-9-]{3,80}$/.test(p.slug) && p.publicadoEm);
  const cartas = escolherCartas(validos);
  const precos = paginaDePrecos({ posts: validos, fixas, geradoEm, tabela });
  temPrecos = Boolean(precos);
  for (const p of validos) cartas.get(p.slug).foto = capaDoPost(p);
  const arquivos = {};
  for (const [i, p] of validos.entries()) {
    const c = cartas.get(p.slug);
    const outros = [...validos.slice(i + 1), ...validos.slice(0, i)].slice(0, 3);
    const partes = partesDo(p);
    const dados = { '@context': 'https://schema.org', '@type': 'Article', headline: p.titulo, description: p.resumo, datePublished: p.publicadoEm, dateModified: p.atualizadoEm, inLanguage: 'pt-BR', mainEntityOfPage: `${SITE}/${p.slug}/`, image: IMAGEM, author: { '@type': 'Organization', name: 'Pokémon TCG Promo', url: 'https://pokemontcgpromo.online' } };
    arquivos[`${p.slug}/index.html`] = pagina({
      titulo: `${p.titulo} | Pokémon TCG Promo`,
      descricao: p.resumo,
      caminho: `/${p.slug}/`,
      classe: 'post',
      estilo: cores(c),
      extra: `<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>\n`,
      conteudo: `<div class="progresso" aria-hidden="true"></div>
<article><header class="capa"${luz(c.cor, c.fundo, c.fundo, 1, 0.8, 0.4, 0.12)}><div class="capa-texto"><p class="capa-tipo">${tipo(p)}</p><h1>${esc(p.titulo)}</h1><p class="resumo">${esc(p.resumo)}</p><p class="data">${dia(p.publicadoEm)}, leitura de ${minutos(p)} min. Tem links de afiliado.</p></div>${carta(p, c, { link: false, pressa: true })}</header>
${vitrine(p)}
${cartasValiosas(p)}
<div class="leitura"${luz(c.cor, '#0d1020', c.fundo, 0.6, 0.9, 1.2, 0.12)}>${partes.length > 1 ? `<nav class="partes" aria-label="Partes do post"><ol>${partes.map((t, n) => `<li><a href="#parte-${n + 1}">${esc(t)}</a></li>`).join('')}</ol></nav>` : ''}
<div class="texto">
${comChamada(corpoEmHtml(p.corpo, p.produtos), chamada(p))}
</div></div></article>
${fimDoPost(p, fixas)}
${outros.length ? `<section class="outros faixa"><h2>Próximas cartas</h2><ul class="bolsos">${outros.map((x) => `<li>${carta(x, cartas.get(x.slug))}</li>`).join('')}</ul></section>` : ''}
${convite(grupo)}`
    });
  }
  arquivos['index.html'] = pagina({
    titulo: 'Blog Pokémon TCG Promo: o que comprar e quanto pagar',
    descricao: 'Guias e comparações de produtos Pokémon TCG com o histórico real de preços dos nossos grupos de ofertas.',
    caminho: '/',
    classe: 'inicio',
    conteudo: validos.length
      ? `${abertura(validos, cartas)}${validos.length >= NO_LEQUE + 3 ? comecePorAqui(validos.slice(NO_LEQUE), cartas) : ''}${validos.length > NO_LEQUE ? `${fichario(validos, cartas)}\n${solto(2, 'esquerda')}` : ''}${promocoes(fixas)}
${convite(grupo)}`
      : `<section class="aviso"><h1>O que comprar e quanto pagar em Pokémon TCG</h1><p>O primeiro post sai em breve.</p></section>
${convite(grupo)}`
  });
  if (precos) {
    arquivos['precos/index.html'] = pagina({
      titulo: 'Preços de Pokémon TCG: quanto já custou no nosso grupo | Pokémon TCG Promo',
      descricao: 'Tabela com o preço da última oferta e o menor e o maior valor dos últimos 90 dias de blisters, boxes, decks e acessórios de Pokémon TCG.',
      caminho: '/precos/',
      classe: 'pagina-precos',
      conteudo: `${precos}\n${convite(grupo)}`
    });
  }
  arquivos['404.html'] = pagina({ titulo: 'Página não encontrada | Pokémon TCG Promo', descricao: 'Esta página não existe.', caminho: '/404.html', extra: '<meta name="robots" content="noindex">\n', conteudo: '<section class="aviso"><h1>Esta página não existe</h1><p><a class="botao" href="/">Ver todos os posts</a></p></section>' });
  const urls = [['/', validos[0]?.publicadoEm], ...(precos ? [['/precos/', geradoEm]] : []), ...validos.map((p) => [`/${p.slug}/`, p.atualizadoEm])];
  arquivos['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${SITE}${u}</loc>${d ? `<lastmod>${String(d).slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
  arquivos['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`;
  return arquivos;
}

async function ler(arquivo) {
  if (arquivo) return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const r = await fetch(FONTE, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`O painel respondeu ${r.status}`);
  return r.json();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dados = await ler(process.argv[2]);
  if (!Array.isArray(dados.posts)) throw new Error('Resposta do painel sem a lista de posts');
  // Lista vazia quase sempre é o painel com problema: montar assim apagaria o site inteiro. Para esvaziar de propósito: BLOG_VAZIO=1
  if (!dados.posts.length && process.env.BLOG_VAZIO !== '1') throw new Error('O painel respondeu sem nenhum post. Nada foi montado.');
  const destino = path.join(aqui, 'dist');
  fs.rmSync(destino, { recursive: true, force: true });
  fs.cpSync(path.join(aqui, 'publico'), destino, { recursive: true });
  const arquivos = montarSite(dados);
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(destino, nome)), { recursive: true });
    fs.writeFileSync(path.join(destino, nome), conteudo);
  }
  console.log(`${dados.posts.length} post(s), ${Object.keys(arquivos).length} arquivos em dist/`);
}
