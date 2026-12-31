# Blog da Pokémon TCG Promo

Site estático, sem dependências. Lê os posts que o dono publicou no painel (`/blog/publicados.json`) e monta as páginas.

- Prévia no computador: `node blog/gerar.mjs blog/exemplo.json` e abrir `blog/dist` (config `blog-local` em `.claude/launch.json`).
- Testes: `node --test blog/gerar.test.mjs`.
- Visual: `publico/estilo.css` e `publico/cena.js`. A primeira tela é o booster real da coleção mais nova, que rasga com a rolagem e solta os 5 posts mais novos. Antes de rasgar, um risco de luz corre pelo lacre e estoura em clarão; as cartas saem de trás do pacote e só passam para a frente depois que ele cai. No celular não há sombra por filtro nem pacote borrado na frente: no iPhone isso virava uma caixa escura. O fundo é um céu que passa do dia para a noite com a rolagem: sol atrás do booster, fim de tarde, pôr do sol, anoitecer e noite com lua e estrelas, com nuvens em camadas. As cores e a posição do sol de cada parte ficam em `CEU`, no `gerar.mjs`. Cada post vira uma carta: `visual.mjs` escolhe o Pokémon e as cores, sozinho.
- **Coleção nova:** `node blog/booster.mjs "Nome da coleção" frente.png [outra.png ...]` recorta o fundo branco e troca os boosters da abertura (até 4 artes, de frente, em português). Depois, `node blog/social.mjs inicio` refaz a imagem de compartilhamento. Os dados ficam em `colecao.json`.
- **Ordem da página inicial:** abertura, "Comece por aqui" (3 posts com os assuntos), todos os posts, promoções que sempre voltam e, só no fim, o convite para o grupo.
- **Ordem do post:** vitrine com foto, preço e link dos produtos; texto, com um convite curto no meio; promoções que sempre voltam; próximos posts; convite para o grupo no fim.
- **Cartas mais valiosas** (`cartas` em cada post do arquivo do painel): 5 ou 10 cartas da coleção de que o post trata, entre a vitrine e o texto, com o menor e o maior valor. Só aceita foto do `assets.tcgdex.net`; carta sem foto mostra o nome. Ver a Decisão 119.
- **Promoções que sempre voltam** (`fixas` no arquivo do painel): produtos que saíram nos grupos em 10 dias diferentes ou mais nos últimos 90, vistos há no máximo 7. O link é de afiliado, com a etiqueta do blog. No post, não repete o que ele já mostra.
- **Convite do fim:** as 5 últimas ofertas dos grupos, em formato de conversa (`grupo` no arquivo do painel). O link de compra fica de fora de propósito.
- Imagem de compartilhamento: uma por carta, em `publico/social/`. Entrou Pokémon novo em `visual.mjs`? Rode `node blog/social.mjs` no computador.
- Quem pede menos movimento no aparelho, ou está sem JavaScript, vê a mesma página parada.
- Bibliotecas em `publico/vendor/` (copiadas do npm): GSAP e ScrollTrigger 3.15.1 (licença padrão da GSAP, uso gratuito) e Lenis 1.3.32 (MIT). Fonte Archivo (OFL). Artes oficiais vindas da PokéAPI. As fotos de produto são as dos anúncios do Mercado Livre.
- Montar com os posts reais: `node blog/gerar.mjs`.

## Como vai para o ar

- Site publicado pelo GitHub Pages a partir do repositório público `cardoso-ix/pokemon-tcg-blog`. O `publicar.yml` monta de hora em hora com os posts que o dono publicou.
- O código de origem fica no repositório do sistema. O público recebe só uma cópia, sem histórico (`enviar.sh`).
- Endereço: `blog.pokemontcgpromo.online`. No DNS: tipo `CNAME`, nome `blog`, destino `cardoso-ix.github.io`.

O GitHub desliga tarefas agendadas em repositório público depois de 60 dias sem alteração. Se o blog parar de atualizar, religar em Actions.
