/* Movimento do blog: rolagem suave (Lenis), cenas ligadas à rolagem (GSAP ScrollTrigger) e luz em WebGL.
   Sem JavaScript, ou com "reduzir movimento" ligado, a página mostra tudo parado. */
(function () {
  const raiz = document.documentElement;
  const um = (s, p = document) => p.querySelector(s);
  const todos = (s, p = document) => [...p.querySelectorAll(s)];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anima = !calmo && window.gsap && window.ScrollTrigger && window.Lenis;
  if (anima) window.cenaPronta = true;
  else raiz.classList.remove('anima');

  filtrar();
  navegar();
  brilhar();
  const luz = acender(um('canvas.luz'));
  if (!anima) return;

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const lenis = new window.Lenis({ autoRaf: false, anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  abrirPacote();
  passarConversa();
  passarSoltos();
  virarCartas();
  crescerConvite();
  lerPost();

  /** O pacote vem para o centro, o lacre rasga, as cartas sobem e abrem em leque. */
  function abrirPacote() {
    const abre = um('.abre');
    if (!abre) return;
    const pacote = um('.pacote', abre);
    const leque = um('.leque', abre);
    const mm = gsap.matchMedia();
    let fim = null;
    let cartasAbertas = 0.68;
    mm.add({ largo: '(min-width: 761px)', estreito: '(max-width: 760px)' }, (contexto) => {
      const largo = contexto.conditions.largo;
      const cartas = todos('.carta', leque).filter((c) => getComputedStyle(c).display !== 'none');
      // Lugar de cada carta no leque, a partir do centro. No celular o post mais novo fica no meio, na frente
      const lugar = (i) => (largo ? i - (cartas.length - 1) / 2 : [0, -1, 1][i]);
      const L = () => abre.clientWidth;
      const A = () => um('.palco', abre).clientHeight;
      const w = () => cartas[0]?.offsetWidth ?? 0;
      // No celular o pacote começa onde o texto acaba, seja qual for a altura da tela e o tamanho da letra do aparelho
      const palco = um('.palco', abre);
      const texto = um('.abre-texto', abre);
      const alto = parseFloat(getComputedStyle(abre).getPropertyValue('--alto')) || 1.8;
      const fimDoTexto = () => texto.offsetTop + texto.offsetHeight + 34;
      const medirPacote = () => palco.style.setProperty('--pw', `${Math.round(Math.max(L() * 0.36, Math.min(L() * 0.52, (A() - fimDoTexto() - 22) / alto)))}px`);
      if (!largo) {
        medirPacote();
        ScrollTrigger.addEventListener('refreshInit', medirPacote);
        document.fonts?.ready.then(() => ScrollTrigger.refresh());
      }
      const comeco = { x: () => (largo ? L() * 0.755 : L() / 2), y: () => (largo ? A() * 0.53 : fimDoTexto() + pacote.offsetHeight / 2), rotation: largo ? 9 : 5, scale: 1 };
      const aberto = () => (largo ? 1.12 : Math.min(L() * 0.6, (A() * 0.62) / alto) / pacote.offsetWidth);
      gsap.set(cartas, { x: () => L() / 2, y: () => A() * 0.6, scale: 0.62, rotation: 0 });
      const t = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: abre, start: 'top top', end: 'bottom bottom', scrub: largo ? 0.6 : 1.1, invalidateOnRefresh: true } });
      // No celular a abertura ocupa mais rolagem (400svh no estilo.css), senão uma passada de dedo atravessa tudo.
      // A saída das cartas, depois de 1.08, continua com o mesmo tamanho: a próxima parte entra no mesmo ponto
      const passo = largo ? 1 : 0.54;
      const saida = (x) => 1.08 + (x - 1.08) * passo;
      t.to('.abre-texto', { autoAlpha: 0, y: -70, duration: 0.14 }, 0)
        .fromTo(pacote, comeco, { x: () => L() / 2, y: () => A() * 0.56, rotation: 0, scale: aberto, duration: 0.24, ease: 'power2.inOut' }, 0)
        .set(leque, { visibility: 'visible' }, 0.24)
        // O corte: o risco de luz atravessa o lacre, estoura em clarão e só então o lacre sai, girando e achatando
        .fromTo('.corte', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0.2)
        .fromTo('.corte b', { scaleX: 0 }, { scaleX: 1, duration: 0.07 }, 0.2)
        .fromTo('.corte u', { xPercent: -100 }, { xPercent: 0, duration: 0.07 }, 0.2)
        .to('.corte u', { autoAlpha: 0, duration: 0.02 }, 0.27)
        .fromTo('.clarao', { autoAlpha: 0, scaleX: 0.2 }, { autoAlpha: 1, scaleX: 1, duration: 0.025, ease: 'power2.out' }, 0.262)
        .to('.clarao', { autoAlpha: 0, duration: 0.07 }, 0.29)
        .to('.lacre', { rotation: 34, x: '58%', y: '-34%', scaleY: 0.4, skewX: -14, duration: 0.12, ease: 'power1.in' }, 0.272)
        .to('.lacre', { autoAlpha: 0, duration: 0.03 }, 0.365)
        .to(luz, { forca: 0.72, duration: 0.1, ease: 'power3.out' }, 0.27)
        .to('.corte b', { opacity: 0.7, duration: 0.1 }, 0.3)
        .to(cartas, { y: (i) => A() * (largo ? 0.24 : 0.37) - (i % 2) * 14, rotation: (i) => lugar(i) * 5, x: (i) => L() / 2 + lugar(i) * w() * 0.1, duration: 0.18, stagger: 0.012, ease: 'power2.out' }, 0.34)
        .to(pacote, { y: () => A() * 1.7, rotation: -7, duration: 0.2, ease: 'power1.in' }, 0.5)
        // As cartas só passam para a frente depois que o pacote saiu da tela. Antes disso, a parte delas que
        // estava escondida atrás do pacote aparecia de uma vez por cima dele
        .set(leque, { className: 'leque fora' }, 0.68)
        .set(pacote, { autoAlpha: 0 }, 0.7)
        .to(
          cartas,
          {
            x: (i) => L() / 2 + lugar(i) * (largo ? Math.min(w() * 1.05, (L() * 0.94) / cartas.length) : L() * 0.235),
            y: (i) => A() * (largo ? 0.59 : 0.56) + lugar(i) ** 2 * w() * (largo ? 0.045 : 0.13),
            rotation: (i) => lugar(i) * (largo ? 4.5 : 9),
            scale: 1,
            duration: 0.26,
            stagger: 0.012,
            ease: 'power3.out'
          },
          0.55
        )
        .to('.leque h2', { opacity: 1, duration: 0.1 }, 0.74)
        .to(luz, { forca: 0.3, duration: 0.2 }, 0.62)
        // As cartas recuam para o fundo enquanto a próxima parte sobe na frente delas: uma cena entra na outra
        .to(luz, { forca: 0.06, duration: 0.2 * passo }, 1.08)
        .to(cartas, { y: `-=${A() * 0.1}`, scale: 0.72, duration: 0.24 * passo, stagger: 0.012 * passo, ease: 'power1.in' }, saida(1.1))
        .to('.leque-cartas', { autoAlpha: 0, duration: 0.2 * passo, ease: 'power1.in' }, saida(1.13))
        .to('.leque h2', { opacity: 0, y: -50, duration: 0.2 * passo }, 1.08)
        .to({}, { duration: 0.04 * passo }, saida(1.44));
      cartasAbertas = 1.006 / t.duration();
      // Os outros boosters passam pela câmera quando o pacote vem para o centro. Quanto mais perto, mais rápido
      for (const [s, x, y, escala] of [['.voa2', 0.3, -0.35, 1.5], ['.voa3', -0.35, 0.3, 1.4], ['.voa4', 0.45, 0.25, 1.9]]) {
        if (um(s, abre)) t.to(s, { x: () => L() * x, y: () => A() * y, scale: escala, autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, 0);
      }
      if (!largo) gsap.set(cartas, { zIndex: (i) => 5 - Math.abs(lugar(i)) });
      fim = t.scrollTrigger;

      const gira = um('.pacote-3d', pacote);
      const rx = gsap.quickTo(gira, 'rotationX', { duration: 0.6 });
      const ry = gsap.quickTo(gira, 'rotationY', { duration: 0.6 });
      const camadas = todos('.voa img', abre).map((img, i) => [[-26, -14, -70][i], gsap.quickTo(img, 'x', { duration: 0.9 }), gsap.quickTo(img, 'y', { duration: 0.9 })]);
      const mover = (e) => {
        // O pacote acompanha o mouse. No toque, ele giraria junto com o dedo que está rolando a página
        if (e.pointerType === 'touch') return;
        const dx = e.clientX / innerWidth - 0.5;
        const dy = e.clientY / innerHeight - 0.5;
        camadas.forEach(([z, x, y]) => {
          x(dx * z);
          y(dy * z);
        });
        ry(dx * 34);
        rx((0.5 - e.clientY / innerHeight) * 22);
        pacote.style.setProperty('--luz', `${50 + dx * 90}%`);
      };
      abre.addEventListener('pointermove', mover);
      return () => {
        abre.removeEventListener('pointermove', mover);
        ScrollTrigger.removeEventListener('refreshInit', medirPacote);
        palco.style.removeProperty('--pw');
      };
    });
    const aberto = () => fim.start + (fim.end - fim.start) * cartasAbertas;
    const abrir = () => fim && lenis.scrollTo(aberto(), { duration: innerWidth > 760 ? 2.6 : 3.6 });
    um('[data-abrir]', abre).addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      abrir();
    });
    // Quem navega pelo teclado chega às cartas antes de rolar: o pacote abre sozinho
    leque.addEventListener('focusin', () => {
      if (fim && (fim.progress < cartasAbertas - 0.1 || fim.progress > cartasAbertas + 0.08)) lenis.scrollTo(aberto(), { immediate: true });
    });
  }

  /** As mensagens do grupo passam no celular conforme a pessoa rola, da mais antiga até a última. */
  function passarConversa() {
    const tela = um('.conversa');
    if (!tela) return;
    const trilho = um('.conversa-trilho', tela);
    tela.style.overflow = 'hidden';
    const ultima = () => Math.min(0, tela.clientHeight - trilho.offsetHeight);
    // No celular passam só as duas últimas telas da conversa: com todas, as mensagens correm rápido demais para ler
    const primeira = () => (innerWidth > 760 ? 0 : Math.min(0, ultima() + tela.clientHeight * 1.4));
    const trecho = innerWidth > 760 ? { start: 'top 75%', end: 'bottom 75%' } : { start: 'top 80%', end: 'bottom 55%' };
    gsap.fromTo(trilho, { y: primeira }, { y: ultima, ease: 'none', scrollTrigger: { trigger: '.celular', ...trecho, scrub: 0.8, invalidateOnRefresh: true } });
    gsap.fromTo('.celular', { transformPerspective: 1300, rotationX: 26, rotationY: -14, rotation: 4, scale: 0.86, y: 110 }, { rotationX: 0, rotationY: 0, rotation: -2, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '.convite', start: 'top 85%', end: 'center center', scrub: 0.6 } });
  }

  /** Boosters desfocados que cruzam a emenda entre duas partes, em outra velocidade. */
  function passarSoltos() {
    for (const s of todos('.solto')) {
      gsap.fromTo(um('img', s), { y: () => innerHeight * 0.35, rotation: 8 }, { y: () => innerHeight * -0.55, rotation: -8, ease: 'none', scrollTrigger: { trigger: s, start: 'top 130%', end: 'top -60%', scrub: true, invalidateOnRefresh: true } });
    }
  }

  /** No fichário, cada carta entra de costas e vira. */
  function virarCartas() {
    const miolos = todos('.bolsos .miolo').filter((m) => m.getBoundingClientRect().top > innerHeight);
    if (!miolos.length) return;
    gsap.set(miolos, { '--gy': '-180deg' });
    ScrollTrigger.batch(miolos, {
      start: 'top 88%',
      once: true,
      onEnter: (lote) => gsap.to(lote, { '--gy': '0deg', duration: 0.9, stagger: 0.09, ease: 'power3.out', clearProps: '--gy' })
    });
  }

  function crescerConvite() {
    const cena = um('.convite');
    if (!cena) return;
    gsap.from('.convite-texto', { y: 120, ease: 'none', scrollTrigger: { trigger: cena, start: 'top 80%', end: 'top 5%', scrub: 0.5 } });
  }

  function lerPost() {
    const texto = um('.texto');
    if (!texto) return;
    gsap.to('.progresso', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: texto, start: 'top 80%', end: 'bottom 70%', scrub: 0.2 } });
    gsap.from('.capa-texto>*', { y: 34, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: 'power3.out' });
    const links = new Map(todos('.partes a').map((a) => [a.hash.slice(1), a]));
    for (const h of todos('.texto>h2')) {
      ScrollTrigger.create({ trigger: h, start: 'top 45%', end: 'max', onToggle: marcar, onRefresh: marcar });
    }
    function marcar() {
      const atual = todos('.texto>h2').filter((h) => h.getBoundingClientRect().top < innerHeight * 0.46).pop();
      links.forEach((a, id) => a.classList.toggle('aqui', id === (atual?.id ?? 'parte-1')));
    }
  }

  /** A carta inclina e reflete conforme o ponteiro. */
  function brilhar() {
    if (calmo || !matchMedia('(hover: hover)').matches) return;
    for (const c of todos('.carta')) {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        c.classList.add('mexendo');
        for (const [k, v] of [['--mx', `${x * 100}%`], ['--my', `${y * 100}%`], ['--gy', `${(x - 0.5) * 26}deg`], ['--gx', `${(0.5 - y) * 20}deg`]]) c.style.setProperty(k, v);
      });
      c.addEventListener('pointerleave', () => {
        c.classList.remove('mexendo');
        for (const k of ['--mx', '--my', '--gx', '--gy']) c.style.removeProperty(k);
      });
    }
  }

  /** A carta clicada é a mesma que aparece no post: ela "voa" de uma página para a outra. */
  function navegar() {
    document.addEventListener('click', (e) => {
      const c = e.target.closest?.('a.carta');
      if (!c || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const solta = um('.carta-solta');
      if (solta) solta.style.viewTransitionName = 'none';
      c.style.viewTransitionName = 'carta';
    });
    addEventListener('pageshow', (e) => {
      if (e.persisted) todos('a.carta').forEach((c) => (c.style.viewTransitionName = ''));
    });
  }

  function filtrar() {
    const itens = todos('.fichario .bolsos>li');
    const PAGINA = 24;
    let tipo = '';
    let limite = PAGINA;
    const mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'botao mais';
    mais.textContent = 'Mostrar mais posts';
    const aplicar = () => {
      const doTipo = itens.filter((li) => !tipo || li.dataset.tipo === tipo);
      const ver = new Set(doTipo.slice(0, limite));
      itens.forEach((li) => (li.hidden = !ver.has(li)));
      mais.hidden = doTipo.length <= limite;
      mais.style.display = mais.hidden ? 'none' : '';
      window.ScrollTrigger?.refresh();
    };
    if (itens.length > PAGINA) {
      um('.fichario').append(mais);
      mais.addEventListener('click', () => {
        limite += PAGINA;
        aplicar();
      });
    }
    const barra = um('.filtros');
    if (barra) {
      barra.hidden = false;
      barra.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        tipo = b.dataset.tipo;
        limite = PAGINA;
        todos('button', barra).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        aplicar();
      });
    }
    if (itens.length > PAGINA) aplicar();
  }

  /**
   * A luz da página inteira, em um shader: raios, névoa e faíscas em quatro distâncias, que andam em velocidades diferentes
   * com a rolagem. Cada parte da página diz a sua cor em `data-luz` e a luz passa de uma para a outra aos poucos.
   */
  function acender(tela) {
    const estado = { forca: 0 };
    const gl = tela?.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return estado;
    const frag = `precision highp float;uniform vec2 r,f;uniform float t,s,e,y,g,l,z0;uniform vec3 a,b,u;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float m(vec2 p){return n(p)*.55+n(p*2.1)*.3+n(p*4.3)*.15;}
float fb(vec2 p){float v=0.,k=.5;for(int i=0;i<5;i++){v+=k*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;k*=.5;}return v;}
float gomos(vec2 p){float v=0.,k=.55;for(int i=0;i<4;i++){v+=k*(1.-abs(2.*n(p)-1.));p=mat2(1.5,1.1,-1.1,1.5)*p+5.;k*=.48;}return v;}
vec3 pacote(vec2 p){float d=length(p);vec2 q0=p/max(d,.001);
float raio=m(q0*3.6+vec2(t*.05,-t*.04))*m(q0*8.+vec2(3.-t*.06,t*.05));
float nevoa=m(p*1.6+vec2(t*.04,-t*.05-y*.35)),perto=m(p*.8+vec2(-t*.03,-t*.03-y*.8));
float miolo=exp(-d*(3.4-s*1.7));
float luz=miolo*(.5+s*.75)+raio*exp(-d*(1.7-s*.8))*(.75+s*1.8);
vec3 c=mix(b,a,clamp(luz*1.5,0.,1.))*luz*(.55+nevoa*.9);
c+=b*(nevoa*.3+perto*perto*.45)*exp(-d*.7);return c+vec3(1.,.95,.8)*pow(miolo,3.)*s*.75;}
vec3 ceu(vec2 q,vec2 o){float R=z0*min(r.x,r.y)/r.y,dl=length(q-o),fora=max(dl-R,0.),lua=exp(-fora*mix(1.9,2.6,l));
vec3 c=mix(u,b,smoothstep(-.05,.95,q.y));
float es=0.;for(int k=0;k<2;k++){vec2 w=q*(k==0?26.:47.)+float(k)*9.,i=floor(w),j=fract(w)-.5;float x=h(i);es+=step(.8,x)*smoothstep(.09,0.,length(j-(vec2(h(i+3.),h(i+7.))*.7-.35)))*(.55+.45*sin(t*1.6+x*60.));}
c+=vec3(.8,.88,1.)*es*l*smoothstep(.0,.35,q.y);
float disco=smoothstep(R+mix(.012,.0,l),R-mix(.012,.004,l),dl),mar=fb((q-o)/R*1.7+4.);
c+=a*(lua*lua*.36+exp(-fora*11.)*mix(.2,.3,l));
c=mix(c,mix(mix(a,vec3(1.,.98,.9),.3+.55*smoothstep(R,0.,dl))*1.22,vec3(.9,.94,1.)*(.62+.5*mar),l),disco);
float abre=clamp(g*1.8,0.,1.)*exp(-fora*3.2)+l*.8*exp(-fora*6.);abre=min(abre,1.);
float dia=clamp(g*2.5,0.,1.);vec3 claro=mix(mix(u,a,.55),vec3(.95,.93,.86),dia*.6),escuro=mix(b,u,.22-.16*dia);
for(int k=0;k<7;k++){float z=float(k)/6.,alt=q.y-(mod(y*mix(.1,.7,z)+float(k)*.83+.7,2.)-.6);
if(alt>.42||alt<-.8)continue;
float esc=mix(3.4,1.5,z);vec2 w=vec2(q.x*esc+t*(.008+z*.022)+float(k)*17.,alt*esc*1.35);
w+=.22*vec2(n(w*2.1+4.),n(w*2.1+11.));
vec2 dir=(o-q+vec2(0.,.2))/(dl+.35)*.15;float g0=gomos(w),forma=fb(w*.5+3.)*.75+g0*.5;
float sobra=forma-.55-max(alt,0.)*1.9-min(alt,0.)*.2;
float v=smoothstep(0.,mix(.035,.08,z),sobra)*smoothstep(-.62,-.12,alt)*(1.-abre*mix(1.,.8,z*(1.-g)));
if(v<.004)continue;
float volume=clamp((g0-gomos(w+dir))*2.3+.4,0.,1.),beira=1.-smoothstep(0.,mix(.12,.22,z),sobra);
float alcance=.3+1.1*lua;
vec3 cor=mix(escuro*mix(.85,.4,z),claro*mix(.72,.58,z),volume*volume*alcance*1.1)+a*beira*beira*alcance*mix(.26,.4,z);
cor=mix(cor,escuro*mix(.8,.34,z),smoothstep(0.,-.6,alt)*.7);
c=mix(c,cor,v*mix(.88,1.,z));}
return c;}
void main(){vec2 p=(gl_FragCoord.xy-f)/min(r.x,r.y);float d=length(p);vec3 c=ceu(gl_FragCoord.xy/r.y,f/r.y);
if(g>.005)c+=pacote(p)*g;
float fa=0.;for(int k=0;k<4;k++){float q=float(k);vec2 z=p*(2.4+q*2.9)+vec2(sin(t*.3+q)*.3,-t*(.16+q*.1)*(1.+s)-y*(2.2-q*.45));vec2 i=floor(z),o=fract(z)-.5;float x=h(i+q*17.);vec2 j=vec2(h(i+3.),h(i+7.))*.6-.3;float w=k==0?.17:.07;fa+=step(.8,x)*smoothstep(w,k==0?.05:.0,length(o-j))*(k==0?.22:1.)*(.5+.5*sin(t*2.+x*40.));}
c+=a*fa*(.4+s)*exp(-d*.6)*(1.-l*.6);c=c*e+(h(gl_FragCoord.xy+t)-.5)/160.;gl_FragColor=vec4(c,1.);}`;
    const prog = gl.createProgram();
    for (const [tp, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(tp);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return estado;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(['r', 'f', 't', 's', 'e', 'y', 'g', 'l', 'z0', 'a', 'b', 'u'].map((k) => [k, gl.getUniformLocation(prog, k)]));
    const rgb = (v) => [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
    // Cada parte vira uma lista: cor do sol ou da lua (3), do alto (3) e do horizonte (3), brilho, x, y e tamanho do astro, raios e noite
    const partes = todos('[data-luz]').map((el) => {
      const [a, b, c, ...resto] = el.dataset.luz.split(',');
      return { el, valores: [...rgb(a), ...rgb(b), ...rgb(c), ...resto.map(Number)] };
    });
    const alvo = um('.pacote') ?? um('.carta-solta');
    const padrao = [0.86, 0.92, 1, 0.02, 0.05, 0.14, 0.07, 0.14, 0.3, 0.95, 0.75, 0.22, 0.09, 0, 1];
    let agora = null;
    let L = 0;
    let A = 0;
    const medir = () => {
      const q = Math.min(1, 1000 / tela.clientWidth);
      L = tela.width = Math.max(1, Math.round(tela.clientWidth * q));
      A = tela.height = Math.max(1, Math.round(tela.clientHeight * q));
      gl.viewport(0, 0, L, A);
      gl.uniform2f(u.r, L, A);
    };
    // O céu acompanha a rolagem: entre uma parte e a próxima, cores e astro mudam aos poucos
    const destino = () => {
      if (!partes.length) return padrao;
      if (calmo) return (partes[1] ?? partes[0]).valores;
      const linha = innerHeight * 0.75;
      const topos = partes.map(({ el }) => el.getBoundingClientRect().top);
      const i = Math.max(0, topos.findLastIndex((x) => x <= linha));
      const v = [...partes[i].valores];
      const o = i === 0 && alvo?.getBoundingClientRect();
      if (o?.width && o.bottom > 0) {
        // O sol fica um pouco para cima e para a direita do pacote, longe do título
        v[10] = (o.left + o.width * 0.68) / innerWidth;
        v[11] = Math.max(0.1, Math.min(0.75, (o.top + o.height * (innerWidth > 760 ? 0.3 : 0.42)) / innerHeight));
      }
      const depois = partes[i + 1];
      if (!depois) return v;
      // A mudança ocupa a última tela e meia da parte
      const falta = (topos[i + 1] - linha) / Math.min(innerHeight * 1.5, topos[i + 1] - topos[i]);
      const k = Math.max(0, Math.min(1, 1 - falta));
      const m = k * k * (3 - 2 * k);
      return v.map((x, n) => x + (depois.valores[n] - x) * m);
    };
    const desenhar = (t, passo = 1) => {
      const v = destino();
      agora = agora ? agora.map((x, i) => x + (v[i] - x) * Math.min(1, passo * 2.4)) : v;
      gl.uniform3f(u.a, agora[0], agora[1], agora[2]);
      gl.uniform3f(u.b, agora[3], agora[4], agora[5]);
      gl.uniform3f(u.u, agora[6], agora[7], agora[8]);
      gl.uniform1f(u.e, agora[9]);
      gl.uniform2f(u.f, agora[10] * L, (1 - agora[11]) * A);
      gl.uniform1f(u.z0, agora[12]);
      gl.uniform1f(u.g, agora[13]);
      gl.uniform1f(u.l, agora[14]);
      gl.uniform1f(u.t, t / 1000);
      gl.uniform1f(u.y, scrollY / innerHeight);
      gl.uniform1f(u.s, estado.forca);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    medir();
    let ultimo = 0;
    // Mudar o tamanho da tela apaga o desenho. No celular, a barra do navegador recolhe aos poucos e muda o tamanho a
    // cada quadro: sem redesenhar na hora, o céu ficava preto até a barra parar
    new ResizeObserver(() => {
      medir();
      if (calmo) desenhar(8000);
      else if (ultimo) desenhar(ultimo, 0);
    }).observe(tela);
    if (calmo) {
      desenhar(8000);
      return estado;
    }
    let antes = 0;
    let rolagem = -1;
    const laco = (t) => {
      requestAnimationFrame(laco);
      // Parado, a luz anda a 30 quadros por segundo, para gastar metade
      if (scrollY === rolagem && t - antes < 30) return;
      desenhar(t, Math.min(1, (t - antes) / 420));
      antes = t;
      ultimo = t;
      rolagem = scrollY;
    };
    requestAnimationFrame(laco);
    return estado;
  }
})();
