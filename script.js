/* =========================================================
   ONDA 0 — PARA-RAIOS GLOBAL DE ERROS
   window.onerror + unhandledrejection: registra o erro sem
   travar o jogo e sem mostrar nada poluente ao jogador
   (nada de alert, nenhum banner). Guarda só o último erro
   + contador em window.__nexusErros e registra um log
   discreto no console. Não muda nenhum comportamento
   existente de erro: exceções locais continuam caindo nos
   try/catch do jogo, e o jogo continua rodando.
========================================================= */
window.__nexusErros = { total: 0, ultimo: null };
function __nexusRegistrarErro(origem, mensagem, arquivo, linha, coluna) {
    try {
        window.__nexusErros.total++;
        window.__nexusErros.ultimo = {
            origem: origem,
            mensagem: String(mensagem == null ? '' : mensagem).slice(0, 300),
            arquivo: String(arquivo || '').slice(-120),
            linha: linha || 0,
            coluna: coluna || 0,
            quando: Date.now()
        };
        if (window.console && console.warn) console.warn('[NEXUS] erro capturado (' + origem + '):', window.__nexusErros.ultimo.mensagem);
    } catch (e) { /* o para-raios nunca pode travar o jogo */ }
}
window.addEventListener('error', function (ev) {
    __nexusRegistrarErro('onerror', ev.message, ev.filename, ev.lineno, ev.colno);
});
window.addEventListener('unhandledrejection', function (ev) {
    const motivo = ev.reason;
    const msg = motivo && motivo.message ? motivo.message : String(motivo);
    __nexusRegistrarErro('unhandledrejection', msg, '', 0, 0);
});

/* =========================================================
   SUPABASE
========================================================= */
const SUPABASE_URL = 'https://yfijtchpwohulhzamlre.supabase.co';
const SUPABASE_KEY = 'sb_publishable_5kL_MJ5oYHzD0X5OCecCmQ_TZ5h-HiI';

/* =========================================================
   DETECÇÃO DE PLATAFORMA (PC x Mobile)
========================================================= */
const temToque = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const userAgentMovel = /Android|iPhone|iPad|iPod|Mobile|webOS/i.test(navigator.userAgent);
const ehMobile = temToque || userAgentMovel;
const ehPC = !ehMobile;
document.body.classList.add(ehMobile ? 'plataforma-mobile' : 'plataforma-pc');

function vibrar(padrao) {
    if (ehMobile && navigator.vibrate) {
        try { navigator.vibrate(padrao); } catch { /* navegador sem permissão */ }
    }
}

(function dicaPlataforma() {
    const dica = document.getElementById('dicaControles');
    if (!dica) return;
    dica.textContent = ehPC
        ? '⌨ Use as setas ou WASD para controlar a cobra · ESC pausa'
        : '👆 Deslize na tela ou use as setas para controlar a cobra';
})();

/* =========================================================
   LOGIN / CONTA (Supabase Auth)
========================================================= */
const sb = (window.supabase && typeof window.supabase.createClient === 'function')
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    })
    : null;
let usuarioLogado = null;

function nomeDaConta(user) {
    if (!user) return null;
    const meta = user.user_metadata || {};
    return meta.full_name || meta.name || meta.user_name
        || meta.preferred_username || (user.email ? user.email.split('@')[0] : null);
}

function mostrarMensagemLogin(texto, erro) {
    const el = document.getElementById('loginMensagem');
    if (!el) return;
    el.textContent = texto;
    el.classList.toggle('erro', !!erro);
    el.classList.remove('hide');
}

function atualizarUIAuth() {
    const logadoEl = document.getElementById('authLoggedIn');
    const deslogadoEl = document.getElementById('authLoggedOut');
    if (!logadoEl || !deslogadoEl) return;
    if (!sb) { deslogadoEl.classList.add('hide'); return; }
    logadoEl.classList.toggle('hide', !usuarioLogado);
    deslogadoEl.classList.toggle('hide', !!usuarioLogado);
    let textoBadge = '';
    if (usuarioLogado) {
        const nomeConta = (nomeDaConta(usuarioLogado) || 'Jogador').slice(0, 12);
        const nick = nickDaConta || (localStorage.snakeName || '').trim().slice(0, 12) || nomeConta;
        const avatar = document.getElementById('authAvatar');
        const rotulo = document.getElementById('authNomeUsuario');
        if (avatar) avatar.textContent = nick.charAt(0);
        if (rotulo) rotulo.textContent = nick;
        const inputNome = document.getElementById('name');
        if (inputNome) {
            if (!inputNome.value.trim()) inputNome.value = nick;
            inputNome.disabled = !!nickDaConta;
            inputNome.placeholder = nickDaConta ? 'Nick fixo da conta' : 'Escolha seu nick (só uma vez!)';
        }
        const provedor = (usuarioLogado.app_metadata && usuarioLogado.app_metadata.provider) || 'email';
        const nomeProvedor = provedor === 'google' ? 'Google' : provedor === 'facebook' ? 'Facebook' : 'Email';
        textoBadge = `✅ ${nomeProvedor} · ${nick}`;
    }
    const badgeRodape = document.getElementById('authBadgeRodape');
    if (badgeRodape) {
        badgeRodape.textContent = textoBadge;
        badgeRodape.classList.toggle('hide', !textoBadge);
    }
}

async function entrarComProvider(provider) {
    if (!sb) { mostrarMensagemLogin('Biblioteca de login não carregou. Verifique a conexão.', true); return; }
    mostrarMensagemLogin('Abrindo janela de login...', false);
    const { error } = await sb.auth.signInWithOAuth({
        provider, options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) {
        mostrarMensagemLogin(
            `Login com ${provider === 'google' ? 'Google' : 'Facebook'} indisponível: ative o provider no painel do Supabase (Authentication > Providers).`,
            true
        );
    }
}

async function entrarComEmail() {
    if (!sb) { mostrarMensagemLogin('Biblioteca de login não carregou. Verifique a conexão.', true); return; }
    const input = document.getElementById('loginEmail');
    const email = (input && input.value || '').trim();
    if (!email || !email.includes('@')) { mostrarMensagemLogin('Digite um email válido.', true); return; }
    mostrarMensagemLogin('Enviando link...', false);
    const { error } = await sb.auth.signInWithOtp({
        email, options: { emailRedirectTo: window.location.origin + window.location.pathname }
    });
    if (error) { mostrarMensagemLogin('Não foi possível enviar: ' + error.message, true); return; }
    mostrarMensagemLogin('✉ Link enviado! Confira sua caixa de entrada (e o spam) e clique no link para entrar.', false);
    if (input) input.value = '';
}

async function sair() {
    if (!sb) return;
    await sb.auth.signOut();
    usuarioLogado = null;
    ultimoSyncProgresso = 0;
    nickDaConta = null;
    const inputNome = document.getElementById('name');
    if (inputNome) { inputNome.disabled = false; inputNome.placeholder = 'Nome do jogador'; }
    atualizarUIAuth();
}

/* =========================================================
   PROGRESSO NA CONTA
========================================================= */
let ultimoSyncProgresso = 0;
let nickDaConta = null;

async function tokenAuth() {
    if (!sb) return null;
    try {
        const { data } = await sb.auth.getSession();
        const sessao = data && data.session;
        return sessao ? sessao.access_token : null;
    } catch { return null; }
}

function estadoProgresso() {
    return {
        nick: (nickDaConta || localStorage.snakeName || 'Jogador').slice(0, 12),
        moedas: coins, xp: totalXP, skins: JSON.stringify([...ownedSkins]),
        skin_ativa: skin, tema: theme, dificuldade: diff, modo: MAPMODES_2D.includes(mapMode) ? mapMode : 'Classico',
        atualizado_em: new Date().toISOString()
    };
}

function aplicarProgresso(p) {
    if (!p) return;
    /* Preferências locais prevalecem no primeiro vínculo; moedas, XP e itens
       continuam recebendo o progresso da conta. */
    const preferenciasLocais = { tema: theme, skin: skin };
    const moedasLocais = Math.max(0, Number(coins) || 0);
    const xpLocal = Math.max(0, Number(totalXP) || 0);
    const skinsLocais = new Set(ownedSkins);
    if (typeof p.nick === 'string' && p.nick) {
        nickDaConta = p.nick.slice(0, 12);
        localStorage.snakeName = nickDaConta;
        const inputNome = document.getElementById('name');
        if (inputNome) inputNome.value = nickDaConta;
    }
    if (typeof p.moedas === 'number' && p.moedas >= 0) { coins = Math.max(moedasLocais, p.moedas); localStorage.snakeCoins = coins; }
    if (typeof p.xp === 'number' && p.xp >= 0) { totalXP = Math.max(xpLocal, p.xp); localStorage.snakeXP = totalXP; }
    if (typeof p.skins === 'string') {
        try {
            const lista = JSON.parse(p.skins);
            if (Array.isArray(lista)) { ownedSkins = new Set([...skinsLocais, ...lista]); localStorage.snakeOwnedSkins = JSON.stringify([...ownedSkins]); }
        } catch { /* ignora skins corrompidas */ }
    }
    if (p.skin_ativa && SKIN_INFO[p.skin_ativa]) { skin = p.skin_ativa; localStorage.snakeSkin = skin; }
    if (p.tema && T[p.tema]) { theme = p.tema; localStorage.snakeTheme = theme; }
    if (preferenciasLocais.tema && T[preferenciasLocais.tema]) { theme = preferenciasLocais.tema; localStorage.snakeTheme = theme; }
    if (preferenciasLocais.skin && SKIN_INFO[preferenciasLocais.skin] && skinDesbloqueada(preferenciasLocais.skin)) { skin = preferenciasLocais.skin; localStorage.snakeSkin = skin; }
    if (p.dificuldade && D[p.dificuldade]) { diff = p.dificuldade; localStorage.snakeDiff = diff; }
    if (p.modo && MAPMODES_2D.includes(p.modo)) { mapMode = p.modo; localStorage.snakeMapMode = mapMode; }
    apply();
    atualizarStatusJogador();
    renderTemas();
    renderDificuldades();
    renderModos();
}

async function salvarProgresso() {
    if (!sb || !usuarioLogado || !nickDaConta) return;
    try {
        const token = await tokenAuth();
        if (!token) return;
        const resposta = await fetch(`${SUPABASE_URL}/rest/v1/perfis`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal'
            },
            body: JSON.stringify({ user_id: usuarioLogado.id, ...estadoProgresso() })
        });
        if (!resposta.ok) console.error('Erro ao salvar progresso:', await resposta.text());
    } catch (erro) { console.error('Erro de conexão ao salvar progresso:', erro); }
}

async function sincronizarProgresso() {
    if (!sb || !usuarioLogado) return;
    if (Date.now() - ultimoSyncProgresso < 5000) return;
    ultimoSyncProgresso = Date.now();
    try {
        const token = await tokenAuth();
        if (!token) return;
        const resposta = await fetch(
            `${SUPABASE_URL}/rest/v1/perfis?select=*&user_id=eq.${usuarioLogado.id}`,
            { headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${token}` } }
        );
        if (!resposta.ok) { console.error('Erro ao carregar progresso:', await resposta.text()); return; }
        const lista = await resposta.json();
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_missions) {
            mesclarMissoes(usuarioLogado.user_metadata.nexus_missions);
        }
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_conquistas) {
            mesclarConquistas(usuarioLogado.user_metadata.nexus_conquistas);
        }
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_ajuda) {
            mesclarAjuda(usuarioLogado.user_metadata.nexus_ajuda);
        }
        /* v53: os metadados antigos de ensino nao sao mais lidos nem mesclados — os dados antigos NAO sao apagados da conta. */
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_comunidade) {
            mesclarComunidade(usuarioLogado.user_metadata.nexus_comunidade);
        }
        if (lista && lista.length) {
            aplicarProgresso(lista[0]);
            await salvarProgresso();
            atualizarUIAuth();
            if (!nickDaConta) mostrarEscolhaNick();
        } else {
            mostrarEscolhaNick();
        }
        salvarMissoes();
    } catch (erro) { console.error('Erro de conexão ao sincronizar progresso:', erro); }
}

let timerNick = null;
function nickAlterado() {
    if (!usuarioLogado) return;
    const novoNick = (localStorage.snakeName || '').trim().slice(0, 12);
    if (novoNick) nickDaConta = novoNick;
    clearTimeout(timerNick);
    timerNick = setTimeout(salvarProgresso, 1200);
}

/* =========================================================
   ESCOLHA DE NICK
========================================================= */
function mostrarEscolhaNick() {
    const modal = document.getElementById('modalNick');
    if (!modal || nickDaConta) return;
    const input = document.getElementById('nickEscolha');
    if (input && !input.value.trim()) input.value = (localStorage.snakeName || '').trim().slice(0, 12);
    modal.classList.remove('hide');
}
function esconderEscolhaNick() {
    const modal = document.getElementById('modalNick');
    if (modal) modal.classList.add('hide');
}
async function confirmarNick() {
    const input = document.getElementById('nickEscolha');
    const nick = ((input && input.value) || '').trim().slice(0, 12);
    if (!nick) { if (input) { input.placeholder = 'Digite um nick!'; input.focus(); } return; }
    nickDaConta = nick;
    localStorage.snakeName = nick;
    const inputNome = document.getElementById('name');
    if (inputNome) { inputNome.value = nick; inputNome.disabled = true; inputNome.placeholder = 'Nick fixo da conta'; }
    esconderEscolhaNick();
    await salvarProgresso();
    atualizarUIAuth();
}

async function salvarRanking(nome, pontuacao, tempo, modo) {
    if (devAtivo()) return; /* modo dev nunca mexe no ranking */
    const corpo = { nome, pontuacao, tempo, modo, dificuldade: diff };
    if (usuarioLogado) corpo.user_id = usuarioLogado.id;
    try {
        let resposta = await fetch(`${SUPABASE_URL}/rest/v1/ranking`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json', 'Prefer': 'return=minimal'
            },
            body: JSON.stringify(corpo)
        });
        if (!resposta.ok && usuarioLogado) {
            delete corpo.user_id;
            resposta = await fetch(`${SUPABASE_URL}/rest/v1/ranking`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json', 'Prefer': 'return=minimal'
                },
                body: JSON.stringify(corpo)
            });
        }
        if (!resposta.ok) console.error('Erro ao salvar ranking:', await resposta.text());
    } catch (erro) { console.error('Erro de conexão com Supabase:', erro); }
}

async function carregarRanking(modo) {
    try {
        const resposta = await fetch(
            `${SUPABASE_URL}/rest/v1/ranking_melhores?select=nome,pontuacao,tempo,dificuldade,modo,criado_em&modo=eq.${encodeURIComponent(modo)}&order=pontuacao.desc,criado_em.asc&limit=50`,
            { method: 'GET', headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` } }
        );
        if (!resposta.ok) { console.error('Erro ao carregar ranking:', await resposta.text()); return null; }
        return await resposta.json();
    } catch (erro) { console.error('Erro de conexão com Supabase:', erro); return null; }
}

/* =========================================================
   TEMAS
========================================================= */
const T = {
    Dark:      [[10, 10, 15], [25, 25, 35], [45, 45, 55], [230, 230, 230]],
    Grama:     [[4, 20, 4], [12, 45, 12], [18, 65, 18], [140, 200, 140]],
    Oceano:    [[0, 15, 40], [0, 45, 90], [0, 80, 130], [180, 230, 255]],
    Lava:      [[45, 8, 5], [100, 25, 15], [150, 45, 15], [255, 170, 80]],
    Galaxia:   [[8, 6, 30], [25, 18, 65], [50, 30, 95], [180, 140, 230]],
    Neon:      [[5, 8, 15], [10, 35, 45], [20, 55, 65], [120, 220, 220]],
    Gelo:      [[5, 18, 30], [25, 70, 95], [40, 100, 130], [160, 210, 225]],
    Floresta:  [[5, 18, 7], [15, 50, 20], [25, 75, 30], [130, 190, 135]],
    Deserto:   [[35, 25, 10], [90, 70, 30], [130, 100, 45], [235, 205, 145]],
    Cyberpunk: [[10, 5, 20], [40, 10, 60], [70, 15, 100], [255, 60, 220]],
    Monocromo: [[10, 10, 10], [40, 40, 40], [70, 70, 70], [225, 225, 225]],
    PorDoSol:  [[30, 10, 20], [80, 20, 40], [130, 40, 50], [255, 150, 90]],
    Menta:     [[5, 20, 15], [10, 50, 35], [15, 75, 55], [140, 230, 190]],
    Vinho:     [[20, 5, 10], [60, 10, 25], [90, 15, 40], [230, 120, 150]],
    Esmeralda: [[3, 20, 12], [8, 55, 30], [12, 80, 45], [110, 230, 150]],
    Ametista:  [[15, 5, 25], [45, 15, 70], [70, 25, 105], [190, 140, 230]],
    Cobre:     [[20, 10, 5], [70, 35, 15], [110, 55, 25], [230, 150, 90]],
    Cosmos:    [[2, 2, 10], [10, 8, 30], [18, 14, 50], [160, 130, 255]],
    NeonPulse: [[3, 9, 20], [5, 42, 70], [8, 94, 145], [80, 225, 255]],
    CyberVoid: [[3, 5, 12], [12, 20, 38], [24, 40, 68], [142, 177, 220]],
    AuroraBorealis: [[4, 11, 24], [10, 45, 55], [24, 78, 92], [127, 238, 206]],
    /* Temas novos da História (30 fases, tema único por fase) */
    Rosa:      [[30, 8, 20], [70, 20, 50], [120, 35, 85], [255, 150, 200]],
    Ouro:      [[35, 25, 5], [90, 65, 15], [150, 110, 25], [255, 220, 120]],
    Lua:       [[10, 12, 25], [30, 35, 60], [55, 65, 100], [200, 215, 255]],
    Pantano:   [[10, 22, 6], [25, 60, 18], [45, 95, 25], [180, 230, 110]],
    Coral:     [[40, 12, 12], [95, 35, 30], [155, 65, 50], [255, 175, 145]],
    Tempestade:[[8, 10, 18], [20, 28, 45], [35, 50, 75], [170, 200, 240]],
    Violeta:   [[20, 5, 35], [50, 15, 80], [85, 30, 125], [210, 160, 255]],
    Ambar:     [[35, 20, 5], [85, 50, 12], [140, 85, 20], [255, 195, 90]],
    Crepusculo:[[25, 8, 30], [60, 20, 55], [100, 35, 80], [255, 170, 130]]
};
const THEME_LABEL = {
    Dark: 'Escuro', Grama: 'Grama', Oceano: 'Oceano', Lava: 'Lava', Galaxia: 'Galáxia',
    Neon: 'Neon', Gelo: 'Gelo', Floresta: 'Floresta', Deserto: 'Deserto', Cyberpunk: 'Cyberpunk',
    Monocromo: 'Monocromo', PorDoSol: 'Pôr do Sol', Menta: 'Menta', Vinho: 'Vinho',
    Esmeralda: 'Esmeralda', Ametista: 'Ametista', Cobre: 'Cobre', Cosmos: 'Cosmos',
    NeonPulse: 'Neon Pulse', CyberVoid: 'Cyber Void', AuroraBorealis: 'Aurora Borealis',
    Rosa: 'Rosa', Ouro: 'Ouro', Lua: 'Lua', Pantano: 'Pântano', Coral: 'Coral',
    Tempestade: 'Tempestade', Violeta: 'Violeta', Ambar: 'Âmbar', Crepusculo: 'Crepúsculo'
};

/* =========================================================
   ONDA 5 — ITEM 1 · FAIXAS DE RARIDADE DA LOJA
   Poucas faixas, validadas pelo nível da skin (o nível já é a
   escada de progressão do jogo — a faixa só a nomeia, sem mudar
   preço, nível, id ou nome de nenhuma skin). O nome "Lendário"
   (skin comprável, nv 50, 5.000 🪙) NÃO foi mudado: ele é só uma
   skin da faixa Lendário, e o Dragão fica numa faixa própria e
   claramente separada ("Lendária · História"), porque só se
   desbloqueia zerando as 30 fases da História. Faixas:
   Comum nv 1–10 · Raro nv 11–25 · Épico nv 32–49 · Lendário
   nv 50–56 (o vão 26–31 não tem skins — nenhuma skin cai fora
   de faixa por causa dele). Derivada, não duplicada: se o nível
   de uma skin mudar, a faixa acompanha sozinha.
========================================================= */
const RARIDADE_FAIXAS = [
    { id: 'comum', rotulo: 'Comum', de: 1, ate: 10 },
    { id: 'raro', rotulo: 'Raro', de: 11, ate: 25 },
    { id: 'epico', rotulo: 'Épico', de: 32, ate: 49 },
    { id: 'lendario', rotulo: 'Lendário', de: 50, ate: 56 }
];
const RARIDADE_HISTORIA = { id: 'historia', rotulo: 'Lendária · História' };
function faixaRaridadeSkin(idSkin) {
    const info = SKIN_INFO[idSkin];
    if (!info) return null;
    if (info.exclusivaHistoria) return RARIDADE_HISTORIA;
    const faixa = RARIDADE_FAIXAS.find(f => info.nivel >= f.de && info.nivel <= f.ate);
    return faixa || RARIDADE_FAIXAS[0];
}
let filtroRaridadeLoja = 'todas'; /* sessão: 'todas' ou id de faixa */

/* =========================================================
   ONDA 5 — ITEM 2 · CONTRASTE MAÇÃ × TEMA
   Tabela WCAG da maçã vermelha (#e8262f, o preenchimento
   principal da maçã) contra as DUAS células do tabuleiro de
   cada tema (T[tema][1] e T[tema][2]) — vale o pior dos dois,
   porque a maçã pode nascer em qualquer célula. Limite 3:1
   (componente gráfico, WCAG não-texto). As cores dos temas NÃO
   mudam: onde o contraste fica abaixo de 3:1, a maçã ganha um
   anel externo extra (reforço do anel neon que já existe) em
   desenharMaca(). Tabela calculada uma vez, na carga.
========================================================= */
const MACA_COR_CONTRASTE = [232, 38, 47];
function nexusContrasteRelativo(rgb1, rgb2) {
    const lum = (rgb) => {
        const f = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
    };
    const l1 = lum(rgb1), l2 = lum(rgb2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
const CONTRASTE_MACA_TEMA = {};
Object.keys(T).forEach((chaveTema) => {
    const t = T[chaveTema];
    CONTRASTE_MACA_TEMA[chaveTema] = Math.min(
        nexusContrasteRelativo(MACA_COR_CONTRASTE, t[1]),
        nexusContrasteRelativo(MACA_COR_CONTRASTE, t[2])
    );
});
function macaAnelDuploTema(chaveTema) {
    const c = CONTRASTE_MACA_TEMA[chaveTema];
    return typeof c === 'number' && c < 3;
}
/* Gancho de inspeção/teste da Onda 5 (ampliado nos itens 3–5). */
if (typeof window !== 'undefined') {
    window.__onda5 = {
        faixaRaridadeSkin,
        contrasteMacaTema: (t) => CONTRASTE_MACA_TEMA[t],
        tabelaContrasteMaca: () => ({ ...CONTRASTE_MACA_TEMA }),
        macaAnelDuploTema,
        temasComNome: () => Object.keys(T).map(t => ({ chave: t, nome: THEME_LABEL[t] || t }))
    };
}

/* =========================================================
   DIFICULDADE
========================================================= */
const D = { Normal: [13, 1], Insano: [15, 2] };
const MULTIPLICADOR_MACA = 1;
const C = ['#00ff00', '#0096ff', '#ff00ff', '#ffff00', '#ff7800', '#ff0000', '#00ffff'];

/* =========================================================
   MODOS DE MAPA
========================================================= */
const MAPMODES = ['Classico', 'SemParede', 'Infinito', 'Velocidade', 'Tempo', 'Obstaculos', 'Caos', 'Espelho', 'Gigante', 'Mitose', 'Slither', 'Presa', 'Pomar', 'Metamorfose', 'RelogioVivo'];
/* Jogo principal 2D: a Arena Snake tem aba própria e NÃO entra na lista de
   Mapa em Configuração — a lista só tem os modos 2D (9 clássicos + Mitose
   + Presa + Pomar + Metamorfose + Relógio Vivo). MAPMODES continua completo
   para ranking/conquistas. */
const MAPMODES_2D = MAPMODES.filter(m => m !== 'Slither');
const MAPMODE_LABEL = {
    Classico: 'Clássico', SemParede: 'Sem Parede', Infinito: 'Infinito', Velocidade: 'Velocidade',
    Tempo: 'Tempo', Obstaculos: 'Obstáculos', Caos: 'Caos', Espelho: 'Espelho', Gigante: 'Gigante 2x', Mitose: 'Mitose',
    Slither: 'Arena Snake', Presa: 'Presa', Pomar: 'Pomar NEXUS', Metamorfose: 'Metamorfose', RelogioVivo: 'Relógio Vivo'
};
/* =========================================================
   ASSINATURAS DOS MODOS (item 4) — uma cor + um ícone por modo,
   usados no cartão/botão de entrada de cada modo (lista de Mapa,
   aba Arena Snake e botão História). Não muda nomes nem regras.
========================================================= */
const MODO_ASSINATURA = {
    Classico:  { cor: '#00ff88', icone: '🐍' },
    SemParede: { cor: '#4dc3ff', icone: '🔁' },
    Infinito:  { cor: '#8b7bff', icone: '♾️' },
    Velocidade:{ cor: '#ffc15e', icone: '⚡' },
    Tempo:     { cor: '#ff9f43', icone: '⏱️' },
    Obstaculos:{ cor: '#d797ff', icone: '🧱' },
    Caos:      { cor: '#dc7fff', icone: '🎲' },
    Espelho:   { cor: '#7fe7ff', icone: '🪞' },
    Gigante:   { cor: '#8dff5e', icone: '🦕' },
    Mitose:    { cor: '#ff7ad9', icone: '🔀' },
    Presa:     { cor: '#ff5e5e', icone: '🍎' },
    Pomar:     { cor: '#7ed957', icone: '🌳' },
    Metamorfose: { cor: '#c77dff', icone: '🐛' },
    RelogioVivo: { cor: '#5ec8ff', icone: '🕐' },
    Slither:   { cor: '#39d0ff', icone: '🌊' },
    Historia:  { cor: '#ffd700', icone: '📖' }
};
function assinaturaModo(modo) { return MODO_ASSINATURA[modo] || MODO_ASSINATURA.Classico; }
const LIMITE_TEMPO_MODO = 60;
function modoEncolheMapa() {
    if (devAtivo() && devConfig.semEncolher) return false;
    return mapMode === 'Classico' || mapMode === 'SemParede' || mapMode === 'Obstaculos';
}
function quantidadeMacas() {
    const dq = devVal('qtdMacas');
    if (dq) return dq;
    return (mapMode === 'Classico') ? 28 : 20;
}

/* =========================================================
   SKINS DA COBRA
========================================================= */
const SKIN_INFO = {
    Solida:    { nome: 'Sólida', custo: 0, nivel: 1 },
    Listrada:  { nome: 'Listrada', custo: 0, nivel: 1 },
    Retro:     { nome: 'Retrô', custo: 40, nivel: 4 },
    Gradiente: { nome: 'Gradiente', custo: 60, nivel: 4 },
    Gelo:      { nome: 'Gelo', custo: 90, nivel: 6 },
    Neon:      { nome: 'Neon', custo: 100, nivel: 6 },
    Espinhada: { nome: 'Espinhada', custo: 120, nivel: 8 },
    Camuflada: { nome: 'Camuflada', custo: 140, nivel: 8 },
    Fantasma:  { nome: 'Fantasma', custo: 150, nivel: 10 },
    ArcoIris:  { nome: 'Arco-íris', custo: 180, nivel: 10 },
    Dourada:   { nome: 'Dourada', custo: 200, nivel: 11 },
    Metalica:  { nome: 'Metálica', custo: 220, nivel: 12 },
    Toxica:    { nome: 'Tóxica', custo: 240, nivel: 13 },
    Fogo:      { nome: 'Fogo', custo: 260, nivel: 14 },
    Estelar:   { nome: 'Estelar', custo: 300, nivel: 15 },
    Cristal:   { nome: 'Cristal', custo: 320, nivel: 16 },
    Sombria:   { nome: 'Sombria', custo: 350, nivel: 17 },
    Aurora:    { nome: 'Aurora', custo: 380, nivel: 18 },
    Vulcanica: { nome: 'Vulcânica', custo: 420, nivel: 19 },
    Eletrica:  { nome: 'Elétrica', custo: 460, nivel: 20 },
    Prateada:  { nome: 'Prateada', custo: 500, nivel: 21 },
    Sanguinea: { nome: 'Sanguínea', custo: 550, nivel: 22 },
    Realeza:   { nome: 'Realeza', custo: 600, nivel: 23 },
    Marinha:   { nome: 'Marinha', custo: 650, nivel: 24 },
    Celestial: { nome: 'Celestial', custo: 700, nivel: 25 },
    Fenix:     { nome: 'Fênix', custo: 1200, nivel: 32 },
    Dragao:    { nome: 'Dragão Ancestral', custo: 1500, nivel: 35 },
    /* Skin lendária da História: SÓ se desbloqueia zerando as 30 fases.
       Não tem preço nem nível que a libere — custo 0/nivel 1 são só
       valores inertes; a trava real é `exclusivaHistoria` (ver
       skinDesbloqueada e historiaZerada). Não aparece à venda. */
    DragaoLendario: { nome: 'Dragão', custo: 0, nivel: 1, exclusivaHistoria: true, lendaria: true },
    Cavaleiro: { nome: 'Cavaleiro Medieval', custo: 2000, nivel: 36 },
    Runico:    { nome: 'Rúnico Ancestral', custo: 2100, nivel: 37 },
    Titanio:   { nome: 'Titânio', custo: 2150, nivel: 39 },
    CircuitoNeon: { nome: 'Circuito Neon', custo: 2400, nivel: 40 },
    Plasma:    { nome: 'Plasma', custo: 2450, nivel: 41 },
    Samurai:   { nome: 'Samurai Carmesim', custo: 2600, nivel: 42 },
    Obsidiana: { nome: 'Obsidiana', custo: 2700, nivel: 43 },
    Quimera:   { nome: 'Quimera', custo: 2950, nivel: 44 },
    Aco:       { nome: 'Aço', custo: 3050, nivel: 45 },
    Vazio:     { nome: 'Vazio', custo: 3300, nivel: 46 },
    Nebulosa:  { nome: 'Nebulosa', custo: 3450, nivel: 47 },
    Cromada:   { nome: 'Cromada', custo: 3700, nivel: 48 },
    Vitral:    { nome: 'Vitral', custo: 3950, nivel: 49 },
    BuracoNegro: { nome: 'Buraco Negro', custo: 4400, nivel: 50 },
    Lendario:  { nome: 'Lendário', custo: 5000, nivel: 50 },
    Holografica: { nome: 'Holográfica', custo: 5200, nivel: 50 },
    Brasil:    { nome: 'Brasil', custo: 5400, nivel: 50 },
    Tribal:    { nome: 'Tribal Flamejante', custo: 5600, nivel: 51 },
    Cometa:    { nome: 'Cometa', custo: 5800, nivel: 52 },
    Pixel:     { nome: 'Pixel Art', custo: 6000, nivel: 53 },
    Coracao:   { nome: 'Coração Doce', custo: 6500, nivel: 54 },
    Abobora:   { nome: 'Abóbora Maldita', custo: 7000, nivel: 55 },
    Natalina:  { nome: 'Natalina', custo: 7500, nivel: 56 }
};
const SKINS = Object.keys(SKIN_INFO);

function escalaAtual() { return (mapMode === 'Gigante') ? 2 : 1; }

/* =========================================================
   CONFIGURAÇÕES DO MAPA
========================================================= */
const MAPA_INICIAL = 75;
const MAPA_MINIMO = 20;
const MAPA_TAMANHO_TELA = 1;
let mapSize = MAPA_INICIAL;
let mapaInicialAtual = MAPA_INICIAL;

/* =========================================================
   DADOS SALVOS
========================================================= */
function lerDadoLocal(chave, fallback, validar = () => true) {
    try {
        const bruto = localStorage.getItem(chave);
        if (bruto === null) return fallback;
        const valor = JSON.parse(bruto);
        return validar(valor) ? valor : fallback;
    } catch (erro) {
        console.warn(`Dado local inválido (${chave}); usando valor padrão.`, erro);
        return fallback;
    }
}
let theme = localStorage.snakeTheme || 'Grama';
if (!T[theme]) theme = 'Grama';
let diff = localStorage.snakeDiff || 'Normal';
if (!D[diff]) diff = 'Normal';
let rank = lerDadoLocal('snakeRank', [], Array.isArray).filter(item => item && typeof item === 'object' && Number.isFinite(Number(item.score)));
let name = localStorage.snakeName || '';
let mapMode = localStorage.snakeMapMode || 'Classico';
if (!MAPMODES.includes(mapMode)) mapMode = 'Classico';
/* Jogo principal 2D: a Arena Snake tem aba própria e não é mais um modo de
   Mapa — se o modo salvo for 'Slither' (ex.: o jogador jogou na Arena e o
   INICIAR passou a abrir o offline), volta para o Clássico sem apagar o
   resto do progresso (ranking, conquistas, skins, temas, moedas e XP). */
if (mapMode === 'Slither') { mapMode = 'Classico'; localStorage.snakeMapMode = 'Classico'; }
let skin = localStorage.snakeSkin || 'Solida';
if (!SKIN_INFO[skin]) { skin = 'Solida'; localStorage.snakeSkin = skin; }

let coins = Math.max(0, parseInt(localStorage.snakeCoins || '0', 10) || 0);
let totalXP = Math.max(0, parseInt(localStorage.snakeXP || '0', 10) || 0);
let ownedSkins = new Set(lerDadoLocal('snakeOwnedSkins', ['Solida', 'Listrada'], Array.isArray));
[...ownedSkins].forEach(nSk => { if (!SKIN_INFO[nSk]) ownedSkins.delete(nSk); });
let coinsThisRun = 0;

function playerLevel() { return 1 + Math.floor(totalXP / 100); }
/* =========================================================
   ITEM 3 — TOAST REAL DE LEVEL-UP
   Todo ganho de XP passa por somarXP(): ele detecta a subida de
   nível no momento exato e mostra o toast uma vez por subida.
   Não muda nenhuma regra de XP, nível, recompensa ou desbloqueio.
   (Ganhos restaurados de outra fonte — sincronização de conta e
   recuperação de recompensa pendente — NÃO passam por aqui, para
   o toast nunca disparar ao carregar o jogo.)
========================================================= */
let nexusLevelToastToken = 0;
function somarXP(qtd) {
    qtd = Math.max(0, Math.floor(Number(qtd) || 0));
    if (!qtd) return;
    const nivelAntes = playerLevel();
    totalXP += qtd;
    localStorage.snakeXP = totalXP;
    const nivelDepois = playerLevel();
    if (nivelDepois > nivelAntes) mostrarToastNivel(nivelDepois);
    if (nivelDepois > nivelAntes) somNivel(); /* ITEM 1 — som: subiu de nível */
}
function mostrarToastNivel(novoNivel) {
    const el = $('nexusLevelToast');
    if (!el) return;
    const desbloqueadas = Object.entries(SKIN_INFO)
        .filter(([, info]) => info && info.nivel === novoNivel && !info.exclusivaHistoria)
        .map(([, info]) => info.nome);
    el.innerHTML = `<b>🎉 NÍVEL ${novoNivel}!</b><span>${desbloqueadas.length ? 'Nova skin disponível: ' + desbloqueadas.join(', ') + ' — veja na Loja de Skins!' : 'Você subiu de nível! Continue jogando.'}</span>`;
    el.classList.remove('hide');
    /* DRAGÃO ORIENTAL — baforada de fogo ao subir de nível (só
       vale com a partida rodando e a cobra visível; no fim de partida
       run já é false e nada dispara). */
    if (run && s.length) nexusBaforadaFogo(s[0].x, s[0].y);
    const token = ++nexusLevelToastToken;
    setTimeout(() => { if (token === nexusLevelToastToken) el.classList.add('hide'); }, 4500);
}
function historiaZerada() {
    return typeof HISTORIA_NIVEIS !== 'undefined' && Array.isArray(historiaProgresso.completos) &&
        historiaProgresso.completos.length >= HISTORIA_NIVEIS.length;
}
function skinDesbloqueada(nomeSkin) {
    const info = SKIN_INFO[nomeSkin];
    if (!info) return false;
    if (info.exclusivaHistoria) return historiaZerada() || ownedSkins.has(nomeSkin);
    return ownedSkins.has(nomeSkin) || playerLevel() >= info.nivel;
}

const MISSION_DEFS = [
    { id: 'first-harvest', title: 'Primeira colheita', group: 'FÁCIL', text: 'Coma 15 maçãs em qualquer partida oficial.', metric: 'apples', goal: 15, reward: 20 },
    { id: 'three-runs', title: 'Aquecimento', group: 'FÁCIL', text: 'Finalize 3 partidas oficiais.', metric: 'runs', goal: 3, reward: 25 },
    { id: 'steady-hands', title: 'Mãos firmes', group: 'FÁCIL', text: 'Alcance 100 pontos em uma partida.', metric: 'best', goal: 100, reward: 30, requires: ['first-harvest'] },
    { id: 'fruit-route', title: 'Rota frutífera', group: 'INTERMEDIÁRIA', text: 'Coma 50 maçãs no total.', metric: 'apples', goal: 50, reward: 55, requires: ['first-harvest', 'three-runs'] },
    { id: 'regular-pilot', title: 'Piloto constante', group: 'INTERMEDIÁRIA', text: 'Finalize 8 partidas oficiais.', metric: 'runs', goal: 8, reward: 60, requires: ['first-harvest', 'three-runs'] },
    { id: 'nexus-record', title: 'Recorde NEXUS', group: 'DIFÍCIL', text: 'Alcance 300 pontos em uma partida.', metric: 'best', goal: 300, reward: 100, requires: ['fruit-route', 'regular-pilot'] }
];
const MISSION_DEFAULT = { apples: 0, runs: 0, best: 0, claimed: [] };
let missionState = lerDadoLocal('snakeNexusMissions', MISSION_DEFAULT, v => v && typeof v === 'object') || { ...MISSION_DEFAULT };
missionState = { ...MISSION_DEFAULT, ...missionState, claimed: Array.isArray(missionState.claimed) ? [...new Set(missionState.claimed)] : [], pendingReward: missionState.pendingReward || null };
missionState.claimed = missionState.claimed.filter(id => MISSION_DEFS.some(m => m.id === id));
['apples', 'runs', 'best'].forEach(k => { missionState[k] = Math.max(0, Math.floor(Number(missionState[k]) || 0)); });
if (!missionState.pendingReward || !MISSION_DEFS.some(m => m.id === missionState.pendingReward.id) || !missionState.claimed.includes(missionState.pendingReward.id) || !Number.isFinite(Number(missionState.pendingReward.coinsAfter))) missionState.pendingReward = null;
let missionSaveTimer = 0;
function progressoMissao(m) { return Math.min(m.goal, Number(missionState[m.metric]) || 0); }
function missaoCompleta(m) { return progressoMissao(m) >= m.goal; }
function missaoDesbloqueada(m) { return !m.requires || m.requires.every(id => missionState.claimed.includes(id)); }
function mesclarMissoes(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    ['apples', 'runs', 'best'].forEach(k => { missionState[k] = Math.max(Number(missionState[k]) || 0, Number(remoto[k]) || 0); });
    missionState.claimed = [...new Set([...(missionState.claimed || []), ...(Array.isArray(remoto.claimed) ? remoto.claimed.filter(id => MISSION_DEFS.some(m => m.id === id)) : [])])];
    salvarMissoes(false);
}
function salvarMissoes(syncConta = true) {
    try { localStorage.setItem('snakeNexusMissions', JSON.stringify(missionState)); }
    catch (erro) { console.warn('Não foi possível salvar missões localmente.', erro); }
    atualizarResumoMissoes();
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(missionSaveTimer);
        missionSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_missions: missionState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização das missões indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização das missões indisponível.', erro); }
        }, 5000);
    }
}
function registrarMetricaMissao(chave, valor) {
    missionState[chave] = Math.max(Number(missionState[chave]) || 0, Number(valor) || 0);
    salvarMissoes();
    if (!$('missionPage').classList.contains('hide')) renderMissoes();
    atualizarConquistasSeVisivel();
    verificarNovasConquistas();
}
function renderMissoes() {
    const list = $('missionList');
    if (!list) return;
    list.innerHTML = MISSION_DEFS.map(m => {
        const desbloqueada = missaoDesbloqueada(m), completa = missaoCompleta(m), resgatada = missionState.claimed.includes(m.id);
        const estado = !desbloqueada ? 'BLOQUEADA' : resgatada ? 'RECOMPENSA RESGATADA' : completa ? 'CONCLUÍDA · RESGATE DISPONÍVEL' : 'EM ANDAMENTO';
        const progresso = progressoMissao(m), pct = Math.round(progresso / m.goal * 100);
        return `<article class="nexus-mission-card ${!desbloqueada ? 'is-locked' : completa ? 'is-complete' : ''}"><span class="nexus-mission-group">${m.group}</span><span class="nexus-mission-state">${estado}</span><h3>${m.title}</h3><p>${desbloqueada ? m.text : 'Conclua e resgate as missões anteriores para desbloquear este objetivo.'}</p><div class="nexus-mission-track"><i style="width:${pct}%"></i></div><div class="nexus-mission-foot"><span>${progresso} / ${m.goal}</span><b>+${m.reward} ◈</b></div><button data-claim-mission="${m.id}" ${!desbloqueada || !completa || resgatada ? 'disabled' : ''}>${resgatada ? 'RESGATADA' : completa ? 'RESGATAR RECOMPENSA' : desbloqueada ? 'EM ANDAMENTO' : 'BLOQUEADA'}</button>${resgatada ? `<button class="nexus-mission-avaliar" data-avaliar-missao="${m.id}">${avaliacaoRegistrada('missao', m.id) ? '✎ EDITAR AVALIAÇÃO' : '✎ AVALIAR MISSÃO'}</button>` : ''}</article>`;
    }).join('');
    list.querySelectorAll('[data-claim-mission]').forEach(button => button.addEventListener('click', () => resgatarMissao(button.dataset.claimMission)));
    list.querySelectorAll('[data-avaliar-missao]').forEach(button => button.addEventListener('click', () => {
        const mm = MISSION_DEFS.find(item => item.id === button.dataset.avaliarMissao);
        if (mm) abrirAvaliacaoMissao(mm);
    }));
    atualizarResumoMissoes();
}
function atualizarResumoMissoes() {
    const concluidas = missionState.claimed.length;
    if ($('missionSummary')) $('missionSummary').textContent = `${concluidas} / ${MISSION_DEFS.length} recompensas resgatadas`;
    if ($('homeMissionProgress')) $('homeMissionProgress').textContent = `${concluidas} / ${MISSION_DEFS.length}`;
}
function resgatarMissao(id) {
    const m = MISSION_DEFS.find(item => item.id === id);
    if (!m || missionState.claimed.includes(id) || !missaoDesbloqueada(m) || !missaoCompleta(m)) return;
    /* Diário local em duas fases: recuperar uma interrupção sem repetir pagamento. */
    missionState.claimed.push(id);
    missionState.pendingReward = { id, coinsAfter: coins + m.reward };
    try { localStorage.setItem('snakeNexusMissions', JSON.stringify(missionState)); }
    catch (erro) { missionState.claimed = missionState.claimed.filter(value => value !== id); missionState.pendingReward = null; console.error('Não foi possível registrar a recompensa.', erro); return; }
    coins = missionState.pendingReward.coinsAfter;
    localStorage.snakeCoins = coins;
    missionState.pendingReward = null;
    salvarMissoes(); atualizarStatusJogador(); renderMissoes(); salvarProgresso(); verificarNovasConquistas(true);
    abrirAvaliacaoMissao(m); /* Etapa 2: avaliar a missão logo após o resgate. */
}
function recuperarRecompensaMissaoPendente() {
    const pendente = missionState.pendingReward;
    if (!pendente) return;
    coins = Math.max(coins, Number(pendente.coinsAfter) || coins);
    localStorage.snakeCoins = coins;
    missionState.pendingReward = null;
    salvarMissoes(false);
}

/* =========================================================
   ETAPA 2 — AVALIAÇÃO E AJUDA
   - Avaliação de dificuldade (Fácil / Médio / Difícil) após
     concluir uma fase da História ou resgatar uma missão.
   - Feedback curto ("o que preciso melhorar") ligado àquele
     conteúdo (fase/missão).
   - Dicas contextuais durante a partida, no mesmo padrão
     visual do toast de evento (#toastEvento).
   - Revisão de resultado genérica ("Mostrar correção" /
     "Apenas ver acertos"), aplicada por enquanto aos
     objetivos/métricas da fase ou missão concluída. O
     componente recebe itens {texto, correto, detalhe} e
     depois poderá receber perguntas de quiz sem mudar a
     interface.
   Armazenamento em duas camadas: o jogo guarda a avaliação e o
   feedback no aparelho (localStorage snakeNexusAjuda +
   user_metadata.nexus_ajuda, como antes) e ENVIA DE VERDADE para
   o Supabase, tabela pública `feedback` (projeto DiegoAlvesDs's
   Project, ref yfijtchpwohulhzamlre): POST /rest/v1/feedback com
   a chave publicável, no mesmo padrão REST do ranking. Cada envio
   é uma linha nova; editar marca eh_edicao=true e guarda a
   primeira avaliação (primeira_avaliacao / primeira_data). A tela
   só diz "enviado" quando o insert confirma (HTTP 201): sem
   conexão ou com falha, o envio fica na fila local
   (snakeNexusFeedbackPendente) e é reenviado na próxima abertura
   do jogo ou quando a conexão voltar — e a tela diz a verdade
   ("Salvo no aparelho — será enviado quando houver conexão.").
   Avaliação editável: os botões Fácil/Médio/Difícil nunca ficam
   desabilitados por já ter avaliado, e o texto pode ser reenviado.
   Só avalia quem esteve lá: o painel só abre a partir de uma
   partida jogada (vitória ou derrota, no overlay de resultado da
   História) ou de missão já resgatada. Anti-spam: intervalo
   mínimo de 60 s entre envios do mesmo conteúdo e tipo
   (avaliação ou texto), e texto de até 140 caracteres, no
   padrão da comunidade. Sem XP, moedas ou recompensa por enviar.
   Nenhum conteúdo de ensino é criado nesta etapa.
========================================================= */
const AJUDA_AVALIACAO_NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
const AJUDA_DEFAULT = { avaliacoes: [], feedbacks: [], dicasVistas: {} };
let ajudaState = lerDadoLocal('snakeNexusAjuda', AJUDA_DEFAULT, v => v && typeof v === 'object') || { ...AJUDA_DEFAULT };
/* Avaliação editável: guarda a primeira e a atual, com data.
   Entradas antigas (só nivel + data) ganham primeira/atual iguais
   à avaliação que já existia. */
function normalizarAvaliacao(a) {
    const primeira = (a.primeira && AJUDA_AVALIACAO_NIVEIS[a.primeira.nivel])
        ? { nivel: a.primeira.nivel, data: a.primeira.data || a.data }
        : { nivel: a.nivel, data: a.data };
    const atual = (a.atual && AJUDA_AVALIACAO_NIVEIS[a.atual.nivel])
        ? { nivel: a.atual.nivel, data: a.atual.data || a.data }
        : { nivel: a.nivel, data: a.data };
    return { ...a, primeira, atual, envio: a.envio === 'enviado' ? 'enviado' : (a.envio === 'pendente' ? 'pendente' : null) };
}
function normalizarFeedback(f) {
    return {
        ...f,
        primeiraTexto: f.primeiraTexto || f.texto,
        primeiraData: f.primeiraData || f.data,
        envio: f.envio === 'enviado' ? 'enviado' : (f.envio === 'pendente' ? 'pendente' : null)
    };
}
ajudaState = {
    ...AJUDA_DEFAULT,
    ...ajudaState,
    avaliacoes: Array.isArray(ajudaState.avaliacoes) ? ajudaState.avaliacoes.filter(a => a && typeof a === 'object' && AJUDA_AVALIACAO_NIVEIS[a.nivel] && typeof a.tipo === 'string' && typeof a.ref === 'string').map(normalizarAvaliacao) : [],
    feedbacks: Array.isArray(ajudaState.feedbacks) ? ajudaState.feedbacks.filter(f => f && typeof f === 'object' && typeof f.tipo === 'string' && typeof f.ref === 'string' && typeof f.texto === 'string').map(normalizarFeedback) : [],
    dicasVistas: (ajudaState.dicasVistas && typeof ajudaState.dicasVistas === 'object' && !Array.isArray(ajudaState.dicasVistas)) ? ajudaState.dicasVistas : {}
};
let ajudaSaveTimer = 0;
function salvarAjuda(syncConta = true) {
    try { localStorage.setItem('snakeNexusAjuda', JSON.stringify(ajudaState)); }
    catch (erro) { console.warn('Não foi possível salvar avaliações e ajuda localmente.', erro); }
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(ajudaSaveTimer);
        ajudaSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_ajuda: ajudaState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização da avaliação indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização da avaliação indisponível.', erro); }
        }, 5000);
    }
}
function mesclarAjuda(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    const chaveAv = a => `${a.tipo}:${a.ref}`;
    const avaliacoesVistas = new Set(ajudaState.avaliacoes.map(chaveAv));
    (Array.isArray(remoto.avaliacoes) ? remoto.avaliacoes : []).forEach(a => {
        if (a && typeof a === 'object' && AJUDA_AVALIACAO_NIVEIS[a.nivel] && typeof a.tipo === 'string' && typeof a.ref === 'string' && !avaliacoesVistas.has(chaveAv(a))) {
            ajudaState.avaliacoes.push(normalizarAvaliacao(a)); avaliacoesVistas.add(chaveAv(a));
        }
    });
    const feedbacksVistos = new Set(ajudaState.feedbacks.map(f => `${f.tipo}:${f.ref}`));
    (Array.isArray(remoto.feedbacks) ? remoto.feedbacks : []).forEach(f => {
        if (f && typeof f === 'object' && typeof f.tipo === 'string' && typeof f.ref === 'string' && typeof f.texto === 'string' && !feedbacksVistos.has(`${f.tipo}:${f.ref}`)) {
            ajudaState.feedbacks.push(normalizarFeedback(f)); feedbacksVistos.add(`${f.tipo}:${f.ref}`);
        }
    });
    if (remoto.dicasVistas && typeof remoto.dicasVistas === 'object') {
        Object.entries(remoto.dicasVistas).forEach(([id, v]) => { ajudaState.dicasVistas[id] = Math.max(Number(ajudaState.dicasVistas[id]) || 0, Number(v) || 0); });
    }
    ajudaState.avaliacoes = ajudaState.avaliacoes.slice(-100);
    ajudaState.feedbacks = ajudaState.feedbacks.slice(-50);
    salvarAjuda(false);
}
function avaliacaoRegistrada(tipo, ref) { return ajudaState.avaliacoes.find(a => a.tipo === tipo && a.ref === ref) || null; }
function feedbackRegistrado(tipo, ref) { return ajudaState.feedbacks.find(f => f.tipo === tipo && f.ref === ref) || null; }

/* =========================================================
   ENVIO DO FEEDBACK PARA O SUPABASE (tabela `feedback`)
   Mesmo padrão REST do ranking: POST /rest/v1/feedback com a
   chave publicável. Só retorna true quando o insert confirma
   (HTTP 201). Sem conexão ou com falha, o envio vai para a fila
   local (snakeNexusFeedbackPendente) e é reenviado na próxima
   abertura do jogo ou quando a conexão voltar. Anti-spam:
   intervalo mínimo de 60 s entre envios (padrão da comunidade).
========================================================= */
const FEEDBACK_FILA_CHAVE = 'snakeNexusFeedbackPendente';
const FEEDBACK_INTERVALO_MS = 60 * 1000;
const FEEDBACK_MAX_TEXTO = 140;
let feedbackUltimoEnvio = {}; /* 'tipo:ref:avaliacao' | 'tipo:ref:feedback' -> ms do último envio confirmado */
let feedbackEnvioEmAndamento = {}; /* 'tipo:ref:avaliacao' | 'tipo:ref:feedback' */
let feedbackFlushTimer = 0;
function montarPayloadFeedback(tipo, ref, dados) {
    const mFase = tipo === 'fase' ? /^fase-(\d+)$/.exec(ref) : null;
    return {
        apelido: (typeof nickDaConta === 'string' && nickDaConta) ? nickDaConta : nomeDaConta(usuarioLogado),
        jogador_id: usuarioLogado ? usuarioLogado.id : null,
        origem_tipo: tipo,
        origem_ref: ref,
        fase: mFase ? parseInt(mFase[1], 10) : null,
        avaliacao: dados.avaliacao || null,
        texto: dados.texto || null,
        eh_edicao: !!dados.ehEdicao,
        primeira_avaliacao: dados.primeiraAvaliacao || null,
        primeira_data: dados.primeiraData || null
    };
}
async function enviarFeedbackSupabase(corpo) {
    try {
        const resposta = await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
            method: 'POST',
            headers: {
                'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`,
                'Content-Type': 'application/json', 'Prefer': 'return=minimal'
            },
            body: JSON.stringify(corpo)
        });
        return resposta.status === 201;
    } catch (erro) { console.warn('Feedback sem conexão — fica na fila do aparelho.', erro); return false; }
}
function carregarFilaFeedback() {
    try { const v = JSON.parse(localStorage.getItem(FEEDBACK_FILA_CHAVE) || '[]'); return Array.isArray(v) ? v : []; }
    catch { return []; }
}
function salvarFilaFeedback(fila) {
    try { localStorage.setItem(FEEDBACK_FILA_CHAVE, JSON.stringify(fila.slice(-50))); }
    catch (erro) { console.warn('Não foi possível guardar o feedback na fila.', erro); }
}
function enfileirarFeedbackPendente(corpo) {
    const fila = carregarFilaFeedback();
    fila.push({ ...corpo, _filaEm: new Date().toISOString() });
    salvarFilaFeedback(fila);
}
function chaveKindFeedback(corpo) {
    return `${corpo.origem_tipo}:${corpo.origem_ref}:${corpo.texto ? 'feedback' : 'avaliacao'}`;
}
function agendarFlushFeedback() {
    if (feedbackFlushTimer) return;
    /* Reagenda para quando o item mais próximo da fila puder sair:
       o intervalo é por conteúdo e por tipo (avaliação ou texto) —
       avaliar e logo depois enviar o texto não espera 60 s. */
    const fila = carregarFilaFeedback();
    let falta = FEEDBACK_INTERVALO_MS;
    fila.forEach(item => {
        const restoMs = FEEDBACK_INTERVALO_MS - (Date.now() - (feedbackUltimoEnvio[chaveKindFeedback(item)] || 0));
        if (restoMs < falta) falta = restoMs;
    });
    feedbackFlushTimer = setTimeout(() => { feedbackFlushTimer = 0; tentarEnviarFeedbacksPendentes(); }, Math.max(1000, falta));
}
async function tentarEnviarFeedbacksPendentes() {
    const fila = carregarFilaFeedback();
    if (!fila.length) return 0;
    let enviados = 0;
    const enviadosItens = [];
    const resto = [];
    for (const item of fila) {
        const chaveKind = chaveKindFeedback(item);
        if (Date.now() - (feedbackUltimoEnvio[chaveKind] || 0) < FEEDBACK_INTERVALO_MS) { resto.push(item); continue; }
        const { _filaEm, ...corpo } = item;
        if (await enviarFeedbackSupabase(corpo)) { enviados++; enviadosItens.push(corpo); feedbackUltimoEnvio[chaveKind] = Date.now(); }
        else { resto.push(item); break; /* sem conexão: não adianta insistir nos demais agora */ }
    }
    salvarFilaFeedback(resto);
    if (resto.length) agendarFlushFeedback();
    if (enviadosItens.length) {
        /* Marca como enviado só o registro local cujo envio saiu e que
           não tem outro envio pendente na fila para o mesmo conteúdo. */
        let mudou = false;
        enviadosItens.forEach(corpo => {
            const aindaPendente = resto.some(r => r.origem_tipo === corpo.origem_tipo && r.origem_ref === corpo.origem_ref && !!r.texto === !!corpo.texto);
            if (aindaPendente) return;
            if (corpo.texto) { const f = feedbackRegistrado(corpo.origem_tipo, corpo.origem_ref); if (f && f.envio === 'pendente') { f.envio = 'enviado'; mudou = true; } }
            else if (corpo.avaliacao) { const a = avaliacaoRegistrada(corpo.origem_tipo, corpo.origem_ref); if (a && a.envio === 'pendente') { a.envio = 'enviado'; mudou = true; } }
        });
        if (mudou) { salvarAjuda(); reRenderPainelAvaliacaoAberto(); }
    }
    return enviados;
}
/* 'enviado' só com HTTP 201 confirmado; qualquer outro caso vira fila. */
async function enviarOuEnfileirarFeedback(corpo) {
    const chaveKind = chaveKindFeedback(corpo);
    if (Date.now() - (feedbackUltimoEnvio[chaveKind] || 0) < FEEDBACK_INTERVALO_MS) { enfileirarFeedbackPendente(corpo); agendarFlushFeedback(); return 'pendente'; }
    if (await enviarFeedbackSupabase(corpo)) { feedbackUltimoEnvio[chaveKind] = Date.now(); return 'enviado'; }
    enfileirarFeedbackPendente(corpo);
    return 'pendente';
}
function formatarDataCurta(iso) {
    try {
        const d = new Date(iso);
        if (isNaN(d)) return '';
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    } catch { return ''; }
}
function escaparTextoFeedback(texto) {
    return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/* Avaliação editável: nunca recusa a 2ª (nem a 3ª) avaliação.
   Guarda a primeira e a atual, com data, e envia cada mudança
   como linha nova no Supabase (eh_edicao=true quando for edição). */
function registrarAvaliacao(tipo, ref, titulo, nivel) {
    if (!AJUDA_AVALIACAO_NIVEIS[nivel]) return null;
    const agora = new Date().toISOString();
    const anterior = avaliacaoRegistrada(tipo, ref);
    const ehEdicao = !!anterior;
    const primeira = anterior ? (anterior.primeira || { nivel: anterior.nivel, data: anterior.data }) : { nivel, data: agora };
    const av = anterior || { tipo, ref, titulo };
    av.nivel = nivel; av.data = agora; av.titulo = titulo;
    av.primeira = primeira; av.atual = { nivel, data: agora };
    av.envio = 'enviando';
    if (!anterior) ajudaState.avaliacoes.push(av);
    if (ajudaState.avaliacoes.length > 100) ajudaState.avaliacoes = ajudaState.avaliacoes.slice(-100);
    salvarAjuda();
    const chave = `${tipo}:${ref}:avaliacao`;
    feedbackEnvioEmAndamento[chave] = true;
    enviarOuEnfileirarFeedback(montarPayloadFeedback(tipo, ref, {
        avaliacao: nivel, ehEdicao,
        primeiraAvaliacao: primeira.nivel, primeiraData: primeira.data
    })).then(status => {
        av.envio = status;
        delete feedbackEnvioEmAndamento[chave];
        salvarAjuda();
        reRenderPainelAvaliacaoAberto(tipo, ref);
    });
    return av;
}
/* Texto de feedback editável: reenviar guarda a primeira versão e
   envia uma linha nova (eh_edicao=true) com o texto atual. */
function registrarFeedback(tipo, ref, titulo, texto) {
    const limpo = String(texto || '').trim().slice(0, FEEDBACK_MAX_TEXTO);
    if (!limpo) return null;
    const agora = new Date().toISOString();
    const anterior = feedbackRegistrado(tipo, ref);
    const ehEdicao = !!anterior;
    const primeiraTexto = anterior ? (anterior.primeiraTexto || anterior.texto) : limpo;
    const primeiraData = anterior ? (anterior.primeiraData || anterior.data) : agora;
    const fb = anterior || { tipo, ref, titulo };
    fb.texto = limpo; fb.data = agora; fb.titulo = titulo;
    fb.primeiraTexto = primeiraTexto; fb.primeiraData = primeiraData;
    fb.envio = 'enviando';
    if (!anterior) ajudaState.feedbacks.push(fb);
    if (ajudaState.feedbacks.length > 50) ajudaState.feedbacks = ajudaState.feedbacks.slice(-50);
    salvarAjuda();
    const av = avaliacaoRegistrada(tipo, ref);
    const chave = `${tipo}:${ref}:feedback`;
    feedbackEnvioEmAndamento[chave] = true;
    enviarOuEnfileirarFeedback(montarPayloadFeedback(tipo, ref, {
        avaliacao: av ? av.nivel : null, texto: limpo, ehEdicao,
        primeiraAvaliacao: av && av.primeira ? av.primeira.nivel : (av ? av.nivel : null),
        primeiraData: av && av.primeira ? av.primeira.data : (av ? av.data : null)
    })).then(status => {
        fb.envio = status;
        delete feedbackEnvioEmAndamento[chave];
        salvarAjuda();
        reRenderPainelAvaliacaoAberto(tipo, ref);
    });
    return fb;
}

/* Painel reutilizável de avaliação + feedback. O mesmo
   componente serve ao overlay do fim de fase e ao quadro
   de missões; ctx.revisao (opcional) é uma função que abre
   a revisão de resultado daquele conteúdo. */
function htmlPainelAvaliacao(ctx) {
    const av = avaliacaoRegistrada(ctx.tipo, ctx.ref);
    const fb = feedbackRegistrado(ctx.tipo, ctx.ref);
    const chave = `${ctx.tipo}:${ctx.ref}`;
    const enviandoAv = !!feedbackEnvioEmAndamento[chave + ':avaliacao'] || (av && av.envio === 'enviando');
    /* Botões NUNCA desabilitados por já ter avaliado: a avaliação é
       editável — clicar de novo muda a avaliação (e envia a mudança). */
    const botoes = Object.entries(AJUDA_AVALIACAO_NIVEIS).map(([valor, rotulo]) =>
        `<button type="button" class="nexus-avaliacao-opcao${av && av.nivel === valor ? ' is-selecionada' : ''}" data-avaliar-nivel="${valor}">${rotulo}</button>`).join('');
    let linhaAvaliacao = '';
    if (av) {
        const dataAv = formatarDataCurta(av.atual ? av.atual.data : av.data);
        const primeira = av.primeira && av.primeira.nivel !== av.nivel
            ? ` (antes: ${AJUDA_AVALIACAO_NIVEIS[av.primeira.nivel]})` : '';
        const statusAv = enviandoAv ? ' Enviando…'
            : av.envio === 'pendente' ? ' Salvo no aparelho — será enviado quando houver conexão.'
            : '';
        linhaAvaliacao = `<p class="nexus-avaliacao-confirmacao">✓ Você avaliou como “${AJUDA_AVALIACAO_NIVEIS[av.nivel]}”${dataAv ? ` · ${dataAv}` : ''}${primeira}.${statusAv}</p>`;
    }
    const enviandoFb = !!feedbackEnvioEmAndamento[chave + ':feedback'] || (fb && fb.envio === 'enviando');
    /* "✓ Feedback enviado" SÓ aparece quando o Supabase confirma o
       insert (HTTP 201). Antes disso: "Enviando…" ou a verdade sobre
       a fila local. O texto fica no campo para poder ser editado e
       reenviado — a opinião nunca some do painel. */
    let statusFb = '';
    if (fb) {
        if (enviandoFb) statusFb = `<p class="nexus-avaliacao-status">Enviando…</p>`;
        else if (fb.envio === 'enviado') statusFb = `<p class="nexus-avaliacao-confirmacao">✓ Feedback enviado — obrigado por ajudar a melhorar o jogo!</p>`;
        else if (fb.envio === 'pendente') statusFb = `<p class="nexus-avaliacao-status">Salvo no aparelho — será enviado quando houver conexão.</p>`;
    }
    const areaFeedback = `<span class="nexus-avaliacao-rotulo">O que você precisa melhorar aqui?</span>
           <textarea class="nexus-feedback-texto" maxlength="140" rows="2" placeholder="Ex.: preciso treinar curvas fechadas...">${fb ? escaparTextoFeedback(fb.texto) : ''}</textarea>
           <button type="button" class="nexus-avaliacao-enviar" data-enviar-feedback>${fb ? 'REENVIAR FEEDBACK' : 'ENVIAR FEEDBACK'}</button>
           <p class="nexus-avaliacao-obs">Curto e direto: até 140 caracteres.${fb ? ' Você pode editar e reenviar quando quiser.' : ''}</p>
           ${statusFb}`;
    return `<div class="nexus-avaliacao">
        <span class="nexus-avaliacao-overline">AVALIAÇÃO E AJUDA</span>
        <h3>Como foi ${ctx.titulo}?</h3>
        <p class="nexus-avaliacao-pergunta">O conteúdo estava fácil, médio ou difícil para você?</p>
        <div class="nexus-avaliacao-opcoes">${botoes}</div>
        ${linhaAvaliacao}
        ${areaFeedback}
        ${ctx.revisao ? `<button type="button" class="nexus-avaliacao-revisao" data-ver-revisao>📋 VER REVISÃO</button>` : ''}
    </div>`;
}
/* Último painel aberto (overlay da História ou quadro de missões):
   a confirmação assíncrona do envio re-renderiza só ele, sem
   tocar no resto da tela. */
let painelAvaliacaoAberto = null;
function reRenderPainelAvaliacaoAberto(tipo, ref) {
    if (!painelAvaliacaoAberto) return;
    const { container, ctx } = painelAvaliacaoAberto;
    if (!container || !document.contains(container)) { painelAvaliacaoAberto = null; return; }
    if (tipo && ref && (ctx.tipo !== tipo || ctx.ref !== ref)) return;
    ligarPainelAvaliacao(container, ctx);
}
function ligarPainelAvaliacao(container, ctx) {
    if (!container) return;
    /* Preserva o rascunho digitado se o painel for re-renderizado por
       uma confirmação assíncrona enquanto o jogador escreve. */
    const campoAntigo = container.querySelector('.nexus-feedback-texto');
    const rascunho = campoAntigo && !feedbackRegistrado(ctx.tipo, ctx.ref) ? campoAntigo.value : null;
    container.innerHTML = htmlPainelAvaliacao(ctx);
    painelAvaliacaoAberto = { container, ctx };
    const campoNovo = container.querySelector('.nexus-feedback-texto');
    if (campoNovo && rascunho) campoNovo.value = rascunho;
    container.querySelectorAll('[data-avaliar-nivel]').forEach(btn => btn.addEventListener('click', () => {
        if (registrarAvaliacao(ctx.tipo, ctx.ref, ctx.titulo, btn.dataset.avaliarNivel)) ligarPainelAvaliacao(container, ctx);
    }));
    const btnEnviar = container.querySelector('[data-enviar-feedback]');
    if (btnEnviar) btnEnviar.addEventListener('click', () => {
        const campo = container.querySelector('.nexus-feedback-texto');
        if (!campo) return;
        if (!campo.value.trim()) { campo.focus(); campo.placeholder = 'Escreva uma frase curta antes de enviar.'; return; }
        if (registrarFeedback(ctx.tipo, ctx.ref, ctx.titulo, campo.value)) ligarPainelAvaliacao(container, ctx);
    });
    const btnRevisao = container.querySelector('[data-ver-revisao]');
    if (btnRevisao && typeof ctx.revisao === 'function') btnRevisao.addEventListener('click', ctx.revisao);
}
/* Avaliação da fase: aparece no overlay de resultado da
   História (concluída ou não — quem trava numa fase é
   quem mais precisa dizer se estava difícil). */
function renderAvaliacaoOverlay(nivel) {
    ligarPainelAvaliacao($('overlayAvaliacao'), { tipo: 'fase', ref: `fase-${nivel.id}`, titulo: `a Fase ${nivel.id} (“${nivel.nome}”)` });
}
/* Avaliação da missão: aparece no quadro de missões logo
   após o resgate, e pode ser aberta depois pelo botão
   "AVALIAR MISSÃO" nas missões já resgatadas. */
function abrirAvaliacaoMissao(m) {
    const painel = $('painelAvaliacaoMissao');
    if (!painel) return;
    ligarPainelAvaliacao(painel, {
        tipo: 'missao', ref: m.id, titulo: `a missão “${m.title}”`,
        revisao: () => abrirRevisaoResultado({
            titulo: `Revisão — ${m.title}`,
            subtitulo: 'Missão concluída e recompensa resgatada. Confira o que foi cumprido.',
            itens: itensRevisaoMissao(m),
            origem: 'missoes'
        })
    });
    painel.scrollIntoView({ block: 'start' });
}

/* Feedback pendente: tenta enviar ao abrir o jogo e quando a
   conexão voltar (online). O insert só é confirmado pelo 201. */
tentarEnviarFeedbacksPendentes();
window.addEventListener('online', tentarEnviarFeedbacksPendentes);

/* =========================================================
   DICAS CONTEXTUAIS (Etapa 2)
   Só dicas de como jogar.
   Exibidas no #toastDica (mesmo visual do #toastEvento),
   no início da partida e ao subir de nível, no máximo
   1 a cada 30 segundos. A rotação usa dicasVistas para
   não repetir a mesma dica em sequência.
========================================================= */
const DICAS_JOGO = {
    geral: [
        'Use as setas ou WASD para virar — a cobra não faz curva de 180°.',
        'Comer maçãs seguidas aumenta o ritmo: planeje a rota antes de acelerar.',
        'No celular, deslize na tela ou use o D-pad para virar.',
        'Pausar com P ou no botão ⏸ não perde o progresso da partida.'
    ],
    Classico: [
        'No modo Clássico, bater na parede encerra a partida — vire antes da borda.',
        'Cantos do mapa são armadilhas: deixe espaço para virar.'
    ],
    SemParede: [
        'No modo Sem Parede, atravessar a borda te leva para o outro lado — use isso para escapar.'
    ],
    Infinito: [
        'No modo Infinito, a cobra não para de crescer: foque em rotas longas e seguras.'
    ],
    Velocidade: [
        'No modo Velocidade, a cobra é mais rápida: faça as curvas com antecedência.'
    ],
    Tempo: [
        'No modo Tempo, cada segundo conta — priorize as maçãs mais próximas.',
        'O tempo está acabando: não arrisque rotas longas no fim da partida.'
    ],
    Obstaculos: [
        'Os obstáculos não se movem: memorize onde estão e desvie com calma.'
    ],
    Caos: [
        'No modo Caos, eventos surgem do nada — fique atento ao aviso no topo da tela.'
    ],
    Espelho: [
        'No modo Espelho, os controles são invertidos: esquerda vira direita. Mire devagar.'
    ],
    Gigante: [
        'No modo Gigante, o mapa é enorme: a cobra demora para cruzar — planeje rotas longas.'
    ],
    Pomar: [
        'No Pomar, plantar custa 2 segmentos: só plante quando a cobra tiver ao menos 5 segmentos — a árvore devolve 3 maçãs em 20 s.'
    ],
    Metamorfose: [
        'Na Metamorfose, cada estágio muda a cobra: Filhote é rápida, Ancestral é lenta e cresce mais por maçã. A troca de pele custa 3 segmentos.'
    ],
    RelogioVivo: [
        'No Relógio Vivo, a arena segue a hora real: à noite as maçãs valem o dobro. A lendária das 03:33 também nasce a cada 33 maçãs.'
    ],
    historia_macas: [
        'Objetivo da fase: coma as maçãs pedidas antes de bater em algo.'
    ],
    historia_pontos: [
        'Objetivo da fase: some pontos comendo maçãs — cada maçã vale pontos.'
    ],
    historia_tempo: [
        'Objetivo da fase: sobreviva até o tempo acabar — evite riscos desnecessários.'
    ],
    historia_sobreviver: [
        'Objetivo da fase: sobreviva até o tempo acabar fugindo da sombra — ela é mais lenta que você, mas não pare de se mexer.'
    ],
    historia_macasEmTempo: [
        'Objetivo da fase: coma as maçãs rápido — o tempo é curto, priorize as mais próximas.'
    ],
    historia_inimigos: [
        'Fuja das cobras inimigas: elas te perseguem, mas são mais lentas que você.'
    ],
    nivel: [
        'Você subiu de nível na partida! O ritmo aumenta — mantenha a calma.'
    ]
};
let nexusPartidaId = 0;
let ultimaDicaEm = 0;
let ultimaDicaId = '';
let dicaHideTimer = 0;
function escolherDica(contexto) {
    const chaves = [];
    if (contexto === 'historia' && historiaObjetivo) chaves.push(`historia_${historiaObjetivo.tipo}`);
    if (contexto === 'historia' && historiaNivelAtual) {
        const nv = HISTORIA_NIVEIS[historiaNivelAtual - 1];
        if (nv && nv.inimigos) chaves.push('historia_inimigos');
    }
    if (contexto === 'nivel') chaves.push('nivel');
    if (mapMode) chaves.push(mapMode);
    chaves.push('geral');
    const candidatas = [];
    chaves.forEach(chave => (DICAS_JOGO[chave] || []).forEach((texto, i) => candidatas.push({ id: `${chave}:${i}`, texto })));
    if (!candidatas.length) return null;
    let menor = Infinity;
    candidatas.forEach(c => { const v = Number(ajudaState.dicasVistas[c.id]) || 0; if (v < menor) menor = v; });
    const menosVistas = candidatas.filter(c => (Number(ajudaState.dicasVistas[c.id]) || 0) === menor && c.id !== ultimaDicaId);
    const pool = menosVistas.length ? menosVistas : candidatas.filter(c => c.id !== ultimaDicaId);
    if (!pool.length) return candidatas[0];
    return pool[Math.floor(Math.random() * pool.length)];
}
function exibirDicaContextual(contexto) {
    if (!run || paused) return;
    const agora = Date.now();
    if (contexto !== 'inicio' && contexto !== 'historia' && agora - ultimaDicaEm < 30000) return;
    const dica = escolherDica(contexto);
    const el = $('toastDica');
    if (!dica || !el) return;
    ultimaDicaEm = agora; ultimaDicaId = dica.id;
    ajudaState.dicasVistas[dica.id] = (Number(ajudaState.dicasVistas[dica.id]) || 0) + 1;
    salvarAjuda();
    el.textContent = `💡 ${dica.texto}`;
    el.classList.remove('hide');
    clearTimeout(dicaHideTimer);
    dicaHideTimer = setTimeout(() => el.classList.add('hide'), 6000);
}
function agendarDicaInicioPartida() {
    const partida = nexusPartidaId;
    setTimeout(() => {
        if (partida === nexusPartidaId && run && !paused) exibirDicaContextual(historiaAtiva ? 'historia' : 'inicio');
    }, 4000);
}

/* =========================================================
   REVISÃO DE RESULTADO (Etapa 2) — componente genérico
   Itens: { texto, correto: true | false | null, detalhe }.
   correto === null é linha informativa (pontos, tempo...),
   sempre visível. "Apenas ver acertos" esconde só o que
   foi marcado como errado; "Mostrar correção" mostra tudo
   com o detalhamento. No futuro, perguntas de quiz entram
   aqui como itens com correto true/false, sem mudar nada.
========================================================= */
let revisaoAtual = null;
let revisaoFaseAtual = null;
function abrirRevisaoResultado(dados) {
    revisaoAtual = { ...dados, modo: 'acertos' };
    if (dados.origem === 'overlay') $('overlay').classList.add('hide');
    renderRevisaoResultado();
    showScreen('revisaoResultado');
}
function renderRevisaoResultado() {
    const dados = revisaoAtual;
    if (!dados) return;
    if ($('revisaoTitulo')) $('revisaoTitulo').textContent = dados.titulo;
    if ($('revisaoSubtitulo')) $('revisaoSubtitulo').textContent = dados.subtitulo || '';
    const lista = $('revisaoLista');
    if (lista) {
        const itens = dados.modo === 'correcao' ? dados.itens : dados.itens.filter(item => item.correto !== false);
        lista.innerHTML = itens.length ? itens.map(item => {
            const marca = item.correto === true ? '✓' : item.correto === false ? '✗' : '•';
            const classe = item.correto === true ? 'is-correto' : item.correto === false ? 'is-errado' : 'is-info';
            return `<li class="nexus-revisao-item ${classe}"><span class="nexus-revisao-marca">${marca}</span><div><b>${item.texto}</b>${item.detalhe ? `<p>${item.detalhe}</p>` : ''}</div></li>`;
        }).join('') : `<li class="nexus-revisao-vazio">Nenhum acerto registrado aqui — toque em “Mostrar correção” para ver o detalhamento.</li>`;
    }
    const btnAcertos = $('revisaoBtnAcertos'), btnCorrecao = $('revisaoBtnCorrecao');
    if (btnAcertos) btnAcertos.classList.toggle('is-ativo', dados.modo === 'acertos');
    if (btnCorrecao) btnCorrecao.classList.toggle('is-ativo', dados.modo === 'correcao');
}
function voltarDaRevisao() {
    if (!revisaoAtual) { showScreen('home'); return; }
    if (revisaoAtual.origem === 'overlay') { showScreen('game'); $('overlay').classList.remove('hide'); }
    else if (revisaoAtual.origem === 'missoes') showScreen('missionPage');
    else showScreen('home');
}
function itensRevisaoFase(nivel, sucesso, recompensaMoedas) {
    const obj = nivel.objetivo;
    let atual = 0, alvo = 0;
    if (obj.tipo === 'macas') { atual = historiaMacasComidas; alvo = obj.valor; }
    else if (obj.tipo === 'pontos') { atual = score; alvo = obj.valor; }
    else if (obj.tipo === 'tempo') { atual = Math.floor(gameTime); alvo = obj.valor; }
    else if (obj.tipo === 'macasEmTempo') { atual = historiaMacasComidas; alvo = obj.macas; }
    const itens = [{
        texto: `Objetivo: ${descreverObjetivoHistoria(obj)}`,
        correto: sucesso,
        detalhe: sucesso ? 'Objetivo cumprido — parabéns!' : `Você fez ${atual} de ${alvo}. Tente de novo ajustando o ritmo!`
    }];
    if (obj.tipo !== 'macas') itens.push({ texto: `Maçãs comidas: ${historiaMacasComidas}`, correto: null });
    itens.push({ texto: `Pontos: ${score}`, correto: null });
    itens.push({ texto: `Tempo: ${formatarTempo(gameTime)}`, correto: null });
    if (sucesso && recompensaMoedas) itens.push({ texto: `Recompensa: +${recompensaMoedas} 🪙`, correto: null });
    return itens;
}
function itensRevisaoMissao(m) {
    const progresso = progressoMissao(m);
    return [
        { texto: m.text, correto: true, detalhe: `Progresso ${progresso} / ${m.goal} — objetivo cumprido.` },
        { texto: `Recompensa resgatada: +${m.reward} 🪙`, correto: null }
    ];
}

/* v53: o sistema de ensino foi removido do jogo (seleção, histórico e links externos de ensino) — ver histórico git. Os dados antigos salvos não são apagados. */

/* =========================================================
   COMUNIDADE (Etapa 5)
   Sugestões anônimas + perguntas e respostas (Q&A).
   Sem nome e sem e-mail obrigatórios: o jogador envia
   sem se identificar. Nenhum conteúdo de ensino é criado aqui.

   ANÁLISE DO SUPABASE (feita antes de qualquer mudança):
   as tabelas/estruturas já usadas pelo jogo são:
   - "perfis": progresso do jogador (XP, moedas, nível,
     nick, skins, tema, dificuldade, modo), 1 linha por
     user_id, escrita por salvarProgresso().
   - "ranking": uma linha por partida enviada, com nome,
     pontuação, tempo, modo, dificuldade e user_id
     opcional, escrita por salvarRanking().
   - "ranking_melhores": view de leitura do ranking por
     modo, usada por carregarRanking().
   NENHUMA delas serve para sugestões/dúvidas: "perfis"
   guarda 1 linha por jogador (não é lista de envios),
   "ranking" é público por pontuação (sem moderação e
   sem campo de texto livre) e a view é só leitura.
   Por isso esta primeira versão usa o mesmo padrão das
   etapas anteriores — localStorage (snakeNexusComunidade)
   + user_metadata.nexus_comunidade, sem duplicar dados
   (mesclagem por união de ids) — e NÃO cria tabela nova.

   PARA A VERSÃO COM MODERAÇÃO COMPARTILHADA (futuro,
   fora desta etapa) seria necessária uma tabela nova,
   por exemplo "comunidade_envios", criada no painel do
   Supabase (SQL Editor) com RLS, algo como:
     create table comunidade_envios (
       id uuid primary key default gen_random_uuid(),
       user_id uuid references auth.users,
       tipo text not null check (tipo in
         ('sugestao','duvida','problema')),
       texto text not null check
         (char_length(texto) between 3 and 500),
       status text not null default 'pendente' check
         (status in ('pendente','aprovado','rejeitado')),
       criado_em timestamptz not null default now()
     );
     -- insert liberado para anon/autenticado (só cria
     -- como 'pendente'); select público só de
     -- status='aprovado'; update/delete só para o
     -- moderador (service_role / painel). Sem isso, o
     -- conteúdo enviado por um jogador nunca aparece
     -- para os outros: a lista pública de Q&A mostra
     -- apenas as perguntas/respostas curadas abaixo,
     -- que já estão no código.

   ANTI-SPAM E MODERAÇÃO (nesta versão):
   - intervalo mínimo de 60 s entre envios do mesmo
     dispositivo; texto de 3 a 500 caracteres; no
     máximo 50 envios guardados localmente (os mais
     antigos saem quando passa do limite);
   - envios de outros jogadores NÃO são exibidos: só
     o próprio jogador vê os seus envios, com o selo
     "AGUARDANDO MODERAÇÃO";
   - texto enviado por usuário NUNCA é renderizado
     como HTML: só via textContent (sem innerHTML),
     para não haver XSS.
   Sem XP, moedas ou recompensa por enviar: a
   comunidade não vira forma de farmar progresso.
========================================================= */
const COMUNIDADE_MAX_TEXTO = 500;
const COMUNIDADE_MIN_TEXTO = 3;
const COMUNIDADE_INTERVALO_MS = 60 * 1000;
const COMUNIDADE_MAX_ENVIOS = 50;
const COMUNIDADE_TIPOS = { sugestao: 'Sugestão', duvida: 'Dúvida', problema: 'Problema' };
/* Q&A curado: só perguntas e respostas aprovadas, já no
   código. Nada aqui vem de texto enviado por usuário. */
const COMUNIDADE_QA = [
    { area: 'jogo', pergunta: 'Como meu progresso fica salvo?', resposta: 'O progresso (nível, XP do jogo, moedas, skins, missões e conquistas) fica salvo neste dispositivo e, quando você vincula uma conta, sincroniza nos dados da conta. O ranking é salvo no servidor e aparece para todos os jogadores.' },
    { area: 'jogo', pergunta: 'Como ganho XP e moedas?', resposta: 'Jogando partidas oficiais, completando missões e desbloqueando conquistas. Não há XP ou moedas por enviar sugestões ou dúvidas.' },
    { area: 'jogo', pergunta: 'Como desbloqueio skins?', resposta: 'Na loja de skins, com as moedas ganhas no jogo. Cada skin tem um custo e um nível mínimo; a skin ativa aparece no seu Perfil.' },
    { area: 'jogo', pergunta: 'Como funciona o ranking?', resposta: 'Ao terminar uma partida oficial, sua pontuação pode entrar no ranking daquele modo. O ranking mostra as melhores pontuações de todos os jogadores.' },
    { area: 'jogo', pergunta: 'O jogo travou ou ficou lento. O que faço?', resposta: 'Recarregue a página com Ctrl+Shift+R (ou Cmd+Shift+R no Mac) para limpar o cache. Se estiver com o jogo aberto no editor (VS Code) ao mesmo tempo, feche essa janela do editor e teste só no navegador.' },
    { area: 'jogo', pergunta: 'Minha sugestão vai aparecer para outros jogadores?', resposta: 'Não diretamente. Sugestões e dúvidas enviadas aqui ficam registradas para moderação e só entram na lista pública de perguntas e respostas depois de aprovadas. Você pode acompanhar os seus envios na lista “Meus envios” abaixo.' }
];
const COMUNIDADE_DEFAULT = { envios: [], ultimoEnvioEm: 0 };
let comunidadeState = lerDadoLocal('snakeNexusComunidade', COMUNIDADE_DEFAULT, v => v && typeof v === 'object') || { ...COMUNIDADE_DEFAULT };
comunidadeState = {
    ...COMUNIDADE_DEFAULT,
    ...comunidadeState,
    envios: Array.isArray(comunidadeState.envios) ? comunidadeState.envios.filter(e => e && typeof e === 'object' && typeof e.id === 'string' && COMUNIDADE_TIPOS[e.tipo] && typeof e.texto === 'string') : [],
    ultimoEnvioEm: typeof comunidadeState.ultimoEnvioEm === 'number' ? comunidadeState.ultimoEnvioEm : 0
};
let comunidadeSaveTimer = 0;
let comunidadeAviso = '';
let comunidadeConfirmacao = '';
function salvarComunidade(syncConta = true) {
    try { localStorage.setItem('snakeNexusComunidade', JSON.stringify(comunidadeState)); }
    catch (erro) { console.warn('Não foi possível salvar os envios da comunidade localmente.', erro); }
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(comunidadeSaveTimer);
        comunidadeSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_comunidade: comunidadeState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização da comunidade indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização da comunidade indisponível.', erro); }
        }, 5000);
    }
}
function mesclarComunidade(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    const vistos = new Set(comunidadeState.envios.map(e => e.id));
    (Array.isArray(remoto.envios) ? remoto.envios : []).forEach(e => {
        if (e && typeof e === 'object' && typeof e.id === 'string' && COMUNIDADE_TIPOS[e.tipo] && typeof e.texto === 'string' && !vistos.has(e.id)) {
            comunidadeState.envios.push({ id: e.id, tipo: e.tipo, texto: String(e.texto).slice(0, COMUNIDADE_MAX_TEXTO), area: 'jogo', criadoEm: typeof e.criadoEm === 'string' ? e.criadoEm : new Date().toISOString() });
            vistos.add(e.id);
        }
    });
    comunidadeState.envios.sort((a, b) => String(a.criadoEm).localeCompare(String(b.criadoEm)));
    comunidadeState.envios = comunidadeState.envios.slice(-COMUNIDADE_MAX_ENVIOS);
    comunidadeState.ultimoEnvioEm = Math.max(comunidadeState.ultimoEnvioEm || 0, typeof remoto.ultimoEnvioEm === 'number' ? remoto.ultimoEnvioEm : 0);
    salvarComunidade(false);
    atualizarResumoComunidade();
}
function comunidadeSegundosParaProximoEnvio(agora = Date.now()) {
    const restante = comunidadeState.ultimoEnvioEm + COMUNIDADE_INTERVALO_MS - agora;
    return restante > 0 ? Math.ceil(restante / 1000) : 0;
}
function enviarComunidade(tipo, texto, area) {
    const textoLimpo = String(texto || '').trim().slice(0, COMUNIDADE_MAX_TEXTO);
    if (!COMUNIDADE_TIPOS[tipo]) return { ok: false, erro: 'Escolha o tipo do envio (sugestão, dúvida ou problema).' };
    if (textoLimpo.length < COMUNIDADE_MIN_TEXTO) return { ok: false, erro: `Escreva pelo menos ${COMUNIDADE_MIN_TEXTO} caracteres.` };
    const espera = comunidadeSegundosParaProximoEnvio();
    if (espera > 0) return { ok: false, erro: `Aguarde ${espera}s antes de enviar novamente (anti-spam).` };
    const agora = new Date();
    comunidadeState.envios.push({
        id: `c-${agora.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        tipo, texto: textoLimpo, area: 'jogo', criadoEm: agora.toISOString()
    });
    if (comunidadeState.envios.length > COMUNIDADE_MAX_ENVIOS) comunidadeState.envios = comunidadeState.envios.slice(-COMUNIDADE_MAX_ENVIOS);
    comunidadeState.ultimoEnvioEm = agora.getTime();
    salvarComunidade();
    atualizarResumoComunidade();
    return { ok: true };
}
function atualizarResumoComunidade() {
    const total = comunidadeState.envios.length;
    if ($('homeCommunitySummary')) $('homeCommunitySummary').textContent = total ? `${total} ENVIO${total === 1 ? '' : 'S'}` : 'SUGESTÕES E DÚVIDAS';
    if ($('communitySummary')) $('communitySummary').textContent = total ? `${total} envio${total === 1 ? '' : 's'} registrado${total === 1 ? '' : 's'} neste dispositivo` : 'Nenhum envio registrado ainda';
}
/* O Q&A é conteúdo curado do código (seguro em innerHTML).
   Os envios do jogador são montados com textContent, nunca
   como HTML, para o texto enviado não virar código. */
function renderComunidade() {
    const listaQa = $('comunidadeQaList');
    if (listaQa) {
        const visiveis = COMUNIDADE_QA;
        listaQa.innerHTML = visiveis.length ? visiveis.map(item =>
            `<details class="nexus-qa-item"><summary>${item.pergunta}</summary><p>${item.resposta}</p></details>`).join('')
            : `<p class="nexus-comunidade-vazio">Nenhuma pergunta curada nesta área ainda.</p>`;
    }
    const listaEnvios = $('comunidadeMeusEnvios');
    if (listaEnvios) {
        listaEnvios.innerHTML = '';
        if (!comunidadeState.envios.length) {
            const vazio = document.createElement('p');
            vazio.className = 'nexus-comunidade-vazio';
            vazio.textContent = 'Você ainda não enviou nada. Sua primeira sugestão ou dúvida aparece aqui depois do envio.';
            listaEnvios.appendChild(vazio);
        } else {
            [...comunidadeState.envios].reverse().forEach(envio => {
                const artigo = document.createElement('article');
                artigo.className = 'nexus-comunidade-envio';
                const topo = document.createElement('div');
                topo.className = 'nexus-comunidade-envio-topo';
                const tipo = document.createElement('b');
                tipo.textContent = COMUNIDADE_TIPOS[envio.tipo] || 'Envio';
                const data = document.createElement('span');
                try { data.textContent = new Date(envio.criadoEm).toLocaleDateString('pt-BR'); }
                catch (erro) { data.textContent = ''; }
                const selo = document.createElement('i');
                selo.textContent = 'AGUARDANDO MODERAÇÃO';
                const areaEnvio = document.createElement('span');
                areaEnvio.textContent = '🎮 JOGO';
                topo.append(tipo, data, areaEnvio, selo);
                const texto = document.createElement('p');
                texto.textContent = envio.texto;
                artigo.append(topo, texto);
                listaEnvios.appendChild(artigo);
            });
        }
    }
    const aviso = $('comunidadeAviso');
    if (aviso) { aviso.textContent = comunidadeAviso; aviso.classList.toggle('hide', !comunidadeAviso); }
    const confirmacao = $('comunidadeConfirmacao');
    if (confirmacao) { confirmacao.textContent = comunidadeConfirmacao; confirmacao.classList.toggle('hide', !comunidadeConfirmacao); }
    const campo = $('comunidadeTexto');
    if (campo) campo.setAttribute('maxlength', String(COMUNIDADE_MAX_TEXTO));
    atualizarResumoComunidade();
}
function ligarComunidade() {
    const botao = $('comunidadeEnviar');
    if (!botao || botao.dataset.ligado) return;
    botao.dataset.ligado = '1';
    botao.addEventListener('click', () => {
        const seletor = $('comunidadeTipo');
        const campo = $('comunidadeTexto');
        if (!seletor || !campo) return;
        const resultado = enviarComunidade(seletor.value, campo.value, 'jogo');
        if (resultado.ok) {
            comunidadeAviso = '';
            comunidadeConfirmacao = '✓ Envio registrado — obrigado por ajudar a melhorar o NEXUS! Ele fica guardado para moderação e só aparece publicamente depois de aprovado.';
            campo.value = '';
        } else {
            comunidadeAviso = resultado.erro;
            comunidadeConfirmacao = '';
        }
        renderComunidade();
        const alvo = comunidadeConfirmacao ? $('comunidadeConfirmacao') : $('comunidadeAviso');
        if (alvo) alvo.scrollIntoView({ block: 'nearest' });
    });
}



/* v53: as telas de ensino foram removidas do jogo — ver histórico git. */
let notasOrigem = 'home'; /* De onde as notas foram abertas ('home' | 'geral'). */
function voltarDaComunidade() {
    showScreen('areaGeralPage');
}

/* =========================================================
   CONQUISTAS (Etapa 1)
   Métricas reutilizadas do jogo: maçãs, partidas e melhor
   pontuação (missionState), nível/XP, fases da História,
   skins e missões resgatadas. Nenhuma métrica nova é
   inventada; a conquista só reflete o progresso existente.
   Armazenamento no mesmo padrão das missões: localStorage
   (snakeNexusConquistas) + user_metadata.nexus_conquistas,
   com mesclagem por união dos resgates (sem duplicar).
   A recompensa (XP + moedas) usa o mesmo resgate em duas
   fases das missões, para não pagar duas vezes se a página
   for fechada no meio do resgate.
========================================================= */
const ACHIEVEMENT_DEFS = [
    { id: 'first-apple', icon: '🍎', title: 'Primeira mordida', group: 'FÁCIL', text: 'Coma sua primeira maçã em uma partida oficial.', metric: 'apples', goal: 1, rewardXP: 10, rewardCoins: 10 },
    { id: 'harvest-50', icon: '🍏', title: 'Colheita farta', group: 'FÁCIL', text: 'Coma 50 maçãs no total.', metric: 'apples', goal: 50, rewardXP: 25, rewardCoins: 25 },
    { id: 'first-run', icon: '🏁', title: 'Primeira partida', group: 'FÁCIL', text: 'Finalize sua primeira partida oficial.', metric: 'runs', goal: 1, rewardXP: 10, rewardCoins: 10 },
    { id: 'ten-runs', icon: '🔁', title: 'Dez partidas', group: 'INTERMEDIÁRIA', text: 'Finalize 10 partidas oficiais.', metric: 'runs', goal: 10, rewardXP: 40, rewardCoins: 40 },
    { id: 'score-100', icon: '🎯', title: 'Cem pontos', group: 'FÁCIL', text: 'Alcance 100 pontos em uma partida.', metric: 'best', goal: 100, rewardXP: 30, rewardCoins: 30 },
    { id: 'score-300', icon: '🏆', title: 'Recorde 300', group: 'DIFÍCIL', text: 'Alcance 300 pontos em uma partida.', metric: 'best', goal: 300, rewardXP: 80, rewardCoins: 80 },
    { id: 'level-5', icon: '⭐', title: 'Nível 5', group: 'INTERMEDIÁRIA', text: 'Alcance o nível 5 (500 XP no total).', metric: 'level', goal: 5, rewardXP: 50, rewardCoins: 50 },
    { id: 'level-10', icon: '🌟', title: 'Nível 10', group: 'DIFÍCIL', text: 'Alcance o nível 10 (1.000 XP no total).', metric: 'level', goal: 10, rewardXP: 100, rewardCoins: 100 },
    { id: 'story-first', icon: '📖', title: 'Primeira fase', group: 'FÁCIL', text: 'Conclua a primeira fase do Modo História.', metric: 'historia', goal: 1, rewardXP: 30, rewardCoins: 30 },
    { id: 'story-half', icon: '🗺️', title: 'Metade da jornada', group: 'INTERMEDIÁRIA', text: 'Conclua 15 fases do Modo História.', metric: 'historia', goal: 15, rewardXP: 80, rewardCoins: 80 },
    { id: 'story-complete', icon: '👑', title: 'Lenda NEXUS', group: 'LENDÁRIA', text: 'Conclua as 20 fases do Modo História.', metric: 'historia', goal: 20, rewardXP: 150, rewardCoins: 150 },
    { id: 'story-dragon', icon: '🐉', title: 'Dragão Lendário', group: 'LENDÁRIA', text: 'Conclua as 30 fases do Modo História e desperte o Dragão.', metric: 'historia', goal: 30, rewardXP: 200, rewardCoins: 200 },
    { id: 'collector-5', icon: '💎', title: 'Colecionador', group: 'INTERMEDIÁRIA', text: 'Tenha 5 skins na sua coleção.', metric: 'skins', goal: 5, rewardXP: 40, rewardCoins: 40 },
    { id: 'mission-hunter', icon: '🎖️', title: 'Caçador de missões', group: 'INTERMEDIÁRIA', text: 'Resgate a recompensa de 3 missões.', metric: 'missoes', goal: 3, rewardXP: 40, rewardCoins: 40 },
    { id: 'mission-master', icon: '🏅', title: 'Mestre das missões', group: 'LENDÁRIA', text: 'Resgate a recompensa das 6 missões.', metric: 'missoes', goal: 6, rewardXP: 100, rewardCoins: 100 },
    /* --- Expansão: Primeiros passos --- */
    { id: 'first-start', icon: '🎮', title: 'Primeiro contato', group: 'PRIMEIROS PASSOS', text: 'Inicie sua primeira partida.', metric: 'starts', goal: 1, rewardXP: 10, rewardCoins: 10 },
    { id: 'runs-50', icon: '🏅', title: 'Experiente', group: 'PRIMEIROS PASSOS', text: 'Finalize 50 partidas oficiais.', metric: 'runs', goal: 50, rewardXP: 60, rewardCoins: 60 },
    { id: 'runs-100', icon: '👑', title: 'Lenda viva', group: 'PRIMEIROS PASSOS', text: 'Finalize 100 partidas oficiais.', metric: 'runs', goal: 100, rewardXP: 120, rewardCoins: 120 },
    /* --- Expansão: Dedicação (dias de acesso / presença no jogo, data local) --- */
    { id: 'streak-3', icon: '📅', title: 'Constância', group: 'DEDICAÇÃO', text: 'Presença no jogo: acesse o jogo em 3 dias de acesso consecutivos.', metric: 'streak', goal: 3, rewardXP: 30, rewardCoins: 30 },
    { id: 'streak-7', icon: '🔥', title: 'Determinação', group: 'DEDICAÇÃO', text: 'Presença no jogo: acesse o jogo em 7 dias de acesso consecutivos.', metric: 'streak', goal: 7, rewardXP: 50, rewardCoins: 50 },
    { id: 'streak-30', icon: '🚀', title: 'Imparável', group: 'DEDICAÇÃO', text: 'Presença no jogo: acesse o jogo em 30 dias de acesso consecutivos.', metric: 'streak', goal: 30, rewardXP: 100, rewardCoins: 100 },
    { id: 'days-100', icon: '🗓️', title: 'Comprometido', group: 'DEDICAÇÃO', text: 'Acesse o jogo em 100 dias diferentes.', metric: 'totalDays', goal: 100, rewardXP: 120, rewardCoins: 120 },
    { id: 'days-365', icon: '🌞', title: 'Sempre presente', group: 'DEDICAÇÃO', text: 'Acesse o jogo em 365 dias diferentes.', metric: 'totalDays', goal: 365, rewardXP: 200, rewardCoins: 200 },
    /* --- Expansão: Habilidade --- */
    { id: 'score-20', icon: '🌱', title: 'Crescendo', group: 'HABILIDADE', text: 'Alcance 20 pontos em uma partida.', metric: 'best', goal: 20, rewardXP: 15, rewardCoins: 15 },
    { id: 'score-50', icon: '⚡', title: 'Reflexos rápidos', group: 'HABILIDADE', text: 'Alcance 50 pontos em uma partida.', metric: 'best', goal: 50, rewardXP: 25, rewardCoins: 25 },
    { id: 'survive-300', icon: '⏱️', title: 'Sobrevivente', group: 'HABILIDADE', text: 'Sobreviva por 5 minutos em uma partida oficial.', metric: 'maxTime', goal: 300, rewardXP: 80, rewardCoins: 80 },
    { id: 'score-200', icon: '🐍', title: 'Mestre da cobrinha', group: 'HABILIDADE', text: 'Alcance 200 pontos em uma partida.', metric: 'best', goal: 200, rewardXP: 60, rewardCoins: 60 },
    /* --- Expansão: Exploração --- */
    { id: 'skins-15', icon: '🧳', title: 'Grande coleção', group: 'EXPLORAÇÃO', text: 'Tenha 15 skins na sua coleção.', metric: 'skins', goal: 15, rewardXP: 80, rewardCoins: 80 },
    { id: 'themes-5', icon: '🎨', title: 'Camaleão', group: 'EXPLORAÇÃO', text: 'Utilize 5 temas diferentes.', metric: 'themes', goal: 5, rewardXP: 50, rewardCoins: 50 },
    { id: 'modes-all', icon: '🗺️', title: 'Explorador', group: 'EXPLORAÇÃO', text: 'Jogue em 9 modos de jogo diferentes.', metric: 'modes', goal: 9, rewardXP: 80, rewardCoins: 80 },
    { id: 'diffs-all', icon: '🎭', title: 'Versátil', group: 'EXPLORAÇÃO', text: 'Jogue nas duas dificuldades: Normal e Insano.', metric: 'diffs', goal: 2, rewardXP: 50, rewardCoins: 50 },
    /* --- Expansão: Desafios --- */
    { id: 'insano-run', icon: '😤', title: 'Sem medo', group: 'DESAFIOS', text: 'Finalize uma partida oficial na dificuldade Insano.', metric: 'runsInsano', goal: 1, rewardXP: 40, rewardCoins: 40 },
    { id: 'insano-100', icon: '💥', title: 'Sem limites', group: 'DESAFIOS', text: 'Alcance 100 pontos em uma partida na dificuldade Insano.', metric: 'bestInsano', goal: 100, rewardXP: 80, rewardCoins: 80 },
    { id: 'no-collision', icon: '🛡️', title: 'Intocável', group: 'DESAFIOS', text: 'Complete uma partida no modo Tempo sem colidir (o tempo acaba antes de qualquer batida).', metric: 'tempoSemColisao', goal: 1, rewardXP: 60, rewardCoins: 60 },
    { id: 'consec-5', icon: '🔄', title: 'Persistência', group: 'DESAFIOS', text: 'Finalize 5 partidas oficiais seguidas, sem abandonar nenhuma no meio.', metric: 'consecRuns', goal: 5, rewardXP: 50, rewardCoins: 50 },
    { id: 'today-10', icon: '💪', title: 'Incansável', group: 'DESAFIOS', text: 'Finalize 10 partidas oficiais no mesmo dia.', metric: 'runsToday', goal: 10, rewardXP: 60, rewardCoins: 60 },
    /* --- Expansão: Economia (saldo atual de moedas) --- */
    { id: 'coins-100', icon: '🪙', title: 'Primeiras moedas', group: 'ECONOMIA', text: 'Acumule 100 moedas (saldo atual).', metric: 'coins', goal: 100, rewardXP: 15, rewardCoins: 15 },
    { id: 'coins-1000', icon: '💰', title: 'Pequeno investidor', group: 'ECONOMIA', text: 'Acumule 1.000 moedas (saldo atual).', metric: 'coins', goal: 1000, rewardXP: 40, rewardCoins: 40 },
    { id: 'coins-5000', icon: '💎', title: 'Rico no NEXUS', group: 'ECONOMIA', text: 'Acumule 5.000 moedas (saldo atual).', metric: 'coins', goal: 5000, rewardXP: 80, rewardCoins: 80 },
    { id: 'coins-10000', icon: '👑', title: 'Milionário virtual', group: 'ECONOMIA', text: 'Acumule 10.000 moedas (saldo atual).', metric: 'coins', goal: 10000, rewardXP: 150, rewardCoins: 150 },
    { id: 'skins-bought', icon: '🛍️', title: 'Comprador', group: 'ECONOMIA', text: 'Desbloqueie sua primeira skin comprada (além das 2 iniciais).', metric: 'skins', goal: 3, rewardXP: 20, rewardCoins: 20 },
    /* --- Expansão: Secretas (descrição escondida até desbloquear) --- */
    { id: 'score-500', icon: '🌌', title: 'Além do esperado', group: 'SECRETAS', text: 'Alcance 500 pontos em uma partida.', metric: 'best', goal: 500, rewardXP: 150, rewardCoins: 150, secret: true },
    { id: 'caos-run', icon: '🎲', title: 'Loucura total', group: 'SECRETAS', text: 'Finalize uma partida oficial no modo Caos.', metric: 'runsCaos', goal: 1, rewardXP: 40, rewardCoins: 40, secret: true },
    { id: 'caos-180', icon: '🌪️', title: 'Sobrevivente do caos', group: 'SECRETAS', text: 'Sobreviva por 3 minutos em uma partida oficial no modo Caos.', metric: 'maxTimeCaos', goal: 180, rewardXP: 80, rewardCoins: 80, secret: true },
    { id: 'misterio-dourado', icon: '❓', title: '???', group: 'SECRETAS', text: 'Você encontrou algo que não deveria estar ali...', metric: 'easterEgg', goal: 1, rewardXP: 100, rewardCoins: 100, secret: true },
    { id: 'easter-egg', icon: '🥚', title: 'Easter Egg', group: 'SECRETAS', text: 'Você achou a maçã dourada secreta!', metric: 'easterEgg', goal: 1, rewardXP: 150, rewardCoins: 150, secret: true }
];
const ACHIEVEMENT_STATS_DEFAULT = { starts: 0, consecRuns: 0, maxTime: 0, maxTimeCaos: 0, runsCaos: 0, runsInsano: 0, bestInsano: 0, runsTempoSemColisao: 0, easterEgg: 0, modesPlayed: [], diffsPlayed: [], themesUsed: [], days: [], lastDay: '', streak: 0, runsToday: { date: '', count: 0 } };
function diaLocalISO(data) {
    const d = data instanceof Date ? data : new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function recomputarStreak(dias) {
    if (!Array.isArray(dias) || !dias.length) return 0;
    const set = new Set(dias);
    let atual = dias.slice().sort().pop();
    let streak = 0;
    while (set.has(atual)) {
        streak++;
        const d = new Date(atual + 'T12:00:00');
        d.setDate(d.getDate() - 1);
        atual = diaLocalISO(d);
    }
    return streak;
}
function normalizarEstatisticasConquista(v) {
    const base = { ...ACHIEVEMENT_STATS_DEFAULT, runsToday: { ...ACHIEVEMENT_STATS_DEFAULT.runsToday } };
    if (!v || typeof v !== 'object') return base;
    ['starts', 'consecRuns', 'maxTime', 'maxTimeCaos', 'runsCaos', 'runsInsano', 'bestInsano', 'runsTempoSemColisao', 'easterEgg', 'streak'].forEach(k => { base[k] = Math.max(0, Math.floor(Number(v[k]) || 0)); });
    ['modesPlayed', 'diffsPlayed', 'themesUsed', 'days'].forEach(k => { base[k] = Array.isArray(v[k]) ? [...new Set(v[k].filter(x => typeof x === 'string'))] : []; });
    base.lastDay = typeof v.lastDay === 'string' ? v.lastDay : '';
    if (v.runsToday && typeof v.runsToday === 'object') base.runsToday = { date: typeof v.runsToday.date === 'string' ? v.runsToday.date : '', count: Math.max(0, Math.floor(Number(v.runsToday.count) || 0)) };
    base.streak = recomputarStreak(base.days);
    return base;
}
function conquistaStats() {
    if (!conquistaState.stats || typeof conquistaState.stats !== 'object') conquistaState.stats = normalizarEstatisticasConquista(null);
    return conquistaState.stats;
}
const ACHIEVEMENT_DEFAULT = { claimed: [], notified: [], notifiedSeeded: false, stats: { ...ACHIEVEMENT_STATS_DEFAULT, runsToday: { ...ACHIEVEMENT_STATS_DEFAULT.runsToday } } };
let conquistaState = lerDadoLocal('snakeNexusConquistas', ACHIEVEMENT_DEFAULT, v => v && typeof v === 'object') || { ...ACHIEVEMENT_DEFAULT };
conquistaState = { ...ACHIEVEMENT_DEFAULT, ...conquistaState, claimed: Array.isArray(conquistaState.claimed) ? [...new Set(conquistaState.claimed)] : [], notified: Array.isArray(conquistaState.notified) ? [...new Set(conquistaState.notified)] : [], notifiedSeeded: !!conquistaState.notifiedSeeded, stats: normalizarEstatisticasConquista(conquistaState.stats), pendingReward: conquistaState.pendingReward || null };
conquistaState.claimed = conquistaState.claimed.filter(id => ACHIEVEMENT_DEFS.some(a => a.id === id));
conquistaState.notified = conquistaState.notified.filter(id => ACHIEVEMENT_DEFS.some(a => a.id === id));
if (!conquistaState.pendingReward || !ACHIEVEMENT_DEFS.some(a => a.id === conquistaState.pendingReward.id) || !conquistaState.claimed.includes(conquistaState.pendingReward.id) || !Number.isFinite(Number(conquistaState.pendingReward.coinsAfter)) || !Number.isFinite(Number(conquistaState.pendingReward.xpAfter))) conquistaState.pendingReward = null;
let conquistaSaveTimer = 0;
function progressoConquista(a) {
    const st = conquistaStats();
    const hoje = diaLocalISO();
    if (a.metric === 'apples') return Math.min(a.goal, Number(missionState.apples) || 0);
    if (a.metric === 'runs') return Math.min(a.goal, Number(missionState.runs) || 0);
    if (a.metric === 'best') return Math.min(a.goal, Number(missionState.best) || 0);
    if (a.metric === 'level') return Math.min(a.goal, playerLevel());
    if (a.metric === 'historia') return Math.min(a.goal, Array.isArray(historiaProgresso.completos) ? historiaProgresso.completos.length : 0);
    if (a.metric === 'skins') return Math.min(a.goal, ownedSkins.size);
    if (a.metric === 'missoes') return Math.min(a.goal, missionState.claimed.length);
    if (a.metric === 'starts') return Math.min(a.goal, st.starts || 0);
    if (a.metric === 'coins') return Math.min(a.goal, coins);
    if (a.metric === 'maxTime') return Math.min(a.goal, Math.floor(st.maxTime || 0));
    if (a.metric === 'maxTimeCaos') return Math.min(a.goal, Math.floor(st.maxTimeCaos || 0));
    if (a.metric === 'runsCaos') return Math.min(a.goal, st.runsCaos || 0);
    if (a.metric === 'runsInsano') return Math.min(a.goal, st.runsInsano || 0);
    if (a.metric === 'bestInsano') return Math.min(a.goal, st.bestInsano || 0);
    if (a.metric === 'tempoSemColisao') return Math.min(a.goal, st.runsTempoSemColisao || 0);
    if (a.metric === 'easterEgg') return Math.min(a.goal, st.easterEgg || 0);
    if (a.metric === 'consecRuns') return Math.min(a.goal, st.consecRuns || 0);
    if (a.metric === 'runsToday') return (st.runsToday && st.runsToday.date === hoje) ? Math.min(a.goal, st.runsToday.count || 0) : 0;
    if (a.metric === 'streak') return Math.min(a.goal, st.streak || 0);
    if (a.metric === 'totalDays') return Math.min(a.goal, Array.isArray(st.days) ? st.days.length : 0);
    if (a.metric === 'modes') return Math.min(a.goal, Array.isArray(st.modesPlayed) ? st.modesPlayed.length : 0);
    if (a.metric === 'diffs') return Math.min(a.goal, Array.isArray(st.diffsPlayed) ? st.diffsPlayed.length : 0);
    if (a.metric === 'themes') return Math.min(a.goal, Array.isArray(st.themesUsed) ? st.themesUsed.length : 0);
    return 0;
}
function conquistaCompleta(a) { return progressoConquista(a) >= a.goal; }
function conquistaResgatada(a) { return conquistaState.claimed.includes(a.id); }
function mesclarConquistas(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    conquistaState.claimed = [...new Set([...(conquistaState.claimed || []), ...(Array.isArray(remoto.claimed) ? remoto.claimed.filter(id => ACHIEVEMENT_DEFS.some(a => a.id === id)) : [])])];
    if (Array.isArray(remoto.notified)) conquistaState.notified = [...new Set([...(conquistaState.notified || []), ...remoto.notified.filter(id => ACHIEVEMENT_DEFS.some(a => a.id === id))])];
    if (remoto.stats && typeof remoto.stats === 'object') mesclarEstatisticasConquista(remoto.stats);
    salvarConquistas(false);
}
function mesclarEstatisticasConquista(remoto) {
    const st = conquistaStats();
    const r = normalizarEstatisticasConquista(remoto);
    ['starts', 'consecRuns', 'maxTime', 'maxTimeCaos', 'runsCaos', 'runsInsano', 'bestInsano', 'runsTempoSemColisao', 'easterEgg'].forEach(k => { st[k] = Math.max(Number(st[k]) || 0, Number(r[k]) || 0); });
    ['modesPlayed', 'diffsPlayed', 'themesUsed'].forEach(k => { st[k] = [...new Set([...(st[k] || []), ...(r[k] || [])])]; });
    st.days = [...new Set([...(st.days || []), ...(r.days || [])])].sort();
    st.streak = recomputarStreak(st.days);
    st.lastDay = st.days.length ? st.days[st.days.length - 1] : '';
    if (r.runsToday && r.runsToday.date) {
        if (!st.runsToday || !st.runsToday.date || r.runsToday.date > st.runsToday.date) st.runsToday = { ...r.runsToday };
        else if (r.runsToday.date === st.runsToday.date) st.runsToday.count = Math.max(st.runsToday.count || 0, r.runsToday.count || 0);
    }
}
function salvarConquistas(syncConta = true) {
    try { localStorage.setItem('snakeNexusConquistas', JSON.stringify(conquistaState)); }
    catch (erro) { console.warn('Não foi possível salvar conquistas localmente.', erro); }
    atualizarResumoConquistas();
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(conquistaSaveTimer);
        conquistaSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_conquistas: conquistaState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização das conquistas indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização das conquistas indisponível.', erro); }
        }, 5000);
    }
}
function atualizarResumoConquistas() {
    const desbloqueadas = ACHIEVEMENT_DEFS.filter(a => conquistaCompleta(a)).length;
    const resgatadas = conquistaState.claimed.length;
    if ($('achievementsSummary')) $('achievementsSummary').textContent = `${desbloqueadas} / ${ACHIEVEMENT_DEFS.length} desbloqueadas · ${resgatadas} resgatadas`;
    if ($('homeAchievementsProgress')) $('homeAchievementsProgress').textContent = `${desbloqueadas} / ${ACHIEVEMENT_DEFS.length}`;
}
function renderConquistas() {
    const list = $('achievementsList');
    if (!list) return;
    list.innerHTML = ACHIEVEMENT_DEFS.map(a => {
        const completa = conquistaCompleta(a), resgatada = conquistaResgatada(a);
        const secreta = a.secret && !completa;
        const estado = resgatada ? 'RECOMPENSA RESGATADA' : completa ? 'CONCLUÍDA · RESGATE DISPONÍVEL' : 'EM ANDAMENTO';
        const progresso = secreta ? 0 : progressoConquista(a), pct = secreta ? 0 : Math.round(progresso / a.goal * 100);
        const titulo = secreta ? '???' : a.title;
        const texto = secreta ? '🔒 Conquista secreta — desbloqueie para revelar a descrição.' : a.text;
        const icone = secreta ? '❓' : a.icon;
        const rodape = secreta ? '<span>? / ?</span><b>???</b>' : `<span>${progresso} / ${a.goal}</span><b>+${a.rewardXP} XP · +${a.rewardCoins} 🪙</b>`;
        return `<article class="nexus-mission-card ${completa ? 'is-achievement-complete' : ''} ${!completa ? 'is-locked' : ''}"><span class="nexus-mission-group">${a.group}</span><span class="nexus-mission-state">${estado}</span><span class="nexus-achievement-icon">${icone}</span><h3>${titulo}</h3><p>${texto}</p><div class="nexus-mission-track"><i style="width:${pct}%"></i></div><div class="nexus-mission-foot">${rodape}</div><button data-claim-achievement="${a.id}" ${!completa || resgatada ? 'disabled' : ''}>${resgatada ? 'RESGATADA' : completa ? 'RESGATAR RECOMPENSA' : 'EM ANDAMENTO'}</button></article>`;
    }).join('');
    list.querySelectorAll('[data-claim-achievement]').forEach(button => button.addEventListener('click', () => resgatarConquista(button.dataset.claimAchievement)));
    atualizarResumoConquistas();
}
function atualizarConquistasSeVisivel() {
    const page = $('achievementsPage');
    if (page && !page.classList.contains('hide')) renderConquistas();
}
function resgatarConquista(id) {
    const a = ACHIEVEMENT_DEFS.find(item => item.id === id);
    if (!a || conquistaState.claimed.includes(id) || !conquistaCompleta(a)) return;
    /* Resgate em duas fases, como nas missões: registrar antes de pagar. */
    conquistaState.claimed.push(id);
    conquistaState.pendingReward = { id, coinsAfter: coins + a.rewardCoins, xpAfter: totalXP + a.rewardXP };
    try { localStorage.setItem('snakeNexusConquistas', JSON.stringify(conquistaState)); }
    catch (erro) { conquistaState.claimed = conquistaState.claimed.filter(value => value !== id); conquistaState.pendingReward = null; console.error('Não foi possível registrar a recompensa.', erro); return; }
    coins = conquistaState.pendingReward.coinsAfter;
    somarXP(a.rewardXP);
    localStorage.snakeCoins = coins;
    localStorage.snakeXP = totalXP;
    conquistaState.pendingReward = null;
    salvarConquistas(); atualizarStatusJogador(); renderConquistas(); salvarProgresso(); verificarNovasConquistas(true);
}
function recuperarRecompensaConquistaPendente() {
    const pendente = conquistaState.pendingReward;
    if (!pendente) return;
    coins = Math.max(coins, Number(pendente.coinsAfter) || coins);
    totalXP = Math.max(totalXP, Number(pendente.xpAfter) || totalXP);
    localStorage.snakeCoins = coins;
    localStorage.snakeXP = totalXP;
    conquistaState.pendingReward = null;
    salvarConquistas(false);
}

/* =========================================================
   ESTATÍSTICAS DAS CONQUISTAS (expansão)
   Registros pequenos e seguros, sempre dentro de
   conquistaState.stats (localStorage + user_metadata,
   mesmo padrão das missões). Partidas oficiais apenas:
   o Modo História não conta para runs/tempo/modos.
   Dias de acesso usam a data local do aparelho; sem
   servidor de data, a sequência pode ser burlada ao
   mudar a data do aparelho (limitação conhecida).
========================================================= */
function registrarTemaUsado(nomeTema, verificar = true) {
    if (!nomeTema || !T[nomeTema]) return;
    const st = conquistaStats();
    if (!Array.isArray(st.themesUsed)) st.themesUsed = [];
    if (!st.themesUsed.includes(nomeTema)) { st.themesUsed.push(nomeTema); salvarConquistas(); }
    if (verificar) verificarNovasConquistas();
}
function registrarAcesso() {
    const st = conquistaStats();
    const hoje = diaLocalISO();
    if (!Array.isArray(st.days)) st.days = [];
    if (!st.days.includes(hoje)) {
        st.days.push(hoje);
        st.days.sort();
        st.streak = recomputarStreak(st.days);
        st.lastDay = hoje;
    } else if (!st.streak) {
        st.streak = recomputarStreak(st.days);
    }
    registrarTemaUsado(theme, false);
    /* Na primeira abertura desta versão, conquistas já
       cumpridas pelo progresso antigo são marcadas como
       notificadas sem tocar a notificação, para não
       disparar uma fila de avisos de uma só vez. A partir
       daí, só desbloqueios novos mostram o aviso. */
    if (!conquistaState.notifiedSeeded) {
        conquistaState.notified = ACHIEVEMENT_DEFS.filter(a => conquistaCompleta(a)).map(a => a.id);
        conquistaState.notifiedSeeded = true;
    }
    salvarConquistas(false);
    verificarNovasConquistas(true);
}
function registrarEstatisticaPartida() {
    const st = conquistaStats();
    const tempo = Math.floor(gameTime || 0);
    st.maxTime = Math.max(st.maxTime || 0, tempo);
    if (MAPMODES.includes(mapMode) && !st.modesPlayed.includes(mapMode)) st.modesPlayed.push(mapMode);
    if (D[diff] && !st.diffsPlayed.includes(diff)) st.diffsPlayed.push(diff);
    st.consecRuns = (st.consecRuns || 0) + 1;
    const hoje = diaLocalISO();
    if (!st.runsToday || st.runsToday.date !== hoje) st.runsToday = { date: hoje, count: 0 };
    st.runsToday.count = (st.runsToday.count || 0) + 1;
    if (mapMode === 'Caos') { st.runsCaos = (st.runsCaos || 0) + 1; st.maxTimeCaos = Math.max(st.maxTimeCaos || 0, tempo); }
    if (diff === 'Insano') { st.runsInsano = (st.runsInsano || 0) + 1; st.bestInsano = Math.max(st.bestInsano || 0, score); }
    if (fimPorTempo) st.runsTempoSemColisao = (st.runsTempoSemColisao || 0) + 1;
    fimPorTempo = false;
    salvarConquistas();
    verificarNovasConquistas(true);
}
function abandonarSequencia() {
    const st = conquistaStats();
    if (!st.consecRuns) return;
    st.consecRuns = 0;
    salvarConquistas();
}
let conquistaToastFila = [];
let conquistaToastAtivo = false;
let conquistaToastToken = 0;
let ultimaVerificacaoConquistas = 0;
function verificarNovasConquistas(forcar = false) {
    if (!conquistaState.notifiedSeeded) return;
    /* Defesa contra lag: a verificação varre as 46 conquistas e é chamada
       a cada maçã comida (registrarMetricaMissao). Sem limite, isso vira
       trabalho repetido no caminho quente do jogo e, quando há desbloqueio,
       dispara gravação + sincronização com a conta. No máximo 1 vez por
       segundo, salvo em eventos discretos (fim de partida, abertura do jogo,
       resgate), que passam forcar=true e continuam imediatos. */
    const agora = Date.now();
    if (!forcar && agora - ultimaVerificacaoConquistas < 1000) return;
    ultimaVerificacaoConquistas = agora;
    const novas = ACHIEVEMENT_DEFS.filter(a => conquistaCompleta(a) && !conquistaState.notified.includes(a.id));
    if (!novas.length) return;
    novas.forEach(a => { conquistaState.notified.push(a.id); mostrarNotificacaoConquista(a); });
    salvarConquistas();
}
function mostrarNotificacaoConquista(a) {
    conquistaToastFila.push(a);
    if (!conquistaToastAtivo) exibirProximaNotificacaoConquista();
}
function exibirProximaNotificacaoConquista() {
    const a = conquistaToastFila.shift();
    const el = $('nexusAchievementToast');
    if (!a || !el) { conquistaToastAtivo = false; return; }
    conquistaToastAtivo = true;
    const token = ++conquistaToastToken;
    el.innerHTML = `<b>🏆 Conquista desbloqueada!</b><span>${a.icon} ${a.title} · +${a.rewardXP} XP · +${a.rewardCoins} 🪙</span>`;
    el.classList.remove('hide');
    el.onclick = () => { el.classList.add('hide'); conquistaToastAtivo = false; showScreen('achievementsPage'); exibirProximaNotificacaoConquista(); };
    setTimeout(() => { if (token !== conquistaToastToken) return; el.classList.add('hide'); if (conquistaToastAtivo) { conquistaToastAtivo = false; exibirProximaNotificacaoConquista(); } }, 4500);
}

let obstacles = new Set();
let level = 1;

let s = [];
let prevS = [];
let dir = 'RIGHT';
let next = 'RIGHT';
let foods = [];
let rgb = null;
let rgbOn = false;
let grow = 0;

/* =========================================================
   MITOSE — modo próprio (10º modo), com ranking próprio
   ---------------------------------------------------------
   DECISÃO DE EQUILÍBRIO (não corromper recordes): a Mitose é
   uma variação separada, não um poder dentro dos outros modos.
   O ranking já é por modo (salvarRanking/carregarRanking
   filtram por `modo`, e o ranking local guarda `modo` em cada
   linha), então uma partida de Mitose só entra no ranking da
   Mitose — o ranking do Clássico e dos demais modos fica
   intocado. As maçãs douradas só surgem com mapMode==='Mitose'
   (e nunca na História). A divisão é vantagem (duas bocas) com
   risco (dois corpos para proteger, e a morte de uma cobra
   custa metade do tamanho); a fusão devolve a massa como
   crescimento gradual, sem teleporte do corpo.
   Regras: dourada rara (~18-26s a primeira, depois a cada
   30-45s, expira em 12s); dividir exige cobra com 6+ segmentos;
   fundir = comer outra dourada ou levar uma cabeça ao portal
   de fusão (as duas andam em paralelo com o mesmo comando, por
   isso o encontro é no portal, não cabeça com cabeça); se uma
   cobra morre, só ela some e a outra continua sozinha.
========================================================= */
let s2 = null;              /* segunda cobra (null = cobra única) */
let prevS2 = [];
let grow2 = 0;
let macaDourada = null;     /* {x, y} ou null */
let proximaDouradaEm = 0;   /* gameTime (s) da próxima dourada */
let douradaExpiraEm = 0;
/* EASTER EGG — maçã dourada secreta (ideia 1 de EASTER_EGG_IDEIAS.md).
   Só no jogo clássico 2D: nunca na História, Mitose, Arena Snake ou
   Presa. Não substitui a maçã normal nem mexe em pontos/missões.
   Nada na interface anuncia o segredo: ele só existe no instante em
   que a maçã aparece na partida e no toast de conquista ao comê-la. */
let macaSecreta = null;          /* {x, y} da maçã secreta, ou null */
let macaSecretaSorteada = false; /* esta partida foi sorteada */
let macaSecretaApareceEm = 0;    /* gameTime (s) em que ela surge */
let macaSecretaExpiraEm = 0;     /* gameTime (s) em que ela some */
const MACA_SECRETA_CHANCE = 0.05;       /* ~1 em 20 partidas */
const MACA_SECRETA_DURACAO = 8;         /* segundos visível no mapa */
const MACA_SECRETA_BONUS_PONTOS = 50;
const MACA_SECRETA_BONUS_MOEDAS = 25;
let portalFusao = null;     /* {x, y} ou null */
let proximoPortalEm = 0;
let portalExpiraEm = 0;
let portalAvisoDado = false; /* ONDA 1 — o aviso dos últimos 3 s já foi dado neste portal? */
let mitoseDivisoes = 0;
let mitoseFusoes = 0;
let mitoseMensagem = '';
let mitoseMensagemAte = 0;
/* =========================================================
   ONDA 4 — MODOS NOVOS (Pomar, Metamorfose, Relógio Vivo)
   ---------------------------------------------------------
   Os três são modos do motor clássico 2D (como a Mitose):
   usam reset()/loop()/move()/draw() e o ranking por modo que
   já existe (end() salva `modo: mapMode`; o seletor do ranking
   é montado a partir de MAPMODES) — cada um só entra no ranking
   do próprio modo. Nenhum deles toca a História, a Arena ou a
   Presa, e nenhum deles mexe em preços, recompensas de fase ou
   no farm de reprise (a reprise continua sem pagar de novo).
   Regras declaradas nos cartões (MODE_DESCRIPTIONS):
   - Pomar: plantar custa 2 segmentos; árvore com 3 maçãs em 20 s.
   - Metamorfose: estágio a cada 15 maçãs; trocar de pele custa 3.
   - Relógio Vivo: arena pela hora real; noite = maçã ×2; lendária
     às 03:33 E a cada 33 maçãs (mesmo bônus — sem FOMO).
========================================================= */
/* Pomar NEXUS: sementes enterradas viram árvores com 3 maçãs. */
const POMAR_CUSTO_SEGMENTOS = 2;   /* segmentos que plantar custa */
const POMAR_MIN_SEGMENTOS = 5;     /* precisa de ao menos 5 para plantar (sobram 3) */
const POMAR_TEMPO_BROTO_S = 20;    /* semente -> árvore em 20 s de partida */
const POMAR_MACAS_POR_ARVORE = 3;
const POMAR_MAX_PLANTAS = 6;       /* sementes + árvores vivas (teto de desenho e de maçãs) */
let pomarSementes = [];   /* {x, y, plantadaEm} — plantadaEm em gameTime */
let pomarArvores = [];    /* {x, y, macas: [{x, y, nasceuEm}], nasceuEm} */
let pomarPlantas = 0;     /* sementes plantadas na partida */
let pomarColheitas = 0;   /* maçãs de árvore comidas na partida */
let pomarMensagem = '';
let pomarMensagemAte = 0;
/* Metamorfose: Filhote -> Adulta -> Ancestral a cada 15 maçãs. */
const METAMORFOSE_MACAS_POR_ESTAGIO = 15;
const METAMORFOSE_CUSTO_PELE = 3;  /* segmentos perdidos a cada troca de pele */
const METAMORFOSE_ESTAGIOS = [
    { nome: 'Filhote', multVelocidade: 1.15, crescimentoExtra: 0, cor: '#a8e063' },
    { nome: 'Adulta', multVelocidade: 1.0, crescimentoExtra: 0, cor: '#ffd34d' },
    { nome: 'Ancestral', multVelocidade: 0.85, crescimentoExtra: 1, cor: '#c77dff' }
];
let metamorfoseMacas = 0;      /* maçãs normais comidas na partida */
let metamorfoseEstagio = 0;    /* 0 Filhote, 1 Adulta, 2 Ancestral */
let metamorfoseAvisadoEm = -1; /* em quantas maçãs o aviso já foi dado */
let metamorfoseMensagem = '';
let metamorfoseMensagemAte = 0;
/* Relógio Vivo: a arena segue a hora real do jogador. */
const RELOGIO_LENDARIA_BONUS_PONTOS = 33;
const RELOGIO_LENDARIA_BONUS_MOEDAS = 33;
const RELOGIO_LENDARIA_DURACAO_S = 20;   /* segundos visível no mapa */
const RELOGIO_LENDARIA_CADA_MACAS = 33;  /* a cada 33 maçãs nasce uma lendária (anti-FOMO) */
let relogioLendaria = null;              /* {x, y} ou null */
let relogioLendariaExpiraEm = 0;         /* gameTime (s) */
let relogioMacas = 0;                    /* maçãs normais comidas na partida */
let relogioLendaria0333Dada = false;     /* a lendária das 03:33 já nasceu nesta partida? */
let relogioHoraForcada = null;           /* testes: {h, m} ou null (sem ele, hora real) */
let relogioMensagem = '';
let relogioMensagemAte = 0;
let score = 0;
let color = '';
let run = false;
let paused = false;

let start = 0;
let pausedAt = 0;
let totalPaused = 0;
let gameTime = 0;
let fimPorTempo = false;
let lastMove = 0;

let nextRgbScore = 20;
let velocidadeExtraApple = 0;

let proximoEventoCaos = 0;
let efeitoTemporario = null;
let mensagemEvento = '';
let mensagemEventoAte = 0;

const $ = id => document.getElementById(id);
const cv = $('canvas');
const ctx = cv.getContext('2d');
$('name').value = name;

function col(a) { return `rgb(${a[0]}, ${a[1]}, ${a[2]})`; }
function hexParaRgb(hex) {
    const v = hex.replace('#', '');
    return [parseInt(v.substring(0, 2), 16), parseInt(v.substring(2, 4), 16), parseInt(v.substring(4, 6), 16)];
}
function corEscura(hex) {
    const a = hexParaRgb(hex);
    return `rgb(${a[0] * 0.45 | 0}, ${a[1] * 0.45 | 0}, ${a[2] * 0.45 | 0})`;
}
function misturarComPreto(hex, fator) {
    const a = hexParaRgb(hex), f = 1 - fator;
    return `rgb(${a[0] * f | 0}, ${a[1] * f | 0}, ${a[2] * f | 0})`;
}

/* =========================================================
   ONDA 1 — CACHE DE GRADIENTES POR SKIN

   Cada gradiente é criado UMA vez em coordenadas LOCAIS do
   segmento (0..cell) e reutilizado em todos os quadros e
   segmentos; a chave inclui a skin, a célula e os parâmetros
   animados QUANTIZADOS (passo 0.1 nos pulsos, 0.05 nas fases,
   4° nos matizes — passos invisíveis a olho nu, mas que fazem
   o mesmo gradiente ser reutilizado por vários quadros seguidos).
   O preenchimento usa save/translate/restore só no retângulo
   ou caminho do gradiente — o resto do desenho não muda, então
   o visual é idêntico. Gradientes não são presos ao contexto
   que os criou, por isso o mesmo cache serve o jogo e as
   prévias da loja. Teto de 1024 entradas; ao encher, limpa.
   Dois gradientes ficam FORA do cache de propósito (Dourada
   brilhoL e Obsidiana esp): eles usam coordenada X absoluta
   sem o px do segmento — posicionamento pré-existente (o brilho
   só aparece perto da borda esquerda); cachear com coordenada
   local MUDARIA o visual, então ficam como estão.
   O mesmo cache serve a maçã (desenharMaca) e a aura
   (desenharAuraNexus), os outros dois criadores de gradiente
   por quadro — a maçã era o maior deles (28/quadro).
========================================================= */
const nexusCacheGradientes = new Map();
function nexusGradiente(chave, criar) {
    let gr = nexusCacheGradientes.get(chave);
    if (!gr) {
        if (nexusCacheGradientes.size >= 1024) nexusCacheGradientes.clear();
        gr = criar();
        nexusCacheGradientes.set(chave, gr);
    }
    return gr;
}

/* =========================================================
   DESENHAR SEGMENTO DA COBRA (por skin)

   [OTIMIZAÇÃO] Segmentos "simples=true" (cauda longe da
   cabeça) usam um preenchimento liso e barato — sem
   gradientes/shadowBlur recalculados a cada frame.
========================================================= */
/* DRAGÃO ORIENTAL (28/12/2026, do zero) — o corpo contínuo é desenhado
   de uma só vez em desenharCorpoDragaoOriental(), antes do loop de
   segmentos de desenharUmaCobra. Enquanto ele está ativo, desenharSegmento
   NÃO desenha o corpo de novo (nada de forma por segmento no jogo);
   nas prévias da loja o corpo é desenhado peça a peça pelo ramo
   DragaoLendario abaixo (os círculos se sobrepõem e formam o tubo). */
let nexusDragaoCorpoAtivo = false;

/* REMODEL GRUPO 1 (28/12/2026) — paleta fixa das 10 skins remodeladas.
   Antes, Solida/Listrada/Gradiente/Neon herdavam a cor global `color`
   (sorteada por sessão) e a cauda longa (elos além do 20º, ramo
   `simples`) também usava `color` para TODAS as skins. Com a paleta
   fixa, o corpo, a prévia e a cauda têm sempre a mesma cor, em toda
   sessão. Skins fora do grupo caem no `|| color` e não mudam nada.
   REMODEL GRUPO 2 (28/12/2026): Retro e Fantasma entram na paleta
   fixa pelo mesmo motivo — as duas também herdavam a `color` da
   sessão na prévia (Retro: verde sorteado; Fantasma: quadrado pálido
   na cor sorteada). Retro usa o verde-fósforo da tela CRT;
   Fantasma, o lavanda pálido do lençol fantasma.
   REMODEL GRUPO 3 (28/12/2026): as 10 do grupo entram na paleta
   fixa — o corpo delas nunca usou a `color`, mas a cauda longa (elos
   além do 20º, ramo `simples`) caía no `|| color` e saía verde
   clássico para TODAS as skins. Agora a cauda de cada uma tem a cor
   da própria pele (a da Quimera é a cor da mistura).
   REMODEL GRUPO 4 (28/12/2026): as 10 do grupo entram na paleta
   fixa pelo mesmo motivo da cauda — e a Pixel também herdava a
   `color` no corpo (a base era `fillStyle = color`, sorteada por
   sessão); agora tem paleta própria fixa (#2fae5f). */
const NEXUS_COR_BASE_FIXA = {
    Solida: '#00a854', Listrada: '#0d8a44', Gradiente: '#00b38a',
    Neon: '#00e5ff', Metalica: '#9a9aa2', Prateada: '#d8d8de',
    Titanio: '#5a6673', Aco: '#7d8ea3', Cromada: '#c8ccd2', Sombria: '#3a2a63',
    Retro: '#35e05e', Fantasma: '#c9cdf5',
    Vulcanica: '#4a1e12', Eletrica: '#1d4e89', Sanguinea: '#8a0f1e',
    Marinha: '#0a5a8a', Celestial: '#283a7a', Cavaleiro: '#8a8f99',
    Runico: '#3d3358', Samurai: '#a8162a', Obsidiana: '#2a2145',
    Quimera: '#9a5fd0',
    Vazio: '#0a0618', Nebulosa: '#5a2ea6', BuracoNegro: '#0d0518',
    Lendario: '#c9a227', Holografica: '#b8c8ff', Brasil: '#009c3b',
    Tribal: '#120b08', Pixel: '#2fae5f', Coracao: '#ff5c8a',
    Natalina: '#0c6e34'
};
function nexusCorBase(s) { return NEXUS_COR_BASE_FIXA[s] || color; }

/* RUNA — constrói o caminho da runa de índice `runa` (0–3), centrada
   em (cx, cy) com raio r. Só constrói o caminho (moveTo/lineTo/arc);
   quem chama dá o stroke (a Rúnico remodelada chama 2×: manto largo
   translúcido + núcleo fino claro). Ciclo de 4 runas, por elo:
   0 losango com cruz · 1 triângulo com ponto · 2 três barras com
   travessa · 3 X com círculo. (REMODEL GRUPO 3, 28/12/2026.) */
function desenharRunaPath(g, runa, cx, cy, r) {
    if (runa === 0) {
        g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath();
        g.moveTo(cx, cy - r * 0.55); g.lineTo(cx, cy + r * 0.55);
        g.moveTo(cx - r * 0.55, cy); g.lineTo(cx + r * 0.55, cy);
    } else if (runa === 1) {
        g.moveTo(cx, cy - r); g.lineTo(cx + r * 0.9, cy + r * 0.75); g.lineTo(cx - r * 0.9, cy + r * 0.75); g.closePath();
        g.moveTo(cx, cy + r * 0.1);
        g.arc(cx, cy + r * 0.1, Math.max(1, r * 0.12), 0, Math.PI * 2);
    } else if (runa === 2) {
        g.moveTo(cx - r * 0.6, cy - r); g.lineTo(cx - r * 0.6, cy + r);
        g.moveTo(cx, cy - r); g.lineTo(cx, cy + r);
        g.moveTo(cx + r * 0.6, cy - r); g.lineTo(cx + r * 0.6, cy + r);
        g.moveTo(cx - r * 0.85, cy); g.lineTo(cx + r * 0.85, cy);
    } else {
        g.moveTo(cx - r * 0.7, cy - r * 0.7); g.lineTo(cx + r * 0.7, cy + r * 0.7);
        g.moveTo(cx + r * 0.7, cy - r * 0.7); g.lineTo(cx - r * 0.7, cy + r * 0.7);
        g.moveTo(cx + r * 0.45, cy);
        g.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
    }
}

/* ESTRELA DE 4 PONTAS — constrói o caminho da estrela ("sparkle")
   centrada em (cx, cy) com raio r. Só constrói o caminho (moveTo/
   quadraticCurveTo); quem chama dá o fill. Usada pelo Vazio e pela
   Lendario remodeladas (REMODEL GRUPO 4, 28/12/2026). */
function desenharEstrela4Pontas(g, cx, cy, r) {
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.quadraticCurveTo(cx, cy, cx + r, cy);
    g.quadraticCurveTo(cx, cy, cx, cy + r);
    g.quadraticCurveTo(cx, cy, cx - r, cy);
    g.quadraticCurveTo(cx, cy, cx, cy - r);
    g.closePath();
}

function desenharSegmento(px, py, cell, i, tamanho, g, simples) {
    g = g || ctx;
    const m = cell * 0.05;
    const tam = cell * 0.90;
    /* ONDA 0 — EFEITOS: com o botão desligado a skin fica estática.
       tSkin congela o relógio da animação em 0 em vez de Date.now(),
       então todos os pulsos, giros e brilhos param no mesmo quadro,
       sem mudar cor nem forma. Com EFEITOS ligado, tSkin é Date.now()
       e a aparência é exatamente a de antes. Vale também para as
       prévias da loja, que desenham por esta mesma função. */
    const tSkin = nexusEfeitosLigados() ? Date.now() : 0;

    if (simples) {
        if (skin === 'DragaoLendario') {
            /* DRAGÃO ORIENTAL — a traseira de cobras longas já está no
               corpo contínuo desenhado por desenharCorpoDragaoOriental
               (vale para todos os segmentos, não só os 20 primeiros):
               nada a desenhar por segmento. */
            return;
        }
        g.fillStyle = (i % 2 === 0) ? nexusCorBase(skin) : corEscura(nexusCorBase(skin));
        g.fillRect(px + m, py + m, tam, tam);
        return;
    }

    if (skin === 'Listrada') {
        /* LISTRADA — REMODEL GRUPO 1 (28/12/2026): listras que correm
           pelo corpo. Paleta fixa (não herda mais a `color` da sessão):
           verde-mata com duas listras lima por elo; o deslocamento da
           listra avança com i, então a listra parece continuar de um
           elo ao outro ao longo do corpo. Escamas sutis por baixo. */
        const mata = nexusGradiente('Listrada|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#0d8a44');
            gr.addColorStop(0.55, '#067a38');
            gr.addColorStop(1, '#045c2a');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = mata;
        g.fillRect(m, m, tam, tam);
        g.restore();
        g.strokeStyle = 'rgba(0, 60, 25, 0.28)';
        g.lineWidth = Math.max(1, cell * 0.025);
        for (let f = 0; f < 2; f++) {
            const yL = py + cell * (0.34 + f * 0.32);
            const deslL = (i % 2 === 0) ? 0 : cell * 0.15;
            for (let c = 0; c < 3; c++) {
                g.beginPath();
                g.arc(px + cell * 0.2 + c * cell * 0.3 + deslL - cell * 0.08, yL, cell * 0.15, 0, Math.PI);
                g.stroke();
            }
        }
        /* duas listras diagonais lima; a fase anda 0.35 de célula por
           elo, costurando a listra ao longo do corpo. Clipadas ao
           quadrado do elo para não vazar para o tabuleiro. */
        const faseL = ((i * 0.35) % 1) * tam;
        const pulsoL = 0.75 + Math.sin(tSkin / 700 + i * 0.5) * 0.25;
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = `rgba(200, 255, 94, ${0.55 * pulsoL + 0.35})`;
        for (let b = 0; b < 2; b++) {
            const x0 = px + m + faseL + b * tam * 0.5 - tam * 0.5;
            g.beginPath();
            g.moveTo(x0, py + tam + m);
            g.lineTo(x0 + tam * 0.34, py + m);
            g.lineTo(x0 + tam * 0.5, py + m);
            g.lineTo(x0 + tam * 0.16, py + tam + m);
            g.closePath();
            g.fill();
        }
        g.strokeStyle = 'rgba(20, 60, 10, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.moveTo(px + m + faseL - tam * 0.5, py + tam + m);
        g.lineTo(px + m + faseL - tam * 0.16, py + m);
        g.stroke();
        g.restore();
        g.fillStyle = 'rgba(255, 255, 255, 0.14)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.12));
        g.strokeStyle = 'rgba(0, 50, 20, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Gradiente') {
        /* GRADIENTE — REMODEL GRUPO 1 (28/12/2026): vidro iridescente.
           Paleta fixa (não herda mais a `color` da sessão): o degradê
           agora corre ao longo do corpo — verde-água na cabeça até
           lima na cauda — com brilho de vidro, reflexo especular que
           desliza (só alpha, sem gradiente novo) e escamas sutis. */
        const t2 = tamanho > 1 ? i / (tamanho - 1) : 0;
        const matizG = 168 - t2 * 88; /* 168 (verde-água) → 80 (lima) */
        g.fillStyle = `hsl(${matizG}, 88%, ${42 + t2 * 6}%)`;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(0, 50, 40, 0.22)';
        g.lineWidth = Math.max(1, cell * 0.025);
        for (let f = 0; f < 2; f++) {
            const yG = py + cell * (0.34 + f * 0.32);
            const deslG = (i % 2 === 0) ? 0 : cell * 0.15;
            for (let c = 0; c < 3; c++) {
                g.beginPath();
                g.arc(px + cell * 0.2 + c * cell * 0.3 + deslG - cell * 0.08, yG, cell * 0.15, 0, Math.PI);
                g.stroke();
            }
        }
        /* brilho de vidro no topo + reflexo especular que desliza
           pelo corpo (posição por elo + tempo; congela em t=0). */
        g.fillStyle = 'rgba(255, 255, 255, 0.22)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.15));
        g.fillStyle = 'rgba(0, 0, 0, 0.20)';
        g.fillRect(px + m, py + tam + m - Math.max(1, cell * 0.15), tam, Math.max(1, cell * 0.15));
        const xEsp = px + m + (((tSkin / 1400 + i * 0.17) % 1.4) - 0.2) * tam;
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(255, 255, 255, 0.16)';
        g.beginPath();
        g.moveTo(xEsp, py + tam + m);
        g.lineTo(xEsp + tam * 0.22, py + m);
        g.lineTo(xEsp + tam * 0.38, py + m);
        g.lineTo(xEsp + tam * 0.16, py + tam + m);
        g.closePath();
        g.fill();
        g.restore();
        g.strokeStyle = 'rgba(0, 40, 30, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Neon') {
        /* NEON — REMODEL GRUPO 1 (28/12/2026): tubo de neon de verdade.
           Paleta fixa ciano (não herda mais a `color` da sessão): halo
           em camadas translúcidas ao redor do tubo (sem shadowBlur por
           segmento), tubo com gradiente em cache e filamento branco
           quente no centro. O halo pulsa com EFEITOS ligado (só alpha)
           e congela em t=0 com ele desligado. */
        const pulsoN = 0.75 + Math.sin(tSkin / 300 + i * 0.6) * 0.25;
        g.fillStyle = `rgba(0, 229, 255, ${0.10 * pulsoN})`;
        g.fillRect(px + m - cell * 0.05, py + m - cell * 0.05, tam + cell * 0.1, tam + cell * 0.1);
        g.fillStyle = `rgba(0, 229, 255, ${0.16 * pulsoN})`;
        g.fillRect(px + m - cell * 0.02, py + m - cell * 0.02, tam + cell * 0.04, tam + cell * 0.04);
        const tubo = nexusGradiente('Neon|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#d8fbff');
            gr.addColorStop(0.45, '#00e5ff');
            gr.addColorStop(1, '#0090b8');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = tubo;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* filamento: núcleo branco quente no centro do tubo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.9)';
        g.fillRect(px + m, py + cell * 0.42, tam, Math.max(1.5, cell * 0.14));
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.08));
        g.strokeStyle = 'rgba(0, 180, 220, 0.65)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Retro') {
        /* RETRÔ — REMODEL GRUPO 2 (28/12/2026): tela CRT de fliperama
           de verdade. Paleta fixa (não herda mais a `color` da sessão):
           vidro escuro de tubo com pixels GRANDES de fósforo verde
           (grade 2×2 legível, padrão por elo), scanline brilhante que
           atravessa a cobra inteira e borda com glow de tela antiga.
           A scanline desce com EFEITOS ligado e congela em t=0. */
        const vidro = nexusGradiente('Retro|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#12512a');
            gr.addColorStop(0.5, '#0d3d1e');
            gr.addColorStop(1, '#072512');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = vidro;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de fósforo sobre o vidro: a tela acesa, não apagada. */
        g.fillStyle = 'rgba(53, 224, 94, 0.15)';
        g.fillRect(px + m, py + m, tam, tam);
        /* pixels grandes de fósforo: 4 quadrados por elo, 2/3 acesos,
           padrão fixo por elo (determinístico, sem tSkin). */
        const pxR = [[0.16, 0.16], [0.56, 0.16], [0.16, 0.56], [0.56, 0.56]];
        for (let q = 0; q < 4; q++) {
            const aceso = (i + q) % 3 !== 0;
            g.fillStyle = aceso ? (q % 2 === 0 ? '#57ff7e' : '#8dffab') : 'rgba(18, 90, 40, 0.9)';
            g.fillRect(px + cell * pxR[q][0], py + cell * pxR[q][1], cell * 0.28, cell * 0.28);
        }
        /* scanline: faixa clara que varre o tubo de cima a baixo,
           atravessando o elo inteiro (não só um risquinho). */
        const yCrt = py + m + ((tSkin / 6 + i * 13) % tam);
        g.fillStyle = 'rgba(140, 255, 170, 0.30)';
        g.fillRect(px + m, yCrt, tam, Math.max(1.5, cell * 0.10));
        g.fillStyle = 'rgba(255, 255, 255, 0.08)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.10));
        g.strokeStyle = 'rgba(87, 255, 126, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Gelo') {
        /* GELO — REMODEL GRUPO 2 (28/12/2026): gelo de verdade, com
           profundidade. Sem shadowBlur (o halo da cabeça agora são
           2 retângulos translúcidos, como o Neon do Grupo 1): bloco
           translúcido em gradiente estático em cache (o tabuleiro
           aparece por baixo, dando espessura), núcleo claro interno,
           geada (pontinhos brancos fixos por elo), rachadura em
           zigue-zague que atravessa o elo de cima a baixo (a inclinação
           alterna por elo, então as rachaduras se costuram ao longo
           do corpo nos trechos retos) e reflexo especular diagonal.
           O pulso frio só mexe no alpha do brilho — congela em t=0. */
        const frio = Math.sin(tSkin / 350 + i * 0.55) * 0.5 + 0.5;
        const gelo = nexusGradiente('Gelo|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, 'rgba(223, 246, 255, 0.92)');
            gr.addColorStop(0.5, 'rgba(140, 205, 245, 0.85)');
            gr.addColorStop(1, 'rgba(63, 143, 201, 0.9)');
            return gr;
        });
        if (i === 0) {
            g.fillStyle = 'rgba(159, 220, 255, 0.14)';
            g.fillRect(px + m - cell * 0.05, py + m - cell * 0.05, tam + cell * 0.1, tam + cell * 0.1);
            g.fillStyle = 'rgba(159, 220, 255, 0.20)';
            g.fillRect(px + m - cell * 0.02, py + m - cell * 0.02, tam + cell * 0.04, tam + cell * 0.04);
        }
        g.save(); g.translate(px, py);
        g.fillStyle = gelo;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* núcleo claro interno: a "espessura" do bloco de gelo. */
        g.fillStyle = 'rgba(235, 250, 255, 0.28)';
        g.fillRect(px + m + cell * 0.1, py + m + cell * 0.08, tam * 0.8, tam * 0.42);
        /* geada: 5 pontinhos brancos fixos por elo (semente por i). */
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let k = 0; k < 5; k++) {
            const fx = ((i * 37 + k * 53) % 80) / 100;
            const fy = ((i * 61 + k * 29) % 80) / 100;
            g.fillRect(px + m + fx * tam, py + m + fy * tam, Math.max(1, cell * 0.035), Math.max(1, cell * 0.035));
        }
        /* rachadura: zigue-zague de cima a baixo do elo; a inclinação
           alterna por elo (par/ímpar), costurando a rachadura no corpo. */
        const espG = (i % 2 === 0) ? 1 : -1;
        const xTopo = px + cell * (0.5 + espG * 0.18);
        const xMeio = px + cell * (0.5 - espG * 0.2);
        const xBase = px + cell * (0.5 + espG * 0.14);
        g.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        g.moveTo(xTopo, py + m);
        g.lineTo(xMeio, py + cell * 0.5);
        g.lineTo(xBase, py + tam + m);
        g.stroke();
        /* reflexo especular diagonal, clipado ao elo. */
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = `rgba(255, 255, 255, ${0.20 + frio * 0.14})`;
        g.beginPath();
        g.moveTo(px + m + cell * 0.12, py + tam + m);
        g.lineTo(px + m + cell * 0.42, py + m);
        g.lineTo(px + m + cell * 0.58, py + m);
        g.lineTo(px + m + cell * 0.28, py + tam + m);
        g.closePath();
        g.fill();
        g.restore();
        g.strokeStyle = `rgba(235, 252, 255, ${0.65 + frio * 0.35})`;
        g.lineWidth = Math.max(1, cell * 0.055);
        g.strokeRect(px + m, py + m, tam, tam);
        if (frio > 0.92) {
            g.fillStyle = '#ffffff';
            g.fillRect(px + cell * 0.42, py + cell * 0.05, cell * 0.16, cell * 0.05);
            g.fillRect(px + cell * 0.475, py, cell * 0.05, cell * 0.16);
        }

    /* ESPINHADA — REMODEL GRUPO 2 (28/12/2026): pele escamada escura
       com espinha dorsal. O espinho bom foi mantido, mas agora são
       DOIS por elo, inclinados ao longo do corpo: a inclinação cicla
       com i (-20°, 0°, +20°), então numa fileira os espinhos parecem
       deitar seguindo a curva do corpo em vez de apontarem todos para
       cima. (A direção exata de cada elo não chega em
       desenharSegmento — a assinatura não tem direção — então o ciclo
       por i é a aproximação dentro do desenho por segmento.) Uma linha
       de espinha liga as bases dos espinhos e 2 fileiras de escamas
       dão pele ao corpo marrom, antes liso. */
    } else if (skin === 'Espinhada') {
        const escamas = nexusGradiente('Espinhada|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#452424');
            gr.addColorStop(0.5, '#75382f');
            gr.addColorStop(1, '#2a1414');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = escamas;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* escamas: 2 fileiras de arcos sobrepostos, deslocadas por elo. */
        g.strokeStyle = 'rgba(232, 180, 154, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.03);
        for (let f = 0; f < 2; f++) {
            const yE = py + cell * (0.42 + f * 0.3);
            const deslE = (i % 2 === 0) ? 0 : cell * 0.15;
            for (let c = 0; c < 3; c++) {
                g.beginPath();
                g.arc(px + cell * 0.2 + c * cell * 0.3 + deslE - cell * 0.08, yE, cell * 0.15, 0, Math.PI);
                g.stroke();
            }
        }
        /* linha da espinha ao longo do topo do elo. */
        g.fillStyle = 'rgba(20, 8, 8, 0.55)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.06));
        /* espinhos ósseos: um grande no centro e um menor ao lado, com
           a inclinação ciclando por elo para deitar ao longo do corpo. */
        const inclE = ((i % 3) - 1) * 0.35;
        const espinho = (cxE, compE, incl) => {
            g.save();
            g.translate(cxE, py + m);
            g.rotate(incl);
            g.fillStyle = '#d8cbb0';
            g.beginPath();
            g.moveTo(-cell * 0.09, 0);
            g.lineTo(0, -compE);
            g.lineTo(cell * 0.09, 0);
            g.closePath();
            g.fill();
            g.strokeStyle = 'rgba(20, 15, 10, 0.6)';
            g.lineWidth = Math.max(1, cell * 0.025);
            g.stroke();
            g.restore();
        };
        espinho(px + cell * 0.5, cell * 0.40, inclE);
        espinho(px + cell * ((i % 2 === 0) ? 0.2 : 0.8), cell * 0.26, -inclE);
        g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.strokeRect(px + m, py + m, tam, tam);

    /* CAMUFLADA — REMODEL GRUPO 2 (28/12/2026): camuflagem orgânica
       que continua de elo a elo. A mancha grande de cada elo é maior
       que o elo e seu centro desliza devagar com i (seno), então ela
       transborda para o elo vizinho e a mancha parece uma só ao longo
       do corpo — nada de 4 borrões idênticos. 3 tons de verde + folha
       seca, nervuras de folha e pintinhas de mato para a textura. */
    } else if (skin === 'Camuflada') {
        const mato = nexusGradiente('Camuflada|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#55703a');
            gr.addColorStop(0.55, '#42562f');
            gr.addColorStop(1, '#33431f');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = mato;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const tonsC = ['#26311a', '#5a6b3a', '#6d7a44'];
        /* mancha-mãe: elipse grande que transborda o elo; o centro
           desliza com i, costurando a camuflagem ao longo do corpo. */
        const cxC = px + cell * (0.5 + 0.15 * Math.sin(i * 0.7));
        const cyC = py + cell * (0.5 + 0.12 * Math.cos(i * 0.9));
        g.fillStyle = tonsC[i % 3];
        g.beginPath();
        g.ellipse(cxC, cyC, cell * 0.44, cell * 0.30, 0.6, 0, Math.PI * 2);
        g.fill();
        /* manchas satélites: 2 menores, nos outros tons, fixas por elo. */
        const satC = [
            [((i * 41 + 13) % 70) / 100, ((i * 23 + 57) % 70) / 100, 0.20, tonsC[(i + 1) % 3]],
            [((i * 53 + 61) % 70) / 100, ((i * 31 + 7) % 70) / 100, 0.16, tonsC[(i + 2) % 3]]
        ];
        satC.forEach(sc => {
            g.fillStyle = sc[3];
            g.beginPath();
            g.ellipse(px + cell * sc[0], py + cell * sc[1], cell * sc[2], cell * sc[2] * 0.62, -0.5, 0, Math.PI * 2);
            g.fill();
        });
        /* folha seca (tom quente) em 1 de cada 3 elos + nervuras. */
        if (i % 3 === 0) {
            g.fillStyle = 'rgba(122, 107, 53, 0.85)';
            g.beginPath();
            g.ellipse(px + cell * 0.72, py + cell * 0.3, cell * 0.14, cell * 0.08, 0.7, 0, Math.PI * 2);
            g.fill();
        }
        g.strokeStyle = 'rgba(210, 225, 160, 0.22)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.beginPath();
        g.moveTo(px + cell * 0.15, py + cell * 0.62);
        g.quadraticCurveTo(px + cell * 0.5, py + cell * (0.5 + 0.12 * Math.sin(i)), px + cell * 0.85, py + cell * 0.58);
        g.stroke();
        g.fillStyle = 'rgba(20, 30, 12, 0.5)';
        for (let k = 0; k < 4; k++) {
            const sx = ((i * 47 + k * 31) % 85) / 100;
            const sy = ((i * 19 + k * 43) % 85) / 100;
            g.fillRect(px + m + sx * tam, py + m + sy * tam, Math.max(1, cell * 0.03), Math.max(1, cell * 0.03));
        }
        g.strokeStyle = 'rgba(15, 20, 10, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Fantasma') {
        /* FANTASMA — REMODEL GRUPO 2 (28/12/2026): fantasma de
           verdade, não quadrado pálido. Paleta fixa (não herda mais a
           `color` da sessão): lençol ondulado translúcido com bainha
           em 3 ondas (nada de cantos quadrados), bruma ao redor e
           NENHUM olho no corpo — o rosto fica só na cabeça genérica,
           como nas outras skins. O lençol balança devagar com EFEITOS
           ligado (só o translate) e congela em t=0. O globalAlpha
           volta a 1 no fim (antes vazava 0.9 para os desenhos
           seguintes da prévia). */
        const bobF = Math.sin(tSkin / 600 + i * 0.8) * cell * 0.03;
        g.save();
        g.translate(0, bobF);
        g.globalAlpha = 0.62;
        g.fillStyle = '#c9cdf5';
        g.beginPath();
        g.moveTo(px + cell * 0.12, py + cell * 0.85);
        g.quadraticCurveTo(px + cell * 0.12, py + cell * 0.18, px + cell * 0.5, py + cell * 0.10);
        g.quadraticCurveTo(px + cell * 0.88, py + cell * 0.18, px + cell * 0.88, py + cell * 0.85);
        g.quadraticCurveTo(px + cell * 0.78, py + cell * 0.68, px + cell * 0.66, py + cell * 0.85);
        g.quadraticCurveTo(px + cell * 0.56, py + cell * 0.68, px + cell * 0.44, py + cell * 0.85);
        g.quadraticCurveTo(px + cell * 0.32, py + cell * 0.68, px + cell * 0.12, py + cell * 0.85);
        g.closePath();
        g.fill();
        /* brilho de aparição no topo do lençol. */
        g.globalAlpha = 0.35;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(px + cell * 0.38, py + cell * 0.3, cell * 0.18, cell * 0.11, -0.5, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.75;
        g.strokeStyle = '#e6e9ff';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.stroke();
        g.restore();
        /* bruma: 3 bolhas frias ao redor do lençol, fixas por elo
           (a deriva com tSkin congela em t=0). */
        for (let w = 0; w < 3; w++) {
            const faseW = (tSkin / 1400 + i * 0.3 + w * 0.33) % 1;
            const wx = px + cell * (0.2 + ((i * 29 + w * 41) % 60) / 100);
            const wy = py + cell * (0.78 - faseW * 0.5);
            g.fillStyle = `rgba(200, 205, 255, ${(1 - faseW) * 0.12})`;
            g.beginPath();
            g.arc(wx, wy, Math.max(1.5, cell * (0.14 + w * 0.04)), 0, Math.PI * 2);
            g.fill();
        }
        g.globalAlpha = 1;

    } else if (skin === 'ArcoIris') {
        /* ARCO-ÍRIS — REMODEL GRUPO 2 (28/12/2026): o arco-íris agora
           FLUI ao longo do corpo. Cada elo é um gradiente horizontal
           em cache do matiz da sua posição até o matiz do próximo elo
           (vermelho na cabeça → violeta na cauda), então não há mais
           quadrados de cor chapada nem costura visível entre elos.
           Com EFEITOS ligado o espectro inteiro desliza devagar
           (deriva lenta, sem quebrar a continuidade); com ele
           desligado congela em t=0. Sem estrela e sem moldura
           dourada — é o que separa esta skin da Lendario (grupo 4),
           que gira cores chapadas com estrela e ouro. */
        const t2A = tamanho > 1 ? i / (tamanho - 1) : 0;
        const derivaA = (tSkin / 120) % 360;
        const h1 = (t2A * 300 + derivaA) % 360;
        /* cada elo cobre 90° de espectro (o triplo do passo entre
           elos): o gradiente DENTRO do elo já se vê em tamanho real,
           e os elos se sobrepõem em matiz — o arco-íris flui de
           verdade, sem costura entre quadrados. A chave do cache é
           só o matiz inicial: o fim é sempre h1+90. */
        const h2 = (h1 + 90) % 360;
        const faixa = nexusGradiente('ArcoIris|' + cell + '|' + Math.round(h1 / 4), () => {
            const gr = g.createLinearGradient(0, 0, cell, 0);
            gr.addColorStop(0, `hsl(${h1}, 85%, 55%)`);
            gr.addColorStop(1, `hsl(${h2}, 85%, 55%)`);
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = faixa;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de vidro no topo + sombra embaixo, para o volume. */
        g.fillStyle = 'rgba(255, 255, 255, 0.18)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.15));
        g.fillStyle = 'rgba(0, 0, 0, 0.15)';
        g.fillRect(px + m, py + tam + m - Math.max(1, cell * 0.15), tam, Math.max(1, cell * 0.15));
        g.strokeStyle = 'rgba(0, 0, 0, 0.28)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Metalica') {
        /* METÁLICA — REMODEL GRUPO 1 (28/12/2026): aço escovado.
           Cinza neutro quente, sem o branco extremo da Prateada nem
           o azul do Titânio/Aço: linhas finas horizontais de escova,
           junta central e 2 rebites que alternam de canto por elo. */
        const grad = nexusGradiente('Metalica|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#dcdce0');
            gr.addColorStop(0.5, '#9a9aa2');
            gr.addColorStop(1, '#6e6e76');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* escova: linhas horizontais finas, claras e escuras. */
        for (let l = 0; l < 5; l++) {
            const yB = py + cell * (0.18 + l * 0.16);
            g.fillStyle = l % 2 === 0 ? 'rgba(255, 255, 255, 0.13)' : 'rgba(0, 0, 0, 0.13)';
            g.fillRect(px + m, yB, tam, Math.max(1, cell * 0.03));
        }
        g.fillStyle = 'rgba(0, 0, 0, 0.28)';
        g.fillRect(px + m, py + cell * 0.5 - Math.max(1, cell * 0.015), tam, Math.max(1, cell * 0.03));
        /* rebites: cantos opostos, alternando por elo. */
        const rev = i % 2 === 0;
        const rb = [[0.2, 0.2], [0.8, 0.8]];
        const rb2 = rev ? rb : [[0.8, 0.2], [0.2, 0.8]];
        for (const [rx, ry] of rb2) {
            g.fillStyle = '#3c3c42';
            g.beginPath(); g.arc(px + cell * rx, py + cell * ry, Math.max(1.5, cell * 0.06), 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(255, 255, 255, 0.7)';
            g.beginPath(); g.arc(px + cell * rx - cell * 0.02, py + cell * ry - cell * 0.02, Math.max(1, cell * 0.02), 0, Math.PI * 2); g.fill();
        }
        g.strokeStyle = 'rgba(30, 30, 35, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    /* FOGO — REMODEL GRUPO 2 (28/12/2026): chama que LAMBE o corpo.
       A língua única apontando para cima virou duas línguas curvas
       (externa laranja + núcleo amarelo) cuja ponta inclina para um
       lado e para o outro ao longo do corpo (seno por i) — a chama
       parece correr lambendo a cobra em vez de ficar plantada em
       cada elo. Brasas subindo por elo (posição por tempo, congelam
       em t=0) e halo quente só na cabeça. Sem shadowBlur. */
    } else if (skin === 'Fogo') {
        const corpoF = nexusGradiente('Fogo|' + cell, () => {
            const gr = g.createLinearGradient(0, cell, 0, 0);
            gr.addColorStop(0, '#5c0e00');
            gr.addColorStop(0.45, '#c22e05');
            gr.addColorStop(1, '#ff7a12');
            return gr;
        });
        if (i === 0) {
            g.fillStyle = 'rgba(255, 122, 18, 0.14)';
            g.fillRect(px + m - cell * 0.05, py + m - cell * 0.05, tam + cell * 0.1, tam + cell * 0.1);
            g.fillStyle = 'rgba(255, 122, 18, 0.20)';
            g.fillRect(px + m - cell * 0.02, py + m - cell * 0.02, tam + cell * 0.04, tam + cell * 0.04);
        }
        g.save(); g.translate(px, py);
        g.fillStyle = corpoF;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* núcleo quente no centro do elo. */
        g.fillStyle = 'rgba(255, 176, 32, 0.38)';
        g.fillRect(px + m, py + cell * 0.38, tam, Math.max(1.5, cell * 0.22));
        /* língua de chama: curva que nasce embaixo e lambe para o
           lado — a inclinação alterna com i ao longo do corpo. */
        const inclF = Math.sin(i * 0.9) * cell * 0.42;
        const bxF = px + cell * 0.5;
        const lingua = (altF, largF, corF) => {
            g.fillStyle = corF;
            g.beginPath();
            g.moveTo(bxF - largF, py + cell * 0.72);
            g.quadraticCurveTo(bxF - largF * 1.2, py + cell * 0.30, bxF + inclF, py + cell * (0.72 - altF));
            g.quadraticCurveTo(bxF + largF * 1.2, py + cell * 0.30, bxF + largF, py + cell * 0.72);
            g.closePath();
            g.fill();
        };
        lingua(0.75, cell * 0.20, 'rgba(255, 122, 18, 0.92)');
        lingua(0.55, cell * 0.12, 'rgba(255, 214, 120, 0.95)');
        /* brasas subindo: 2 por elo, subindo com o tempo. */
        for (let e = 0; e < 2; e++) {
            const faseB = (tSkin / 700 + i * 0.4 + e * 0.5) % 1;
            const ex = px + cell * (0.28 + ((i * 23 + e * 41) % 44) / 100);
            const ey = py + cell * (0.82 - faseB * 0.62);
            g.fillStyle = `rgba(255, ${e === 0 ? 176 : 90}, 32, ${(1 - faseB) * 0.9})`;
            g.beginPath();
            g.arc(ex, ey, Math.max(1, cell * (e === 0 ? 0.05 : 0.035)), 0, Math.PI * 2);
            g.fill();
        }

    } else if (skin === 'Dourada') {
        /* DOURADA — REMODEL GRUPO 2 (28/12/2026): ouro que flui, sem
           o "azulejo dourado". Sem shadowBlur (o halo da cabeça agora
           são 2 retângulos translúcidos, como o Neon do Grupo 1): o
           gradiente de ouro em cache e o reflexo varrendo continuam,
           mas o diamante idêntico virou GRAVURA que varia por elo —
           moeda, lingote e louro, em ciclo de 3 — e um reflexo
           diagonal estático cuja direção alterna por elo dá o relevo.
           O brilho varrendo (brilhoL) continua SEM cache, de
           propósito: usa X absoluto e é um dos 2 pontos sem cache
           documentados no item 1 de test-onda-1.cjs (o outro é a
           Obsidiana) — 1 gradiente por segmento, como antes. */
        const fase = Math.sin(tSkin / 450 + i * 0.5) * 0.5 + 0.5;
        const ouro = nexusGradiente('Dourada|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#8a6410');
            gr.addColorStop(0.35, '#ffd75a');
            gr.addColorStop(0.5, '#fff3c4');
            gr.addColorStop(0.65, '#e8b23a');
            gr.addColorStop(1, '#6e4e0a');
            return gr;
        });
        if (i === 0) {
            g.fillStyle = 'rgba(255, 207, 64, 0.14)';
            g.fillRect(px + m - cell * 0.05, py + m - cell * 0.05, tam + cell * 0.1, tam + cell * 0.1);
            g.fillStyle = 'rgba(255, 207, 64, 0.20)';
            g.fillRect(px + m - cell * 0.02, py + m - cell * 0.02, tam + cell * 0.04, tam + cell * 0.04);
        }
        g.save(); g.translate(px, py);
        g.fillStyle = ouro;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const xL = (((tSkin / 800 + i * 0.3) % 1.5) - 0.25) * cell;
        const brilhoL = g.createLinearGradient(xL - cell * 0.2, py, xL + cell * 0.2, py + cell);
        brilhoL.addColorStop(0, 'rgba(255, 255, 255, 0)');
        brilhoL.addColorStop(0.5, 'rgba(255, 250, 220, 0.5)');
        brilhoL.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = brilhoL;
        g.fillRect(px + m, py + m, tam, tam);
        /* reflexo diagonal estático, direção alternando por elo. */
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(255, 255, 255, 0.24)';
        const dirD = (i % 2 === 0) ? 1 : -1;
        g.beginPath();
        g.moveTo(px + m + cell * (0.5 - dirD * 0.34), py + tam + m);
        g.lineTo(px + m + cell * (0.5 + dirD * 0.10), py + m);
        g.lineTo(px + m + cell * (0.5 + dirD * 0.26), py + m);
        g.lineTo(px + m + cell * (0.5 - dirD * 0.18), py + tam + m);
        g.closePath();
        g.fill();
        g.restore();
        /* gravura: moeda, lingote ou louro, em ciclo de 3 elos. */
        const cxD = px + cell / 2, cyD = py + cell / 2;
        const alfaD = 0.70 + fase * 0.30;
        if (i % 3 === 0) {
            g.strokeStyle = `rgba(255, 243, 196, ${alfaD})`;
            g.lineWidth = Math.max(1, cell * 0.05);
            g.beginPath(); g.arc(cxD, cyD, cell * 0.19, 0, Math.PI * 2); g.stroke();
            g.fillStyle = `rgba(255, 243, 196, ${alfaD * 0.9})`;
            g.beginPath(); g.arc(cxD, cyD, cell * 0.10, 0, Math.PI * 2); g.fill();
        } else if (i % 3 === 1) {
            g.fillStyle = `rgba(255, 243, 196, ${alfaD})`;
            g.beginPath();
            g.moveTo(cxD - cell * 0.20, cyD + cell * 0.12);
            g.lineTo(cxD - cell * 0.12, cyD - cell * 0.12);
            g.lineTo(cxD + cell * 0.12, cyD - cell * 0.12);
            g.lineTo(cxD + cell * 0.20, cyD + cell * 0.12);
            g.closePath();
            g.fill();
            g.strokeStyle = 'rgba(138, 100, 16, 0.7)';
            g.lineWidth = Math.max(1, cell * 0.025);
            g.stroke();
        } else {
            g.strokeStyle = `rgba(255, 243, 196, ${alfaD})`;
            g.lineWidth = Math.max(1, cell * 0.055);
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(cxD - cell * 0.20, cyD - cell * 0.08);
            g.lineTo(cxD, cyD + cell * 0.10);
            g.lineTo(cxD + cell * 0.20, cyD - cell * 0.08);
            g.stroke();
            g.beginPath();
            g.moveTo(cxD - cell * 0.14, cyD - cell * 0.20);
            g.lineTo(cxD, cyD - cell * 0.06);
            g.lineTo(cxD + cell * 0.14, cyD - cell * 0.20);
            g.stroke();
        }
        /* relevo: filete escuro interno + borda clara externa. */
        g.strokeStyle = 'rgba(110, 78, 10, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.strokeRect(px + m + cell * 0.06, py + m + cell * 0.06, tam - cell * 0.12, tam - cell * 0.12);
        g.strokeStyle = 'rgba(255, 240, 180, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Toxica') {
        /* TÓXICA — REMODEL GRUPO 2 (28/12/2026): líquido de verdade.
           Sem shadowBlur (o halo da cabeça agora são 2 retângulos
           translúcidos, como o Neon do Grupo 1): gosma em gradiente
           estático em cache + brilho molhado no topo + GOSMA
           ESCORRENDO entre os elos (2 pingos que transbordam a borda
           de baixo, com comprimento variando por elo, ligando um elo
           ao outro) + 3 bolhas de TAMANHOS variados subindo (antes
           eram 2 iguais) com brilho molhado em cada uma. A placa de
           perigo a cada 4 elos foi mantida. O pulso agora só mexe no
           alpha de um véu por cima — congela em t=0. */
        const pulso = Math.sin(tSkin / 150 + i * 0.8) * 0.5 + 0.5;
        const gosma = nexusGradiente('Toxica|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#a8ff3d');
            gr.addColorStop(0.5, '#5ec414');
            gr.addColorStop(1, '#2e6e08');
            return gr;
        });
        if (i === 0) {
            g.fillStyle = 'rgba(124, 255, 43, 0.14)';
            g.fillRect(px + m - cell * 0.05, py + m - cell * 0.05, tam + cell * 0.1, tam + cell * 0.1);
            g.fillStyle = 'rgba(124, 255, 43, 0.20)';
            g.fillRect(px + m - cell * 0.02, py + m - cell * 0.02, tam + cell * 0.04, tam + cell * 0.04);
        }
        g.save(); g.translate(px, py);
        g.fillStyle = gosma;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho molhado no topo + véu pulsante por cima da gosma. */
        g.fillStyle = 'rgba(230, 255, 170, 0.45)';
        g.fillRect(px + m, py + m, tam, Math.max(1.5, cell * 0.14));
        g.fillStyle = `rgba(168, 255, 61, ${0.08 + pulso * 0.10})`;
        g.fillRect(px + m, py + m, tam, tam);
        /* gosma escorrendo: 2 pingos que transbordam a borda de baixo
           do elo e alcançam o elo seguinte. */
        for (let d = 0; d < 2; d++) {
            const dx = px + cell * (0.26 + ((i * 31 + d * 37) % 48) / 100);
            const compD = cell * (0.10 + ((i * 17 + d * 23) % 10) / 100 * 0.9) + pulso * cell * 0.02;
            const largD = cell * 0.13;
            g.fillStyle = 'rgba(74, 158, 16, 0.92)';
            g.fillRect(dx - largD / 2, py + tam + m - cell * 0.04, largD, compD);
            g.beginPath();
            g.arc(dx, py + tam + m - cell * 0.04 + compD, largD / 2, 0, Math.PI);
            g.fill();
            g.fillStyle = 'rgba(225, 255, 160, 0.5)';
            g.fillRect(dx - largD / 2 + cell * 0.02, py + tam + m - cell * 0.02, cell * 0.03, compD * 0.6);
        }
        /* bolhas de tamanhos variados subindo, com brilho molhado. */
        const raiosB = [0.05, 0.09, 0.13];
        for (let b = 0; b < 3; b++) {
            const fase = (tSkin / 900 + i * 0.5 + b * 0.33) % 1;
            const bx = px + cell * (0.26 + ((i * 13 + b * 29) % 48) / 100);
            const by = py + cell * (0.85 - fase * 0.65);
            g.fillStyle = `rgba(225, 255, 160, ${0.75 * (1 - fase * 0.5)})`;
            g.beginPath();
            g.arc(bx, by, Math.max(1, cell * raiosB[b]), 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255, 255, 255, 0.85)';
            g.beginPath();
            g.arc(bx - cell * raiosB[b] * 0.3, by - cell * raiosB[b] * 0.3, Math.max(1, cell * raiosB[b] * 0.3), 0, Math.PI * 2);
            g.fill();
        }
        if (i % 4 === 0) {
            g.fillStyle = 'rgba(25, 30, 20, 0.75)';
            g.beginPath();
            g.moveTo(px + cell * 0.5, py + cell * 0.26);
            g.lineTo(px + cell * 0.68, py + cell * 0.58);
            g.lineTo(px + cell * 0.32, py + cell * 0.58);
            g.closePath();
            g.fill();
            g.fillStyle = `rgba(216, 255, 94, ${0.7 + pulso * 0.3})`;
            g.fillRect(px + cell * 0.485, py + cell * 0.35, cell * 0.03, cell * 0.11);
            g.fillRect(px + cell * 0.485, py + cell * 0.50, cell * 0.03, cell * 0.03);
        }

    } else if (skin === 'Estelar') {
        /* ESTELAR — REMODEL GRUPO 2 (28/12/2026): céu profundo que se
           vê de longe. O quadrado quase preto virou gradiente radial
           em cache (centro violeta profundo → borda quase preta) com
           NEBULOSA de fundo (2 manchas suaves, violeta e verde-água,
           fixas por elo), 5 estrelas por elo em TAMANHOS variados
           (a maior é um brilho de 4 pontas) com brilho forte, e a
           cadente mais visível (rastro mais longo, ciclo mais curto).
           Contorno violeta fino para o elo se ler no tabuleiro escuro. */
        const ceu = nexusGradiente('Estelar|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.05, cell / 2, cell / 2, cell * 0.7);
            gr.addColorStop(0, '#1c1748');
            gr.addColorStop(0.6, '#0a0824');
            gr.addColorStop(1, '#060514');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = ceu;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* nebulosa: 2 manchas suaves de gás, fixas por elo. */
        const nebE = [
            [((i * 41 + 17) % 60) / 100, ((i * 29 + 31) % 60) / 100, 0.30, 'rgba(123, 92, 255, 0.13)'],
            [((i * 53 + 47) % 60) / 100, ((i * 37 + 11) % 60) / 100, 0.22, 'rgba(46, 196, 182, 0.10)']
        ];
        nebE.forEach(nb => {
            g.fillStyle = nb[3];
            g.beginPath();
            g.arc(px + cell * nb[0], py + cell * nb[1], cell * nb[2], 0, Math.PI * 2);
            g.fill();
        });
        const semente = (i * 9301 + 49297) % 233280;
        for (let e = 0; e < 5; e++) {
            const s1 = (semente * (e + 1) * 9301) % 233280;
            const s2 = (semente * (e + 3) * 49297) % 233280;
            const ex = px + m + (s1 / 233280) * tam;
            const ey = py + m + (s2 / 233280) * tam;
            const titilaE = Math.sin(tSkin / 300 + semente + e * 2.1) * 0.5 + 0.5;
            const alfaE = 0.55 + titilaE * 0.45;
            const rE = cell * (0.03 + ((s1 * 7 + e * 13) % 5) * 0.025);
            if (e === 0) {
                /* estrela maior: brilho de 4 pontas (cruz). */
                g.fillStyle = `rgba(255, 255, 255, ${alfaE})`;
                g.fillRect(ex - cell * 0.08, ey - cell * 0.02, cell * 0.16, cell * 0.04);
                g.fillRect(ex - cell * 0.02, ey - cell * 0.08, cell * 0.04, cell * 0.16);
            } else {
                g.fillStyle = `rgba(255, 255, 255, ${alfaE})`;
                g.beginPath();
                g.arc(ex, ey, Math.max(1, rE), 0, Math.PI * 2);
                g.fill();
            }
        }
        const cad = (tSkin / 1400 + i * 0.53) % 2;
        if (cad < 0.45) {
            const prog = cad / 0.45;
            const cxS = px + m + prog * tam;
            const cyS = py + m + prog * tam * 0.7;
            g.strokeStyle = `rgba(210, 235, 255, ${(1 - prog) * 0.95})`;
            g.lineWidth = Math.max(1, cell * 0.05);
            g.beginPath();
            g.moveTo(cxS, cyS);
            g.lineTo(cxS - cell * 0.45, cyS - cell * 0.32);
            g.stroke();
            g.fillStyle = '#ffffff';
            g.fillRect(cxS - cell * 0.045, cyS - cell * 0.045, Math.max(2, cell * 0.09), Math.max(2, cell * 0.09));
        }
        g.strokeStyle = 'rgba(120, 100, 200, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Cristal') {
        /* Cristal: gema lapidada translúcida com facetas,
           luz interna pulsando e um lapso de luz cruzando
           a pedra de vez em quando. */
        const luzC = Math.sin(tSkin / 280 + i * 0.5) * 0.5 + 0.5;
        const gem = nexusGradiente('Cristal|' + cell + '|' + i + '|' + Math.round(luzC * 10), () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, `rgba(196, 170, 255, ${0.55 + luzC * 0.2})`);
            gr.addColorStop(0.5, `rgba(242, 236, 255, ${0.5 + luzC * 0.25})`);
            gr.addColorStop(1, `rgba(130, 100, 220, ${0.6 + luzC * 0.2})`);
            return gr;
        });
        g.shadowBlur = (i === 0 ? cell * (0.15 + luzC * 0.35) : 0);
        g.shadowColor = '#c9b2ff';
        g.save(); g.translate(px, py);
        g.fillStyle = gem;
        g.beginPath();
        g.moveTo(cell * 0.5, m);
        g.lineTo(tam + m, cell * 0.5);
        g.lineTo(cell * 0.5, tam + m);
        g.lineTo(m, cell * 0.5);
        g.closePath();
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = `rgba(255, 255, 255, ${0.5 + luzC * 0.45})`;
        g.lineWidth = Math.max(1, cell * 0.045);
        g.stroke();
        g.restore();
        g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.moveTo(px + cell * 0.5, py + cell * 0.22);
        g.lineTo(px + cell * 0.5, py + cell * 0.78);
        g.moveTo(px + cell * 0.22, py + cell * 0.5);
        g.lineTo(px + cell * 0.78, py + cell * 0.5);
        g.stroke();
        if (luzC > 0.92) {
            g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            g.lineWidth = Math.max(1, cell * 0.03);
            g.beginPath();
            g.moveTo(px + cell * 0.3, py + cell * 0.7);
            g.lineTo(px + cell * 0.7, py + cell * 0.3);
            g.stroke();
        }

    } else if (skin === 'Sombria') {
        /* SOMBRIA — REMODEL GRUPO 1 (28/12/2026): a mais ilegível vira
           sombra violeta legível. Núcleo claro (antes era quase preto),
           contorno violeta para ler no tabuleiro escuro, fumaça de
           verdade (3 brasas de névoa subindo + 2 curvas grossas) e
           olhos espectrais que abrem com frequência (limiar 0.45 em
           vez de 0.72 — em t=0 eles aparecem em ~8 dos 11 elos). */
        const respirarS = Math.sin(tSkin / 700 + i * 0.5) * 0.5 + 0.5;
        const nevoa = nexusGradiente('Sombria|' + cell + '|' + i + '|' + Math.round(respirarS * 10), () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.05, cell / 2, cell / 2, cell * 0.58);
            gr.addColorStop(0, `rgba(122, 92, 200, ${0.85 + respirarS * 0.15})`);
            gr.addColorStop(0.55, `rgba(58, 38, 105, ${0.9 + respirarS * 0.1})`);
            gr.addColorStop(1, '#0d0918');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = nevoa;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brasas de névoa: 3 bolhas violetas subindo devagar
           (posição por elo + tempo; congelam em t=0). */
        for (let w = 0; w < 3; w++) {
            const faseW = (tSkin / 1100 + i * 0.3 + w * 0.33) % 1;
            const wx = px + cell * (0.24 + ((i * 29 + w * 41) % 52) / 100);
            const wy = py + cell * (0.82 - faseW * 0.6);
            g.fillStyle = `rgba(170, 130, 255, ${(1 - faseW) * 0.22})`;
            g.beginPath();
            g.arc(wx, wy, Math.max(1.5, cell * (0.09 + w * 0.02)), 0, Math.PI * 2);
            g.fill();
        }
        /* fumaça: 2 curvas grossas e visíveis, ondulando. */
        g.strokeStyle = `rgba(165, 125, 235, ${0.35 + respirarS * 0.3})`;
        g.lineWidth = Math.max(1, cell * 0.06);
        g.lineCap = 'round';
        for (let fs = 0; fs < 2; fs++) {
            const yF = py + cell * (0.3 + fs * 0.35);
            g.beginPath();
            g.moveTo(px + m, yF);
            g.quadraticCurveTo(px + cell * 0.35, yF + Math.sin(tSkin / 500 + i + fs * 2) * cell * 0.08, px + cell * 0.55, yF);
            g.quadraticCurveTo(px + cell * 0.75, yF - Math.cos(tSkin / 500 + i + fs * 2) * cell * 0.08, px + tam + m, yF);
            g.stroke();
        }
        g.lineCap = 'butt';
        /* olhos espectrais: abrem com frequência e brilham mais. */
        if (respirarS > 0.45) {
            const alfaOlho = Math.min(1, (respirarS - 0.45) * 2.2);
            g.fillStyle = `rgba(232, 216, 255, ${alfaOlho})`;
            g.fillRect(px + cell * 0.30, py + cell * 0.40, Math.max(1.5, cell * 0.10), Math.max(2, cell * 0.17));
            g.fillRect(px + cell * 0.60, py + cell * 0.40, Math.max(1.5, cell * 0.10), Math.max(2, cell * 0.17));
        }
        g.strokeStyle = 'rgba(150, 110, 230, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Aurora') {
        /* Aurora Boreal: cortinas de luz verde-violeta
           ondulando no céu noturno, com pó de estrelas. */
        g.fillStyle = '#050816';
        g.fillRect(px + m, py + m, tam, tam);
        for (let cort = 0; cort < 3; cort++) {
            const faseA = tSkin / 1100 + cort * 2 + i * 0.12;
            const matizA = 130 + cort * 55 + Math.sin(faseA) * 30;
            const xAL = cell * (0.16 + cort * 0.26) + Math.sin(faseA * 1.4) * cell * 0.1;
            const cortina = nexusGradiente('Aurora|' + cell + '|' + i + '|' + cort + '|' + Math.round(faseA * 20), () => {
                const gr = g.createLinearGradient(xAL, tam + m, xAL + cell * 0.2, 0);
                gr.addColorStop(0, `hsla(${matizA}, 95%, 60%, 0)`);
                gr.addColorStop(0.5, `hsla(${matizA}, 95%, 62%, 0.55)`);
                gr.addColorStop(1, `hsla(${matizA + 60}, 95%, 70%, 0)`);
                return gr;
            });
            g.save(); g.translate(px, py);
            g.fillStyle = cortina;
            g.fillRect(xAL - cell * 0.13, m, cell * 0.26, tam);
            g.restore();
        }
        const sementeA = (i * 4787 + 911) % 65535;
        for (let e = 0; e < 2; e++) {
            const titilaA = Math.sin(tSkin / 400 + sementeA + e * 2.4) * 0.5 + 0.5;
            g.fillStyle = `rgba(255, 255, 255, ${0.2 + titilaA * 0.6})`;
            g.fillRect(px + m + (((sementeA * (e + 3)) % 97) / 97) * (tam - 2),
                py + m + (((sementeA * (e + 7)) % 89) / 89) * (tam - 2),
                Math.max(1, cell * 0.07), Math.max(1, cell * 0.07));
        }

    } else if (skin === 'Vulcanica') {
        /* VULCÂNICA — REMODEL GRUPO 3 (28/12/2026): rocha vulcânica com
           relevo de verdade. Basalto em gradiente em cache, mais quente
           e claro que antes, com facetas de pedra (sombra fria e brilho
           quente fixos por elo) e brilho quente no topo; a rachadura de
           lava CONTINUA de elo a elo — a altura de entrada/saída cicla
           por i, então a rachadura de um elo emenda na do vizinho nos
           trechos retos — com núcleo amarelo-branco dentro do laranja;
           brasas MAIORES subindo (3 por elo, a primeira com halo) e
           brilho quente só na cabeça, em retângulos translúcidos (sem
           blur por segmento). A lava pulsa com EFEITOS ligado e congela
           em t=0. */
        const calor = Math.sin(tSkin / 320 + i * 0.6) * 0.5 + 0.5;
        const rocha = nexusGradiente('Vulcanica|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#3a1a12');
            gr.addColorStop(0.5, '#241009');
            gr.addColorStop(1, '#120705');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = rocha;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* relevo de pedra: faceta de sombra e faceta de brilho quente. */
        const facV = (i * 37) % 3;
        g.fillStyle = 'rgba(0, 0, 0, 0.35)';
        g.beginPath();
        g.moveTo(px + m, py + cell * (0.55 + facV * 0.1));
        g.lineTo(px + cell * 0.45, py + cell * 0.35);
        g.lineTo(px + cell * 0.45, py + tam + m);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255, 120, 60, 0.10)';
        g.beginPath();
        g.moveTo(px + cell * 0.55, py + m);
        g.lineTo(px + tam + m, py + m);
        g.lineTo(px + tam + m, py + cell * (0.4 + facV * 0.08));
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(255, 140, 70, 0.16)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.08));
        /* rachadura de lava contínua: entra na borda esquerda e sai na
           direita; a saída de um elo é a entrada do próximo. */
        const yEnt = 0.30 + ((i * 37) % 3) * 0.14;
        const ySai = 0.30 + (((i + 1) * 37) % 3) * 0.14;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = `rgba(255, 90, 10, ${0.75 + calor * 0.25})`;
        g.lineWidth = Math.max(1.5, cell * 0.11);
        g.beginPath();
        g.moveTo(px + m, py + cell * yEnt);
        g.lineTo(px + cell * 0.38, py + cell * 0.52);
        g.lineTo(px + cell * 0.30, py + cell * 0.78);
        g.moveTo(px + cell * 0.38, py + cell * 0.52);
        g.lineTo(px + tam + m, py + cell * ySai);
        g.stroke();
        /* núcleo incandescente dentro da rachadura. */
        g.strokeStyle = `rgba(255, 220, 120, ${0.65 + calor * 0.35})`;
        g.lineWidth = Math.max(1, cell * 0.045);
        g.beginPath();
        g.moveTo(px + m, py + cell * yEnt);
        g.lineTo(px + cell * 0.38, py + cell * 0.52);
        g.lineTo(px + tam + m, py + cell * ySai);
        g.stroke();
        g.lineCap = 'butt';
        g.lineJoin = 'miter';
        /* brasas maiores subindo: 3 por elo, a primeira com halo. */
        for (let br = 0; br < 3; br++) {
            const faseB = (tSkin / 800 + i * 0.4 + br * 0.33) % 1;
            const bxV = px + cell * (0.22 + ((i * 17 + br * 43) % 56) / 100);
            const byV = py + cell * (0.88 - faseB * 0.78);
            const raioB = cell * (0.075 - faseB * 0.02);
            if (br === 0) {
                g.fillStyle = `rgba(255, 110, 20, ${(1 - faseB) * 0.25})`;
                g.beginPath(); g.arc(bxV, byV, raioB * 2.2, 0, Math.PI * 2); g.fill();
            }
            g.fillStyle = `rgba(255, ${130 + br * 50}, 20, ${(1 - faseB) * 0.95})`;
            g.beginPath(); g.arc(bxV, byV, Math.max(1, raioB), 0, Math.PI * 2); g.fill();
        }
        /* brilho quente só na cabeça (retângulos translúcidos). */
        if (i === 0) {
            g.fillStyle = `rgba(255, 90, 0, ${0.10 + calor * 0.14})`;
            g.fillRect(px - m, py - m, cell + 2 * m, cell + 2 * m);
            g.fillStyle = `rgba(255, 140, 40, ${0.06 + calor * 0.08})`;
            g.fillRect(px - m * 2, py - m * 2, cell + 4 * m, cell + 4 * m);
        }
        g.strokeStyle = 'rgba(20, 5, 2, 0.7)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Eletrica') {
        /* ELÉTRICA — REMODEL GRUPO 3 (28/12/2026): tempestade contínua.
           Céu de tempestade em gradiente ESTÁTICO em cache (antes o
           gradiente pulsava e a chave levava o pulso em 11 baldes);
           nuvens escuras que deslizam de elo a elo (a nuvem transborda
           a borda e emenda na do vizinho); relâmpago que CRUZA o corpo
           em TODO elo — manto azul claro + núcleo branco — e não só em
           1 de cada 7 elos como antes; só o clarão (alpha) varia com o
           tempo e corre pelo corpo com EFEITOS ligado (congela em t=0);
           faísca orbital maior e 2 estalinhos fixos por elo; clarão da
           cabeça em halo translúcido (sem blur por segmento). */
        const pulsoE = Math.sin(tSkin / 80 + i * 1.1) * 0.5 + 0.5;
        const tempest = nexusGradiente('Eletrica|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#123a6b');
            gr.addColorStop(0.5, '#1d5a9e');
            gr.addColorStop(1, '#0a2244');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = tempest;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* nuvens de tempestade: 2 massas escuras por elo, a maior
           transborda a borda de cima e desliza com i. */
        const deslN = ((i * 0.17) % 1) * cell;
        g.fillStyle = 'rgba(8, 22, 46, 0.55)';
        g.beginPath();
        g.ellipse(px + cell * 0.30 + deslN * 0.3, py + cell * 0.16, cell * 0.34, cell * 0.16, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(5, 16, 38, 0.5)';
        g.beginPath();
        g.ellipse(px + cell * 0.68 - deslN * 0.2, py + cell * 0.84, cell * 0.30, cell * 0.14, 0, 0, Math.PI * 2);
        g.fill();
        /* relâmpago contínuo: manto azul + núcleo branco, sempre
           presente; só o clarão (alpha) varia com o tempo.
           2ª passada (Grupo 3): núcleo e manto engrossados — o núcleo
           de 0.04 de célula sumia em tamanho real. */
        const clarao = 0.65 + pulsoE * 0.35;
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = `rgba(140, 200, 255, ${clarao * 0.8})`;
        g.lineWidth = Math.max(1.5, cell * 0.12);
        g.beginPath();
        g.moveTo(px + cell * 0.28, py + m);
        g.lineTo(px + cell * 0.60, py + cell * 0.32);
        g.lineTo(px + cell * 0.40, py + cell * 0.38);
        g.lineTo(px + cell * 0.68, py + tam + m);
        g.stroke();
        g.strokeStyle = `rgba(240, 250, 255, ${clarao})`;
        g.lineWidth = Math.max(1.5, cell * 0.06);
        g.beginPath();
        g.moveTo(px + cell * 0.28, py + m);
        g.lineTo(px + cell * 0.60, py + cell * 0.32);
        g.lineTo(px + cell * 0.40, py + cell * 0.38);
        g.lineTo(px + cell * 0.68, py + tam + m);
        g.stroke();
        g.lineCap = 'butt'; g.lineJoin = 'miter';
        /* estalinhos fixos por elo. */
        g.fillStyle = `rgba(220, 240, 255, ${0.5 + pulsoE * 0.5})`;
        g.fillRect(px + cell * (0.12 + ((i * 13) % 20) / 100), py + cell * 0.70, Math.max(1.5, cell * 0.05), Math.max(1.5, cell * 0.05));
        g.fillRect(px + cell * (0.70 - ((i * 7) % 15) / 100), py + cell * 0.18, Math.max(1.5, cell * 0.04), Math.max(1.5, cell * 0.04));
        /* faísca orbital maior. */
        const angF = (tSkin / 150 + i * 2.4) % (Math.PI * 2);
        g.fillStyle = `rgba(200, 240, 255, ${0.5 + pulsoE * 0.5})`;
        g.beginPath();
        g.arc(px + cell / 2 + Math.cos(angF) * cell * 0.32, py + cell / 2 + Math.sin(angF) * cell * 0.32, Math.max(1.5, cell * 0.05), 0, Math.PI * 2);
        g.fill();
        /* clarão só na cabeça (halo translúcido, sem blur). */
        if (i === 0) {
            g.fillStyle = `rgba(122, 208, 255, ${0.10 + pulsoE * 0.14})`;
            g.fillRect(px - m, py - m, cell + 2 * m, cell + 2 * m);
            g.fillStyle = `rgba(190, 230, 255, ${0.06 + pulsoE * 0.08})`;
            g.fillRect(px - m * 2, py - m * 2, cell + 4 * m, cell + 4 * m);
        }

    } else if (skin === 'Prateada') {
        /* PRATEADA — REMODEL GRUPO 1 (28/12/2026): prata polida.
           A mais clara das 5 de metal: gradiente diagonal com faixa
           branca nítida e reta no meio (espelho polido), sem escova,
           sem rebites e sem painéis — o brilho é a identidade dela.
           Ponto especular que pisca devagar com EFEITOS ligado. */
        const grad = nexusGradiente('Prateada|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#f8f8fc');
            gr.addColorStop(0.32, '#ffffff');
            gr.addColorStop(0.5, '#c9c9d2');
            gr.addColorStop(0.68, '#ffffff');
            gr.addColorStop(1, '#9a9aa4');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const pisc = 0.5 + Math.sin(tSkin / 600 + i * 0.7) * 0.5;
        g.fillStyle = `rgba(255, 255, 255, ${0.55 + pisc * 0.4})`;
        g.fillRect(px + cell * 0.16, py + cell * 0.16, Math.max(1.5, cell * 0.09), Math.max(1.5, cell * 0.09));
        g.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Sanguinea') {
        /* SANGUÍNEA — REMODEL GRUPO 3 (28/12/2026): sangue vivo com
           brilho molhado. Gradiente radial ESTÁTICO em cache (antes a
           batida entrava na chave e repopulava o cache a cada batida;
           agora o pulso só mexe em alphas por cima), brilho molhado —
           faixa de verniz diagonal no topo + gota especular — veias que
           SE RAMIFICAM (tronco grosso serpenteando em seno contínuo,
           cuja fase avança com i e emenda no elo vizinho, + 2 ramos por
           elo) e pulso VISÍVEL: a cada batida o núcleo clareia e uma
           borda interna acende. Brilho da cabeça em halo translúcido
           (sem blur por segmento). */
        const batida = Math.pow(Math.sin(tSkin / 300 + i * 0.6), 4);
        const sangue = nexusGradiente('Sanguinea|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.08, cell / 2, cell / 2, cell * 0.55);
            gr.addColorStop(0, '#e02030');
            gr.addColorStop(0.6, '#7a0413');
            gr.addColorStop(1, '#3c0208');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = sangue;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* pulso: o núcleo clareia a cada batida. */
        g.fillStyle = `rgba(255, 90, 100, ${batida * 0.30})`;
        g.beginPath();
        g.arc(px + cell / 2, py + cell / 2, cell * 0.30, 0, Math.PI * 2);
        g.fill();
        /* brilho molhado: verniz diagonal no topo + gota especular. */
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(255, 150, 155, 0.30)';
        g.beginPath();
        g.moveTo(px + cell * 0.15, py + m);
        g.lineTo(px + cell * 0.45, py + m);
        g.lineTo(px + cell * 0.25, py + cell * 0.45);
        g.lineTo(px + m, py + cell * 0.45);
        g.closePath(); g.fill();
        g.restore();
        g.fillStyle = 'rgba(255, 255, 255, 0.75)';
        g.beginPath();
        g.arc(px + cell * 0.28, py + cell * 0.22, Math.max(1.5, cell * 0.05), 0, Math.PI * 2);
        g.fill();
        /* veias ramificadas: tronco em seno contínuo (fase por i) + 2 ramos. */
        const faseVeia = i * Math.PI;
        const veiaY = (u) => 0.5 + 0.20 * Math.sin(faseVeia + u * Math.PI);
        g.strokeStyle = 'rgba(60, 0, 10, 0.85)';
        g.lineWidth = Math.max(1.5, cell * 0.07);
        g.lineCap = 'round';
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const x = px + m + u * tam, y = py + cell * veiaY(u);
            if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        g.moveTo(px + cell * 0.42, py + cell * veiaY(0.42));
        g.lineTo(px + cell * 0.30, py + cell * (veiaY(0.42) + 0.22));
        g.moveTo(px + cell * 0.60, py + cell * veiaY(0.60));
        g.lineTo(px + cell * 0.74, py + cell * (veiaY(0.60) - 0.20));
        g.stroke();
        g.lineCap = 'butt';
        /* borda interna que acende na batida (o pulso visível). */
        g.strokeStyle = `rgba(255, 120, 130, ${0.15 + batida * 0.55})`;
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m + cell * 0.03, py + m + cell * 0.03, tam - cell * 0.06, tam - cell * 0.06);
        /* brilho quente só na cabeça (halo translúcido, sem blur). */
        if (i === 0) {
            g.fillStyle = `rgba(192, 0, 24, ${0.10 + batida * 0.14})`;
            g.fillRect(px - m, py - m, cell + 2 * m, cell + 2 * m);
        }

    } else if (skin === 'Realeza') {
        /* Realeza: veludo púrpura real com reflexo de seda
           deslizando, moldura dourada cintilante e uma joia
           central que brilha como pedra de coroa. */
        const brilho = Math.sin(tSkin / 300 - i * 0.6) * 0.5 + 0.5;
        const veludo = nexusGradiente('Realeza|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#2a0845');
            gr.addColorStop(0.5, '#8a3ff0');
            gr.addColorStop(1, '#1c0530');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = veludo;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const xS = (((tSkin / 900 + i * 0.21) % 1.4) - 0.2) * cell;
        const seda = nexusGradiente('RealezaSeda|' + cell + '|' + i + '|' + Math.round(((tSkin / 900 + i * 0.21) % 1.4) * 20) + '|' + Math.round(brilho * 10), () => {
            const gr = g.createLinearGradient(xS - cell * 0.22, 0, xS + cell * 0.22, cell);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gr.addColorStop(0.5, `rgba(230, 200, 255, ${0.10 + brilho * 0.22})`);
            gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = seda;
        g.fillRect(m, m, tam, tam);
        g.restore();
        g.strokeStyle = `rgba(255, 214, 90, ${0.5 + brilho * 0.5})`;
        g.lineWidth = Math.max(1, cell * 0.055);
        g.strokeRect(px + m, py + m, tam, tam);
        const cxR = px + cell / 2, cyR = py + cell / 2;
        g.shadowBlur = (i === 0 ? cell * (0.12 + brilho * 0.45) : 0);
        g.shadowColor = '#ffd75a';
        g.fillStyle = brilho > 0.5 ? '#ffe89a' : '#e0a83a';
        g.beginPath();
        g.arc(cxR, cyR, cell * (0.09 + brilho * 0.05), 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        if (brilho > 0.93) {
            g.fillStyle = '#fffbe8';
            g.fillRect(cxR - cell * 0.02, cyR - cell * 0.17, cell * 0.04, cell * 0.34);
            g.fillRect(cxR - cell * 0.17, cyR - cell * 0.02, cell * 0.34, cell * 0.04);
        }

    } else if (skin === 'Marinha') {
        /* MARINHA — REMODEL GRUPO 3 (28/12/2026): água de verdade.
           Gradiente em cache com profundidade (azul-claro na
           superfície → azul-profundo embaixo; antes era cor chapada
           interpolada por seno), onda CONTÍNUA pelo corpo — a crista é
           um seno cuja fase avança com i, então a onda de um elo emenda
           na do vizinho — com espuma (bolinhas brancas sobre a crista),
           segunda camada translúcida de onda mais funda e bolhas de
           2 tamanhos subindo, com brilho na borda. A onda flui com
           EFEITOS ligado e congela em t=0. */
        const faseO = tSkin / 150 + i * Math.PI;
        const agua = nexusGradiente('Marinha|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#2fb3e0');
            gr.addColorStop(0.45, '#0a6ea8');
            gr.addColorStop(1, '#043a63');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = agua;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de superfície no topo. */
        g.fillStyle = 'rgba(190, 235, 255, 0.28)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.07));
        /* onda contínua: crista senoidal (fase por i) + espuma.
           2ª passada (Grupo 3): crista mais grossa e espuma maior —
           a espuma de 0.035 de célula sumia em tamanho real. */
        const ondaY = (u) => 0.42 + 0.13 * Math.sin(faseO + u * Math.PI);
        g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        g.lineWidth = Math.max(1.5, cell * 0.075);
        g.lineCap = 'round';
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const x = px + m + u * tam, y = py + cell * ondaY(u);
            if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, 0.9)';
        for (let k = 1; k <= 3; k++) {
            const u = k / 4;
            g.beginPath();
            g.arc(px + m + u * tam, py + cell * ondaY(u) - cell * 0.03, Math.max(1.5, cell * 0.05), 0, Math.PI * 2);
            g.fill();
        }
        /* segunda onda translúcida, mais funda. */
        const ondaY2 = (u) => 0.72 + 0.10 * Math.sin(faseO + Math.PI * 0.5 + u * Math.PI);
        g.strokeStyle = 'rgba(160, 220, 255, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.045);
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const x = px + m + u * tam, y = py + cell * ondaY2(u);
            if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.lineCap = 'butt';
        /* bolhas: 2 tamanhos subindo em fases diferentes. */
        for (let bl = 0; bl < 2; bl++) {
            const faseBl = (tSkin / 900 + i * 0.3 + bl * 0.5) % 1;
            const bxB = px + cell * (0.30 + bl * 0.35 + Math.sin(i * 2 + bl) * 0.05);
            const byB = py + cell * (0.85 - faseBl * 0.6);
            const rB = Math.max(1, cell * (bl === 0 ? 0.07 : 0.045));
            g.strokeStyle = `rgba(255, 255, 255, ${(1 - faseBl) * 0.7})`;
            g.lineWidth = Math.max(1, cell * 0.02);
            g.beginPath(); g.arc(bxB, byB, rB, 0, Math.PI * 2); g.stroke();
            g.fillStyle = `rgba(255, 255, 255, ${(1 - faseBl) * 0.8})`;
            g.beginPath(); g.arc(bxB - rB * 0.3, byB - rB * 0.3, Math.max(1, rB * 0.35), 0, Math.PI * 2); g.fill();
        }

    } else if (skin === 'Celestial') {
        /* CELESTIAL — REMODEL GRUPO 3 (28/12/2026): motivos GRANDES e
           legíveis, em ciclo de 3 por elo — sol, lua crescente e planeta
           com anel (antes os 3 eram pontinhos no MESMO elo e não se
           liam). Céu com profundidade: gradiente em cache mais fundo +
           nebulosa violeta suave + 3 estrelas de tamanhos variados por
           elo, uma delas um brilho de 4 pontas. O sol gira devagar com
           EFEITOS ligado e congela em t=0. Sem blur por segmento: o
           halo do sol é círculo translúcido. */
        const rotC = tSkin / 900 + i * 0.5;
        const ceu = nexusGradiente('Celestial|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#232a63');
            gr.addColorStop(0.55, '#1a2350');
            gr.addColorStop(1, '#070a24');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = ceu;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* nebulosa suave no canto. */
        g.fillStyle = 'rgba(150, 110, 255, 0.14)';
        g.beginPath();
        g.ellipse(px + cell * 0.72, py + cell * 0.78, cell * 0.30, cell * 0.18, 0.4, 0, Math.PI * 2);
        g.fill();
        /* estrelas de tamanhos variados (fixas por elo, titilando). */
        const cxC = px + cell / 2, cyC = py + cell / 2;
        const estC = [[0.16, 0.18, 0.045], [0.86, 0.22, 0.03], [0.82, 0.80, 0.05]];
        for (let e = 0; e < 3; e++) {
            const ex0 = estC[e][0], ey0 = estC[e][1], er0 = estC[e][2];
            const exx = px + cell * ((ex0 + i * 0.13) % 1), eyy = py + cell * ((ey0 + i * 0.07) % 1);
            const tit = 0.6 + 0.4 * Math.sin(tSkin / 400 + i * 2 + e * 2.1);
            g.fillStyle = `rgba(255, 255, 255, ${tit})`;
            g.beginPath(); g.arc(exx, eyy, Math.max(1, cell * er0), 0, Math.PI * 2); g.fill();
            if (e === 2) {
                /* brilho de 4 pontas na estrela maior do elo. */
                g.strokeStyle = `rgba(255, 255, 255, ${tit * 0.8})`;
                g.lineWidth = Math.max(1, cell * 0.02);
                g.beginPath();
                g.moveTo(exx - cell * 0.09, eyy); g.lineTo(exx + cell * 0.09, eyy);
                g.moveTo(exx, eyy - cell * 0.09); g.lineTo(exx, eyy + cell * 0.09);
                g.stroke();
            }
        }
        /* o motivo do elo: sol, lua ou planeta — grande e legível. */
        const motivo = i % 3;
        if (motivo === 0) {
            /* SOL grande: halo + disco + 8 raios curtos e grossos. */
            g.fillStyle = 'rgba(255, 214, 110, 0.20)';
            g.beginPath(); g.arc(cxC, cyC, cell * 0.40, 0, Math.PI * 2); g.fill();
            g.save();
            g.translate(cxC, cyC); g.rotate(rotC);
            g.fillStyle = 'rgba(255, 225, 140, 0.85)';
            for (let rC = 0; rC < 8; rC++) {
                g.rotate(Math.PI / 4);
                g.fillRect(cell * 0.28, -cell * 0.035, cell * 0.16, cell * 0.07);
            }
            g.restore();
            g.fillStyle = '#ffdf8a';
            g.beginPath(); g.arc(cxC, cyC, cell * 0.24, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#fff3c4';
            g.beginPath(); g.arc(cxC, cyC, cell * 0.15, 0, Math.PI * 2); g.fill();
        } else if (motivo === 1) {
            /* LUA crescente grande, com cratera. */
            g.fillStyle = '#dfe6ff';
            g.beginPath(); g.arc(cxC, cyC, cell * 0.26, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#1a2350';
            g.beginPath(); g.arc(cxC + cell * 0.12, cyC - cell * 0.06, cell * 0.22, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(160, 175, 220, 0.8)';
            g.beginPath(); g.arc(cxC - cell * 0.06, cyC + cell * 0.05, Math.max(1, cell * 0.035), 0, Math.PI * 2); g.fill();
        } else {
            /* PLANETA com anel grande. */
            g.fillStyle = '#7ab8ff';
            g.beginPath(); g.arc(cxC, cyC, cell * 0.20, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(60, 120, 200, 0.7)';
            g.beginPath(); g.ellipse(cxC, cyC + cell * 0.06, cell * 0.18, cell * 0.07, 0, 0, Math.PI * 2); g.fill();
            g.strokeStyle = 'rgba(255, 220, 160, 0.9)';
            g.lineWidth = Math.max(1, cell * 0.035);
            g.beginPath(); g.ellipse(cxC, cyC, cell * 0.36, cell * 0.12, -0.35, 0, Math.PI * 2); g.stroke();
        }
        /* contorno fino para o elo se ler no céu escuro. */
        g.strokeStyle = 'rgba(190, 205, 255, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'DragaoLendario') {
        /* DRAGÃO ORIENTAL (28/12/2026, do zero) — peça da PRÉVIA DA LOJA.
           No jogo o corpo contínuo já foi desenhado por
           desenharCorpoDragaoOriental() (flag nexusDragaoCorpoAtivo) e
           aqui não se desenha nada; nas prévias (mini e grande) cada
           chamada desenha um elo do tubo: círculo vermelho-profundo
           (raio 0,55 — os elos se sobrepõem e o tubo não tem fresta),
           arcos de escamas douradas e um filete dourado na borda de
           cima (a juba). Sem quadrados, sem asas, sem placas, sem
           espinhos de osso. Barato: 1 gradiente em cache por elo. */
        if (nexusDragaoCorpoAtivo) return;
        const brilhoOr = Math.sin(tSkin / 420 + i * 0.45) * 0.5 + 0.5;
        const escOr = nexusGradiente('DragaoOriental|' + cell + '|' + i + '|' + Math.round(brilhoOr * 10), () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#8f0f16');
            gr.addColorStop(0.5, '#7d0c12');
            gr.addColorStop(1, '#4a0608');
            return gr;
        });
        const cxOr = px + cell * 0.5, cyOr = py + cell * 0.5;
        g.fillStyle = escOr;
        g.beginPath();
        g.arc(cxOr, cyOr, cell * 0.55, 0, Math.PI * 2);
        g.fill();
        /* Escamas: 2 fileiras de arcos dourados sobre o elo. */
        g.strokeStyle = `rgba(255, 190, 90, ${0.30 + brilhoOr * 0.18})`;
        g.lineWidth = Math.max(1, cell * 0.04);
        for (let ln = 0; ln < 2; ln++) {
            const yy = py + cell * (0.32 + ln * 0.30);
            g.beginPath();
            g.moveTo(px + cell * 0.06, yy);
            for (let k = 0; k < 3; k++) g.arc(px + cell * (0.26 + k * 0.26), yy, cell * 0.12, Math.PI, 0, false);
            g.stroke();
        }
        /* Borda dourada na parte de cima do elo (a juba na prévia). */
        g.strokeStyle = 'rgba(255, 200, 80, 0.85)';
        g.lineWidth = Math.max(1, cell * 0.06);
        g.beginPath();
        g.arc(cxOr, cyOr, cell * 0.50, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
    } else if (skin === 'Fenix') {
        const pulso = Math.sin(tSkin / 100 + i * 0.5) * 0.5 + 0.5;
        const cx = px + cell / 2, cy = py + cell / 2;
        const grad = nexusGradiente('Fenix|' + cell + '|' + i + '|' + Math.round(pulso * 10), () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.05, cell / 2, cell / 2, cell * 0.55);
            gr.addColorStop(0, '#fff6d0');
            gr.addColorStop(0.35, '#ffb020');
            gr.addColorStop(0.7, '#ff5500');
            gr.addColorStop(1, `rgba(160, 20, 0, ${0.35 + pulso * 0.3})`);
            return gr;
        });
        g.shadowBlur = (i === 0 ? cell * (0.5 + pulso * 0.4) : 0);
        g.shadowColor = '#ff6a00';
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cell / 2, cell / 2, cell * 0.44, 0, Math.PI * 2);
        g.fill();
        g.restore();
        for (let k = 0; k < 2; k++) {
            const ang = ((i * 47 + k * 180 + tSkin / 18) % 360) * Math.PI / 180;
            const dist = cell * 0.4;
            const fx = cx + Math.cos(ang) * dist;
            const fy = cy + Math.sin(ang) * dist;
            g.fillStyle = 'rgba(255, 225, 140, 0.85)';
            g.fillRect(fx, fy, cell * 0.09, cell * 0.09);
        }

    } else if (skin === 'Dragao') {
        /* Dragão Ancestral: escamas de guerreiro milenar com
           brilho esmeralda, espinho dorsal dourado respirando
           e uma brasa ancestral acesa no peito. */
        const resp = Math.sin(tSkin / 500 + i * 0.4) * 0.5 + 0.5;
        const escamas = nexusGradiente('Dragao|' + cell + '|' + i + '|' + Math.round(resp * 10), () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#062413');
            gr.addColorStop(0.45, `rgb(${28 + (resp * 14 | 0)}, ${110 + (resp * 30 | 0)}, 58)`);
            gr.addColorStop(1, '#051c0e');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = escamas;
        g.fillRect(m, m, tam, tam);
        g.restore();
        g.strokeStyle = `rgba(8, 40, 22, ${0.55 + resp * 0.2})`;
        g.lineWidth = Math.max(1, cell * 0.035);
        for (let ln = 0; ln < 3; ln++) {
            const yy = py + cell * (0.24 + ln * 0.26);
            g.beginPath();
            g.moveTo(px + m, yy);
            for (let k = 0; k < 3; k++) {
                g.arc(px + cell * (0.24 + k * 0.28), yy, cell * 0.14, Math.PI, 0, false);
            }
            g.stroke();
        }
        const alturaEsp = cell * (0.14 + resp * 0.16);
        g.fillStyle = '#ffd75a';
        g.beginPath();
        g.moveTo(px + cell * 0.38, py + m);
        g.lineTo(px + cell * 0.5, py + m - alturaEsp);
        g.lineTo(px + cell * 0.62, py + m);
        g.closePath();
        g.fill();
        g.shadowBlur = (i === 0 ? cell * (0.15 + resp * 0.4) : 0);
        g.shadowColor = '#ffb020';
        g.fillStyle = `rgba(255, ${150 + (resp * 70 | 0)}, 40, ${0.5 + resp * 0.5})`;
        g.beginPath();
        g.arc(px + cell * 0.5, py + cell * 0.64, cell * (0.07 + resp * 0.05), 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255, 215, 90, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Cavaleiro') {
        /* CAVALEIRO MEDIEVAL — REMODEL GRUPO 3 (28/12/2026): armadura
           com relevo de placa. Aço em gradiente em cache + relevo: vinco
           central horizontal (a dobra da placa), junta vertical que
           alterna de lado por elo, brilho no topo e sombra embaixo (a
           placa tem espessura); rebites GRANDES e legíveis — disco
           escuro com ponto claro (rebite 3D) nos 4 cantos; e o penacho
           virou PENA de verdade: pluma vermelha em forma de folha com
           haste central e barbas, inclinada para um lado e para o outro
           ao longo do corpo (seno por i). O reflexo varrendo continua.
           Brilho do penacho na cabeça em halo translúcido (sem blur
           por segmento). */
        const luz = (tSkin / 700 + i * 0.13) % 1;
        const aco = nexusGradiente('Cavaleiro|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#6a6e78');
            gr.addColorStop(0.5, '#c9cfda');
            gr.addColorStop(1, '#3f424b');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = aco;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* relevo da placa: vinco central + junta vertical alternada. */
        g.strokeStyle = 'rgba(20, 22, 28, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        g.moveTo(px + m, py + cell * 0.5); g.lineTo(px + tam + m, py + cell * 0.5);
        g.stroke();
        const xJunta = cell * (i % 2 === 0 ? 0.34 : 0.66);
        g.beginPath();
        g.moveTo(px + xJunta, py + m); g.lineTo(px + xJunta, py + tam + m);
        g.stroke();
        /* espessura: luz em cima, sombra embaixo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.28)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.07));
        g.fillStyle = 'rgba(10, 12, 16, 0.30)';
        g.fillRect(px + m, py + tam + m - Math.max(1, cell * 0.07), tam, Math.max(1, cell * 0.07));
        /* reflexo varrendo (como antes). */
        const xLuz = luz * cell * 1.6 - cell * 0.3;
        const fasco = nexusGradiente('CavaleiroFasco|' + cell + '|' + i + '|' + Math.round(luz * 20), () => {
            const gr = g.createLinearGradient(xLuz - cell * 0.25, 0, xLuz + cell * 0.25, cell);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gr.addColorStop(0.5, 'rgba(255, 255, 255, 0.4)');
            gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = fasco;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* rebites 3D: disco escuro + ponto claro deslocado. */
        const rb = Math.max(1.5, cell * 0.075);
        for (const [rx, ry] of [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]]) {
            g.fillStyle = 'rgba(18, 20, 24, 0.9)';
            g.beginPath(); g.arc(px + cell * rx, py + cell * ry, rb, 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(235, 240, 250, 0.9)';
            g.beginPath(); g.arc(px + cell * rx - rb * 0.3, py + cell * ry - rb * 0.3, Math.max(1, rb * 0.35), 0, Math.PI * 2); g.fill();
        }
        /* pena do penacho: pluma em folha com haste e barbas, inclinada
           para um lado e para o outro ao longo do corpo. */
        if (i % 2 === 0) {
            const pulso = Math.sin(tSkin / 200 + i * 0.8) * 0.5 + 0.5;
            const incl = Math.sin(i * 0.9) * 0.22;
            const cxP = px + cell / 2, cyP = py + cell / 2;
            g.save();
            g.translate(cxP, cyP);
            g.rotate(incl);
            g.fillStyle = `rgb(${190 + pulso * 45 | 0}, 20, 40)`;
            g.beginPath();
            g.moveTo(0, -cell * 0.34);
            g.quadraticCurveTo(cell * 0.20, -cell * 0.10, cell * 0.10, cell * 0.30);
            g.quadraticCurveTo(0, cell * 0.38, -cell * 0.10, cell * 0.30);
            g.quadraticCurveTo(-cell * 0.20, -cell * 0.10, 0, -cell * 0.34);
            g.fill();
            /* barbas da pena: risquinhos claros dos dois lados da haste. */
            g.strokeStyle = 'rgba(255, 120, 130, 0.8)';
            g.lineWidth = Math.max(1, cell * 0.025);
            for (let b = -2; b <= 2; b++) {
                const yb = b * cell * 0.10;
                g.beginPath();
                g.moveTo(0, yb);
                g.lineTo(cell * 0.13, yb + cell * 0.05);
                g.moveTo(0, yb);
                g.lineTo(-cell * 0.13, yb + cell * 0.05);
                g.stroke();
            }
            /* haste central clara. */
            g.strokeStyle = 'rgba(255, 200, 205, 0.9)';
            g.lineWidth = Math.max(1, cell * 0.03);
            g.beginPath();
            g.moveTo(0, -cell * 0.34);
            g.lineTo(0, cell * 0.36);
            g.stroke();
            g.restore();
            /* brilho do penacho só na cabeça (halo translúcido). */
            if (i === 0) {
                g.fillStyle = `rgba(212, 20, 42, ${0.10 + pulso * 0.12})`;
                g.fillRect(px - m, py - m, cell + 2 * m, cell + 2 * m);
            }
        }
        g.strokeStyle = 'rgba(10, 12, 16, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'CircuitoNeon') {
        /* Circuito Neon: placa escura com trilhas elétricas
           e um pulso de dados correndo pelas trilhas, com o
           LED central piscando a cada passagem. */
        g.fillStyle = '#050b12';
        g.fillRect(px + m, py + m, tam, tam);
        const pulsoP = (tSkin / 500 + i * 0.35) % 1;
        g.strokeStyle = 'rgba(0, 234, 255, 0.75)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.beginPath();
        g.moveTo(px + m, py + cell * 0.5);
        g.lineTo(px + cell * 0.4, py + cell * 0.5);
        g.lineTo(px + cell * 0.4, py + m);
        g.moveTo(px + cell * 0.6, py + tam + m);
        g.lineTo(px + cell * 0.6, py + cell * 0.5);
        g.lineTo(px + tam + m, py + cell * 0.5);
        g.stroke();
        g.strokeStyle = '#aefcff';
        g.shadowBlur = (i === 0 ? cell * 0.45 : 0);
        g.shadowColor = '#00eaff';
        g.lineWidth = Math.max(1.5, cell * 0.06);
        if (pulsoP < 0.5) {
            const p1 = pulsoP * 2;
            g.beginPath();
            g.moveTo(px + m, py + cell * 0.5);
            g.lineTo(px + m + (cell * 0.4 - m) * p1, py + cell * 0.5);
            if (p1 > 0.85) g.lineTo(px + cell * 0.4, py + m);
            g.stroke();
        } else {
            const p2 = (pulsoP - 0.5) * 2;
            g.beginPath();
            g.moveTo(px + cell * 0.6, py + tam + m);
            g.lineTo(px + cell * 0.6, py + tam + m - (tam + m - cell * 0.5) * p2);
            if (p2 > 0.85) g.lineTo(px + tam + m, py + cell * 0.5);
            g.stroke();
        }
        g.shadowBlur = 0;
        const led = pulsoP < 0.1 || (pulsoP > 0.5 && pulsoP < 0.6);
        g.fillStyle = led ? '#dffbff' : '#00eaff';
        if (led) { g.shadowBlur = (i === 0 ? cell * 0.5 : 0); g.shadowColor = '#00eaff'; }
        g.beginPath();
        g.arc(px + cell * 0.5, py + cell * 0.5, cell * (led ? 0.09 : 0.06), 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(0, 234, 255, 0.3)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Samurai') {
        /* SAMURAI CARMESIM — REMODEL GRUPO 3 (28/12/2026): laca de
           verdade. Laca em gradiente em cache mais funda, com BRILHO
           DE LACA — faixa especular diagonal larga + ponto especular
           forte (o verniz espelhado) — onda dourada que FLUI pelo
           corpo (seno contínuo com fase por i, que emenda de elo a elo,
           com segunda onda menor e espuma dourada na crista) e obi com
           NÓ e estampa (faixa creme + nó central com laço em X +
           pontinhos vermelhos na faixa). O corte de katana continua, e
           um filete dourado interno faz a borda da laca. */
        const onda = Math.sin(tSkin / 260 + i * 0.9) * 0.5 + 0.5;
        const laca = nexusGradiente('Samurai|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#6b0d16');
            gr.addColorStop(0.5, '#b81c30');
            gr.addColorStop(1, '#42070d');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = laca;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de laca: faixa especular diagonal + ponto especular. */
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(255, 255, 255, 0.20)';
        g.beginPath();
        g.moveTo(px + cell * 0.12, py + tam + m);
        g.lineTo(px + cell * 0.38, py + m);
        g.lineTo(px + cell * 0.52, py + m);
        g.lineTo(px + cell * 0.26, py + tam + m);
        g.closePath(); g.fill();
        g.restore();
        g.fillStyle = 'rgba(255, 235, 235, 0.85)';
        g.beginPath();
        g.arc(px + cell * 0.24, py + cell * 0.20, Math.max(1.5, cell * 0.05), 0, Math.PI * 2);
        g.fill();
        /* onda dourada fluindo: seno contínuo (fase por i) + 2ª onda. */
        const faseS = tSkin / 260 + i * Math.PI;
        const ondaYS = (u) => 0.52 + 0.12 * Math.sin(faseS + u * Math.PI);
        g.strokeStyle = `rgba(255, 200, 80, ${0.55 + onda * 0.35})`;
        g.lineWidth = Math.max(1.5, cell * 0.06);
        g.lineCap = 'round';
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const x = px + m + u * tam, y = py + cell * ondaYS(u);
            if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        /* espuma dourada na crista. */
        g.fillStyle = `rgba(255, 225, 140, ${0.6 + onda * 0.4})`;
        for (let k = 1; k <= 3; k++) {
            const u = k / 4;
            g.beginPath();
            g.arc(px + m + u * tam, py + cell * ondaYS(u) - cell * 0.03, Math.max(1, cell * 0.03), 0, Math.PI * 2);
            g.fill();
        }
        const ondaYS2 = (u) => 0.78 + 0.08 * Math.sin(faseS + Math.PI * 0.6 + u * Math.PI);
        g.strokeStyle = 'rgba(255, 200, 80, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
            const u = k / 8;
            const x = px + m + u * tam, y = py + cell * ondaYS2(u);
            if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        g.lineCap = 'butt';
        /* obi com nó e estampa, a cada 3 elos. */
        if (i % 3 === 0) {
            g.fillStyle = '#efe6d0';
            g.fillRect(px + cell * 0.40, py + m, cell * 0.20, tam);
            /* estampa: pontinhos vermelhos na faixa. */
            g.fillStyle = '#c81e2e';
            for (const pyE of [0.22, 0.72]) {
                g.beginPath(); g.arc(px + cell * 0.5, py + cell * pyE, Math.max(1, cell * 0.03), 0, Math.PI * 2); g.fill();
            }
            /* nó do obi: quadrado com laço em X. */
            g.fillStyle = '#d8c9a8';
            g.fillRect(px + cell * 0.42, py + cell * 0.40, cell * 0.16, cell * 0.20);
            g.strokeStyle = '#8a6d3a';
            g.lineWidth = Math.max(1, cell * 0.025);
            g.beginPath();
            g.moveTo(px + cell * 0.42, py + cell * 0.40); g.lineTo(px + cell * 0.58, py + cell * 0.60);
            g.moveTo(px + cell * 0.58, py + cell * 0.40); g.lineTo(px + cell * 0.42, py + cell * 0.60);
            g.stroke();
        }
        const corte = (tSkin / 900 + i * 0.37) % 4;
        if (corte < 0.22) {
            const a = 1 - corte / 0.22;
            g.strokeStyle = `rgba(255, 255, 255, ${0.85 * a})`;
            g.lineWidth = Math.max(1, cell * 0.06);
            g.beginPath();
            g.moveTo(px + cell * 0.12, py + cell * 0.82);
            g.lineTo(px + cell * 0.82, py + cell * 0.14);
            g.stroke();
        }
        g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);
        /* filete dourado interno (a borda da laca). */
        g.strokeStyle = 'rgba(255, 200, 80, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.strokeRect(px + m + cell * 0.04, py + m + cell * 0.04, tam - cell * 0.08, tam - cell * 0.08);

    } else if (skin === 'Runico') {
        /* RÚNICO ANCESTRAL — REMODEL GRUPO 3 (28/12/2026): runas
           VARIADAS e legíveis, em ciclo de 4 por elo — losango com
           cruz, triângulo com ponto, três barras com travessa e X com
           círculo (antes era sempre o mesmo losango) — pedra com
           textura (gradiente em cache + mancha clara e rachadura fina,
           fixas por elo) e círculo mágico que CONTINUA pelo corpo: um
           círculo fino permanente liga os elos, e o arco girando passa
           por cima dele com fase por i. O glifo acende em sequência
           com EFEITOS ligado e congela em t=0; o brilho do glifo é
           traço duplo (manto translúcido + núcleo claro), sem blur por
           segmento. */
        const carga = (tSkin / 600 + i * 0.8) % 1;
        const pedra = nexusGradiente('Runico|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#35353f');
            gr.addColorStop(0.5, '#26262e');
            gr.addColorStop(1, '#17171d');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = pedra;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* textura da pedra: mancha clara + rachadura fina, fixas por elo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.05)';
        g.beginPath();
        g.ellipse(px + cell * (0.25 + ((i * 29) % 40) / 100), py + cell * 0.28, cell * 0.20, cell * 0.12, 0.3, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.beginPath();
        g.moveTo(px + cell * (0.15 + ((i * 13) % 30) / 100), py + tam + m);
        g.lineTo(px + cell * 0.45, py + cell * 0.62);
        g.lineTo(px + cell * 0.60, py + cell * 0.78);
        g.stroke();
        g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);
        const cxr = px + cell / 2, cyr = py + cell / 2;
        /* círculo mágico permanente (fino) + arco girando por cima. */
        g.strokeStyle = 'rgba(200, 120, 255, 0.28)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.beginPath();
        g.arc(cxr, cyr, cell * 0.36, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = `rgba(200, 120, 255, ${0.35 + Math.sin(carga * Math.PI) * 0.35})`;
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        g.arc(cxr, cyr, cell * 0.36, carga * Math.PI * 2 + i * 0.8, carga * Math.PI * 2 + i * 0.8 + Math.PI * 1.2);
        g.stroke();
        /* glifo: 4 runas em ciclo (desenharRunaPath), manto + núcleo. */
        const aceso = Math.sin(carga * Math.PI);
        const rr = cell * 0.20;
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.lineWidth = Math.max(1, cell * 0.11);
        g.strokeStyle = `rgba(150, 80, 255, ${0.25 + aceso * 0.3})`;
        g.beginPath();
        desenharRunaPath(g, i % 4, cxr, cyr, rr);
        g.stroke();
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeStyle = `rgba(${215 + (aceso * 40 | 0)}, ${150 + (aceso * 90 | 0)}, 255, ${0.6 + aceso * 0.4})`;
        g.beginPath();
        desenharRunaPath(g, i % 4, cxr, cyr, rr);
        g.stroke();
        g.lineJoin = 'miter'; g.lineCap = 'butt';

    } else if (skin === 'Titanio') {
        /* TITÂNIO — REMODEL GRUPO 1 (28/12/2026): cinza-azulado FOSCO
           com painéis. A mais escura e mais opaca das 5 de metal: sem
           branco, sem brilho especular — juntas em cruz dividem o elo
           em 4 placas e um parafuso marca o centro do cruzamento. */
        const grad = nexusGradiente('Titanio|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#6b7683');
            gr.addColorStop(0.55, '#4a545f');
            gr.addColorStop(1, '#333c46');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.fillRect(m, m, tam, tam);
        g.restore();
        g.strokeStyle = 'rgba(18, 26, 34, 0.65)';
        g.lineWidth = Math.max(1, cell * 0.045);
        g.beginPath();
        g.moveTo(px + cell * 0.5, py + m); g.lineTo(px + cell * 0.5, py + tam + m);
        g.moveTo(px + m, py + cell * 0.5); g.lineTo(px + tam + m, py + cell * 0.5);
        g.stroke();
        g.fillStyle = '#232b33';
        g.beginPath(); g.arc(px + cell * 0.5, py + cell * 0.5, Math.max(1.5, cell * 0.065), 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(180, 205, 225, 0.8)';
        g.beginPath(); g.arc(px + cell * 0.48, py + cell * 0.48, Math.max(1, cell * 0.02), 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(140, 170, 195, 0.4)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Plasma') {
        /* Plasma: energia contida girando em vórtice, com
           braços de luz e arco elétrico saltando de vez em
           quando. */
        const giro = tSkin / 160 + i * 0.8;
        const cxa = px + cell / 2, cya = py + cell / 2;
        const vor = nexusGradiente('Plasma|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.04, cell / 2, cell / 2, cell * 0.5);
            gr.addColorStop(0, '#f8e8ff');
            gr.addColorStop(0.35, '#c060ff');
            gr.addColorStop(0.7, '#7020c0');
            gr.addColorStop(1, 'rgba(30, 0, 70, 0.9)');
            return gr;
        });
        g.shadowBlur = (i === 0 ? cell * 0.5 : 0);
        g.shadowColor = '#b040ff';
        g.save(); g.translate(px, py);
        g.fillStyle = vor;
        g.beginPath();
        g.arc(cell / 2, cell / 2, cell * 0.44, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.shadowBlur = 0;
        g.strokeStyle = `rgba(240, 200, 255, ${0.5 + Math.sin(giro) * 0.3})`;
        g.lineWidth = Math.max(1, cell * 0.05);
        g.lineCap = 'round';
        for (let bp = 0; bp < 3; bp++) {
            const ang = giro + bp * (Math.PI * 2 / 3);
            g.beginPath();
            g.arc(cxa, cya, cell * 0.26, ang, ang + 1.2);
            g.stroke();
        }
        g.lineCap = 'butt';
        const faixaP = (tSkin / 700 + i * 0.31) % 3;
        if (faixaP < 0.25) {
            g.strokeStyle = `rgba(255, 255, 255, ${(1 - faixaP / 0.25) * 0.9})`;
            g.lineWidth = Math.max(1, cell * 0.03);
            g.beginPath();
            g.moveTo(cxa - cell * 0.3, cya + cell * 0.2);
            g.lineTo(cxa - cell * 0.05, cya - cell * 0.05);
            g.lineTo(cxa + cell * 0.05, cya + cell * 0.1);
            g.lineTo(cxa + cell * 0.3, cya - cell * 0.22);
            g.stroke();
        }

    } else if (skin === 'Obsidiana') {
        /* OBSIDIANA — REMODEL GRUPO 3 (28/12/2026): vidro vulcânico
           com profundidade. O gradiente de vidro em cache ficou mais
           contrastado (núcleo quase preto, bordas violeta/azuladas);
           as facetas viraram 3 LÂMINAS de vidro que cortam a luz —
           triângulos grandes de tons diferentes (verde-água, violeta e
           branco-pálido) cujo arranjo cicla por elo (3 layouts) — e o
           brilho espelhado que varre AGORA PASSA PELO CACHE: era o
           único gradiente sem cache por quadro do jogo fora a Dourada
           (1 por segmento por quadro). O truque: o gradiente é 1 só,
           fixo, e a faixa varre porque o contexto é transladado para a
           posição do varrimento antes de preencher — nada é criado por
           quadro. Um reflexo em diagonal forte e uma lasca brilhante
           completam o espelho. */
        const brilhoO = Math.sin(tSkin / 500 + i * 0.45) * 0.5 + 0.5;
        const vidro = nexusGradiente('Obsidiana|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#1e1830');
            gr.addColorStop(0.45, '#050409');
            gr.addColorStop(0.55, '#0c0916');
            gr.addColorStop(1, '#2a2145');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = vidro;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* facetas: 3 lâminas que cortam a luz, arranjo por i % 3.
           2ª passada (Grupo 3): alphas mais altos e aresta clara em
           cada lâmina — as facetas de 0.2–0.34 sumiam no vidro escuro
           em tamanho real. */
        const lay = i % 3;
        const facetas = lay === 0 ? [
            ['rgba(120, 200, 170, 0.46)', [[0.05, 0.05], [0.55, 0.05], [0.05, 0.55]]],
            ['rgba(150, 110, 255, 0.42)', [[0.95, 0.95], [0.45, 0.95], [0.95, 0.45]]],
            ['rgba(230, 240, 255, 0.34)', [[0.55, 0.05], [0.95, 0.45], [0.45, 0.55]]]
        ] : lay === 1 ? [
            ['rgba(150, 110, 255, 0.44)', [[0.05, 0.05], [0.95, 0.05], [0.05, 0.95]]],
            ['rgba(120, 200, 170, 0.42)', [[0.95, 0.95], [0.95, 0.25], [0.55, 0.95]]],
            ['rgba(230, 240, 255, 0.32)', [[0.95, 0.05], [0.55, 0.45], [0.95, 0.45]]]
        ] : [
            ['rgba(230, 240, 255, 0.38)', [[0.50, 0.05], [0.95, 0.95], [0.05, 0.95]]],
            ['rgba(120, 200, 170, 0.40)', [[0.05, 0.05], [0.50, 0.05], [0.05, 0.55]]],
            ['rgba(150, 110, 255, 0.40)', [[0.95, 0.05], [0.95, 0.55], [0.55, 0.05]]]
        ];
        for (const [corF, pts] of facetas) {
            g.fillStyle = corF;
            g.beginPath();
            g.moveTo(px + cell * pts[0][0], py + cell * pts[0][1]);
            g.lineTo(px + cell * pts[1][0], py + cell * pts[1][1]);
            g.lineTo(px + cell * pts[2][0], py + cell * pts[2][1]);
            g.closePath(); g.fill();
            /* aresta clara da lâmina: o corte da luz. */
            g.strokeStyle = 'rgba(220, 235, 255, 0.35)';
            g.lineWidth = Math.max(1, cell * 0.02);
            g.stroke();
        }
        /* brilho espelhado varrendo — EM CACHE (1 gradiente fixo; a
           faixa se move por translação do contexto, recortada no elo). */
        const faseEsp = (tSkin / 750 + i * 0.26) % 1.5;
        const xO = (faseEsp - 0.25) * cell;
        const esp = nexusGradiente('ObsidianaEsp|' + cell, () => {
            const gr = g.createLinearGradient(-cell * 0.15, 0, cell * 0.15, cell);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
            gr.addColorStop(0.5, 'rgba(230, 220, 255, 0.7)');
            gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.beginPath(); g.rect(m, m, tam, tam); g.clip();
        g.translate(xO, 0);
        g.globalAlpha = 0.35 + brilhoO * 0.4;
        g.fillStyle = esp;
        g.fillRect(-cell * 0.15, m, cell * 0.30, tam);
        g.restore();
        /* reflexo em diagonal forte + lasca brilhante (maior e mais
           forte na 2ª passada — a lasca pequena sumia no vidro). */
        g.strokeStyle = `rgba(210, 255, 235, ${0.45 + brilhoO * 0.4})`;
        g.lineWidth = Math.max(1, cell * 0.04);
        g.beginPath();
        g.moveTo(px + m, py + cell * 0.55);
        g.lineTo(px + cell * 0.55, py + m);
        g.stroke();
        g.fillStyle = `rgba(255, 255, 255, ${0.55 + brilhoO * 0.45})`;
        g.beginPath();
        g.moveTo(px + cell * 0.68, py + cell * 0.26);
        g.lineTo(px + cell * 0.84, py + cell * 0.42);
        g.lineTo(px + cell * 0.68, py + cell * 0.58);
        g.lineTo(px + cell * 0.52, py + cell * 0.42);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0, 0, 0, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Quimera') {
        /* QUIMERA — REMODEL GRUPO 3 (28/12/2026): a mistura EXISTE
           agora. A cor não é mais um quadrado chapado por elo (antes a
           cor dependia até da posição absoluta px+py no tabuleiro):
           o corpo flui pelas 4 cores do ciclo — cada elo é um gradiente
           em cache da cor da sua posição até a próxima, e as duas cores
           se encontram numa costura ONDULADA (seno com fase por i, que
           emenda de elo a elo) com respingos da cor vizinha dos dois
           lados da costura — a fusão de criatura. Escamas sutis por
           cima e filete claro no topo. Estática por natureza (sem
           animação, como antes). */
        const cores = ['#ff5050', '#50ff90', '#5090ff', '#ffe050'];
        const idxQ = i % 4;
        const corA = cores[idxQ], corB = cores[(idxQ + 1) % 4];
        const fusao = nexusGradiente('Quimera|' + cell + '|' + idxQ, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, corA);
            gr.addColorStop(0.55, corA);
            gr.addColorStop(1, corB);
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = fusao;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* costura ondulada entre as cores: a cor B avança por baixo
           de uma senoide (fase por i) — a fusão, não uma borda reta. */
        const faseQ = i * Math.PI;
        const costuraY = (u) => 0.58 + 0.14 * Math.sin(faseQ + u * Math.PI);
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = corB;
        g.beginPath();
        g.moveTo(px + m, py + cell * costuraY(0));
        for (let k = 1; k <= 8; k++) {
            const u = k / 8;
            g.lineTo(px + m + u * tam, py + cell * costuraY(u));
        }
        g.lineTo(px + tam + m, py + tam + m);
        g.lineTo(px + m, py + tam + m);
        g.closePath(); g.fill();
        g.restore();
        /* respingos da mistura: pintas da cor A dentro da região B e
           da cor B dentro da região A (fixas por elo). */
        g.fillStyle = corA;
        g.beginPath();
        g.arc(px + cell * (0.30 + ((i * 17) % 40) / 100), py + cell * 0.80, Math.max(1, cell * 0.045), 0, Math.PI * 2);
        g.fill();
        g.fillStyle = corB;
        g.beginPath();
        g.arc(px + cell * (0.60 - ((i * 11) % 30) / 100), py + cell * 0.22, Math.max(1, cell * 0.045), 0, Math.PI * 2);
        g.fill();
        /* escamas sutis da criatura + filete claro no topo. */
        g.strokeStyle = 'rgba(255, 255, 255, 0.20)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.arc(px + cell * 0.5, py + cell * 0.42, cell * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, 0.25)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.08));
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Vazio') {
        /* VAZIO — REMODEL GRUPO 4 (28/12/2026): profundidade de vazio.
           Antes era preto chapado com um anel e um quadradinho branco.
           Agora o fundo é um poço violeta em gradiente em cache (o
           tabuleiro some no centro), com brilho no contorno, anel de
           distorção pulsante, arco de matéria sendo sugada (gira com
           EFEITOS ligado, congela em t=0), poeira estelar em espiral
           para dentro e a estrela central em 4 pontas — a luz que o
           vazio ainda não engoliu. */
        const cxVz = px + cell / 2, cyVz = py + cell / 2;
        const poco = nexusGradiente('Vazio|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.04, cell / 2, cell / 2, cell * 0.68);
            gr.addColorStop(0, '#2a1250');
            gr.addColorStop(0.45, '#12082a');
            gr.addColorStop(1, '#000000');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = poco;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho no contorno: filete violeta no topo + moldura fraca. */
        g.fillStyle = 'rgba(190, 140, 255, 0.55)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.035));
        g.strokeStyle = 'rgba(150, 90, 255, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.strokeRect(px + m, py + m, tam, tam);
        const pulso = Math.sin(tSkin / 130 + i) * 0.5 + 0.5;
        /* anel de distorção (o horizonte de eventos) + anel externo fraco. */
        g.strokeStyle = `rgba(150, 90, 255, ${0.55 + pulso * 0.4})`;
        g.lineWidth = Math.max(1, cell * 0.055);
        g.beginPath();
        g.arc(cxVz, cyVz, cell * (0.17 + pulso * 0.06), 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = `rgba(120, 60, 200, ${0.18 + pulso * 0.2})`;
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.arc(cxVz, cyVz, cell * (0.32 + pulso * 0.05), 0, Math.PI * 2);
        g.stroke();
        /* arco de matéria sendo sugada: gira devagar com EFEITOS ligado. */
        const angArco = tSkin / 900 + i * 0.6;
        g.strokeStyle = 'rgba(220, 190, 255, 0.75)';
        g.lineWidth = Math.max(1, cell * 0.045);
        g.beginPath();
        g.arc(cxVz, cyVz, cell * 0.26, angArco, angArco + Math.PI * 0.6);
        g.stroke();
        /* poeira estelar em espiral para dentro (3 grãos, semente por elo). */
        const semVz = (i * 4787 + 911) % 65535;
        for (let p = 0; p < 3; p++) {
            const angP = semVz * 0.01 + p * 2.1 + i * 0.7;
            const raioP = cell * (0.40 - p * 0.07);
            const pxP = cxVz + Math.cos(angP) * raioP;
            const pyP = cyVz + Math.sin(angP) * raioP * 0.8;
            g.fillStyle = `rgba(255, 255, 255, ${0.75 - p * 0.2})`;
            const tp = Math.max(1, cell * (0.045 - p * 0.008));
            g.fillRect(pxP - tp / 2, pyP - tp / 2, tp, tp);
        }
        /* estrela central em 4 pontas + halo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.16)';
        g.beginPath();
        g.arc(cxVz, cyVz, cell * 0.10, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `rgba(255, 255, 255, ${0.65 + pulso * 0.35})`;
        desenharEstrela4Pontas(g, cxVz, cyVz, cell * 0.13);
        g.fill();

    } else if (skin === 'Aco') {
        /* AÇO — REMODEL GRUPO 1 (28/12/2026): aço azulado polido.
           Mais azul que a Metálica e mais escuro que a Prateada: faixa
           diagonal de reflexo nítida que desliza pelo corpo (posição
           por elo + tempo; congela em t=0) e 2 rebites nos cantos.
           Sem escova, sem painéis — o reflexo diagonal é a marca. */
        const grad = nexusGradiente('Aco|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#5b6a7d');
            gr.addColorStop(0.45, '#b9c8d8');
            gr.addColorStop(0.55, '#8a9aaf');
            gr.addColorStop(1, '#39424e');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const xRef = px + m + (((i * 0.22 + tSkin / 1600) % 1.4) - 0.2) * tam;
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(235, 245, 255, 0.55)';
        g.beginPath();
        g.moveTo(xRef, py + tam + m);
        g.lineTo(xRef + tam * 0.3, py + m);
        g.lineTo(xRef + tam * 0.48, py + m);
        g.lineTo(xRef + tam * 0.18, py + tam + m);
        g.closePath();
        g.fill();
        g.restore();
        for (const [rx, ry] of [[0.18, 0.18], [0.82, 0.82]]) {
            g.fillStyle = '#2c3846';
            g.beginPath(); g.arc(px + cell * rx, py + cell * ry, Math.max(1.5, cell * 0.055), 0, Math.PI * 2); g.fill();
            g.fillStyle = 'rgba(255, 255, 255, 0.75)';
            g.beginPath(); g.arc(px + cell * rx - cell * 0.02, py + cell * ry - cell * 0.02, Math.max(1, cell * 0.018), 0, Math.PI * 2); g.fill();
        }
        g.strokeStyle = 'rgba(220, 235, 250, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.045);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Nebulosa') {
        /* NEBULOSA — REMODEL GRUPO 4 (28/12/2026): nuvem cósmica de
           verdade. Antes era um quadrado roxo com 3 pontinhos. Agora
           o fundo é espaço profundo em gradiente em cache, com 3
           manchas de gás (violeta, verde-água e rosa) que transbordam
           do elo e fluem de um elo ao outro, e 5 estrelas por elo em
           tamanhos diferentes — a maior é um brilho de 4 pontas que
           titila com EFEITOS ligado (congela em t=0). */
        const cxN = px + cell / 2, cyN = py + cell / 2;
        const espaco = nexusGradiente('Nebulosa|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.05, cell / 2, cell / 2, cell * 0.68);
            gr.addColorStop(0, '#452080');
            gr.addColorStop(0.55, '#1c0b3d');
            gr.addColorStop(1, '#0d0620');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = espaco;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* manchas de gás: centros e tamanhos com semente por elo, em
           3 cores; transbordam do elo para fluir pelo corpo. */
        const semN = (i * 4787 + 911) % 65535;
        const nuvens = [
            ['rgba(176, 106, 232, 0.28)', 0.30, 0.24],
            ['rgba(77, 216, 200, 0.22)', 0.26, 0.20],
            ['rgba(255, 122, 217, 0.18)', 0.22, 0.18]
        ];
        for (let n = 0; n < 3; n++) {
            const ox = (((semN * (n + 3)) % 97) / 97 - 0.5) * cell * 0.36;
            const oy = (((semN * (n + 7)) % 89) / 89 - 0.5) * cell * 0.36;
            g.fillStyle = nuvens[n][0];
            g.beginPath();
            g.ellipse(cxN + ox, cyN + oy, cell * nuvens[n][1], cell * nuvens[n][2], (n - 1) * 0.5, 0, Math.PI * 2);
            g.fill();
        }
        /* estrelas em tamanhos diferentes (semente por elo). */
        const pulsoN = Math.sin(tSkin / 700 + i * 0.35) * 0.5 + 0.5;
        for (let e = 0; e < 5; e++) {
            const ex = px + m + (((semN * (e + 3)) % 97) / 97) * (tam - 2);
            const ey = py + m + (((semN * (e + 7)) % 89) / 89) * (tam - 2);
            if (e === 0) {
                const titila = Math.sin(tSkin / 260 + semN + e * 2.4) * 0.5 + 0.5;
                g.fillStyle = `rgba(255, 255, 255, ${0.55 + titila * 0.45})`;
                desenharEstrela4Pontas(g, ex, ey, cell * 0.09);
                g.fill();
            } else if (e < 3) {
                const titila = Math.sin(tSkin / 260 + semN + e * 2.4) * 0.5 + 0.5;
                g.fillStyle = `rgba(255, 255, 255, ${0.35 + titila * 0.6})`;
                const tq = Math.max(1.5, cell * 0.06);
                g.fillRect(ex - tq / 2, ey - tq / 2, tq, tq);
            } else {
                g.fillStyle = 'rgba(200, 180, 255, 0.8)';
                const tq = Math.max(1, cell * 0.035);
                g.fillRect(ex - tq / 2, ey - tq / 2, tq, tq);
            }
        }
        g.strokeStyle = `rgba(200, 150, 255, ${0.30 + pulsoN * 0.25})`;
        g.lineWidth = Math.max(1, cell * 0.035);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Cromada') {
        /* CROMADA — REMODEL GRUPO 1 (28/12/2026): cromo espelhado.
           O maior contraste das 5 de metal: bordas quase pretas e uma
           faixa branca pura que muda de lugar por elo (o espelho
           "distorce" o reflexo). Um risco ondulado escuro corta a
           faixa — a distorção do espelho. Nada de escova ou rebites. */
        const fase = Math.sin(tSkin / 200 + i * 0.5) * 0.5 + 0.5;
        const posFaixa = 0.28 + ((i * 0.13) % 0.4);
        const grad = nexusGradiente('Cromada|' + cell + '|' + i + '|' + Math.round(fase * 10), () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#0e1013');
            gr.addColorStop(Math.max(0.02, posFaixa - 0.14), '#3a4048');
            gr.addColorStop(posFaixa, '#ffffff');
            gr.addColorStop(Math.min(0.98, posFaixa + 0.16), '#6b7280');
            gr.addColorStop(1, '#0e1013');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = grad;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* distorção: zigue-zague escuro cruzando a faixa branca. */
        const yD = py + cell * (0.3 + ((i * 37) % 40) / 100);
        g.strokeStyle = 'rgba(15, 18, 22, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.beginPath();
        g.moveTo(px + m, yD);
        g.lineTo(px + cell * 0.35, yD + cell * 0.1);
        g.lineTo(px + cell * 0.65, yD - cell * 0.08);
        g.lineTo(px + tam + m, yD + cell * 0.06);
        g.stroke();
        g.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Vitral') {
        /* Vitral de catedral: 4 painéis de vidro colorido
           unidos por linhas de chumbo, com brilho de luz
           atravessando o vidro. */
        const matizBase = (i * 47) % 360;
        g.fillStyle = 'rgba(15, 12, 24, 0.95)';
        g.fillRect(px + m, py + m, tam, tam);
        const cxV = px + cell / 2, cyV = py + cell / 2;
        const desloc = [0, 120, 240, 300];
        for (let k = 0; k < 4; k++) {
            const brilhoPainel = 50 + Math.sin(tSkin / 500 + i + k * 1.3) * 10;
            g.fillStyle = `hsl(${(matizBase + desloc[k]) % 360}, 80%, ${brilhoPainel}%)`;
            g.beginPath();
            if (k === 0) { g.moveTo(px + m, py + m); g.lineTo(px + tam + m, py + m); g.lineTo(cxV, cyV); }
            else if (k === 1) { g.moveTo(px + tam + m, py + m); g.lineTo(px + tam + m, py + tam + m); g.lineTo(cxV, cyV); }
            else if (k === 2) { g.moveTo(px + tam + m, py + tam + m); g.lineTo(px + m, py + tam + m); g.lineTo(cxV, cyV); }
            else { g.moveTo(px + m, py + tam + m); g.lineTo(px + m, py + m); g.lineTo(cxV, cyV); }
            g.closePath();
            g.fill();
        }
        const brilhoV = Math.sin(tSkin / 900 + i * 0.7) * 0.5 + 0.5;
        g.fillStyle = `rgba(255, 255, 255, ${0.06 + brilhoV * 0.16})`;
        g.beginPath();
        g.moveTo(px + m, py + m);
        g.lineTo(px + tam + m, py + m);
        g.lineTo(px + m, py + tam + m);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
        g.lineWidth = Math.max(1, cell * 0.08);
        g.strokeRect(px + m, py + m, tam, tam);
        g.beginPath();
        g.moveTo(cxV, py + m); g.lineTo(cxV, py + tam + m);
        g.moveTo(px + m, cyV); g.lineTo(px + tam + m, cyV);
        g.lineWidth = Math.max(1, cell * 0.06);
        g.stroke();

    } else if (skin === 'Lendario') {
        /* LENDÁRIO — REMODEL GRUPO 4 (28/12/2026): brilho lendário, não
           outro arco-íris. Antes eram quadrados de cor chapada girando
           com uma estrelinha — "arco-íris com estrela". O ArcoIris
           (Grupo 2) já é o espectro fluindo; a Lendario agora é outra
           coisa: veludo real índigo em gradiente em cache, moldura de
           ouro dupla, estrela dourada grande de 4 pontas com núcleo
           branco e halo, 2 estrelinhas, e um brilho de ouro que varre
           o corpo em diagonal (só alpha, congela em t=0). Um fio
           iridescente fino no topo é o único aceno ao arco-íris — e
           não passa pelo centro do elo, então o controle do Grupo 2
           (span de matiz < 120° nos centros) continua valendo. */
        const cxL = px + cell / 2, cyL = py + cell / 2;
        const veludo = nexusGradiente('Lendario|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#3a2070');
            gr.addColorStop(0.55, '#1c0d40');
            gr.addColorStop(1, '#0e0620');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = veludo;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de ouro varrendo em diagonal (posição por elo + tempo). */
        const xRefL = px + m + (((i * 0.22 + tSkin / 1600) % 1.4) - 0.2) * tam;
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.fillStyle = 'rgba(255, 230, 150, 0.28)';
        g.beginPath();
        g.moveTo(xRefL, py + tam + m);
        g.lineTo(xRefL + tam * 0.3, py + m);
        g.lineTo(xRefL + tam * 0.48, py + m);
        g.lineTo(xRefL + tam * 0.18, py + tam + m);
        g.closePath();
        g.fill();
        g.restore();
        /* fio iridescente fino no topo (o aceno ao arco-íris). */
        g.strokeStyle = `hsla(${(tSkin / 40 + i * 30) % 360}, 90%, 68%, 0.7)`;
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.moveTo(px + m + cell * 0.06, py + m + cell * 0.07);
        g.lineTo(px + tam + m - cell * 0.06, py + m + cell * 0.07);
        g.stroke();
        /* moldura de ouro dupla. */
        g.strokeStyle = 'rgba(255, 215, 90, 0.9)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(255, 215, 90, 0.45)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.strokeRect(px + m + cell * 0.05, py + m + cell * 0.05, tam - cell * 0.1, tam - cell * 0.1);
        /* estrela dourada grande + halo + núcleo branco. */
        const brilhoL = Math.sin(tSkin / 400 + i * 0.5) * 0.5 + 0.5;
        g.fillStyle = `rgba(255, 215, 90, ${0.14 + brilhoL * 0.12})`;
        g.beginPath();
        g.arc(cxL, cyL, cell * 0.26, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffe9a0';
        desenharEstrela4Pontas(g, cxL, cyL, cell * 0.20);
        g.fill();
        g.fillStyle = '#fffbe8';
        desenharEstrela4Pontas(g, cxL, cyL, cell * 0.09);
        g.fill();
        /* 2 estrelinhas douradas nos cantos (semente por elo). */
        const semL = (i * 31 + 7) % 100;
        for (let s = 0; s < 2; s++) {
            const sx = px + cell * (0.16 + s * 0.68 + ((semL * (s + 5)) % 13) / 100);
            const sy = py + cell * (s === 0 ? 0.18 : 0.82);
            g.fillStyle = 'rgba(255, 220, 120, 0.85)';
            desenharEstrela4Pontas(g, sx, sy, cell * 0.05);
            g.fill();
        }

    } else if (skin === 'Holografica') {
        /* HOLOGRÁFICA — REMODEL GRUPO 4 (28/12/2026): holo de verdade.
           Antes era um quadrado pastel que mudava de cor. Agora é
           uma lâmina perolada semitransparente (o tabuleiro aparece
           por baixo), com faixa iridescente em diagonal que desliza
           pelo corpo, scanlines, linha de varredura que desce com
           EFEITOS ligado (congela em t=0), pixels glitch ciano/
           magenta e brilho especular na borda. Tudo em gradiente em
           cache de chave estática — 0 gradientes novos após o
           aquecimento (a chave antiga levava a fase no tempo). */
        const perola = nexusGradiente('Holografica|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
            gr.addColorStop(0.5, 'rgba(190, 220, 255, 0.88)');
            gr.addColorStop(1, 'rgba(255, 200, 240, 0.88)');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = perola;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* faixa iridescente em diagonal (desliza com EFEITOS ligado). */
        const faixa = nexusGradiente('HolograficaFaixa|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, 0);
            gr.addColorStop(0, '#ff5ce1');
            gr.addColorStop(0.35, '#5ce1ff');
            gr.addColorStop(0.65, '#a4ff5c');
            gr.addColorStop(1, '#ffd75a');
            return gr;
        });
        const deslH = (((i * 0.31 + tSkin / 2400) % 1.3) - 0.15) * tam;
        g.save();
        g.beginPath(); g.rect(px + m, py + m, tam, tam); g.clip();
        g.translate(px, py);
        g.globalAlpha = 0.8;
        g.fillStyle = faixa;
        g.beginPath();
        g.moveTo(m + deslH, m + tam);
        g.lineTo(m + deslH + tam * 0.34, m);
        g.lineTo(m + deslH + tam * 0.72, m);
        g.lineTo(m + deslH + tam * 0.38, m + tam);
        g.closePath();
        g.fill();
        g.restore();
        /* scanlines escuras + linha de varredura brilhante que desce. */
        g.fillStyle = 'rgba(40, 60, 120, 0.22)';
        for (let l = 0; l < 4; l++) {
            g.fillRect(px + m, py + cell * (0.22 + l * 0.2), tam, Math.max(1, cell * 0.03));
        }
        const yVar = py + m + (((tSkin / 900 + i * 0.13) % 1)) * tam;
        g.fillStyle = 'rgba(255, 255, 255, 0.5)';
        g.fillRect(px + m, yVar, tam, Math.max(1, cell * 0.035));
        /* pixels glitch ciano/magenta (semente por elo). */
        const semH = (i * 53 + 11) % 100;
        const glitch = [['#ff2fb3', 0.2, 0.24], ['#2fd8ff', 0.72, 0.66]];
        for (let gl = 0; gl < 2; gl++) {
            const gx = px + cell * (glitch[gl][1] + ((semH * (gl + 3)) % 9) / 100);
            const gy = py + cell * glitch[gl][2];
            g.fillStyle = glitch[gl][0];
            g.globalAlpha = 0.85;
            const tq = Math.max(1.5, cell * 0.10);
            g.fillRect(gx, gy, tq, tq);
            g.globalAlpha = 1;
        }
        /* brilho especular no topo + sombra embaixo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.6)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.06));
        g.fillStyle = 'rgba(60, 40, 120, 0.18)';
        g.fillRect(px + m, py + tam + m - Math.max(1, cell * 0.06), tam, Math.max(1, cell * 0.06));

    } else if (skin === 'Brasil') {
        /* BRASIL — REMODEL GRUPO 4 (28/12/2026): a bandeira fluindo.
           Antes o losango + círculo se repetiam iguais em todo elo.
           Agora o verde tem textura de folha, o losango virou uma
           fita amarela CONTÍNUA — os vértices esquerdo/direito tocam
           as bordas do elo, então a fita emenda de um elo ao outro —
           e o círculo azul com a faixa estilizada e uma estrelinha só
           aparece a cada 3 elos (o ritmo da bandeira ao longo do
           corpo). */
        const cxB = px + cell / 2, cyB = py + cell / 2;
        const verde = nexusGradiente('Brasil|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#00b84a');
            gr.addColorStop(0.55, '#009c3b');
            gr.addColorStop(1, '#007a2e');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = verde;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* textura de folha: 2 nervuras diagonais escuras + brilho no topo. */
        g.strokeStyle = 'rgba(0, 60, 20, 0.3)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.moveTo(px + m, py + tam + m); g.lineTo(px + tam + m, py + m);
        g.moveTo(px + m + cell * 0.3, py + tam + m); g.lineTo(px + tam + m, py + m + cell * 0.3);
        g.stroke();
        g.fillStyle = 'rgba(255, 255, 255, 0.12)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.1));
        /* fita amarela contínua: losango de borda a borda do elo. */
        g.fillStyle = '#ffdf00';
        g.beginPath();
        g.moveTo(px, cyB);
        g.lineTo(cxB, cyB - cell * 0.34);
        g.lineTo(px + cell, cyB);
        g.lineTo(cxB, cyB + cell * 0.34);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(180, 140, 0, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.02);
        g.stroke();
        /* círculo azul com faixa estilizada a cada 3 elos. */
        if (i % 3 === 0) {
            g.fillStyle = '#002776';
            g.beginPath();
            g.arc(cxB, cyB, cell * 0.13, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            g.lineWidth = Math.max(1, cell * 0.025);
            g.beginPath();
            g.moveTo(cxB - cell * 0.11, cyB + cell * 0.02);
            g.quadraticCurveTo(cxB, cyB + cell * 0.07, cxB + cell * 0.11, cyB - cell * 0.03);
            g.stroke();
            g.fillStyle = '#ffffff';
            g.fillRect(cxB - cell * 0.02, cyB - cell * 0.07, Math.max(1, cell * 0.04), Math.max(1, cell * 0.04));
        }

    } else if (skin === 'BuracoNegro') {
        /* BURACO NEGRO — REMODEL GRUPO 4 (28/12/2026): um só buraco
           negro ao longo do corpo, não um colar de argolinhas. Antes
           cada elo era um buraco isolado. Agora a escuridão é
           CONTÍNUA — uma faixa quase preta preenche a célula inteira
           e emenda os elos — e o disco de acreção FLUI ao longo do
           corpo: a metade de trás passa por trás do núcleo, a da
           frente por cima dele, e o ponto mais brilhante do disco
           avança com i. Faíscas orbitam no plano do disco, filetes
           de luz são sugados para o núcleo e um brilho de lente marca
           o centro (é ele que o validador do protocolo enxerga). Sem
           blur por segmento: os halos são círculos translúcidos. */
        const cxB = px + cell / 2, cyB = py + cell / 2;
        /* escuridão conectada: a célula inteira, sem vão de tabuleiro. */
        g.fillStyle = '#050208';
        g.fillRect(px, py, cell, cell);
        const disco = nexusGradiente('BuracoNegroDisco|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, 0);
            gr.addColorStop(0, 'rgba(255, 122, 31, 0)');
            gr.addColorStop(0.35, '#ff7a1f');
            gr.addColorStop(0.55, '#ffe6aa');
            gr.addColorStop(0.75, '#ff7a1f');
            gr.addColorStop(1, 'rgba(255, 122, 31, 0)');
            return gr;
        });
        /* metade de trás do disco (por trás do núcleo). */
        g.save(); g.translate(px, py);
        g.strokeStyle = disco;
        g.lineWidth = Math.max(1, cell * 0.10);
        g.beginPath();
        g.ellipse(cell / 2, cell / 2, cell * 0.46, cell * 0.15, 0, Math.PI, Math.PI * 2);
        g.stroke();
        g.restore();
        /* núcleo + anel de fótons. */
        g.fillStyle = '#000000';
        g.beginPath();
        g.arc(cxB, cyB, cell * 0.19, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255, 232, 170, 0.95)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.beginPath();
        g.arc(cxB, cyB, cell * 0.215, 0, Math.PI * 2);
        g.stroke();
        /* brilho de lente no centro (a luz dobrada ao redor). */
        g.fillStyle = 'rgba(255, 233, 176, 0.95)';
        g.beginPath();
        g.arc(cxB, cyB, Math.max(1, cell * 0.035), 0, Math.PI * 2);
        g.fill();
        /* metade da frente do disco (por cima do núcleo). */
        g.save(); g.translate(px, py);
        g.strokeStyle = disco;
        g.lineWidth = Math.max(1, cell * 0.10);
        g.beginPath();
        g.ellipse(cell / 2, cell / 2, cell * 0.46, cell * 0.15, 0, 0, Math.PI);
        g.stroke();
        g.restore();
        /* ponto mais brilhante do disco, avançando com i (o fluxo). */
        const angDisco = Math.PI * (0.15 + (i * 0.13) % 0.7) + tSkin / 4000;
        const bxD = cxB + Math.cos(angDisco) * cell * 0.46;
        const byD = cyB + Math.sin(angDisco) * cell * 0.15;
        g.fillStyle = 'rgba(255, 240, 200, 0.9)';
        g.beginPath();
        g.arc(bxD, byD, Math.max(1.5, cell * 0.05), 0, Math.PI * 2);
        g.fill();
        /* luz sendo sugada: 2 filetes curvando para o núcleo. */
        g.strokeStyle = 'rgba(255, 200, 120, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.02);
        g.beginPath();
        g.moveTo(px + cell * 0.08, py + cell * 0.12);
        g.quadraticCurveTo(cxB - cell * 0.2, cyB - cell * 0.1, cxB - cell * 0.05, cyB - cell * 0.05);
        g.moveTo(px + cell * 0.92, py + cell * 0.88);
        g.quadraticCurveTo(cxB + cell * 0.2, cyB + cell * 0.1, cxB + cell * 0.05, cyB + cell * 0.05);
        g.stroke();
        /* faíscas orbitando no plano do disco (halo em círculo, sem blur). */
        const rot = tSkin / 220 + i * 0.6;
        for (let a = 0; a < 2; a++) {
            const ang = rot + a * Math.PI;
            const ax = cxB + Math.cos(ang) * cell * 0.42;
            const ay = cyB + Math.sin(ang) * cell * 0.14;
            const corF = a % 2 === 0 ? '#ffb347' : '#5cc8ff';
            g.fillStyle = corF;
            g.globalAlpha = 0.3;
            g.beginPath();
            g.arc(ax, ay, Math.max(2, cell * 0.075), 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = 1;
            const tamP = Math.max(1.5, cell * 0.07);
            g.fillRect(ax - tamP / 2, ay - tamP / 2, tamP, tamP);
        }

    } else if (skin === 'Tribal') {
        /* TRIBAL — REMODEL GRUPO 4 (28/12/2026): o tribal fluindo e
           variando. Antes o zigue-zague repetia igual em todo elo.
           Agora o zigue-zague tem fase que avança com i (a linha
           corre pelo corpo) com segunda linha paralela mais fina, o
           motivo central muda em ciclo de 3 por elo (zigue-zague,
           chevron duplo, gancho em espiral) e a chama central é maior,
           em gota com núcleo amarelo e halo (círculo translúcido,
           sem blur). Brasinhas nos vértices com EFEITOS ligado. */
        const cxT = px + cell / 2, cyT = py + cell / 2;
        g.fillStyle = '#120b08';
        g.fillRect(px + m, py + m, tam, tam);
        /* zigue-zague com fase que avança com i + linha paralela fina. */
        const faseT = i * 0.4;
        g.strokeStyle = '#ff7a00';
        g.lineWidth = Math.max(1, cell * 0.11);
        g.beginPath();
        for (let p = 0; p <= 4; p++) {
            const zx = px + m + (p / 4) * tam;
            const zy = py + m + ((p % 2 === 0 ? 0.16 : 0.84) + Math.sin(faseT + p) * 0.06) * tam;
            if (p === 0) g.moveTo(zx, zy); else g.lineTo(zx, zy);
        }
        g.stroke();
        g.strokeStyle = 'rgba(255, 150, 60, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.beginPath();
        for (let p = 0; p <= 4; p++) {
            const zx = px + m + (p / 4) * tam;
            const zy = py + m + ((p % 2 === 0 ? 0.28 : 0.72) + Math.sin(faseT + p) * 0.05) * tam;
            if (p === 0) g.moveTo(zx, zy); else g.lineTo(zx, zy);
        }
        g.stroke();
        /* motivo central em ciclo de 3 por elo. */
        g.strokeStyle = '#ffd166';
        g.lineWidth = Math.max(1, cell * 0.05);
        const ciclo = i % 3;
        if (ciclo === 0) {
            g.beginPath();
            g.moveTo(cxT - cell * 0.16, cyT - cell * 0.10);
            g.lineTo(cxT - cell * 0.04, cyT + cell * 0.10);
            g.lineTo(cxT + cell * 0.08, cyT - cell * 0.10);
            g.lineTo(cxT + cell * 0.16, cyT + cell * 0.10);
            g.stroke();
        } else if (ciclo === 1) {
            g.beginPath();
            g.moveTo(cxT - cell * 0.14, cyT - cell * 0.12);
            g.lineTo(cxT, cyT + cell * 0.02);
            g.lineTo(cxT + cell * 0.14, cyT - cell * 0.12);
            g.moveTo(cxT - cell * 0.14, cyT + cell * 0.02);
            g.lineTo(cxT, cyT + cell * 0.14);
            g.lineTo(cxT + cell * 0.14, cyT + cell * 0.02);
            g.stroke();
        } else {
            g.beginPath();
            g.arc(cxT, cyT, cell * 0.11, Math.PI * 0.3, Math.PI * 1.9);
            g.lineTo(cxT + cell * 0.05, cyT + cell * 0.05);
            g.stroke();
        }
        /* chama central em gota com núcleo amarelo + halo. */
        const altCh = cell * 0.36 + Math.sin(tSkin / 300 + i * 0.9) * cell * 0.04;
        g.fillStyle = 'rgba(255, 122, 0, 0.28)';
        g.beginPath();
        g.arc(cxT, cyT, cell * 0.22, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ff5a00';
        g.beginPath();
        g.moveTo(cxT, cyT - altCh);
        g.quadraticCurveTo(cxT + cell * 0.11, cyT + cell * 0.02, cxT, cyT + cell * 0.11);
        g.quadraticCurveTo(cxT - cell * 0.11, cyT + cell * 0.02, cxT, cyT - altCh);
        g.fill();
        g.fillStyle = '#ffd166';
        g.beginPath();
        g.moveTo(cxT, cyT - altCh * 0.45);
        g.quadraticCurveTo(cxT + cell * 0.05, cyT + cell * 0.03, cxT, cyT + cell * 0.07);
        g.quadraticCurveTo(cxT - cell * 0.05, cyT + cell * 0.03, cxT, cyT - altCh * 0.45);
        g.fill();
        /* brasinhas nos vértices (brilham com EFEITOS ligado). */
        const brasa = Math.sin(tSkin / 260 + i * 1.2) * 0.5 + 0.5;
        g.fillStyle = `rgba(255, 190, 80, ${0.35 + brasa * 0.5})`;
        const tqB = Math.max(1.5, cell * 0.07);
        g.fillRect(px + m + cell * 0.04, py + m + cell * 0.04, tqB, tqB);
        g.fillRect(px + tam + m - cell * 0.04 - tqB, py + tam + m - cell * 0.04 - tqB, tqB, tqB);

    } else if (skin === 'Cometa') {
        const cx = px + cell / 2, cy = py + cell / 2;
        const gradCauda = nexusGradiente('CometaCauda|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, 'rgba(120, 200, 255, 0)');
            gr.addColorStop(1, 'rgba(160, 220, 255, 0.55)');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = gradCauda;
        g.fillRect(m, m, tam, tam);
        g.restore();
        const gradNucleo = nexusGradiente('CometaNucleo|' + cell, () => {
            const gr = g.createRadialGradient(cell / 2, cell / 2, cell * 0.04, cell / 2, cell / 2, cell * 0.45);
            gr.addColorStop(0, '#ffffff');
            gr.addColorStop(0.4, '#9fd8ff');
            gr.addColorStop(1, 'rgba(40, 120, 220, 0.15)');
            return gr;
        });
        g.shadowBlur = (i === 0 ? cell * 0.55 : 0);
        g.shadowColor = '#8ecbff';
        g.save(); g.translate(px, py);
        g.fillStyle = gradNucleo;
        g.beginPath();
        g.arc(cell / 2, cell / 2, cell * 0.4, 0, Math.PI * 2);
        g.fill();
        g.restore();
        const angC = (tSkin / 300 + i) % (Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.8)';
        g.fillRect(cx + Math.cos(angC) * cell * 0.3 - cell * 0.04, cy + Math.sin(angC) * cell * 0.3 - cell * 0.04, cell * 0.08, cell * 0.08);

    } else if (skin === 'Pixel') {
        /* PIXEL — REMODEL GRUPO 4 (28/12/2026): sprite 8-bit de verdade.
           Antes o padrão claro/escuro sumia no verde (e a base era a
           `color` global, sorteada por sessão). Agora é um sprite 4×4
           de gema pixelada em 4 quadros (fundo verde-escuro,
           verde-médio, lima, branco — o branco forma o losango da
           gema), com borda preta grossa de sprite. Paleta própria
           fixa (#2fae5f) — não herda mais a `color`. */
        g.fillStyle = '#0b0b0b';
        g.fillRect(px + m, py + m, tam, tam);
        const quadro = [
            '0110',
            '1111',
            '1111',
            '0110'
        ];
        const cores = ['#14532a', '#2fae5f', '#a4f06a', '#ffffff'];
        const passo = tam / 4;
        for (let linha = 0; linha < 4; linha++) {
            for (let col = 0; col < 4; col++) {
                let cor = cores[0];
                if (quadro[linha][col] === '1') {
                    const brilha = (linha + col) % 2 === 0;
                    cor = brilha ? cores[2] : cores[1];
                    if (linha === 1 && col === 1) cor = cores[3];
                    if (linha === 1 && col === 2) cor = cores[3];
                }
                g.fillStyle = cor;
                g.fillRect(px + m + col * passo, py + m + linha * passo, passo, passo);
            }
        }
        /* olho de pixel branco no quadro (o losango da gema). */
        g.fillStyle = '#ffffff';
        g.fillRect(px + m + passo * 1.25, py + m + passo * 1.25, passo * 0.5, passo * 0.5);

    } else if (skin === 'Coracao') {
        /* CORAÇÃO — REMODEL GRUPO 4 (28/12/2026): coração com volume.
           Antes era um coração pixelado branco, idêntico e chapado em
           todo elo. Agora o fundo é cetim rosa em gradiente em cache,
           e o coração é desenhado com curvas (não pixelado), com
           gradiente próprio, brilho especular e contorno — tamanho em
           ciclo de 3 por elo + batimento sutil com EFEITOS ligado
           (congela em t=0). Coraçãozinho branco só nos elos ímpares. */
        const cxC = px + cell / 2, cyC = py + cell / 2;
        const cetim = nexusGradiente('Coracao|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, cell, cell);
            gr.addColorStop(0, '#ff8fb0');
            gr.addColorStop(0.55, '#ff5c8a');
            gr.addColorStop(1, '#d6336c');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = cetim;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* brilho de cetim no topo. */
        g.fillStyle = 'rgba(255, 255, 255, 0.18)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.12));
        /* coração com curvas: tamanho em ciclo de 3 + batimento. */
        const bate = 1 + Math.sin(tSkin / 320 + i * 0.8) * 0.05;
        const rC = cell * (0.28 + (i % 3) * 0.02) * bate;
        const gradCor = nexusGradiente('CoracaoCor|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#ff9db4');
            gr.addColorStop(0.5, '#ff4d7e');
            gr.addColorStop(1, '#c2185b');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = gradCor;
        g.beginPath();
        g.moveTo(cell / 2, cell * 0.78);
        g.bezierCurveTo(cell * 0.18, cell * 0.48, cell * 0.22, cell * 0.18, cell * 0.5, cell * 0.36);
        g.bezierCurveTo(cell * 0.78, cell * 0.18, cell * 0.82, cell * 0.48, cell / 2, cell * 0.78);
        g.closePath();
        g.fill();
        g.restore();
        /* brilho especular no lobo esquerdo + contorno (branco opaco:
           na mini do card o brilho translúcido virava sub-pixel). */
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(cxC - cell * 0.11, cyC - cell * 0.10, cell * 0.055, cell * 0.09, -0.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(140, 10, 60, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.beginPath();
        g.moveTo(cxC, cyC + cell * 0.28);
        g.bezierCurveTo(cxC - cell * 0.32, cyC - cell * 0.02, cxC - cell * 0.28, cyC - cell * 0.32, cxC, cyC - cell * 0.14);
        g.bezierCurveTo(cxC + cell * 0.28, cyC - cell * 0.32, cxC + cell * 0.32, cyC - cell * 0.02, cxC, cyC + cell * 0.28);
        g.stroke();
        /* coraçãozinho branco nos elos ímpares. */
        if (i % 2 === 1) {
            g.fillStyle = '#ffffff';
            const hx = px + cell * 0.78, hy = py + cell * 0.78, hr = cell * 0.06;
            g.beginPath();
            g.moveTo(hx, hy + hr);
            g.bezierCurveTo(hx - hr, hy, hx - hr * 0.7, hy - hr, hx, hy - hr * 0.4);
            g.bezierCurveTo(hx + hr * 0.7, hy - hr, hx + hr, hy, hx, hy + hr);
            g.closePath();
            g.fill();
        }

    } else if (skin === 'Abobora') {
        /* Abóbora Maldita: rosto entalhado com fogo roxo
           dentro, gomos de abóbora, caule torto e aura
           maldita pulsando. */
        const maldita = Math.sin(tSkin / 350 + i * 0.6) * 0.5 + 0.5;
        const casca = nexusGradiente('Abobora|' + cell + '|' + i + '|' + Math.round(maldita * 10), () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, `rgb(${255 - (maldita * 30 | 0)}, ${117 + (maldita * 20 | 0)}, 24)`);
            gr.addColorStop(1, '#b34a00');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = casca;
        g.fillRect(m, m, tam, tam);
        g.restore();
        g.fillStyle = 'rgba(160, 60, 0, 0.45)';
        g.fillRect(px + cell * 0.3 + m, py + m, Math.max(1, cell * 0.06), tam);
        g.fillRect(px + cell * 0.64 + m, py + m, Math.max(1, cell * 0.06), tam);
        g.fillStyle = '#2c7a1e';
        g.fillRect(px + cell * 0.42, py + cell * 0.04, cell * 0.14, cell * 0.16);
        g.shadowBlur = (i === 0 ? cell * (0.2 + maldita * 0.45) : 0);
        g.shadowColor = '#a040ff';
        g.fillStyle = `rgb(${120 + (maldita * 40 | 0)}, 30, ${180 + (maldita * 60 | 0)})`;
        g.beginPath();
        g.moveTo(px + cell * 0.22, py + cell * 0.4);
        g.lineTo(px + cell * 0.4, py + cell * 0.4);
        g.lineTo(px + cell * 0.31, py + cell * 0.26);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(px + cell * 0.6, py + cell * 0.4);
        g.lineTo(px + cell * 0.78, py + cell * 0.4);
        g.lineTo(px + cell * 0.69, py + cell * 0.26);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(px + cell * 0.24, py + cell * 0.58);
        g.lineTo(px + cell * 0.34, py + cell * 0.74);
        g.lineTo(px + cell * 0.44, py + cell * 0.58);
        g.lineTo(px + cell * 0.54, py + cell * 0.74);
        g.lineTo(px + cell * 0.64, py + cell * 0.58);
        g.lineTo(px + cell * 0.76, py + cell * 0.74);
        g.lineTo(px + cell * 0.76, py + cell * 0.6);
        g.lineTo(px + cell * 0.24, py + cell * 0.6);
        g.closePath();
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(90, 30, 0, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Natalina') {
        /* NATALINA — REMODEL GRUPO 4 (28/12/2026): Natal que se lê de
           longe. Antes era quadrado verde escuro com pontinhos — as
           luzes eram pequenas demais e a neve sumia. Agora o verde
           pinheiro tem textura de agulhas, a guirlanda verde com
           frutinhas corre ao longo do corpo (a curva varia com i), o
           pisca-pisca é GRANDE (2 bulbos por elo com halo em círculo
           translúcido, 4 cores, alternando com EFEITOS ligado), 3
           flocos em asterisco + 2 caindo (maiores), e a estrela a cada
           6 elos é maior e com halo. Sem blur por segmento. */
        const noiteN = nexusGradiente('Natalina|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#0f7d3c');
            gr.addColorStop(0.55, '#0c6e34');
            gr.addColorStop(1, '#07501f');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = noiteN;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* textura de agulhas de pinheiro. */
        g.strokeStyle = 'rgba(0, 40, 15, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.025);
        for (let a = 0; a < 3; a++) {
            const ya = py + cell * (0.25 + a * 0.25);
            g.beginPath();
            g.moveTo(px + m, ya);
            g.lineTo(px + tam + m, ya - cell * 0.05);
            g.stroke();
        }
        /* guirlanda verde com frutinhas (curva varia com i). */
        const faseG = i * 0.7;
        g.strokeStyle = '#1d8a3d';
        g.lineWidth = Math.max(1, cell * 0.09);
        g.beginPath();
        for (let p = 0; p <= 4; p++) {
            const gx = px + m + (p / 4) * tam;
            const gy = py + cell * (0.5 + Math.sin(faseG + p * 1.2) * 0.18);
            if (p === 0) g.moveTo(gx, gy); else g.lineTo(gx, gy);
        }
        g.stroke();
        g.fillStyle = '#ff3b3b';
        for (let f = 0; f < 3; f++) {
            const fx = px + cell * (0.22 + f * 0.28);
            const fy = py + cell * (0.5 + Math.sin(faseG + (f * 2 + 1) * 1.2) * 0.18);
            g.beginPath();
            g.arc(fx, fy, Math.max(1.5, cell * 0.045), 0, Math.PI * 2);
            g.fill();
        }
        /* pisca-pisca GRANDE: 2 bulbos por elo com halo, 4 cores. */
        const coresLuz = ['#ff3b3b', '#ffe14d', '#4da6ff', '#5aff7a'];
        const acesaN = (Math.floor(tSkin / 350) + i) % 2;
        for (let l = 0; l < 2; l++) {
            const corL = coresLuz[(i + l * 2) % 4];
            const ligada = acesaN === l;
            const bx = px + cell * (0.22 + l * 0.4);
            const by = py + cell * (l % 2 ? 0.3 : 0.62);
            if (ligada) {
                g.fillStyle = corL;
                g.globalAlpha = 0.25;
                g.beginPath();
                g.arc(bx, by, Math.max(2, cell * 0.13), 0, Math.PI * 2);
                g.fill();
                g.globalAlpha = 1;
            }
            g.fillStyle = ligada ? corL : 'rgba(255, 255, 255, 0.18)';
            const bq = Math.max(2, cell * 0.16);
            g.fillRect(bx - bq / 2, by - bq / 2, bq, bq);
        }
        /* estrela maior com halo a cada 6 elos. */
        if (i % 6 === 0) {
            const brilhoN = Math.sin(tSkin / 250) * 0.5 + 0.5;
            const cxN = px + cell * 0.5, cyN = py + cell * 0.42, rN = cell * 0.2;
            g.fillStyle = `rgba(255, 215, 90, ${0.2 + brilhoN * 0.2})`;
            g.beginPath();
            g.arc(cxN, cyN, rN * 1.6, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = brilhoN > 0.5 ? '#ffe89a' : '#e8b23a';
            g.beginPath();
            for (let pN = 0; pN < 10; pN++) {
                const angN = -Math.PI / 2 + pN * Math.PI / 5;
                const raioN = pN % 2 === 0 ? rN : rN * 0.45;
                const xN = cxN + Math.cos(angN) * raioN;
                const yN = cyN + Math.sin(angN) * raioN;
                if (pN === 0) g.moveTo(xN, yN);
                else g.lineTo(xN, yN);
            }
            g.closePath();
            g.fill();
        }
        /* neve: 3 flocos em asterisco + 2 caindo (maiores). */
        const semN = (i * 13 + 7) % 100;
        for (let f = 0; f < 3; f++) {
            const fx = px + cell * (0.16 + ((semN * (f + 3)) % 60) / 100);
            const fy = py + cell * (0.18 + ((semN * (f + 5)) % 50) / 100);
            g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            g.lineWidth = Math.max(1, cell * 0.02);
            for (let k = 0; k < 3; k++) {
                const angF = k * Math.PI / 3;
                g.beginPath();
                g.moveTo(fx - Math.cos(angF) * cell * 0.05, fy - Math.sin(angF) * cell * 0.05);
                g.lineTo(fx + Math.cos(angF) * cell * 0.05, fy + Math.sin(angF) * cell * 0.05);
                g.stroke();
            }
        }
        for (let f = 0; f < 2; f++) {
            const faseN = (tSkin / 1100 + i * 0.4 + f * 0.5) % 1;
            const nx = px + cell * (0.2 + ((i * 13 + f * 37) % 60) / 100);
            const ny = py + cell * (0.1 + faseN * 0.85);
            g.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - faseN * 0.4)})`;
            g.beginPath();
            g.arc(nx, ny, Math.max(1.5, cell * 0.06 * (1 - faseN * 0.3)), 0, Math.PI * 2);
            g.fill();
        }
        g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Solida') {
        /* SÓLIDA — REMODEL GRUPO 1 (28/12/2026): "esmeralda viva".
           Paleta fixa (não herda mais a `color` da sessão): escamas
           esmeralda com brilho de folha molhada — gradiente vertical
           em cache + fileiras de escamas sobrepostas + brilho no topo.
           O brilho varre devagar com EFEITOS ligado (só alpha, sem
           gradiente novo); desligado, congela no quadro de t=0. */
        const esm = nexusGradiente('Solida|' + cell, () => {
            const gr = g.createLinearGradient(0, 0, 0, cell);
            gr.addColorStop(0, '#17c96b');
            gr.addColorStop(0.5, '#00a854');
            gr.addColorStop(1, '#00683a');
            return gr;
        });
        g.save(); g.translate(px, py);
        g.fillStyle = esm;
        g.fillRect(m, m, tam, tam);
        g.restore();
        /* escamas: 2 fileiras de arcos sobrepostos, deslocadas em
           zigue-zague por elo (i par/ímpar) — a textura continua
           de um elo ao outro sem repetir igual. */
        g.strokeStyle = 'rgba(0, 55, 25, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.04);
        for (let f = 0; f < 2; f++) {
            const yE = py + cell * (0.32 + f * 0.34);
            const desl = (i % 2 === 0) ? 0 : cell * 0.16;
            for (let c = 0; c < 3; c++) {
                const xE = px + cell * 0.2 + c * cell * 0.3 + desl - cell * 0.08;
                g.beginPath();
                g.arc(xE, yE, cell * 0.19, 0, Math.PI);
                g.stroke();
            }
        }
        g.fillStyle = 'rgba(255, 255, 255, 0.20)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.13));
        g.fillStyle = 'rgba(0, 0, 0, 0.18)';
        g.fillRect(px + m, py + tam + m - Math.max(1, cell * 0.13), tam, Math.max(1, cell * 0.13));
        const brilhoS = Math.sin(tSkin / 900 + i * 0.4) * 0.5 + 0.5;
        g.fillStyle = `rgba(255, 255, 255, ${0.05 + brilhoS * 0.08})`;
        g.beginPath();
        g.moveTo(px + m, py + tam + m);
        g.lineTo(px + m + tam * 0.4, py + m);
        g.lineTo(px + m + tam * 0.62, py + m);
        g.lineTo(px + m + tam * 0.22, py + tam + m);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(0, 60, 30, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else {
        /* Fallback genérico (nenhuma skin do jogo cai aqui hoje —
           todas têm ramo próprio; a Sólida ganhou o dela acima):
           quadrado na `color` com brilho discreto no topo. */
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = 'rgba(255, 255, 255, 0.07)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.14));
        g.strokeStyle = 'rgba(0, 0, 0, 0.25)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);
    }
}

/* Efeitos NEXUS recuperados da versão de referência, com limite de custo por quadro. */
const nexusMotionEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const explosoesNexus = [];
let pulsoComidaNexus = 0;
let nexusParticleLastFrame = 0;
let nexusParticulas = Array.from({ length: 18 }, () => ({
    x: Math.random(), y: Math.random(), size: 0.7 + Math.random() * 1.2,
    speed: 0.000025 + Math.random() * 0.00005, phase: Math.random() * Math.PI * 2
}));

/* DRAGÃO ORIENTAL — aura de energia dourada (radial em cache,
   'lighter') nos 3 primeiros segmentos, no lugar da aura ciano
   genérica. Só com EFEITOS ligado; com o botão desligado some
   (regra da onda 0). */
function desenharAuraDragao(px, py, cell, i, agora) {
    if (!nexusEfeitosLigados() || i > 2) return;
    const raio = cell * (i === 0 ? 1.3 : 0.95) * (1 + Math.sin(agora / 210 + i) * 0.08);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = i === 0 ? 0.5 : 0.22;
    const gradiente = nexusGradiente('AuraDragao|' + cell + '|' + i + '|' + Math.round(Math.sin(agora / 210 + i) * 10), () => {
        const gr = ctx.createRadialGradient(cell / 2, cell / 2, cell * 0.08, cell / 2, cell / 2, raio);
        gr.addColorStop(0, 'rgba(255, 110, 30, .5)');
        gr.addColorStop(0.55, 'rgba(255, 60, 10, .22)');
        gr.addColorStop(1, 'rgba(255, 60, 10, 0)');
        return gr;
    });
    ctx.translate(px, py);
    ctx.fillStyle = gradiente;
    ctx.beginPath(); ctx.arc(cell / 2, cell / 2, raio, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}
function desenharAuraNexus(px, py, cell, i, agora) {
    if (!nexusMotionEnabled || i > 3) return;
    const raio = cell * (i === 0 ? 1.25 : 0.92) * (1 + Math.sin(agora / 210 + i) * 0.08);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = i === 0 ? 0.5 : 0.22;
    /* ONDA 1 — aura cacheada como os gradientes das skins (a função
       já faz save/restore; o translate entra dentro dele). */
    const gradiente = nexusGradiente('AuraNexus|' + cell + '|' + i + '|' + Math.round(Math.sin(agora / 210 + i) * 10), () => {
        const gr = ctx.createRadialGradient(cell / 2, cell / 2, cell * 0.08, cell / 2, cell / 2, raio);
        gr.addColorStop(0, 'rgba(56,234,255,.48)');
        gr.addColorStop(0.55, 'rgba(56,234,255,.2)');
        gr.addColorStop(1, 'rgba(56,234,255,0)');
        return gr;
    });
    ctx.translate(px, py);
    ctx.fillStyle = gradiente;
    ctx.beginPath(); ctx.arc(cell / 2, cell / 2, raio, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

function desenharCampoEletricoNexus(px, py, cell, i, agora) {
    if (!nexusMotionEnabled || i > 2) return;
    const cx = px + cell / 2, cy = py + cell / 2, fase = agora / 125 + i * 1.7;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.58;
    ctx.lineCap = 'round';
    for (let arco = 0; arco < 2; arco++) {
        const ang = fase + arco * Math.PI, r = cell * 0.72;
        const x1 = cx + Math.cos(ang) * r * 0.65, y1 = cy + Math.sin(ang) * r * 0.65;
        const x2 = cx + Math.cos(ang + 1.05) * r, y2 = cy + Math.sin(ang + 1.05) * r;
        ctx.strokeStyle = arco ? '#bc75ff' : '#38eaff';
        ctx.lineWidth = Math.max(1, cell * 0.045);
        ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 5;
        ctx.beginPath(); ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) / 2 + Math.sin(fase * 2 + arco) * cell * 0.12, (y1 + y2) / 2);
        ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.restore();
}

function ativarPulsoComidaNexus() {
    if (nexusEfeitosLigados()) pulsoComidaNexus = performance.now();
}

function criarExplosaoNexus() {
    if (!nexusMotionEnabled || !nexusEfeitosAtivos || !s.length) return;
    explosoesNexus.push({
        x: s[0].x, y: s[0].y, tempo: performance.now(),
        particulas: Array.from({ length: 12 }, () => ({
            angulo: Math.random() * Math.PI * 2,
            velocidade: 0.6 + Math.random() * 1.4,
            tamanho: 1.5 + Math.random() * 1.5,
            cor: Math.random() < 0.5 ? '#38eaff' : '#bc75ff'
        }))
    });
    if (explosoesNexus.length > 3) explosoesNexus.shift();
}

function criarOndasNexus() {
    const atual = explosoesNexus[explosoesNexus.length - 1];
    if (atual) atual.ondas = [{ tempo: performance.now(), cor: '#38eaff' }, { tempo: performance.now() + 65, cor: '#bc75ff' }];
}

function desenharPulsoComidaNexus(px, py, cell, agora) {
    if (!pulsoComidaNexus || agora - pulsoComidaNexus >= 420) return;
    const intensidade = 1 - (agora - pulsoComidaNexus) / 420;
    const cx = px + cell / 2, cy = py + cell / 2, raio = cell * (1.2 + intensidade * 0.65);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = intensidade * 0.52;
    const gradiente = ctx.createRadialGradient(cx, cy, cell * 0.1, cx, cy, raio);
    gradiente.addColorStop(0, 'rgba(255,255,255,.72)');
    gradiente.addColorStop(0.4, 'rgba(56,234,255,.52)');
    gradiente.addColorStop(1, 'rgba(188,117,255,0)');
    ctx.fillStyle = gradiente; ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}

function desenharEfeitosNexus(area, cell, agora) {
    if (!nexusMotionEnabled) return;
    const delta = nexusParticleLastFrame ? Math.min(32, agora - nexusParticleLastFrame) : 16;
    nexusParticleLastFrame = agora;
    ctx.save();
    for (const p of nexusParticulas) {
        p.y -= p.speed * delta;
        if (p.y < 0) { p.y = 1; p.x = Math.random(); }
        const alpha = 0.18 + (Math.sin(agora / 500 + p.phase) + 1) * 0.16;
        ctx.globalAlpha = alpha; ctx.fillStyle = '#70eaff';
        ctx.fillRect(area.x + p.x * area.size, area.y + p.y * area.size, p.size, p.size);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
    for (let e = explosoesNexus.length - 1; e >= 0; e--) {
        const exp = explosoesNexus[e], progresso = (agora - exp.tempo) / 520;
        if (progresso >= 1) { explosoesNexus.splice(e, 1); continue; }
        const cx = area.x + (exp.x + 0.5) * cell, cy = area.y + (exp.y + 0.5) * cell;
        for (const p of exp.particulas) {
            const distancia = p.velocidade * cell * 2.8 * progresso;
            ctx.globalAlpha = 1 - progresso; ctx.fillStyle = p.cor;
            ctx.beginPath(); ctx.arc(cx + Math.cos(p.angulo) * distancia, cy + Math.sin(p.angulo) * distancia, p.tamanho * (1 - progresso * 0.45), 0, Math.PI * 2); ctx.fill();
        }
        for (const onda of exp.ondas || []) {
            const idade = agora - onda.tempo;
            if (idade < 0 || idade >= 430) continue;
            const t = idade / 430;
            ctx.globalAlpha = (1 - t) * 0.55; ctx.strokeStyle = onda.cor; ctx.lineWidth = Math.max(1, cell * 0.09 * (1 - t));
            ctx.beginPath(); ctx.arc(cx, cy, cell * (0.45 + t * 3.1), 0, Math.PI * 2); ctx.stroke();
        }
    }
    /* ITEM 2 — feedback de comer: explosão pequena + um anel só,
       nas cores da maçã (dourado na dourada). */
    desenharComerFeedback(area, cell, agora);
    /* DRAGÃO ORIENTAL — entrada na partida (~900 ms): 6 brasas
       saindo da cabeça na direção do movimento + anel dourado que
       se expande e some. Só com a skin e com EFEITOS ligado. */
    if (nexusEntradaDragaoInicio && skin === 'DragaoLendario' && s.length) {
        const idadeEnt = agora - nexusEntradaDragaoInicio;
        if (idadeEnt >= 900) nexusEntradaDragaoInicio = 0;
        else if (nexusEfeitosLigados()) {
            const pEnt = idadeEnt / 900;
            const hx = area.x + (s[0].x + 0.5) * cell, hy = area.y + (s[0].y + 0.5) * cell;
            const vdEnt = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[dir] || [1, 0];
            const angBase = Math.atan2(vdEnt[1], vdEnt[0]);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 6; k++) {
                const ang = angBase + (k - 2.5) * 0.35;
                const dist = cell * (0.4 + pEnt * 2.2);
                ctx.globalAlpha = (1 - pEnt) * 0.8;
                ctx.fillStyle = k % 2 ? '#ff9a2a' : '#ffd75a';
                ctx.beginPath(); ctx.arc(hx + Math.cos(ang) * dist, hy + Math.sin(ang) * dist, Math.max(1, cell * 0.09 * (1 - pEnt * 0.5)), 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = (1 - pEnt) * 0.6;
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = Math.max(1, cell * 0.1 * (1 - pEnt));
            ctx.beginPath(); ctx.arc(hx, hy, cell * (0.5 + pEnt * 3), 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
        }
    }
    /* Textos "+N" flutuantes ao comer (sobem e somem em 850 ms).
       Contorno escuro atrás do texto para o "+N" saltar aos olhos
       em qualquer tema; dourado na maçã dourada (ITEM 2). */
    if (nexusEfeitosLigados()) {
        for (let f = nexusFlutuantes.length - 1; f >= 0; f--) {
            const fl = nexusFlutuantes[f];
            const idade = agora - fl.tempo;
            if (idade >= 850) { nexusFlutuantes.splice(f, 1); continue; }
            const fx = area.x + (fl.x + 0.5) * cell;
            const fy = area.y + (fl.y + 0.5) * cell - (idade / 850) * cell * 1.6;
            ctx.globalAlpha = 1 - idade / 850;
            ctx.font = `700 ${Math.max(12, cell * 1.05)}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = Math.max(2, cell * 0.14);
            ctx.strokeStyle = 'rgba(0, 0, 0, .65)';
            ctx.strokeText(fl.texto, fx, fy);
            ctx.fillStyle = fl.dourada ? '#ffd700' : '#ffffff';
            ctx.fillText(fl.texto, fx, fy);
        }
        ctx.globalAlpha = 1;
    }
    ctx.restore();
}

/* =========================================================
   GRÁFICOS DAS MECÂNICAS (v56-teste) — efeitos leves, com
   custo limitado por quadro: nenhuma sombra/blur nova por
   quadro, nenhum gradiente recriado por segmento, tudo
   desligável em Configuração e respeitando
   prefers-reduced-motion (nexusMotionEnabled).
========================================================= */
let nexusEfeitosAtivos = localStorage.nexus_efeitos !== 'off';
let nexusFlutuantes = []; /* {x, y, tempo, texto} em células do mapa */
let nexusCombo = { n: 0, ultimo: 0 };
let nexusOndaCorpoInicio = 0;
let nexusNovoRecorde = false;
/* ONDA 5 — ITEM 7 · estatísticas da partida clássica (maçãs,
   melhor combo) + recorde anterior, para a tela de resultado
   comparar com o recorde. Zeradas em reset(), contadas em
   nexusAoComer(), lidas em showGameOverOverlay(). */
let nexusEstatPartida = { macas: 0, melhorCombo: 0 };
let nexusRecordeAnteriorPartida = 0;
function nexusEfeitosLigados() { return nexusMotionEnabled && nexusEfeitosAtivos; }
/* Chamado ao comer uma maçã (normal ou RGB): onda no corpo,
   texto "+N" flutuante e contagem de combo (maçãs com menos
   de 4 s entre elas). */
function nexusAoComer(pts) {
    if (!s.length) return;
    nexusOndaCorpoInicio = performance.now();
    nexusPulsoCorpoDisparar(); /* ITEM 3 — pulso de brilho no corpo ao comer */
    nexusBordaPulsoDisparar(false); /* ITEM 5 — pulso de brilho na borda ao comer */
    const agora = performance.now();
    if (nexusCombo.ultimo && agora - nexusCombo.ultimo < 4000) nexusCombo.n++;
    else nexusCombo.n = 1;
    nexusCombo.ultimo = agora;
    /* ONDA 5 — ITEM 7 · estatísticas da partida: 1 maçã comida,
       melhor combo da partida até aqui. */
    nexusEstatPartida.macas++;
    if (nexusCombo.n > nexusEstatPartida.melhorCombo) nexusEstatPartida.melhorCombo = nexusCombo.n;
    somComer(); /* ITEM 1 — som: "nhac" ao comer (só toca com o jogo rodando) */
    if (skin === 'DragaoLendario' && nexusEfeitosLigados()) nexusClaraoDragaoInicio = performance.now(); /* DRAGÃO ORIENTAL — clarão curto na cabeça ao comer maçã normal */
    if (nexusCombo.n === NEXUS_SOM_COMBO_ALTO || (nexusCombo.n > NEXUS_SOM_COMBO_ALTO && nexusCombo.n % NEXUS_SOM_COMBO_ALTO === 0)) somCombo(); /* ITEM 1 — som: combo alto (5, 10, 15...) */
    if (nexusEfeitosLigados()) {
        nexusFlutuanteComer(s[0].x, s[0].y, '+' + pts);
    }
}

/* =========================================================
   ITEM 2 — FEEDBACK AO COMER A MAÇÃ (sessão tecnológica 27/12/2026)
   Visual de comer, comedido e barato: explosão PEQUENA de
   partículas nas cores da maçã no ponto exato onde ela foi
   comida + UM anel só que se expande e some. A maçã dourada
   (secreta ou da Mitose) tem o efeito mais forte: mais
   partículas, anel dourado e "+N" dourado. A maçã nova nasce
   com materialização (cresce de 45% em 260 ms com um brilho
   curto). Tudo desliga de verdade com EFEITOS desligado
   (nexusEfeitosLigados) e nada dispara com o jogo parado
   (run === false). Custo por quadro: no máximo 4 efeitos
   vivos, 10 partículas cada (18 na dourada), só círculos —
   nenhum gradiente recriado, nenhuma sombra por quadro, nenhum blur.
   Bloco autocontido: test-comer-feedback.cjs extrai daqui e
   testa em Node com o contexto 2D mockado (sem navegador).
========================================================= */
const NEXUS_COMER_PARTICULAS = 10;         /* normais por explosão */
const NEXUS_COMER_PARTICULAS_DOURADA = 18; /* dourada: mais partículas */
const NEXUS_COMER_DURACAO = 420;           /* ms: partículas + anel */
const NEXUS_COMER_MAX_EFEITOS = 4;         /* efeitos vivos ao mesmo tempo */
const NEXUS_COMER_NASCIMENTO_MS = 260;     /* materialização da maçã nova */
const NEXUS_COMER_CORES = ['#ff6b5e', '#e8262f', '#ffd75a', '#ffffff'];
const NEXUS_COMER_CORES_DOURADA = ['#ffd700', '#ffb700', '#fff3a0', '#ffffff'];
const NEXUS_COMER_CORES_ENERGIA = ['#40e0ff', '#7ef9ff', '#ffffff'];
let nexusComerEfeitos = []; /* {x, y, tempo, dourada, particulas:[{angulo,vel,tamanho,cor}]} em células */

/* Dispara o feedback no ponto exato da maçã comida (x, y em
   células). opcoes: {dourada} ou {cores}. Um disparo por evento
   de comer — quem come chama isto uma única vez. opcoes.direcao
   (radianos) concentra as partículas num cone à frente (baforada
   de fogo do dragão); opcoes.qtd muda a quantidade; opcoes.semAnel
   tira o anel (baforada não tem anel). */
function nexusComerFeedback(x, y, opcoes) {
    if (!run || !nexusEfeitosLigados()) return false;
    const dourada = !!(opcoes && opcoes.dourada);
    const cores = (opcoes && opcoes.cores) || (dourada ? NEXUS_COMER_CORES_DOURADA : NEXUS_COMER_CORES);
    const qtd = (opcoes && opcoes.qtd) || (dourada ? NEXUS_COMER_PARTICULAS_DOURADA : NEXUS_COMER_PARTICULAS);
    const direcao = (opcoes && typeof opcoes.direcao === 'number') ? opcoes.direcao : null;
    const particulas = [];
    for (let i = 0; i < qtd; i++) {
        particulas.push({
            angulo: direcao === null ? Math.random() * Math.PI * 2 : direcao + (Math.random() - 0.5) * 1.2,
            velocidade: 0.6 + Math.random() * 1.3,
            tamanho: 1.4 + Math.random() * 1.6,
            cor: cores[Math.floor(Math.random() * cores.length)]
        });
    }
    nexusComerEfeitos.push({ x, y, tempo: performance.now(), dourada, semAnel: !!(opcoes && opcoes.semAnel), particulas });
    if (nexusComerEfeitos.length > NEXUS_COMER_MAX_EFEITOS) nexusComerEfeitos.shift();
    return true;
}

/* DRAGÃO ORIENTAL — baforada de fogo (só visual, sem tocar em
   mecânica): rajada curta de 14 partículas de fogo saindo da cabeça
   na direção de `dir`, reaproveitando o padrão de nexusComerFeedback
   (mesmo teto de 4 efeitos vivos). Só com a skin Dragão Lendário e
   com EFEITOS ligado; fora disso não faz nada. */
const NEXUS_BAFORADA_CORES = ['#ffd75a', '#ff9a2a', '#ff5a1e', '#ffffff'];
function nexusBaforadaFogo(x, y) {
    if (skin !== 'DragaoLendario') return false;
    const angDir = { UP: -Math.PI / 2, DOWN: Math.PI / 2, LEFT: Math.PI, RIGHT: 0 }[dir] || 0;
    return nexusComerFeedback(x, y, { dourada: true, direcao: angDir, cores: NEXUS_BAFORADA_CORES, qtd: 14, semAnel: true });
}

/* DRAGÃO ORIENTAL — clarão curto na cabeça ao comer maçã normal:
   um brilho laranja que acende e some em 260 ms. O instante do
   clarão é marcado em nexusAoComer(); o desenho vive em
   desenharUmaCobra, na cabeça. Só com EFEITOS ligado. */
let nexusClaraoDragaoInicio = 0;
let nexusEntradaDragaoInicio = 0; /* DRAGÃO ORIENTAL — entrada na partida: brasas + anel dourado por ~900 ms (performance.now) */
let nexusSelecaoDragaoAte = 0; /* DRAGÃO ORIENTAL — seleção na loja: explosão de brasas na prévia + pulsação dourada no card por 1,2 s (Date.now) */
function desenharClaraoDragao(px, py, cell, agora) {
    if (!nexusClaraoDragaoInicio || !nexusEfeitosLigados()) return;
    const idade = agora - nexusClaraoDragaoInicio;
    if (idade >= 260) { nexusClaraoDragaoInicio = 0; return; }
    const t = idade / 260, cx = px + cell / 2, cy = py + cell / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = (1 - t) * 0.55;
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(cx, cy, cell * (0.6 + t * 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.fillStyle = '#fff3c0';
    ctx.beginPath(); ctx.arc(cx, cy, cell * 0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
}

/* Desenha os efeitos de comer (partículas + um anel por efeito).
   Efeitos vencidos são removidos mesmo com EFEITOS desligado. */
function desenharComerFeedback(area, cell, agora) {
    if (typeof ctx === 'undefined' || !ctx) return;
    for (let e = nexusComerEfeitos.length - 1; e >= 0; e--) {
        const ef = nexusComerEfeitos[e], progresso = (agora - ef.tempo) / NEXUS_COMER_DURACAO;
        if (progresso >= 1) { nexusComerEfeitos.splice(e, 1); continue; }
        if (!nexusEfeitosLigados()) continue;
        const cx = area.x + (ef.x + 0.5) * cell, cy = area.y + (ef.y + 0.5) * cell;
        for (const p of ef.particulas) {
            const distancia = p.velocidade * cell * 2.2 * progresso;
            ctx.globalAlpha = 1 - progresso; ctx.fillStyle = p.cor;
            ctx.beginPath(); ctx.arc(cx + Math.cos(p.angulo) * distancia, cy + Math.sin(p.angulo) * distancia, p.tamanho * (1 - progresso * 0.4), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = (1 - progresso) * 0.6;
        if (!ef.semAnel) { /* baforada de fogo não tem anel */
            ctx.strokeStyle = ef.dourada ? '#ffd700' : '#ff5a4e';
            ctx.lineWidth = Math.max(1, cell * 0.08 * (1 - progresso));
            ctx.beginPath(); ctx.arc(cx, cy, cell * (0.45 + progresso * 2.6), 0, Math.PI * 2); ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
}

/* "+N" flutuante ao comer (máx. 6 na tela). dourada = texto dourado. */
function nexusFlutuanteComer(x, y, texto, dourada) {
    if (!nexusEfeitosLigados()) return false;
    nexusFlutuantes.push({ x, y, tempo: performance.now(), texto, dourada: !!dourada });
    if (nexusFlutuantes.length > 6) nexusFlutuantes.shift();
    return true;
}

/* Maçã nova surgindo com materialização: cresce de 45% até o
   tamanho normal em 260 ms com um brilho curto que some (um
   círculo translúcido, sem gradiente nem blur). Fora da janela
   — ou com EFEITOS desligado — desenha a maçã normal. */
function desenharMacaComNascimento(gM, mx, my, cellM, tempoM, semGlow, hueM, destaque, nasceuEm) {
    const idade = tempoM - (nasceuEm || 0);
    if (!nexusEfeitosLigados() || !nasceuEm || idade < 0 || idade >= NEXUS_COMER_NASCIMENTO_MS) {
        desenharMaca(gM, mx, my, cellM, tempoM, semGlow, hueM, destaque);
        return;
    }
    const t = idade / NEXUS_COMER_NASCIMENTO_MS;
    const k = 0.45 + 0.55 * t; /* cresce de 45% até o tamanho normal */
    const cx = mx + cellM / 2, cy = my + cellM * 0.56;
    gM.save();
    gM.globalAlpha = (1 - t) * 0.35;
    gM.fillStyle = '#ffe9a8';
    gM.beginPath(); gM.arc(cx, cy, cellM * 0.95, 0, Math.PI * 2); gM.fill();
    gM.globalAlpha = 1;
    gM.translate(cx, cy); gM.scale(k, k); gM.translate(-cx, -cy);
    desenharMaca(gM, mx, my, cellM, tempoM, semGlow, hueM, destaque);
    gM.restore();
}

/* Gancho de inspeção/teste (não desenha nada). */
if (typeof window !== 'undefined') {
    window.__nexusComer = () => ({
        efeitos: nexusComerEfeitos.length,
        particulas: nexusComerEfeitos.reduce((n, e) => n + e.particulas.length, 0),
        flutuantes: nexusFlutuantes.length,
        maxEfeitos: NEXUS_COMER_MAX_EFEITOS,
        maxParticulas: NEXUS_COMER_PARTICULAS_DOURADA
    });
}
/* FIM — FEEDBACK AO COMER A MAÇÃ (ITEM 2) */

/* =========================================================
   ITEM 3 — EFEITOS TECNOLÓGICOS NA COBRA (sessão tecnológica 27/12/2026)
   Rastro neon suave atrás da cauda + pulso de brilho no corpo
   ao comer + linhas de velocidade quando a cobra está rápida
   ou em combo alto. Tudo comedido e barato: no máximo 6 pontos
   de rastro (círculos translúcidos que somem em 600 ms), um
   flash branco no corpo todo que some em 320 ms e 3 linhas
   curtas atrás da cabeça — só círculos e traços, sem sombra
   por quadro, sem gradiente recriado, sem blur. A onda viajante
   ao comer já existia (gráficos): o pulso daqui é diferente —
   o corpo inteiro acende junto e apaga, em vez de um ponto de
   luz viajando da cabeça à cauda. Tudo desliga de verdade com
   EFEITOS desligado (nexusEfeitosLigados) e nada dispara com o
   jogo parado (run === false). Vale para o clássico, a História
   e a Mitose (cobra principal e segunda cobra); na Presa, o
   jogador é a maçã — lá o flash vai para a maçã ao pegar o bit
   de energia e as linhas aparecem no impulso.
   Bloco autocontido: test-cobra-tecnologica.cjs extrai daqui e
   testa em Node com o contexto 2D mockado (sem navegador).
========================================================= */
const NEXUS_RASTRO_MAX = 6;          /* pontos de rastro vivos ao mesmo tempo */
const NEXUS_RASTRO_VIDA_MS = 600;    /* cada ponto some em 600 ms */
const NEXUS_RASTRO_ALFA_MAX = 0.16;  /* sutil: a cobra continua sendo a estrela */
const NEXUS_PULSO_DURACAO = 320;     /* ms: flash no corpo todo ao comer */
const NEXUS_PULSO_ALFA_MAX = 0.22;   /* brilho suave, some em fração de segundo */
const NEXUS_VEL_LIMITE = 19;         /* células/s: linhas a partir desta velocidade */
const NEXUS_COMBO_LINHAS = 5;        /* ou combo a partir de 5 */
const NEXUS_LINHAS_QTD = 3;          /* 3 linhas curtas ao lado da cabeça */
let nexusRastroCauda = [];           /* [{x, y, tempo}] células da cauda (principal) */
let nexusRastroCauda2 = [];          /* idem, segunda cobra da Mitose */
let nexusPulsoCorpoInicio = 0;       /* performance.now() do último comer */

/* Cor do rastro: a cor da cobra em RGB, ou ciano se não for hexadecimal. */
function nexusCorRastro(cor) {
    if (typeof cor === 'string' && /^#[0-9a-fA-F]{6}$/.test(cor)) {
        const v = cor.slice(1);
        return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
    }
    return [56, 234, 255];
}

/* Registra a célula atual da cauda (um ponto por passo: o desenho
   chama isto a cada quadro e só entra célula nova). Sem jogo
   rodando ou sem efeitos, limpa e não registra nada. */
function nexusRastroRegistrar(lista, cauda, agora) {
    if (!run || !nexusEfeitosLigados() || !cauda) { lista.length = 0; return 0; }
    while (lista.length && agora - lista[0].tempo > NEXUS_RASTRO_VIDA_MS) lista.shift();
    const ultimo = lista[lista.length - 1];
    if (ultimo && ultimo.x === cauda.x && ultimo.y === cauda.y) return lista.length;
    lista.push({ x: cauda.x, y: cauda.y, tempo: agora });
    while (lista.length > NEXUS_RASTRO_MAX) lista.shift();
    return lista.length;
}
function nexusRastroLimpar() { nexusRastroCauda.length = 0; nexusRastroCauda2.length = 0; }

/* Desenha o rastro: círculos translúcidos na cor da cobra, mais
   fracos quanto mais antigos. Devolve quantos desenhou. */
function nexusDesenharRastroCobra(g, lista, area, cell, agora, cor) {
    if (!run || !nexusEfeitosLigados() || !lista.length) return 0;
    while (lista.length && agora - lista[0].tempo > NEXUS_RASTRO_VIDA_MS) lista.shift();
    if (!lista.length) return 0;
    const rgb = nexusCorRastro(cor);
    let desenhados = 0;
    for (let i = 0; i < lista.length; i++) {
        const p = lista[i], idade = agora - p.tempo;
        if (idade < 0) continue;
        const frescor = 1 - idade / NEXUS_RASTRO_VIDA_MS;
        const alfa = NEXUS_RASTRO_ALFA_MAX * ((i + 1) / lista.length) * frescor;
        g.globalAlpha = alfa;
        g.fillStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
        g.beginPath(); g.arc(area.x + (p.x + 0.5) * cell, area.y + (p.y + 0.5) * cell, cell * 0.4, 0, Math.PI * 2); g.fill();
        desenhados++;
    }
    g.globalAlpha = 1;
    return desenhados;
}

/* Dispara o pulso de brilho no corpo (ao comer). Devolve false sem
   jogo rodando ou sem efeitos. */
function nexusPulsoCorpoDisparar() {
    if (!run || !nexusEfeitosLigados()) return false;
    nexusPulsoCorpoInicio = performance.now();
    return true;
}

/* Alfa do pulso num instante: começa no máximo e some até 0 em
   320 ms; 0 quando não há pulso ativo, vencido ou sem efeitos. */
function nexusPulsoCorpoAlfa(agora) {
    if (!run || !nexusEfeitosLigados() || !nexusPulsoCorpoInicio) return 0;
    const idade = agora - nexusPulsoCorpoInicio;
    if (idade < 0 || idade >= NEXUS_PULSO_DURACAO) {
        if (idade >= NEXUS_PULSO_DURACAO) nexusPulsoCorpoInicio = 0;
        return 0;
    }
    return NEXUS_PULSO_ALFA_MAX * (1 - idade / NEXUS_PULSO_DURACAO);
}

/* Flash branco suave sobre um segmento (px, py = canto do segmento).
   Devolve false quando o alfa é 0 (nada a desenhar). */
function nexusDesenharPulsoSegmento(g, px, py, cell, alfa) {
    if (!alfa || alfa <= 0) return false;
    g.globalAlpha = alfa;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(px + cell / 2, py + cell / 2, cell * 0.45, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    return true;
}

/* Linhas de velocidade: verdadeiras só com a cobra rápida
   (velocidade em células/s) ou em combo alto — e com o jogo
   rodando e os efeitos ligados. */
function nexusLinhasVelocidadeAtivas(velocidade, comboN) {
    return !!(run && nexusEfeitosLigados() &&
        (velocidade >= NEXUS_VEL_LIMITE || comboN >= NEXUS_COMBO_LINHAS));
}
/* Na Presa não há velocidade em células/s: as linhas valem
   durante o impulso (boost) depois de pegar um bit de energia. */
function nexusLinhasBoostAtivas(agora, boostAte) {
    return !!(run && nexusEfeitosLigados() && boostAte && agora < boostAte);
}

/* Desenha 3 linhas curtas atrás da cabeça, ao longo da direção
   (angulo em radianos), com um leve tremor no comprimento.
   Devolve quantas desenhou (0 sem jogo rodando ou sem efeitos). */
function nexusDesenharLinhasVelocidade(g, cx, cy, cell, angulo, agora) {
    if (!run || !nexusEfeitosLigados()) return 0;
    const ux = Math.cos(angulo), uy = Math.sin(angulo);
    const px = -uy, py = ux;
    g.save();
    g.globalAlpha = 0.3;
    g.strokeStyle = '#bfefff';
    g.lineWidth = Math.max(1, cell * 0.07);
    for (let k = 0; k < NEXUS_LINHAS_QTD; k++) {
        const lateral = (k - 1) * cell * 0.55;
        const tras = cell * (0.9 + k * 0.28);
        const comp = cell * (0.55 + 0.15 * Math.sin(agora / 90 + k * 2));
        const x0 = cx - ux * tras + px * lateral, y0 = cy - uy * tras + py * lateral;
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - ux * comp, y0 - uy * comp); g.stroke();
    }
    g.restore();
    return NEXUS_LINHAS_QTD;
}

/* Gancho de inspeção/teste (não desenha nada). */
if (typeof window !== 'undefined') {
    window.__nexusCobraTec = () => ({
        rastro: nexusRastroCauda.length,
        rastro2: nexusRastroCauda2.length,
        pulsoAtivo: nexusPulsoCorpoInicio > 0,
        maxRastro: NEXUS_RASTRO_MAX,
        vidaRastroMs: NEXUS_RASTRO_VIDA_MS,
        duracaoPulsoMs: NEXUS_PULSO_DURACAO,
        velLimite: NEXUS_VEL_LIMITE,
        comboLinhas: NEXUS_COMBO_LINHAS,
        linhasQtd: NEXUS_LINHAS_QTD
    });
}
/* FIM — EFEITOS TECNOLÓGICOS NA COBRA (ITEM 3) */

/* =========================================================
   ONDA 2 — EFEITOS AVANÇADOS DA COBRA (Missão de Aprimoramento
   Total, 27/12/2026). Desenhados do zero: a auditoria provou
   que nenhum plano de "FASES 6/7/8" existia nos documentos —
   só o portal de fusão da Mitose, o rastro neon genérico e os
   "raios de sol" dentro da skin Celestial. Os 4 efeitos aqui
   têm identidade própria e orçamento fixo:
   1) Rastro de partículas por família de skin — COMPLEMENTA o
      rastro neon genérico (ITEM 3): 1 partícula pequena por
      ponto do mesmo rastro (máx. 6 pontos, 600 ms, alfa ≤ 0,16),
      sem lista nova e sem dobrar o custo. A partícula é menor
      que o círculo genérico e tem forma/cor da família.
   2) Raios elétricos — 1 arco curto em zigue-zague entre 2
      segmentos vizinhos do meio do corpo, no máximo 1 clarão
      a cada 500 ms (teto de 2/s), 180 ms de duração, nunca
      branco puro (ciano ou violeta). Polilinha pré-calculada
      por balde de tempo, sem brilho por sombra e sem gradiente.
   3) Campo de Energia — só com combo ×5 ou mais: traços
      curtos e espaçados (3 arcos por segmento, em 3 segmentos
      espaçados ao longo do corpo), NUNCA uma listra contínua.
      A força sobe e desce em ~250 ms — quando o combo cai, o
      campo some suavemente em vez de apagar de repente.
   4) Portal Dimensional — atrás da cabeça: 2 anéis luminosos
      girando devagar (sprite pré-renderizado uma vez por
      tamanho de célula, rotacionado por transformação barata)
      + 8 partículas orbitais. Identidade própria, diferente do
      portal de fusão da Mitose (que fica parado no mapa, é
      ciano/dourado e tem contagem de expiração): este segue a
      cabeça, é ciano/violeta e não tem contagem nenhuma.
   Tudo desliga de verdade com EFEITOS desligado
   (nexusEfeitosLigados) e nada dispara com o jogo parado.
   Custo por quadro (tudo ligado, cobra longa): 6 partículas
   do rastro + 1 arco de raio (5 pontos) + 9 traços do campo
   + 1 sprite + 8 orbitais — só círculos, traços e 1 imagem,
   nenhum gradiente criado por quadro, nenhuma sombra.
   Bloco autocontido: test-onda-2.cjs extrai daqui e testa em
   Node com o contexto 2D mockado (sem navegador).
========================================================= */
const NEXUS_O2_RASTRO_MAX = 6;           /* 1 partícula por ponto do rastro genérico */
const NEXUS_O2_RAIO_INTERVALO_MS = 500;  /* teto: 2 clarões por segundo */
const NEXUS_O2_RAIO_DURACAO_MS = 180;    /* cada clarão dura 180 ms */
const NEXUS_O2_CAMPO_COMBO = 5;          /* campo só com combo ×5 ou mais */
const NEXUS_O2_CAMPO_FADE_MS = 250;      /* subir/descer suave do campo */
const NEXUS_O2_PORTAL_ANEIS = 2;         /* anéis do Portal Dimensional */
const NEXUS_O2_PORTAL_ORBITAIS = 8;      /* partículas orbitais do portal */

/* Famílias de rastro por skin (usa as famílias que já existem no
   desenho das skins; o resto cai em "poeira", discreta). */
const NEXUS_O2_FAMILIAS = {
    brasas:  { skins: ['Fogo', 'Vulcanica', 'Fenix', 'Dragao', 'DragaoLendario', 'Abobora'], cores: ['#ff9a3c', '#ff6b2c', '#ffd75a', '#ff4d2e'], forma: 'brasa' },
    faiscas: { skins: ['Eletrica', 'Plasma', 'CircuitoNeon'], cores: ['#7ef9ff', '#bc75ff', '#e8f6ff'], forma: 'faisca' },
    flocos:  { skins: ['Gelo', 'Cristal', 'Aurora', 'Natalina'], cores: ['#ffffff', '#cfe9ff', '#9fd8ff'], forma: 'floco' },
    petalas: { skins: ['Coracao', 'Brasil', 'Tribal', 'Vitral'], cores: ['#ff8fb0', '#ffd75a', '#8dff9a', '#ffffff'], forma: 'petala' },
    poeira:  { skins: [], cores: ['#ffffff', '#bfefff'], forma: 'poeira' }
};
function nexusO2Familia(skinNome) {
    const nomes = Object.keys(NEXUS_O2_FAMILIAS);
    for (let k = 0; k < nomes.length; k++) {
        const fam = NEXUS_O2_FAMILIAS[nomes[k]];
        if (fam.skins.indexOf(skinNome) !== -1) return fam;
    }
    return NEXUS_O2_FAMILIAS.poeira;
}

/* Hash determinístico 0..1 (sem sorteio por quadro: a variação
   vem do balde de tempo, então o mesmo instante desenha igual). */
function nexusO2Hash(a, b) {
    let h = (Math.floor(a) * 374761393 + Math.floor(b) * 668265263) ^ (Math.floor(a) * 974634211);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/* ITEM 1 — rastro de partículas por família. Desenha 1 partícula
   por ponto do rastro genérico (a lista é a mesma do ITEM 3, já
   registrada e limitada a 6 pontos/600 ms): a partícula herda a
   idade do ponto (some junto com ele) e o teto de alfa 0,16.
   Devolve quantas desenhou (0 sem jogo rodando ou sem efeitos). */
function nexusO2DesenharRastro(g, lista, area, cell, agora, skinNome) {
    if (!run || !nexusEfeitosLigados() || !lista.length) return 0;
    const fam = nexusO2Familia(skinNome);
    const balde = Math.floor(agora / 300);
    let n = 0;
    for (let i = 0; i < lista.length; i++) {
        const p = lista[i], idade = agora - p.tempo;
        if (idade < 0 || idade > NEXUS_RASTRO_VIDA_MS) continue;
        const frescor = 1 - idade / NEXUS_RASTRO_VIDA_MS;
        const h1 = nexusO2Hash(i, balde);
        const cor = fam.cores[Math.floor(h1 * fam.cores.length) % fam.cores.length];
        const cx = area.x + (p.x + 0.5) * cell, cy = area.y + (p.y + 0.5) * cell;
        const tam = cell * (0.08 + 0.10 * frescor * (0.6 + 0.4 * h1));
        g.globalAlpha = 0.16 * frescor;
        g.fillStyle = cor;
        if (fam.forma === 'faisca') {
            /* faísca: traço curto em zigue-zague (2 segmentos). */
            const dx = (h1 - 0.5) * cell * 0.3, dy = (nexusO2Hash(i, 7) - 0.5) * cell * 0.3;
            g.strokeStyle = cor; g.lineWidth = Math.max(1, cell * 0.05);
            g.beginPath(); g.moveTo(cx - dx, cy - dy); g.lineTo(cx, cy); g.lineTo(cx + dx * 0.7, cy + dy * 0.7); g.stroke();
        } else if (fam.forma === 'petala') {
            g.save(); g.translate(cx, cy); g.rotate(h1 * Math.PI);
            g.beginPath(); g.ellipse(0, 0, tam, tam * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore();
        } else if (fam.forma === 'brasa') {
            /* brasa: sobe um pouco enquanto some. */
            const sobe = (1 - frescor) * cell * 0.35;
            g.beginPath(); g.arc(cx, cy - sobe, tam, 0, Math.PI * 2); g.fill();
        } else {
            /* floco e poeira: ponto pequeno e redondo. */
            g.beginPath(); g.arc(cx, cy, tam * (fam.forma === 'floco' ? 0.9 : 0.7), 0, Math.PI * 2); g.fill();
        }
        n++;
    }
    g.globalAlpha = 1;
    return n;
}

/* ITEM 2 — raios elétricos. Um clarão por balde de 500 ms, no
   máximo (teto de 2/s): o balde decide se há clarão (sorteio
   determinístico pelo hash do balde) e a geometria é fixada na
   hora em que ele nasce — depois só some em 180 ms. O arco liga
   2 segmentos vizinhos do meio do corpo com 3 pontos
   intermediários deslocados para os lados (zigue-zague, nunca
   reta). Sem branco puro: ciano ou violeta. */
let nexusO2RaioUltimoInicio = 0;   /* início do último clarão */
let nexusO2RaioBalde = -1;         /* último balde de 500 ms avaliado */
let nexusO2RaioAtivo = null;       /* {pontos:[{x,y}], inicio, cor} ou null */
let nexusO2RaioClaroes = [];       /* inícios de clarão (últimos 1000 ms) */
function nexusO2RaioAtualizar(agora, centros, cell) {
    if (!run || !nexusEfeitosLigados() || !centros || centros.length < 4 || !cell) {
        nexusO2RaioAtivo = null;
        return null;
    }
    if (nexusO2RaioAtivo && agora - nexusO2RaioAtivo.inicio >= NEXUS_O2_RAIO_DURACAO_MS) nexusO2RaioAtivo = null;
    const balde = Math.floor(agora / NEXUS_O2_RAIO_INTERVALO_MS);
    if (balde !== nexusO2RaioBalde) {
        nexusO2RaioBalde = balde;
        const eletrica = (typeof skin !== 'undefined' && (skin === 'Eletrica' || skin === 'Plasma' || skin === 'CircuitoNeon'));
        const chance = eletrica ? 0.8 : 0.55;
        /* Teto de 2/s de verdade: além do intervalo de 500 ms entre
           clarões, a janela deslizante de 1000 ms nunca pode ter 2
           clarões já — sem isto, clarões em 0/500/1000 ms dariam 3
           numa janela de 1 s. */
        if (!nexusO2RaioAtivo && agora - nexusO2RaioUltimoInicio >= NEXUS_O2_RAIO_INTERVALO_MS &&
            nexusO2RaioClaroesPorSegundo(agora) < 2 &&
            nexusO2Hash(balde, centros.length) < chance) {
            const k = 2 + Math.floor(nexusO2Hash(balde, 1) * (centros.length - 4));
            const a = centros[k], b = centros[Math.min(centros.length - 1, k + 1)];
            const pontos = [{ x: a.x, y: a.y }];
            for (let j = 1; j <= 3; j++) {
                const t = j / 4;
                const mx = a.x + (b.x - a.x) * t, my = a.y + (b.y - a.y) * t;
                const lado = (j % 2 === 0 ? 1 : -1);
                const desvio = (nexusO2Hash(balde, j * 13) - 0.5) * cell * 0.7 * lado;
                /* desvio perpendicular ao segmento (cobra na horizontal
                   desvia em y; na vertical, em x). */
                const horiz = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
                pontos.push({ x: mx + (horiz ? 0 : desvio), y: my + (horiz ? desvio : 0) });
            }
            pontos.push({ x: b.x, y: b.y });
            nexusO2RaioAtivo = { pontos, inicio: agora, cor: nexusO2Hash(balde, 99) < 0.5 ? '#7ef9ff' : '#bc75ff' };
            nexusO2RaioUltimoInicio = agora;
            nexusO2RaioClaroes.push(agora);
        }
    }
    while (nexusO2RaioClaroes.length && agora - nexusO2RaioClaroes[0] > 1000) nexusO2RaioClaroes.shift();
    return nexusO2RaioAtivo;
}
/* Quantos clarões começaram nos últimos 1000 ms (teto: 2). */
function nexusO2RaioClaroesPorSegundo(agora) {
    let n = 0;
    for (let i = nexusO2RaioClaroes.length - 1; i >= 0; i--) {
        if (agora - nexusO2RaioClaroes[i] <= 1000) n++;
    }
    return n;
}
/* Desenha o clarão ativo (2 traços: um largo e fraco por fora, um
   fino e forte por dentro). Devolve 1 com clarão visível, 0 sem. */
function nexusO2RaioDesenhar(g, agora, cell) {
    if (!nexusO2RaioAtivo || !run || !nexusEfeitosLigados()) return 0;
    const idade = agora - nexusO2RaioAtivo.inicio;
    if (idade < 0 || idade >= NEXUS_O2_RAIO_DURACAO_MS) { nexusO2RaioAtivo = null; return 0; }
    const alfa = 0.55 * (1 - idade / NEXUS_O2_RAIO_DURACAO_MS);
    const pts = nexusO2RaioAtivo.pontos;
    const c = cell || 20;
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.globalAlpha = alfa * 0.5; g.strokeStyle = nexusO2RaioAtivo.cor; g.lineWidth = Math.max(2, c * 0.12);
    g.beginPath(); pts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }); g.stroke();
    g.globalAlpha = alfa; g.lineWidth = Math.max(1, c * 0.06);
    g.beginPath(); pts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }); g.stroke();
    g.restore();
    return 1;
}

/* ITEM 3 — Campo de Energia. Ativo só com combo ×5 ou mais; a
   força (0..1) desliza até o alvo em ~250 ms, então o campo
   some suavemente quando o combo cai. O desenho são 3 traços
   curtos por segmento em 3 segmentos espaçados (cabeça, meio e
   cauda), girando devagar — nunca uma listra contínua. */
let nexusO2CampoForca = 0;   /* 0 = apagado, 1 = cheio */
let nexusO2CampoUltimo = 0;  /* último `agora` visto */
function nexusO2CampoAtivo() {
    try { return typeof nexusCombo !== 'undefined' && nexusCombo && nexusCombo.n >= NEXUS_O2_CAMPO_COMBO; }
    catch (_e) { return false; }
}
function nexusO2CampoAtualizar(agora) {
    if (!run || !nexusEfeitosLigados()) { nexusO2CampoForca = 0; nexusO2CampoUltimo = agora; return 0; }
    const dt = nexusO2CampoUltimo ? Math.min(100, Math.max(0, agora - nexusO2CampoUltimo)) : 16;
    nexusO2CampoUltimo = agora;
    const alvo = nexusO2CampoAtivo() ? 1 : 0;
    const passo = dt / NEXUS_O2_CAMPO_FADE_MS;
    if (alvo > nexusO2CampoForca) nexusO2CampoForca = Math.min(alvo, nexusO2CampoForca + passo);
    else nexusO2CampoForca = Math.max(alvo, nexusO2CampoForca - passo);
    return nexusO2CampoForca;
}
/* Desenha o campo: 3 arcos curtos por segmento âncora (cabeça,
   meio, cauda), alfa = força × 0,45, dourado como o selo de
   combo. Devolve quantos traços desenhou. */
function nexusO2CampoDesenhar(g, centros, cell, agora) {
    if (!nexusO2CampoForca || nexusO2CampoForca <= 0.02 || !run || !nexusEfeitosLigados() ||
        !centros || centros.length < 3 || !cell) return 0;
    const ancoras = [0, Math.floor(centros.length * 0.45), centros.length - 1];
    const base = agora / 900;
    let n = 0;
    g.save();
    g.globalAlpha = nexusO2CampoForca * 0.45;
    g.strokeStyle = '#ffd34d';
    g.lineWidth = Math.max(1, cell * 0.07);
    g.lineCap = 'round';
    for (let a = 0; a < ancoras.length; a++) {
        const c = centros[ancoras[a]];
        for (let k = 0; k < 3; k++) {
            const ini = base + a * 2.1 + k * (Math.PI * 2 / 3);
            g.beginPath(); g.arc(c.x, c.y, cell * 0.95, ini, ini + 0.5); g.stroke();
            n++;
        }
    }
    g.restore();
    g.globalAlpha = 1;
    return n;
}

/* ITEM 4 — Portal Dimensional. Dois anéis luminosos girando
   devagar atrás da cabeça + 8 partículas orbitais. Os anéis
   vivem num sprite pré-renderizado (1 por tamanho de célula,
   só traços, sem gradiente): por quadro é 1 imagem rotacionada
   + 8 pontinhos. Devolve quantas orbitais desenhou (0 sem jogo
   rodando ou sem efeitos). */
let nexusO2PortalSprite = null;
let nexusO2PortalSpriteCell = 0;
function nexusO2PortalObterSprite(cell) {
    const c = Math.max(8, Math.round(cell));
    if (nexusO2PortalSprite && nexusO2PortalSpriteCell === c) return nexusO2PortalSprite;
    if (typeof document === 'undefined') return null;
    const lado = Math.ceil(c * 2.4);
    const cv2 = document.createElement('canvas');
    cv2.width = lado; cv2.height = lado;
    const g2 = cv2.getContext('2d');
    const cx = lado / 2, cy = lado / 2;
    /* Halo largo e fraco por fora (só traço, sem gradiente). */
    g2.strokeStyle = 'rgba(56, 234, 255, 0.28)'; g2.lineWidth = Math.max(2, c * 0.22);
    g2.beginPath(); g2.arc(cx, cy, c * 0.95, 0, Math.PI * 2); g2.stroke();
    /* Anel externo: 4 arcos tracejados ciano. */
    g2.strokeStyle = 'rgba(56, 234, 255, 0.9)'; g2.lineWidth = Math.max(1.5, c * 0.08);
    for (let k = 0; k < 4; k++) {
        const a0 = k * Math.PI / 2 + 0.15, a1 = (k + 1) * Math.PI / 2 - 0.15;
        g2.beginPath(); g2.arc(cx, cy, c * 0.95, a0, a1); g2.stroke();
    }
    /* Anel interno: contínuo violeta + filete fraco por dentro. */
    g2.strokeStyle = 'rgba(188, 117, 255, 0.9)'; g2.lineWidth = Math.max(1.5, c * 0.07);
    g2.beginPath(); g2.arc(cx, cy, c * 0.62, 0, Math.PI * 2); g2.stroke();
    g2.strokeStyle = 'rgba(188, 117, 255, 0.3)'; g2.lineWidth = Math.max(1, c * 0.05);
    g2.beginPath(); g2.arc(cx, cy, c * 0.45, 0, Math.PI * 2); g2.stroke();
    nexusO2PortalSprite = cv2; nexusO2PortalSpriteCell = c;
    return cv2;
}
function nexusO2PortalDesenhar(g, cx, cy, cell, agora) {
    if (!run || !nexusEfeitosLigados() || !cell) return 0;
    const rot = agora / 1400; /* ~9 s por volta, devagar de propósito */
    const raio = cell * 0.95;
    g.save();
    g.globalAlpha = 0.5;
    g.translate(cx, cy);
    g.rotate(rot);
    const spr = nexusO2PortalObterSprite(cell);
    if (spr) {
        const lado = spr.width;
        g.drawImage(spr, -lado / 2, -lado / 2, lado, lado);
    } else {
        /* Sem DOM (testes em Node): os 2 anéis desenhados na hora. */
        g.strokeStyle = 'rgba(56, 234, 255, 0.9)'; g.lineWidth = Math.max(1.5, cell * 0.08);
        g.beginPath(); g.arc(0, 0, cell * 0.95, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(188, 117, 255, 0.9)'; g.lineWidth = Math.max(1.5, cell * 0.07);
        g.beginPath(); g.arc(0, 0, cell * 0.62, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
    /* 8 partículas orbitais (órbita própria, mais lenta que os anéis). */
    let n = 0;
    g.save(); g.globalAlpha = 0.55;
    for (let k = 0; k < 8; k++) {
        const a = agora / 1800 + k * Math.PI / 4;
        g.fillStyle = (k % 2 === 0) ? '#7ef9ff' : '#bc75ff';
        g.beginPath(); g.arc(cx + Math.cos(a) * raio, cy + Math.sin(a) * raio, Math.max(1, cell * 0.07), 0, Math.PI * 2); g.fill();
        n++;
    }
    g.restore();
    g.globalAlpha = 1;
    return n;
}

/* Gancho de inspeção/teste (não desenha nada). */
if (typeof window !== 'undefined') {
    window.__nexusOnda2 = () => ({
        rastroMax: NEXUS_O2_RASTRO_MAX,
        raioIntervaloMs: NEXUS_O2_RAIO_INTERVALO_MS,
        raioDuracaoMs: NEXUS_O2_RAIO_DURACAO_MS,
        raioClaroesUltimoSegundo: nexusO2RaioClaroesPorSegundo(typeof performance !== 'undefined' ? performance.now() : 0),
        raioAtivo: !!nexusO2RaioAtivo,
        campoCombo: NEXUS_O2_CAMPO_COMBO,
        campoForca: +nexusO2CampoForca.toFixed(3),
        campoAtivo: nexusO2CampoAtivo(),
        portalAneis: NEXUS_O2_PORTAL_ANEIS,
        portalOrbitais: NEXUS_O2_PORTAL_ORBITAIS,
        familias: Object.keys(NEXUS_O2_FAMILIAS),
        familiaAtual: nexusO2Familia(typeof skin !== 'undefined' ? skin : 'Solida').forma
    });
}
/* FIM — ONDA 2 — EFEITOS AVANÇADOS DA COBRA */

/* =========================================================
   ITEM 4 — FIM DE JOGO E VITÓRIA COM CARA DE TECNOLOGIA (sessão tecnológica 27/12/2026)
   Na morte, a cobra se desmonta em quadrados/pixels que se
   espalham e somem em ~700 ms (máx. 32 quadrados, 1 por
   segmento amostrado) + um glitch curtíssimo de 1 quadro
   (2 faixas deslocadas poucos pixels) — depois a tela de
   resultado aparece normalmente, sem atraso. Na Presa a maçã
   estoura em quadrados vermelhos (14); na Arena o corpo já
   vira pelotas sozinho, então só há o glitch. Em vitória não
   há desmontagem nem glitch: só o painel de resultado. O
   painel de resultado (derrota e vitória) ganha scanlines
   sutis + uma varredura única de 0,6 s (CSS, sem animação
   por quadro). Tudo desliga de verdade com EFEITOS desligado
   (nexusEfeitosLigados) e nada dispara com o jogo parado.
   Custo por quadro: no máximo 32 fillRect + 2 drawImage num
   quadro só — nenhum gradiente recriado, nenhuma sombra por
   quadro, nenhum blur. Bloco autocontido: test-fim-tecnologico.cjs
   extrai daqui e testa em Node com o contexto 2D mockado (sem navegador).
========================================================= */
const NEXUS_FIM_DURACAO_MS = 700;          /* desmontagem clássica/História/Presa */
const NEXUS_FIM_DURACAO_ARENA_MS = 500;    /* Arena: o corpo já virou pelotas */
const NEXUS_FIM_MAX_PARTICULAS = 32;       /* teto de quadrados da desmontagem */
const NEXUS_FIM_PARTICULAS_PRESA = 14;     /* quadrados do estouro da maçã */
const NEXUS_FIM_GLITCH_FAIXAS = 2;         /* faixas deslocadas no glitch (1 quadro) */
let nexusFimAtivo = false;                 /* animação de morte em curso */
let nexusFimParticulas = [];               /* {x, y, vx, vy, tam, cor} em células do mapa */
let nexusFimInicio = 0;
let nexusFimModo = 'classico';             /* classico | historia | presa | arena */
let nexusFimAoTerminar = null;             /* mostra a tela de resultado ao fim */
let nexusFimOcultarCobra = false;          /* esconde a cobra/maçã durante a desmontagem */
let nexusFimGlitchFeito = false;

/* Amostra até NEXUS_FIM_MAX_PARTICULAS segmentos, espaçados por
   igual ao longo da cobra — uma cobra longa vira 32 quadrados,
   uma curta vira 1 quadrado por segmento. */
function nexusFimAmostrarSegmentos(segmentos) {
    if (!segmentos || !segmentos.length) return [];
    const n = Math.min(segmentos.length, NEXUS_FIM_MAX_PARTICULAS);
    const amostras = [];
    for (let i = 0; i < n; i++) {
        const idx = n === 1 ? 0 : Math.round(i * (segmentos.length - 1) / (n - 1));
        amostras.push(segmentos[idx]);
    }
    return amostras;
}

/* Cores da desmontagem: a cor da cobra + branco + um tom claro. */
function nexusFimCoresDaCobra() {
    const cores = ['#ffffff'];
    try {
        if (typeof color === 'string' && color) cores.unshift(color);
        if (typeof clarearCor === 'function' && typeof color === 'string' && color) cores.push(clarearCor(color, 0.5));
    } catch (_e) { /* sem a cor da cobra, fica só o branco */ }
    return cores;
}

/* Cria as partículas a partir de pontos do mapa (x, y em células,
   já no centro do ponto): 1 quadrado por ponto, voando para fora
   numa direção sorteada. qtd é o número de quadrados — se houver
   menos pontos que quadrados, os pontos se repetem (é o caso da
   Presa: 1 ponto, 14 quadrados a partir da maçã). */
function nexusFimCriarParticulas(pontos, cores, qtd) {
    nexusFimParticulas = [];
    if (!pontos || !pontos.length || qtd <= 0) return 0;
    for (let i = 0; i < qtd; i++) {
        const p = pontos[i % pontos.length];
        const ang = Math.random() * Math.PI * 2;
        const vel = 0.8 + Math.random() * 2.2; /* células por efeito */
        nexusFimParticulas.push({
            x: p.x, y: p.y,
            vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel,
            tam: 0.35 + Math.random() * 0.25, /* fração de célula */
            cor: cores[Math.floor(Math.random() * cores.length)]
        });
    }
    return nexusFimParticulas.length;
}

/* Dispara a animação de morte. mostrarResultado é a função que
   mostra a tela de resultado (chamada ao fim, 1 única vez);
   modo: 'classico' | 'historia' | 'presa' | 'arena'; jogoRodando
   é o run capturado ANTES de virar false (quem morre chama isto
   com o jogo rodando; com o jogo parado, ou com EFEITOS
   desligado, devolve false e quem chamou mostra o resultado
   na hora, como antes). */
function nexusFimDisparar(mostrarResultado, modo, jogoRodando) {
    if (!jogoRodando || !nexusEfeitosLigados() || nexusFimAtivo) return false;
    if (typeof mostrarResultado !== 'function') return false;
    if (modo === 'presa') {
        if (typeof presaJogador !== 'undefined' && presaJogador) {
            nexusFimCriarParticulas([{ x: presaJogador.x, y: presaJogador.y }],
                ['#ff5a4e', '#ff8a80', '#ffffff'], NEXUS_FIM_PARTICULAS_PRESA);
        } else nexusFimParticulas = [];
    } else if (modo === 'arena') {
        /* o corpo já virou pelotas sozinho (slitherMatarCobra): sem
           partículas novas — só o glitch de 1 quadro. */
        nexusFimParticulas = [];
    } else {
        const segs = [];
        if (typeof s !== 'undefined' && Array.isArray(s)) segs.push(...s);
        if (typeof s2 !== 'undefined' && Array.isArray(s2)) segs.push(...s2);
        const amostras = nexusFimAmostrarSegmentos(segs).map(p => ({ x: p.x + 0.5, y: p.y + 0.5 }));
        nexusFimCriarParticulas(amostras, nexusFimCoresDaCobra(), amostras.length);
    }
    nexusFimModo = modo;
    nexusFimAoTerminar = mostrarResultado;
    nexusFimInicio = performance.now();
    nexusFimOcultarCobra = true;
    nexusFimGlitchFeito = false;
    nexusFimAtivo = true;
    requestAnimationFrame(nexusFimAnimar);
    return true;
}

/* A tela do jogo sumiu no meio da animação (voltou ao menu)?
   Nesse caso a animação aborta sem mostrar o resultado. */
function nexusFimTelaSumiu() {
    try {
        const tela = typeof $ === 'function' ? $('game') : null;
        return !!(tela && tela.classList && tela.classList.contains('hide'));
    } catch (_e) { return false; }
}

/* Um quadro da animação de morte: redesenha o tabuleiro sem a
   cobra, o glitch de 1 quadro e os quadrados voando. Ao fim (ou
   se a tela do jogo sumir no meio), termina e mostra o resultado. */
function nexusFimAnimar(agora) {
    if (!nexusFimAtivo) return;
    if (nexusFimTelaSumiu()) { nexusFimTerminar(false); return; }
    const duracao = nexusFimModo === 'arena' ? NEXUS_FIM_DURACAO_ARENA_MS : NEXUS_FIM_DURACAO_MS;
    const progresso = (agora - nexusFimInicio) / duracao;
    if (progresso >= 1) { nexusFimTerminar(true); return; }
    if (nexusFimModo === 'presa') presaDraw();
    else if (nexusFimModo === 'arena') slitherDraw();
    else draw();
    if (!nexusFimGlitchFeito) { nexusFimDesenharGlitch(); nexusFimGlitchFeito = true; }
    nexusFimDesenharParticulas(agora);
    requestAnimationFrame(nexusFimAnimar);
}

/* Termina a animação de morte: limpa tudo e, se mostrar for true,
   chama a função da tela de resultado (1 única vez). */
function nexusFimTerminar(mostrar) {
    if (!nexusFimAtivo) return;
    const cb = nexusFimAoTerminar;
    nexusFimAtivo = false;
    nexusFimOcultarCobra = false;
    nexusFimParticulas.length = 0;
    nexusFimAoTerminar = null;
    if (mostrar && typeof cb === 'function') cb();
}

/* Cancela uma animação de morte em curso sem mostrar o resultado
   (nova rodada ou volta ao menu no meio do efeito). */
function nexusFimCancelar() {
    nexusFimAtivo = false;
    nexusFimOcultarCobra = false;
    nexusFimParticulas.length = 0;
    nexusFimAoTerminar = null;
}

/* Glitch de 1 quadro só: 2 faixas horizontais do tabuleiro
   deslocadas poucos pixels para o lado (drawImage do próprio
   canvas, sem alocar nada). */
function nexusFimDesenharGlitch() {
    if (typeof ctx === 'undefined' || !ctx || typeof cv === 'undefined' || !cv) return;
    const w = cv.width, h = cv.height;
    if (!w || !h) return;
    for (let i = 0; i < NEXUS_FIM_GLITCH_FAIXAS; i++) {
        const y = Math.floor(h * (0.25 + i * 0.35));
        const altura = Math.max(2, Math.floor(h * 0.06));
        const dx = (i % 2 === 0 ? 1 : -1) * Math.max(3, Math.floor(w * 0.008));
        ctx.drawImage(cv, 0, y, w, altura, dx, y, w, altura);
    }
}

/* Desenha os quadrados da desmontagem: voam para fora do ponto de
   origem, encolhem e somem com o progresso (só fillRect). */
function nexusFimDesenharParticulas(agora) {
    if (typeof ctx === 'undefined' || !ctx) return;
    if (!nexusFimParticulas.length) return;
    const duracao = nexusFimModo === 'arena' ? NEXUS_FIM_DURACAO_ARENA_MS : NEXUS_FIM_DURACAO_MS;
    const progresso = (agora - nexusFimInicio) / duracao;
    if (progresso < 0 || progresso >= 1) { if (progresso >= 1) nexusFimParticulas.length = 0; return; }
    const area = getMapArea();
    const cell = area.cell;
    if (!cell) { ctx.globalAlpha = 1; return; }
    for (const p of nexusFimParticulas) {
        const px = area.x + (p.x + p.vx * progresso) * cell;
        const py = area.y + (p.y + p.vy * progresso) * cell;
        const tam = Math.max(1, p.tam * cell * (1 - progresso * 0.5));
        ctx.globalAlpha = 1 - progresso;
        ctx.fillStyle = p.cor;
        ctx.fillRect(px - tam / 2, py - tam / 2, tam, tam);
    }
    ctx.globalAlpha = 1;
}

/* Marca o painel de resultado com o toque tecnológico (scanlines
   + varredura única, CSS). Só com EFEITOS ligado; sem efeitos, a
   classe sai e o painel fica como antes. */
function nexusFimMarcarPainel() {
    let overlayEl = null;
    try { overlayEl = typeof $ === 'function' ? $('overlay') : null; } catch (_e) { overlayEl = null; }
    if (!overlayEl || !overlayEl.classList) return;
    if (!nexusEfeitosLigados()) { overlayEl.classList.remove('nexus-fim-scan'); return; }
    overlayEl.classList.remove('nexus-fim-scan');
    void overlayEl.offsetWidth; /* reinicia a varredura a cada resultado */
    overlayEl.classList.add('nexus-fim-scan');
}
function nexusFimDesmarcarPainel() {
    try {
        const overlayEl = typeof $ === 'function' ? $('overlay') : null;
        if (overlayEl && overlayEl.classList) overlayEl.classList.remove('nexus-fim-scan');
    } catch (_e) { /* sem overlay, nada a limpar */ }
}

/* Gancho de inspeção/teste (não desenha nada). */
if (typeof window !== 'undefined') {
    window.__nexusFim = () => ({
        ativo: nexusFimAtivo,
        particulas: nexusFimParticulas.length,
        duracaoMs: NEXUS_FIM_DURACAO_MS,
        duracaoArenaMs: NEXUS_FIM_DURACAO_ARENA_MS,
        maxParticulas: NEXUS_FIM_MAX_PARTICULAS,
        particulasPresa: NEXUS_FIM_PARTICULAS_PRESA,
        ocultarCobra: nexusFimOcultarCobra,
        glitchFeito: nexusFimGlitchFeito,
        modo: nexusFimModo
    });
}
/* FIM — FIM DE JOGO E VITÓRIA COM CARA DE TECNOLOGIA (ITEM 4) */

/* =========================================================
   ITEM 5 — HUD JOGÁVEL MAIS TECNOLÓGICO (sessão tecnológica 27/12/2026)
   Dois detalhes discretos, baratos e desligáveis:
   1) Borda da arena com pulso de brilho ao comer: quando a
      cobra come uma maçã, a borda clareia por 350 ms e volta
      ao normal (dourado na maçã dourada, ciano claro na
      normal). Custo: UM strokeRect a mais por quadro, só
      durante os 350 ms do pulso — nenhum gradiente, nenhuma
      sombra, nenhum blur.
   2) Medidor de combo com visual tech: o selo "COMBO ×N" que
      já existe ganha cantos retos (corte de circuito) e uma
      barra fina embaixo que enche até o combo 5 (o combo alto,
      que já tem som próprio). Com EFEITOS desligado o selo
      volta ao visual normal de antes.
   Tudo desliga de verdade com EFEITOS desligado
   (nexusEfeitosLigados) e nada dispara com o jogo parado
   (run === false). A borda pulsa no tabuleiro clássico
   (Clássico, História e Mitose usam draw()); Arena Snake e
   Presa têm desenhos próprios e ficam fora deste item.
   Bloco autocontido: test-hud-tecnologico.cjs extrai daqui e
   testa em Node com o contexto 2D mockado (sem navegador).
========================================================= */
const NEXUS_BORDA_PULSO_MS = 350;  /* ms: o brilho some sozinho */
const NEXUS_COMBO_BARRA_MAX = 5;   /* barra cheia no combo 5 */
let nexusBordaPulsoInicio = 0;     /* performance.now() do último comer */
let nexusBordaPulsoDourada = false;

/* Dispara o pulso da borda ao comer uma maçã. Um disparo por
   evento de comer — quem come chama isto uma única vez. */
function nexusBordaPulsoDisparar(dourada) {
    if (!run || !nexusEfeitosLigados()) return false;
    nexusBordaPulsoInicio = performance.now();
    nexusBordaPulsoDourada = !!dourada;
    return true;
}

/* Força do pulso agora (1 no instante do comer, 0 ao fim).
   0 também quando o jogo está parado, EFEITOS desligado ou
   sem pulso em curso. */
function nexusBordaPulsoAtivo(agora) {
    if (!run || !nexusEfeitosLigados() || !nexusBordaPulsoInicio) return 0;
    const p = (agora - nexusBordaPulsoInicio) / NEXUS_BORDA_PULSO_MS;
    if (p < 0 || p >= 1) return 0;
    return 1 - p;
}

/* Desenha o pulso da borda: um contorno só, com alfa caindo.
   Não desenha nada fora do pulso nem com EFEITOS desligado. */
function nexusBordaPulsoDesenhar(area, cell, agora) {
    const forca = nexusBordaPulsoAtivo(agora);
    if (!forca || typeof ctx === 'undefined' || !ctx) return false;
    ctx.save();
    ctx.globalAlpha = forca * 0.85;
    ctx.strokeStyle = nexusBordaPulsoDourada ? '#ffd700' : '#aef4ff';
    ctx.lineWidth = Math.max(2, cell * 0.14);
    ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);
    ctx.restore();
    return true;
}

/* Medidor de combo tech: atualiza o selo "COMBO ×N" com o
   número certo e, com EFEITOS ligado, o visual tech (classe
   + barra fina que enche até o combo 5). Com EFEITOS
   desligado o selo volta ao visual normal. Devolve false
   quando o selo fica escondido (combo < 2 ou jogo parado). */
function nexusComboBadgeAtualizar(badge) {
    if (!badge) return false;
    if (nexusCombo.n < 2 || !run) {
        badge.classList.add('hide');
        badge.classList.remove('nexus-combo-tech');
        return false;
    }
    badge.textContent = 'COMBO ×' + nexusCombo.n;
    badge.classList.remove('hide');
    if (nexusEfeitosLigados()) {
        badge.classList.add('nexus-combo-tech');
        badge.style.setProperty('--combo-fill', (Math.min(nexusCombo.n, NEXUS_COMBO_BARRA_MAX) / NEXUS_COMBO_BARRA_MAX * 100) + '%');
    } else {
        badge.classList.remove('nexus-combo-tech');
        badge.style.removeProperty('--combo-fill');
    }
    return true;
}

/* Gancho de inspeção/teste (não desenha nada). */
if (typeof window !== 'undefined') {
    window.__nexusHudTech = () => ({
        pulsoInicio: nexusBordaPulsoInicio,
        pulsoDourada: nexusBordaPulsoDourada,
        duracaoMs: NEXUS_BORDA_PULSO_MS,
        barraMax: NEXUS_COMBO_BARRA_MAX
    });
}
/* FIM — HUD JOGÁVEL MAIS TECNOLÓGICO (ITEM 5) */

/* =========================================================
   ITEM 1 — SISTEMA DE SOM (sessão tecnológica 27/12/2026)
   Sons sintetizados com Web Audio API, sem arquivos externos.
   Regras: o AudioContext é criado UMA única vez e só depois de
   um gesto do jogador (política de autoplay); os nós de cada
   nota são curtos e descartados, sem trabalho por frame e sem
   efeito de pintura. Mudo salvo em localStorage.nexus_som e
   respeitado ao abrir o jogo. Nenhum som de comer toca com o
   jogo parado (somComer/somCombo exigem run === true).
   Bloco autocontido: test-som.cjs extrai daqui e testa em Node
   com AudioContext mockado (sem navegador).
========================================================= */
const NEXUS_SOM_VOLUME_MESTRE = 0.35; /* moderado: nada alto ou irritante */
const NEXUS_SOM_COMBO_ALTO = 5; /* combo a partir de 5 ganha som próprio */
/* ONDA 5 — ITEM 3 · VOLUME EM DEGRAUS, MÚSICA DESACOPLADA DOS EFEITOS.
   Antes era tudo um mudo só (nexusSomMudo). Agora: os efeitos têm
   mudo próprio + degrau próprio (Baixo/Normal/Alto), e a música tem
   degrau próprio + mudo próprio, com GainNode dedicado
   (nexusSomMusicaGain) — mexer num não mexe no outro. O degrau
   Normal (0.35) é o volume mestre de antes: nada ficou mais alto.
   Não existe faixa de música no jogo ainda (0 ocorrências de
   "musica" no código antes desta onda): o volume da música é uma
   preferência guardada e aplicada ao nó dedicado, pronta para
   quando uma trilha existir — nenhum som novo foi inventado aqui. */
const NEXUS_SOM_NIVEIS = { baixo: 0.15, normal: 0.35, alto: 0.6 };
const NEXUS_SOM_NIVEIS_ORDEM = ['baixo', 'normal', 'alto'];
const NEXUS_SOM_NIVEL_ROTULO = { baixo: 'Baixo', normal: 'Normal', alto: 'Alto' };
let nexusSomNivel = 'normal';
try { const nv = localStorage.nexus_som_volume; if (NEXUS_SOM_NIVEIS[nv]) nexusSomNivel = nv; } catch { /* sem localStorage */ }
let nexusMusicaNivel = 'normal';
let nexusMusicaMuda = false;
try {
    const nvm = localStorage.nexus_musica_volume;
    if (NEXUS_SOM_NIVEIS[nvm]) nexusMusicaNivel = nvm;
    nexusMusicaMuda = localStorage.nexus_musica === 'off';
} catch { /* sem localStorage */ }
let nexusSomMusicaGain = null; /* GainNode dedicado da música (sem fonte ainda) */
let nexusSomMudo = false;
try { nexusSomMudo = localStorage.nexus_som === 'off'; } catch { /* sem localStorage */ }
let nexusSomPronto = false; /* true depois do 1º gesto do jogador */
let nexusSomCtx = null; /* AudioContext único, criado só após o gesto */
let nexusSomMaster = null; /* GainNode mestre reutilizado */
let nexusSomUltimo = null; /* nome do último som tocado (gancho de teste) */
let nexusSomHistorico = []; /* nomes dos sons tocados, até 50 (gancho de teste) */

function nexusSomGarantirCtx() {
    if (nexusSomCtx) return nexusSomCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (typeof AC !== 'function') return null;
    try {
        nexusSomCtx = new AC();
        nexusSomMaster = nexusSomCtx.createGain();
        nexusSomMaster.gain.value = NEXUS_SOM_NIVEIS[nexusSomNivel] || NEXUS_SOM_VOLUME_MESTRE;
        nexusSomMaster.connect(nexusSomCtx.destination);
        /* ONDA 5 — ITEM 3 · nó dedicado da música, desacoplado do mestre dos efeitos. */
        nexusSomMusicaGain = nexusSomCtx.createGain();
        nexusSomMusicaGain.gain.value = nexusMusicaMuda ? 0 : (NEXUS_SOM_NIVEIS[nexusMusicaNivel] || NEXUS_SOM_VOLUME_MESTRE);
        nexusSomMusicaGain.connect(nexusSomCtx.destination);
    } catch { nexusSomCtx = null; nexusSomMaster = null; nexusSomMusicaGain = null; }
    return nexusSomCtx;
}
/* ONDA 5 — ITEM 3 · aplica o degrau de efeitos no nó mestre (se já existir). */
function nexusSomAplicarNivel() {
    if (nexusSomMaster && nexusSomCtx) {
        try { nexusSomMaster.gain.value = NEXUS_SOM_NIVEIS[nexusSomNivel] || NEXUS_SOM_VOLUME_MESTRE; } catch { /* sem áudio */ }
    }
}
function nexusSomDefinirNivel(nivel) {
    if (!NEXUS_SOM_NIVEIS[nivel]) return false;
    nexusSomNivel = nivel;
    try { localStorage.nexus_som_volume = nivel; } catch { /* sem localStorage */ }
    nexusSomAplicarNivel();
    nexusSomAtualizarBotoes();
    return true;
}
function nexusSomCiclarNivel() {
    const prox = NEXUS_SOM_NIVEIS_ORDEM[(NEXUS_SOM_NIVEIS_ORDEM.indexOf(nexusSomNivel) + 1) % NEXUS_SOM_NIVEIS_ORDEM.length];
    nexusSomDefinirNivel(prox);
    if (!nexusSomMudo) { nexusSomDesbloquear(); somClique(); }
    return prox;
}
/* ONDA 5 — ITEM 3 · música: degrau próprio + mudo próprio, sem tocar nos efeitos. */
function nexusMusicaAplicarNivel() {
    if (nexusSomMusicaGain && nexusSomCtx) {
        try { nexusSomMusicaGain.gain.value = nexusMusicaMuda ? 0 : (NEXUS_SOM_NIVEIS[nexusMusicaNivel] || NEXUS_SOM_VOLUME_MESTRE); } catch { /* sem áudio */ }
    }
}
function nexusMusicaDefinirNivel(nivel) {
    if (!NEXUS_SOM_NIVEIS[nivel]) return false;
    nexusMusicaNivel = nivel;
    nexusMusicaMuda = false;
    try { localStorage.nexus_musica_volume = nivel; localStorage.nexus_musica = 'on'; } catch { /* sem localStorage */ }
    nexusMusicaAplicarNivel();
    nexusSomAtualizarBotoes();
    return true;
}
function nexusMusicaCiclarNivel() {
    /* Desligado → Baixo → Normal → Alto → Desligado (o mudo da música vive aqui). */
    const ordem = ['desligado', 'baixo', 'normal', 'alto'];
    const atual = nexusMusicaMuda ? 'desligado' : nexusMusicaNivel;
    const prox = ordem[(ordem.indexOf(atual) + 1) % ordem.length];
    if (prox === 'desligado') {
        nexusMusicaMuda = true;
        try { localStorage.nexus_musica = 'off'; } catch { /* sem localStorage */ }
    } else nexusMusicaDefinirNivel(prox);
    nexusMusicaAplicarNivel();
    nexusSomAtualizarBotoes();
    return prox;
}
function nexusMusicaRotulo() {
    return nexusMusicaMuda ? 'Desligado' : (NEXUS_SOM_NIVEL_ROTULO[nexusMusicaNivel] || 'Normal');
}
/* O gesto do jogador libera o áudio (autoplay): cria o contexto uma
   única vez e retoma se o navegador o deixou suspenso. Se estava mudo,
   só marca o gesto — o contexto só nasce quando o som for ligado. */
function nexusSomDesbloquear() {
    if (nexusSomPronto && nexusSomCtx) return;
    nexusSomPronto = true;
    if (nexusSomMudo) return;
    const ctx = nexusSomGarantirCtx();
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try { const r = ctx.resume(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* sem áudio */ }
    }
}
/* Toca uma sequência de notas curtas. Cada nota: [freqHz, duracaoS,
   tipoOnda, volume, atrasoS, freqFinalHz?]. Nada toca antes do gesto,
   com o som mudo ou sem contexto — e o contexto nunca é recriado. */
function nexusSomTocar(nome, notas) {
    if (!nexusSomPronto || nexusSomMudo) return false;
    const ctx = nexusSomGarantirCtx();
    if (!ctx || !nexusSomMaster) return false;
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        try { const r = ctx.resume(); if (r && typeof r.catch === 'function') r.catch(() => {}); } catch { /* sem áudio */ }
    }
    const t0 = ctx.currentTime || 0;
    try {
        for (const [freq, dur, tipo, vol, atraso, freqFim] of notas) {
            const osc = ctx.createOscillator();
            const ganho = ctx.createGain();
            const inicio = t0 + (atraso || 0);
            osc.type = tipo || 'sine';
            osc.frequency.setValueAtTime(freq, inicio);
            if (freqFim) osc.frequency.exponentialRampToValueAtTime(freqFim, inicio + dur);
            ganho.gain.setValueAtTime(0.0001, inicio);
            ganho.gain.exponentialRampToValueAtTime(Math.max(0.01, vol || 0.4), inicio + 0.008);
            ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + dur);
            osc.connect(ganho); ganho.connect(nexusSomMaster);
            osc.start(inicio); osc.stop(inicio + dur + 0.02);
        }
    } catch { return false; }
    nexusSomUltimo = nome;
    nexusSomHistorico.push(nome);
    if (nexusSomHistorico.length > 50) nexusSomHistorico.shift();
    return true;
}
/* --- os 7 sons do jogo (volume moderado, todos sintetizados) --- */
function somComer() { if (!run) return false; return nexusSomTocar('comer', [[700, 0.07, 'sine', 0.5, 0, 420], [880, 0.06, 'sine', 0.35, 0.05]]); } /* "nhac" curto */
function somDourada() { return nexusSomTocar('dourada', [[523, 0.12, 'triangle', 0.45], [659, 0.12, 'triangle', 0.45, 0.06], [784, 0.12, 'triangle', 0.45, 0.12], [1046, 0.22, 'triangle', 0.5, 0.18], [1568, 0.18, 'sine', 0.25, 0.24]]); }
function somNivel() { return nexusSomTocar('nivel', [[440, 0.1, 'triangle', 0.45], [554, 0.1, 'triangle', 0.45, 0.07], [659, 0.1, 'triangle', 0.45, 0.14], [880, 0.22, 'triangle', 0.5, 0.21]]); }
function somDerrota() { return nexusSomTocar('derrota', [[330, 0.16, 'sawtooth', 0.2, 0, 262], [262, 0.16, 'sawtooth', 0.2, 0.13, 196], [196, 0.3, 'sawtooth', 0.2, 0.26, 131]]); }
function somVitoria() { return nexusSomTocar('vitoria', [[523, 0.12, 'triangle', 0.45], [659, 0.12, 'triangle', 0.45, 0.09], [784, 0.12, 'triangle', 0.45, 0.18], [1046, 0.14, 'triangle', 0.5, 0.27], [1318, 0.3, 'triangle', 0.5, 0.36]]); }
function somClique() { return nexusSomTocar('clique', [[1200, 0.03, 'square', 0.1]]); }
function somCombo() { if (!run) return false; return nexusSomTocar('combo', [[1046, 0.08, 'sine', 0.35], [1318, 0.08, 'sine', 0.35, 0.05], [1568, 0.14, 'sine', 0.35, 0.1]]); }
/* ONDA 1 — som: aviso curto do portal da Mitose (dois bipes subindo).
   Passa pelo nexusSomTocar, então respeita o mudo como os outros sons. */
function somAvisoPortal() { if (!run) return false; return nexusSomTocar('aviso-portal', [[880, 0.09, 'sine', 0.4], [1174, 0.12, 'sine', 0.4, 0.11]]); }
/* Mudo: alterna, salva a preferência e atualiza os dois botões. Ao
   ligar o som de novo, o contexto nasce/retoma na hora (o clique no
   botão já é um gesto do jogador). */
function nexusSomAlternarMudo() {
    nexusSomMudo = !nexusSomMudo;
    try { localStorage.nexus_som = nexusSomMudo ? 'off' : 'on'; } catch { /* sem localStorage */ }
    nexusSomAtualizarBotoes();
    if (!nexusSomMudo) { nexusSomDesbloquear(); somClique(); }
}
function nexusSomAtualizarBotoes() {
    const hud = typeof $ === 'function' ? $('nexusBtnSom') : null;
    if (hud) {
        hud.textContent = nexusSomMudo ? '🔇' : '🔊';
        hud.setAttribute('aria-label', nexusSomMudo ? 'Ativar o som' : 'Desativar o som');
        hud.title = nexusSomMudo ? 'Som: desligado' : 'Som: ligado';
    }
    const cfg = typeof $ === 'function' ? $('settingsSomValue') : null;
    if (cfg) cfg.textContent = nexusSomMudo ? 'Desligado' : 'Ligado';
    /* ONDA 5 — ITEM 3 · rótulos dos degraus de volume (efeitos e música, separados). */
    const cfgVol = typeof $ === 'function' ? $('settingsVolumeEfeitosValue') : null;
    if (cfgVol) cfgVol.textContent = nexusSomMudo ? 'Desligado' : (NEXUS_SOM_NIVEL_ROTULO[nexusSomNivel] || 'Normal');
    const cfgMus = typeof $ === 'function' ? $('settingsVolumeMusicaValue') : null;
    if (cfgMus) cfgMus.textContent = nexusMusicaRotulo();
    const cfgMusBtn = typeof $ === 'function' ? $('settingsVolumeMusica') : null;
    if (cfgMusBtn) cfgMusBtn.title = nexusMusicaMuda ? 'Música: desligada' : 'Música: ' + nexusMusicaRotulo();
}
/* Qualquer gesto do jogador (toque, clique, tecla) libera o áudio —
   cobre o INICIAR PARTIDA e todos os outros botões de entrada. */
if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('pointerdown', nexusSomDesbloquear, { passive: true });
    document.addEventListener('keydown', nexusSomDesbloquear);
    /* Clique em qualquer botão: som de clique discreto (só após o gesto). */
    document.addEventListener('click', (e) => {
        if (e && e.target && e.target.closest && e.target.closest('button')) somClique();
    }, true);
}
nexusSomAtualizarBotoes(); /* reflete a preferência salva ao abrir o jogo */
/* Gancho de inspeção/teste: estado do som sem tocar em nada. */
if (typeof window !== 'undefined') {
    window.__nexusSom = () => ({ pronto: nexusSomPronto, mudo: nexusSomMudo, contextoCriado: !!nexusSomCtx, ultimo: nexusSomUltimo, historico: nexusSomHistorico.slice(), nivel: nexusSomNivel, volumeEfeitos: NEXUS_SOM_NIVEIS[nexusSomNivel], nivelMusica: nexusMusicaNivel, musicaMuda: nexusMusicaMuda, volumeMusica: nexusMusicaMuda ? 0 : NEXUS_SOM_NIVEIS[nexusMusicaNivel] });
    if (window.__onda5) {
        window.__onda5.volume = () => window.__nexusSom();
        window.__onda5.definirVolumeEfeitos = nexusSomDefinirNivel;
        window.__onda5.ciclarVolumeEfeitos = nexusSomCiclarNivel;
        window.__onda5.definirVolumeMusica = nexusMusicaDefinirNivel;
        window.__onda5.ciclarVolumeMusica = nexusMusicaCiclarNivel;
    }
}
/* FIM — SISTEMA DE SOM (ITEM 1) */
/* Centros interpolados dos segmentos (mesma matemática do
   loop de desenho): usados pela espinha dorsal contínua e
   pelos indicadores diegéticos na cabeça. */
/* DRAGÃO ORIENTAL — centro interpolado de um segmento (mesma
   matemática de lerp com wrap do mapa de desenharUmaCobra e de
   nexusCentrosCorpo): devolve a posição {x, y} em células. Usado
   pela espinha e pela cauda do Dragão Lendário. */
function nexusInterpolarCentro(p, src, tLerp) {
    let gx = p.x, gy = p.y;
    if (src) {
        let dx = p.x - src.x, dy = p.y - src.y;
        if (dx > mapSize / 2) dx -= mapSize; else if (dx < -mapSize / 2) dx += mapSize;
        if (dy > mapSize / 2) dy -= mapSize; else if (dy < -mapSize / 2) dy += mapSize;
        gx = src.x + dx * tLerp; gy = src.y + dy * tLerp;
    }
    return { x: gx, y: gy };
}
function nexusCentrosCorpo(area, cell, tLerp) {
    return s.map((p, i) => {
        const src = (i === 0) ? prevS[0] : prevS[i - 1];
        let gx = p.x, gy = p.y;
        if (src) {
            let dx = p.x - src.x, dy = p.y - src.y;
            if (dx > mapSize / 2) dx -= mapSize; else if (dx < -mapSize / 2) dx += mapSize;
            if (dy > mapSize / 2) dy -= mapSize; else if (dy < -mapSize / 2) dy += mapSize;
            gx = src.x + dx * tLerp; gy = src.y + dy * tLerp;
        }
        const cd = cell * escalaAtual();
        return { x: area.x + gx * cell + cd / 2, y: area.y + gy * cell + cd / 2 };
    });
}
/* Cabeça redonda com olhos que olham para a maçã mais próxima
   (pupilas deslocadas na direção dela) e brilho discreto. */
function desenharCabecaNexus(px, py, cell, cabeca) {
    const cx = px + cell / 2, cy = py + cell / 2, r = cell * 0.52;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy - r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
    const vetores = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
    const f = vetores[dir] || [1, 0];
    const lado = [-f[1], f[0]];
    let alvo = null, melhor = Infinity;
    const cab = cabeca || s[0];
    const alvos = (rgbOn && rgb) ? foods.concat([rgb]) : foods;
    for (const a of alvos) {
        const d2 = (a.x - cab.x) * (a.x - cab.x) + (a.y - cab.y) * (a.y - cab.y);
        if (d2 < melhor) { melhor = d2; alvo = a; }
    }
    let pupila = [f[0], f[1]];
    if (alvo) {
        const dx = alvo.x - cab.x, dy = alvo.y - cab.y, m = Math.hypot(dx, dy) || 1;
        pupila = [dx / m, dy / m];
    }
    for (const sinal of [-1, 1]) {
        const ex = cx + f[0] * r * 0.34 + lado[0] * sinal * r * 0.42;
        const ey = cy + f[1] * r * 0.34 + lado[1] * sinal * r * 0.42;
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(ex, ey, r * 0.26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.arc(ex + pupila[0] * r * 0.1, ey + pupila[1] * r * 0.1, r * 0.13, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

/* =========================================================
   APLICAR TEMA
========================================================= */
function apply() {
    const t = T[theme] || T.Grama;
    theme = T[theme] ? theme : 'Grama';
    document.documentElement.style.setProperty('--bg', col(t[0]));
    document.documentElement.style.setProperty('--c2', col(t[2]));
    document.documentElement.style.setProperty('--border', col(t[3]));
    document.documentElement.style.setProperty('--text', '#fff');
    document.body.dataset.nexusTheme = theme;
    $('dh').textContent = diff;
}
apply();

function resize() {
    const r = cv.getBoundingClientRect();
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = r.width * d;
    cv.height = r.height * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
}
function getMapArea() {
    const r = cv.getBoundingClientRect();
    const menor = Math.min(r.width, r.height);
    const tamanho = menor * MAPA_TAMANHO_TELA;
    const cell = tamanho / mapSize;
    return { cell, size: tamanho, x: (r.width - tamanho) / 2, y: (r.height - tamanho) / 2 };
}
window.onresize = () => { resize(); if (presaAtivo) presaDraw(); else if (slitherAtivo) { slitherRedimensionar(); slitherDraw(); } else draw(); };

function rnd() {
    const margem = 3;
    return {
        x: Math.floor(margem + Math.random() * (mapSize - margem * 2)),
        y: Math.floor(margem + Math.random() * (mapSize - margem * 2))
    };
}
function formatarTempo(segundos) {
    const s = Math.max(0, Math.floor(segundos || 0));
    const m = Math.floor(s / 60), r = s % 60;
    return m + ':' + String(r).padStart(2, '0');
}
function obsKey(x, y) { return x + ',' + y; }
function isObstacle(p) { return obstacles.has(obsKey(p.x, p.y)); }
function normalizarCelula(c) {
    if (mapMode !== 'SemParede') return c;
    let x = c.x, y = c.y;
    if (x < 0) x = mapSize - 1;
    if (x >= mapSize) x = 0;
    if (y < 0) y = mapSize - 1;
    if (y >= mapSize) y = 0;
    return { x, y };
}
function celulasOcupadasPorSegmento(p) {
    const escala = escalaAtual();
    const base = [];
    for (let dx = 0; dx < escala; dx++) {
        for (let dy = 0; dy < escala; dy++) { base.push({ x: p.x + dx, y: p.y + dy }); }
    }
    return base.map(normalizarCelula);
}
function occupied(p) {
    return s.some(q => celulasOcupadasPorSegmento(q).some(c => c.x === p.x && c.y === p.y)) ||
        (s2 && s2.some(q => celulasOcupadasPorSegmento(q).some(c => c.x === p.x && c.y === p.y))) ||
        isObstacle(p) ||
        foods.some(f => f.x === p.x && f.y === p.y) ||
        (rgbOn && rgb && rgb.x === p.x && rgb.y === p.y) ||
        (macaDourada && macaDourada.x === p.x && macaDourada.y === p.y) ||
        (portalFusao && portalFusao.x === p.x && portalFusao.y === p.y) ||
        /* ONDA 4 — Pomar: maçã normal nunca nasce sobre semente, tronco ou maçã de árvore. */
        pomarSementes.some(sm => sm.x === p.x && sm.y === p.y) ||
        pomarArvores.some(a => (a.x === p.x && a.y === p.y) || a.macas.some(m => m.x === p.x && m.y === p.y)) ||
        (relogioLendaria && relogioLendaria.x === p.x && relogioLendaria.y === p.y);
}

function ajustarObstaculos() {
    obstacles.forEach(chave => {
        const [ox, oy] = chave.split(',').map(Number);
        if (ox >= mapSize || oy >= mapSize) obstacles.delete(chave);
    });
    const centro = Math.floor(mapSize / 2);
    const qtdAlvo = Math.floor(mapSize * mapSize * 0.0125);
    let tentativas = 0;
    while (obstacles.size < qtdAlvo && tentativas < 500) {
        tentativas++;
        const p = rnd();
        if (Math.abs(p.x - centro) < 4 && Math.abs(p.y - centro) < 4) continue;
        if (occupied(p)) continue;
        obstacles.add(obsKey(p.x, p.y));
    }
}
function prepararModoMapa() { if (mapMode === 'Obstaculos') ajustarObstaculos(); }

function velocidadeAtual() {
    const base = D[diff][0];
    /* [v36] sistema de nível 5% mais devagar: 1.4 -> 1.33 e 0.8 -> 0.76 */
    const fatorNivel = (mapMode === 'Velocidade') ? 1.33 : 0.76;
    let bonus = (level - 1) * fatorNivel;
    bonus += velocidadeExtraApple;
    if (efeitoTemporario && efeitoTemporario.tipo === 'velocidade' && gameTime < efeitoTemporario.ate) bonus += 6;
    let resultado = Math.min(base + bonus, base + 18);
    /* [v36] cada fase da história tem seu próprio ritmo */
    if (historiaAtiva && historiaVelocidadeMult) resultado *= historiaVelocidadeMult;
    /* ONDA 4 — Metamorfose: o estágio muda a velocidade (Filhote +15%,
       Adulta normal, Ancestral −15%). Fora do modo, fator 1 (sem efeito). */
    if (metamorfoseAtiva()) resultado *= METAMORFOSE_ESTAGIOS[metamorfoseEstagio].multVelocidade;
    const dv = devVal('velocidade');
    if (dv) resultado *= dv;
    return resultado;
}

function agendarProximoEventoCaos() { proximoEventoCaos = gameTime + 15 + Math.random() * 10; }
function dispararEventoCaos() {
    const eventos = ['velocidade', 'macaFugitiva', 'espelho'];
    const tipo = eventos[Math.floor(Math.random() * eventos.length)];
    if (tipo === 'velocidade') {
        efeitoTemporario = { tipo: 'velocidade', ate: gameTime + 4 };
        mensagemEvento = '⚡ Rajada de velocidade!';
    } else if (tipo === 'macaFugitiva') {
        if (foods.length) {
            const idx = Math.floor(Math.random() * foods.length);
            const nova = spawnUmaMaca();
            if (nova) foods[idx] = nova;
        }
        mensagemEvento = '🍎 Maçã fugitiva!';
    } else if (tipo === 'espelho') {
        efeitoTemporario = { tipo: 'espelho', ate: gameTime + 4 };
        mensagemEvento = '🔀 Controles invertidos!';
    }
    mensagemEventoAte = gameTime + 2.5;
    agendarProximoEventoCaos();
}
function direcaoAtiva(d) {
    const espelhoAtivo = mapMode === 'Espelho' ||
        (efeitoTemporario && efeitoTemporario.tipo === 'espelho' && gameTime < efeitoTemporario.ate);
    if (!espelhoAtivo) return d;
    const inverso = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
    return inverso[d];
}

function spawnUmaMaca() {
    let tentativas = 0, p;
    do {
        p = rnd();
        tentativas++;
        if (tentativas > 1000) return null;
    } while (occupied(p));
    p.nasceuEm = performance.now(); /* ITEM 2 — materialização ao nascer */
    return p;
}
function preencherMacas() {
    const alvo = quantidadeMacas();
    while (foods.length < alvo) {
        const p = spawnUmaMaca();
        if (!p) { if (run) end(); return; }
        foods.push(p);
    }
    if (foods.length > alvo) foods.length = alvo;
}
function spawnRgb() {
    const p = spawnUmaMaca();
    if (!p) { rgbOn = false; rgb = null; return; }
    rgb = p;
}

function reset() {
    mapSize = devVal('mapa') || ((historiaAtiva && historiaMapaInicial) ? historiaMapaInicial : MAPA_INICIAL);
    mapaInicialAtual = mapSize;
    const c = Math.floor(mapSize / 2), r = Math.floor(mapSize / 2);
    const escala = escalaAtual();
    s = [{ x: c, y: r }, { x: c - escala, y: r }, { x: c - escala * 2, y: r }];
    prevS = s.map(seg => ({ ...seg }));
    dir = 'RIGHT';
    next = 'RIGHT';
    grow = 0;
    score = 0;
    coinsThisRun = 0;
    nexusEstatPartida = { macas: 0, melhorCombo: 0 }; /* ONDA 5 — ITEM 7 · estatísticas zeradas por partida */
    nexusRecordeAnteriorPartida = 0;
    color = C[Math.floor(Math.random() * C.length)];
    rgbOn = false;
    rgb = null;
    nextRgbScore = 20;
    gameTime = 0;
    totalPaused = 0;
    pausedAt = 0;
    level = 1;
    velocidadeExtraApple = 0;
    efeitoTemporario = null;
    mensagemEvento = '';
    mensagemEventoAte = 0;
    proximoEventoCaos = 15 + Math.random() * 10;
    /* Mitose: estado zerado a cada partida; a primeira dourada só vem
       depois de ~18-26s para a cobra crescer antes de poder dividir. */
    s2 = null; prevS2 = []; grow2 = 0;
    macaDourada = null; portalFusao = null;
    proximaDouradaEm = 18 + Math.random() * 8;
    douradaExpiraEm = 0; proximoPortalEm = 0; portalExpiraEm = 0; portalAvisoDado = false;
    mitoseDivisoes = 0; mitoseFusoes = 0;
    mitoseMensagem = ''; mitoseMensagemAte = 0;
    /* ONDA 4 — Pomar / Metamorfose / Relógio Vivo: estado zerado a cada partida. */
    pomarSementes = []; pomarArvores = []; pomarPlantas = 0; pomarColheitas = 0;
    pomarMensagem = ''; pomarMensagemAte = 0;
    metamorfoseMacas = 0; metamorfoseEstagio = 0; metamorfoseAvisadoEm = -1;
    metamorfoseMensagem = ''; metamorfoseMensagemAte = 0;
    relogioLendaria = null; relogioLendariaExpiraEm = 0; relogioMacas = 0; relogioLendaria0333Dada = false;
    relogioMensagem = ''; relogioMensagemAte = 0;
    sortearMacaSecreta(); /* easter egg: ~1 em 20 partidas clássicas */
    /* DRAGÃO ORIENTAL — entrada na partida: brasas + anel dourado
       nos primeiros 900 ms (rearmado quando a contagem termina e a
       partida começa de verdade, para não expirar nos 3 s de contagem). */
    nexusEntradaDragaoInicio = (skin === 'DragaoLendario' && nexusEfeitosLigados()) ? performance.now() : 0;
    start = performance.now();
    lastMove = start;
    obstacles = new Set();
    foods = [];
    prepararModoMapa();
    preencherMacas();
}

function setDir(d) {
    const opposite = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' };
    if (opposite[dir] !== d) next = d;
}
/* ONDA 1 — input por `e.code`: a tecla é lida pela POSIÇÃO física
   (KeyW, ArrowUp, Space...), não pelo caractere — os controles
   funcionam igual em ABNT2, QWERTY, AZERTY e outros layouts. Teclas
   com Ctrl/Alt/Cmd, composição de IME e foco num campo de texto são
   ignoradas (antes um W digitado no nick também mexia na cobra); o
   Shift fica fora do bloqueio porque ele É o turbo da Arena. */
window.onkeydown = e => {
    const c = e.code;
    if (c === 'Escape' && !$('notasAtualizacao').classList.contains('hide')) { showScreen('home'); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const alvo = e.target;
    if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable)) return;
    if (presaAtivo) {
        if (c === 'ArrowUp' || c === 'KeyW') presaMirarTeclado(-Math.PI / 2);
        if (c === 'ArrowDown' || c === 'KeyS') presaMirarTeclado(Math.PI / 2);
        if (c === 'ArrowLeft' || c === 'KeyA') presaMirarTeclado(Math.PI);
        if (c === 'ArrowRight' || c === 'KeyD') presaMirarTeclado(0);
        if (c === 'Escape') togglePause();
        return;
    }
    /* NEXUS ARENA SNAKE (Fase 1): setas/WASD miram a direção (8 direções) e
       Shift ou Espaço segura o turbo. O mouse continua sendo o controle
       principal — a tecla só vale até o mouse se mover de novo. */
    if (slitherAtivo) {
        if (c === 'Escape') { togglePause(); return; }
        if (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'Space') { slitherTurboTecla = true; e.preventDefault(); return; }
        const angulosTecla = { ArrowUp: -Math.PI / 2, KeyW: -Math.PI / 2, ArrowDown: Math.PI / 2, KeyS: Math.PI / 2, ArrowLeft: Math.PI, KeyA: Math.PI, ArrowRight: 0, KeyD: 0 };
        if (c in angulosTecla) { slitherMirarTeclado(angulosTecla[c]); e.preventDefault(); }
        return;
    }
    /* ONDA 4 — Pomar: tecla E planta uma semente (custa 2 segmentos). */
    if (c === 'KeyE' && pomarAtivo()) { pomarPlantar(); return; }
    if (c === 'ArrowUp' || c === 'KeyW') setDir(direcaoAtiva('UP'));
    if (c === 'ArrowDown' || c === 'KeyS') setDir(direcaoAtiva('DOWN'));
    if (c === 'ArrowLeft' || c === 'KeyA') setDir(direcaoAtiva('LEFT'));
    if (c === 'ArrowRight' || c === 'KeyD') setDir(direcaoAtiva('RIGHT'));
    if (c === 'Escape') togglePause();
};

window.onkeyup = e => {
    const c = e.code;
    if (slitherAtivo && (c === 'ShiftLeft' || c === 'ShiftRight' || c === 'Space')) slitherTurboTecla = false;
};
let sx = 0, sy = 0;
let swipeAtivo = false;
cv.ontouchstart = e => { if (slitherAtivo || presaAtivo) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; swipeAtivo = false; };
cv.ontouchmove = e => {
    if (slitherAtivo || presaAtivo) return;
    e.preventDefault();
    if (swipeAtivo) return;
    const x = e.touches[0].clientX - sx;
    const y = e.touches[0].clientY - sy;
    if (Math.max(Math.abs(x), Math.abs(y)) < 20) return;
    if (Math.abs(x) > Math.abs(y)) setDir(direcaoAtiva(x > 0 ? 'RIGHT' : 'LEFT'));
    else setDir(direcaoAtiva(y > 0 ? 'DOWN' : 'UP'));
    swipeAtivo = true;
};
cv.ontouchend = e => { if (slitherAtivo || presaAtivo) return; e.preventDefault(); swipeAtivo = false; };
function configurarDpad() {
    const botoes = [
        { id: 'dpadUp', direcao: 'UP' }, { id: 'dpadDown', direcao: 'DOWN' },
        { id: 'dpadLeft', direcao: 'LEFT' }, { id: 'dpadRight', direcao: 'RIGHT' }
    ];
    botoes.forEach(b => {
        const btn = $(b.id);
        if (!btn) return;
        const acionar = e => {
            e.preventDefault();
            if (presaAtivo) {
                presaMirarTeclado({ UP: -Math.PI / 2, DOWN: Math.PI / 2, LEFT: Math.PI, RIGHT: 0 }[b.direcao]);
                return;
            }
            setDir(direcaoAtiva(b.direcao));
        };
        btn.addEventListener('pointerdown', acionar);
    });
}
configurarDpad();

function shrinkMap() {
    if (mapSize <= MAPA_MINIMO) return;
    mapSize -= 2;
    prepararModoMapa();
    foods = foods.filter(f => f.x < mapSize && f.y < mapSize && !isObstacle(f));
    preencherMacas();
    if (rgbOn && rgb && (rgb.x >= mapSize || rgb.y >= mapSize || isObstacle(rgb))) spawnRgb();
    if (macaSecreta && (macaSecreta.x >= mapSize || macaSecreta.y >= mapSize)) { macaSecreta = null; macaSecretaSorteada = false; }
}

/* =========================================================
   MITOSE — lógica do modo
========================================================= */
function mitoseAtiva() { return mapMode === 'Mitose' && !historiaAtiva; }
function clarearCor(hex, fator) {
    const a = hexParaRgb(hex);
    const m = v => Math.min(255, Math.round(v + (255 - v) * fator));
    return `rgb(${m(a[0])}, ${m(a[1])}, ${m(a[2])})`;
}
function mitoseAvisar(texto, segundos) { mitoseMensagem = texto; mitoseMensagemAte = gameTime + (segundos || 3); }
/* Leitura de estado para testes automatizados (somente leitura). */
window.__nexusMitose = () => ({
    modo: mapMode, ativa: mitoseAtiva(), dividida: !!s2,
    tamA: s.length, tamB: s2 ? s2.length : 0,
    cabecaA: s[0] ? { ...s[0] } : null, cabecaB: (s2 && s2[0]) ? { ...s2[0] } : null,
    dourada: macaDourada ? { ...macaDourada } : null,
    portal: portalFusao ? { ...portalFusao } : null,
    portalExpiraEm, portalAvisoDado, mitoseMensagem,
    score, divisoes: mitoseDivisoes, fusoes: mitoseFusoes, run
});
function agendarDourada() { proximaDouradaEm = gameTime + 30 + Math.random() * 15; }
/* A maçã secreta só vale nos 9 modos clássicos 2D (fora da História). */
const MODOS_CLASSICOS_2D = ['Classico', 'SemParede', 'Infinito', 'Velocidade', 'Tempo', 'Obstaculos', 'Caos', 'Espelho', 'Gigante'];
function macaSecretaPermitida() { return !historiaAtiva && MODOS_CLASSICOS_2D.includes(mapMode); }
function sortearMacaSecreta() {
    macaSecreta = null;
    macaSecretaSorteada = macaSecretaPermitida() && Math.random() < MACA_SECRETA_CHANCE;
    macaSecretaApareceEm = macaSecretaSorteada ? 10 + Math.random() * 35 : 0;
    macaSecretaExpiraEm = 0;
}
/* Gancho de teste: força o surgimento na próxima volta do loop. */
function forcarMacaSecreta() {
    if (!macaSecretaPermitida()) return false;
    macaSecretaSorteada = true; macaSecretaApareceEm = gameTime; macaSecreta = null;
    return true;
}
window.__nexusEasterEgg = () => ({
    permitida: macaSecretaPermitida(), sorteada: macaSecretaSorteada,
    maca: macaSecreta ? { ...macaSecreta } : null,
    apareceEm: macaSecretaApareceEm, expiraEm: macaSecretaExpiraEm, mapSize,
    gameTime, chance: MACA_SECRETA_CHANCE, duracao: MACA_SECRETA_DURACAO,
    bonusPontos: MACA_SECRETA_BONUS_PONTOS, bonusMoedas: MACA_SECRETA_BONUS_MOEDAS,
    easterEgg: (conquistaState.stats && conquistaState.stats.easterEgg) || 0,
    conquistas: ['misterio-dourado', 'easter-egg'].map(id => {
        const a = ACHIEVEMENT_DEFS.find(d => d.id === id);
        return { id, completa: a ? conquistaCompleta(a) : false, resgatada: conquistaState.claimed.includes(id) };
    })
});
function atualizarMacaSecreta() {
    if (!macaSecretaSorteada || !run) return;
    if (!macaSecreta && gameTime >= macaSecretaApareceEm) {
        /* Num canto do mapa (com 1 célula de folga da borda), livre de
           cobra, obstáculo, maçã normal, RGB e dourada da Mitose. */
        const cantos = [{ x: 1, y: 1 }, { x: mapSize - 2, y: 1 }, { x: 1, y: mapSize - 2 }, { x: mapSize - 2, y: mapSize - 2 }];
        for (let i = cantos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[cantos[i], cantos[j]] = [cantos[j], cantos[i]]; }
        const livre = cantos.find(c => !occupied(c));
        if (livre) { livre.nasceuEm = performance.now(); /* ITEM 2 — materialização ao nascer */ macaSecreta = livre; macaSecretaExpiraEm = gameTime + MACA_SECRETA_DURACAO; }
        else macaSecretaApareceEm = gameTime + 3; /* cantos ocupados: tenta de novo */
    } else if (macaSecreta && gameTime >= macaSecretaExpiraEm) {
        macaSecreta = null; macaSecretaSorteada = false; /* uma chance por partida */
    }
}
function comerMacaSecreta() {
    const posDourada = macaSecreta; /* ponto exato da maçã (ITEM 2) */
    score += MACA_SECRETA_BONUS_PONTOS;
    coinsThisRun += MACA_SECRETA_BONUS_MOEDAS;
    grow += 3;
    macaSecreta = null; macaSecretaSorteada = false;
    const st = conquistaStats();
    st.easterEgg = 1;
    salvarConquistas();
    if (posDourada) { /* ITEM 2 — explosão dourada + anel + "+50" dourado */
        nexusComerFeedback(posDourada.x, posDourada.y, { dourada: true });
        nexusFlutuanteComer(posDourada.x, posDourada.y, '+' + MACA_SECRETA_BONUS_PONTOS, true);
    }
    if (s.length) nexusBaforadaFogo(s[0].x, s[0].y); /* DRAGÃO ORIENTAL — baforada ao comer a dourada secreta */
    somDourada(); /* ITEM 1 — som: maçã dourada secreta (bem diferente da normal) */
    nexusPulsoCorpoDisparar(); /* ITEM 3 — pulso de brilho ao comer a dourada secreta */
    nexusBordaPulsoDisparar(true); /* ITEM 5 — pulso dourado na borda ao comer a dourada secreta */
    /* As duas conquistas secretas completam juntas: o toast dourado
       normal de conquista aparece na hora, uma por vez, na fila. */
    verificarNovasConquistas(true);
}
function atualizarMitose() {
    if (!mitoseAtiva() || !run) return;
    if (!macaDourada && gameTime >= proximaDouradaEm) {
        const p = spawnUmaMaca();
        if (p) { macaDourada = p; douradaExpiraEm = gameTime + 12; mitoseAvisar('🌟 Maçã dourada no mapa — coma para dividir!', 3); }
        else proximaDouradaEm = gameTime + 5;
    } else if (macaDourada && gameTime > douradaExpiraEm) {
        macaDourada = null; agendarDourada();
        mitoseAvisar('A maçã dourada sumiu... outra vem aí.', 2.5);
    }
    if (s2) {
        if (!portalFusao && gameTime >= proximoPortalEm) {
            const p = spawnUmaMaca();
            if (p) { portalFusao = p; portalExpiraEm = gameTime + 15; portalAvisoDado = false; mitoseAvisar('🌀 Portal de fusão aberto!', 3); }
            else proximoPortalEm = gameTime + 5;
        } else if (portalFusao && gameTime > portalExpiraEm) {
            portalFusao = null; proximoPortalEm = gameTime + 10; portalAvisoDado = false;
        } else if (portalFusao && !portalAvisoDado && gameTime > portalExpiraEm - 3) {
            /* ONDA 1 — aviso de expiração: uma vez só, nos últimos 3 s
               do portal (mensagem + bipe; o anel piscando e a contagem
               3·2·1 estão no desenho). */
            portalAvisoDado = true;
            mitoseAvisar('🌀 O portal de fusão fecha em 3 s!', 3);
            somAvisoPortal();
        }
    }
}
function dividirCobra() {
    if (s.length < 6) { mitoseAvisar('Cobra curta demais para se dividir.', 2.5); return false; }
    const meio = Math.ceil(s.length / 2);
    const qtdB = s.length - meio;
    /* A 2ª cobra nasce com a cabeça na antiga cauda e o corpo ATRÁS dela
       (sentido contrário ao movimento): se o corpo ficasse na frente, a
       cabeça morreria no próprio corpo no primeiro passo. O corpo é
       desenhado andando para trás a partir da cabeça, preferindo o
       sentido contrário ao movimento e desviando se a célula estiver
       ocupada ou fora do mapa. */
    const cabecaB = { ...s[s.length - 1] };
    const oposta = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' }[dir];
    const perp = (dir === 'UP' || dir === 'DOWN') ? ['LEFT', 'RIGHT'] : ['UP', 'DOWN'];
    const ordem = [oposta, perp[0], perp[1], dir];
    const passo = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };
    const ocupada = (x, y) => s.some(p => p.x === x && p.y === y) || s2.some(p => p.x === x && p.y === y);
    s2 = [cabecaB];
    let px = cabecaB.x, py = cabecaB.y;
    for (let i = 1; i < qtdB; i++) {
        let achou = false;
        for (const d of ordem) {
            const nx = px + passo[d][0], ny = py + passo[d][1];
            if (nx < 0 || nx >= mapSize || ny < 0 || ny >= mapSize) continue;
            if (ocupada(nx, ny)) continue;
            s2.push({ x: nx, y: ny });
            px = nx; py = ny; achou = true; break;
        }
        if (!achou) break; /* sem espaço: B nasce mais curta e A cresce o resto */
    }
    prevS2 = s2.map(seg => ({ ...seg }));
    s = s.slice(0, meio);
    prevS = s.map(seg => ({ ...seg }));
    grow = qtdB - s2.length; /* massa conservada: o que não coube em B vira crescimento de A */
    grow2 = 0;
    mitoseDivisoes++;
    proximoPortalEm = gameTime + 6;
    mitoseAvisar('✂️ Mitose! Duas cobras, um comando só!', 3.5);
    return true;
}
function fundirCobras(qual) {
    /* A cobra que tocou a dourada/portal fica; a outra é absorvida como
       crescimento gradual (a cauda cresce aos poucos, sem teleporte). */
    const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
    score += 15 * ptsBase;
    coinsThisRun += 4;
    if (qual === 'B') {
        grow = grow2 + s.length;    /* B fica: cresce com o tamanho da A */
        s = s2; prevS = prevS2;
    } else {
        grow += s2.length;          /* A fica: cresce com o tamanho da B */
    }
    s2 = null; prevS2 = []; grow2 = 0;
    portalFusao = null;
    mitoseFusoes++;
    criarExplosaoNexus(); ativarPulsoComidaNexus(); criarOndasNexus();
    mitoseAvisar('🌀 Fusão! As cobras viraram uma só, maior!', 3.5);
}
function comerMacaDourada(qual) {
    const posDourada = macaDourada; /* ponto exato da maçã (ITEM 2) */
    const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
    score += 10 * ptsBase;
    coinsThisRun += 4;
    macaDourada = null;
    agendarDourada();
    if (posDourada) { /* ITEM 2 — explosão dourada + anel + "+N" dourado */
        nexusComerFeedback(posDourada.x, posDourada.y, { dourada: true });
        nexusFlutuanteComer(posDourada.x, posDourada.y, '+' + (10 * ptsBase), true);
    }
    if (s.length) nexusBaforadaFogo(s[0].x, s[0].y); /* DRAGÃO ORIENTAL — baforada ao comer a dourada da Mitose */
    somDourada(); /* ITEM 1 — som: maçã dourada da Mitose */
    nexusPulsoCorpoDisparar(); /* ITEM 3 — pulso de brilho ao comer a dourada (Mitose) */
    nexusBordaPulsoDisparar(true); /* ITEM 5 — pulso dourado na borda ao comer a dourada (Mitose) */
    if (s2) fundirCobras(qual);
    else dividirCobra();
}

/* =========================================================
   ONDA 4 — POMAR NEXUS (1º modo novo)
   ---------------------------------------------------------
   Plantar custa 2 segmentos da cauda; a semente brota em 20 s
   como árvore com 3 maçãs, que fica até o fim da partida. A
   árvore NÃO bloqueia a cobra (a cobra passa por baixo dela) —
   o custo já foi pago ao plantar, não há segunda punição. As
   maçãs da árvore valem como maçã normal (pontos, crescimento,
   moedas, missão, combo). Teto de 6 plantas vivas para o desenho
   e as maçãs nunca pesarem por quadro.
========================================================= */
function pomarAtivo() { return mapMode === 'Pomar' && !historiaAtiva; }
function pomarAvisar(texto, segundos) { pomarMensagem = texto; pomarMensagemAte = gameTime + (segundos || 3); }
function pomarPlantar() {
    if (!pomarAtivo() || !run || paused) return false;
    if (s.length < POMAR_MIN_SEGMENTOS) { pomarAvisar(`A cobra precisa de ao menos ${POMAR_MIN_SEGMENTOS} segmentos para plantar — ela tem ${s.length}.`, 3); return false; }
    if (pomarSementes.length + pomarArvores.length >= POMAR_MAX_PLANTAS) { pomarAvisar(`O pomar já tem ${POMAR_MAX_PLANTAS} plantas — colha as maçãs das árvores.`, 3); return false; }
    const cauda = s[s.length - 1];
    s.length -= POMAR_CUSTO_SEGMENTOS;
    prevS = s.map(seg => ({ ...seg }));
    pomarSementes.push({ x: cauda.x, y: cauda.y, plantadaEm: gameTime });
    pomarPlantas++;
    pomarAvisar(`🌱 Semente enterrada (−${POMAR_CUSTO_SEGMENTOS} segmentos). A árvore brota em ${POMAR_TEMPO_BROTO_S} s!`, 3);
    somClique();
    return true;
}
function pomarAcharMacasArvore(x, y) {
    const macas = [];
    const viz = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [dx, dy] of viz) {
        if (macas.length >= POMAR_MACAS_POR_ARVORE) break;
        const p = { x: x + dx, y: y + dy };
        if (p.x < 0 || p.y < 0 || p.x >= mapSize || p.y >= mapSize) continue;
        if (occupied(p)) continue;
        p.nasceuEm = performance.now();
        macas.push(p);
    }
    return macas;
}
function atualizarPomar() {
    if (!pomarAtivo() || !run) return;
    for (let i = pomarSementes.length - 1; i >= 0; i--) {
        const sem = pomarSementes[i];
        if (gameTime - sem.plantadaEm >= POMAR_TEMPO_BROTO_S) {
            const macas = pomarAcharMacasArvore(sem.x, sem.y);
            if (!macas.length) { sem.plantadaEm = gameTime - POMAR_TEMPO_BROTO_S + 3; continue; } /* sem vizinho livre: tenta de novo em 3 s, sem gastar a semente */
            pomarSementes.splice(i, 1);
            pomarArvores.push({ x: sem.x, y: sem.y, macas, nasceuEm: performance.now() });
            pomarAvisar(`🌳 A árvore brotou — ${macas.length} maçã${macas.length === 1 ? '' : 's'}!`, 3);
            somNivel();
        }
    }
}
/* Maçã de árvore comida: vale como maçã normal (pontos, crescimento,
   moedas, missão, combo, gatilho da RGB) — só não entra em `foods`. */
function pomarComerSeHouver(celulasHead) {
    if (!pomarAtivo()) return false;
    for (const arv of pomarArvores) {
        const idx = arv.macas.findIndex(m => celulasHead.some(c => c.x === m.x && c.y === m.y));
        if (idx === -1) continue;
        const comida = arv.macas[idx];
        arv.macas.splice(idx, 1);
        if (!devAtivo() && !historiaAtiva) { registrarMetricaMissao('apples', (missionState.apples || 0) + 1); }
        const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
        score += devVal('valorMaca') ?? ptsBase;
        grow += devVal('crescimento') ?? ptsBase;
        coinsThisRun += devVal('moedasMaca') ?? 2;
        color = C[Math.floor(Math.random() * C.length)];
        pomarColheitas++;
        nexusComerFeedback(comida.x, comida.y);
        nexusAoComer(devVal('valorMaca') ?? ptsBase);
        if (!rgbOn && score >= nextRgbScore) { rgbOn = true; spawnRgb(); nextRgbScore += 10; }
        return true;
    }
    return false;
}
function pomarDesenhar(g, area, cell, agora) {
    if (!pomarSementes.length && !pomarArvores.length) return;
    const efeitos = nexusEfeitosLigados();
    for (const sem of pomarSementes) {
        const px = area.x + sem.x * cell, py = area.y + sem.y * cell;
        const prog = Math.min(1, Math.max(0, (gameTime - sem.plantadaEm) / POMAR_TEMPO_BROTO_S));
        /* Com EFEITOS off o broto fica parado num tamanho fixo (é a
           informação de que há uma semente ali, não animação); com
           EFEITOS on ele cresce com o progresso até brotar. */
        const esc = efeitos ? 0.45 + prog * 0.55 : 0.7;
        const cx = px + cell / 2, base = py + cell * 0.9;
        g.save();
        g.strokeStyle = '#7ed957';
        g.lineWidth = Math.max(1, cell * 0.08);
        g.beginPath(); g.moveTo(cx, base); g.lineTo(cx, base - cell * 0.45 * esc); g.stroke();
        g.fillStyle = '#7ed957';
        g.beginPath(); g.ellipse(cx - cell * 0.16 * esc, base - cell * 0.4 * esc, cell * 0.16 * esc, cell * 0.09 * esc, -0.5, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(cx + cell * 0.16 * esc, base - cell * 0.4 * esc, cell * 0.16 * esc, cell * 0.09 * esc, 0.5, 0, Math.PI * 2); g.fill();
        g.restore();
    }
    for (const arv of pomarArvores) {
        const px = area.x + arv.x * cell, py = area.y + arv.y * cell;
        const cx = px + cell / 2;
        g.save();
        /* Tronco + copa: só preenchimentos lisos, sem gradiente e sem
           brilho por sombra — a árvore é cenário, não pode custar quadro. */
        g.fillStyle = '#7a4a21';
        g.fillRect(px + cell * 0.42, py + cell * 0.45, cell * 0.16, cell * 0.55);
        g.fillStyle = '#3f9e4d';
        g.beginPath(); g.arc(cx, py + cell * 0.38, cell * 0.42, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#57b368';
        g.beginPath(); g.arc(cx - cell * 0.2, py + cell * 0.3, cell * 0.24, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + cell * 0.2, py + cell * 0.3, cell * 0.24, 0, Math.PI * 2); g.fill();
        g.restore();
        for (const m of arv.macas) {
            desenharMacaComNascimento(g, area.x + m.x * cell, area.y + m.y * cell, cell, agora, false, undefined, false, m.nasceuEm);
        }
    }
}
/* Leitura de estado para testes automatizados (somente leitura, salvo o
   forçador marcado — usado pela suíte test-pomar.cjs). */
window.__nexusPomar = () => ({
    modo: mapMode, ativo: pomarAtivo(),
    sementes: pomarSementes.map(sm => ({ ...sm })),
    arvores: pomarArvores.map(a => ({ x: a.x, y: a.y, macas: a.macas.map(m => ({ ...m })) })),
    plantas: pomarPlantas, colheitas: pomarColheitas,
    tamCobra: s.length, score, gameTime, run,
    custo: POMAR_CUSTO_SEGMENTOS, minSegmentos: POMAR_MIN_SEGMENTOS,
    tempoBroto: POMAR_TEMPO_BROTO_S, macasPorArvore: POMAR_MACAS_POR_ARVORE, maxPlantas: POMAR_MAX_PLANTAS,
    mensagem: pomarMensagem
});
window.__nexusPomarForcarBroto = () => { /* teste: a semente mais velha brota na próxima volta do loop */
    if (!pomarSementes.length) return false;
    pomarSementes[0].plantadaEm = gameTime - POMAR_TEMPO_BROTO_S;
    return true;
};

/* =========================================================
   ONDA 4 — METAMORFOSE (2º modo novo)
   ---------------------------------------------------------
   A cada 15 maçãs a cobra muda de estágio — Filhote (rápida,
   +15%), Adulta (normal) e Ancestral (lenta, −15%, e cresce +1
   segmento extra por maçã: o corpo alonga rápido, e manobrar
   uma cobra longa e lenta é o preço da idade). Crescer NÃO é
   grátis: a cada metamorfose a cobra troca de pele e perde 3
   segmentos (nunca abaixo de 3). O aviso chega 3 maçãs antes
   (e de novo faltando 1), e o HUD mostra o estágio e o progresso.
   A cor do estágio aparece no anel ao redor da cabeça (a cor
   base da cobra continua sendo sorteada a cada maçã, como nos
   outros modos — decisão do Diego pendente, ver auditoria §3a-4).
========================================================= */
function metamorfoseAtiva() { return mapMode === 'Metamorfose' && !historiaAtiva; }
function metamorfoseAvisar(texto, segundos) { metamorfoseMensagem = texto; metamorfoseMensagemAte = gameTime + (segundos || 3); }
function metamorfoseAoComer() {
    if (!metamorfoseAtiva()) return;
    metamorfoseMacas++;
    metamorfoseVerificarEstagio();
}
function metamorfoseVerificarEstagio() {
    if (!metamorfoseAtiva()) return false;
    const novo = Math.min(METAMORFOSE_ESTAGIOS.length - 1, Math.floor(metamorfoseMacas / METAMORFOSE_MACAS_POR_ESTAGIO));
    const faltam = METAMORFOSE_MACAS_POR_ESTAGIO - (metamorfoseMacas % METAMORFOSE_MACAS_POR_ESTAGIO);
    if (novo === metamorfoseEstagio) {
        if ((faltam === 3 || faltam === 1) && metamorfoseAvisadoEm !== metamorfoseMacas) {
            metamorfoseAvisadoEm = metamorfoseMacas;
            metamorfoseAvisar(`⚠️ Faltam ${faltam} maçã${faltam > 1 ? 's' : ''} para a metamorfose — a cobra vai trocar de pele (−${METAMORFOSE_CUSTO_PELE} segmentos).`, 3);
        }
        return false;
    }
    metamorfoseEstagio = novo;
    const est = METAMORFOSE_ESTAGIOS[novo];
    const perder = Math.min(METAMORFOSE_CUSTO_PELE, Math.max(0, s.length - 3));
    if (perder > 0) { s.length -= perder; prevS = s.map(seg => ({ ...seg })); }
    color = est.cor;
    metamorfoseAvisar(`🦋 Metamorfose! A cobra agora é ${est.nome}${novo === 2 ? ' — lenta, mas cresce +1 segmento extra por maçã' : novo === 1 ? ' — velocidade normal, corpo em equilíbrio' : ''} (troca de pele: −${perder} segmentos).`, 4);
    somNivel();
    return true;
}
/* Anel do estágio ao redor da cabeça (cor do estágio; informação,
   não animação — aparece com EFEITOS desligado também). */
function metamorfoseDesenharAnel(g, cabX, cabY, cell) {
    if (!metamorfoseAtiva()) return;
    const corEst = METAMORFOSE_ESTAGIOS[metamorfoseEstagio].cor;
    g.save();
    g.strokeStyle = corEst;
    g.globalAlpha = 0.9;
    g.lineWidth = Math.max(2, cell * 0.1);
    g.beginPath(); g.arc(cabX, cabY, cell * 0.85, 0, Math.PI * 2); g.stroke();
    g.restore();
}
window.__nexusMetamorfose = () => ({
    modo: mapMode, ativa: metamorfoseAtiva(),
    macas: metamorfoseMacas, estagio: metamorfoseEstagio,
    nomeEstagio: METAMORFOSE_ESTAGIOS[metamorfoseEstagio].nome,
    faltam: METAMORFOSE_MACAS_POR_ESTAGIO - (metamorfoseMacas % METAMORFOSE_MACAS_POR_ESTAGIO),
    tamCobra: s.length, score, velocidade: velocidadeAtual(), run,
    macasPorEstagio: METAMORFOSE_MACAS_POR_ESTAGIO, custoPele: METAMORFOSE_CUSTO_PELE,
    estagios: METAMORFOSE_ESTAGIOS.map(e => ({ ...e })),
    mensagem: metamorfoseMensagem
});
window.__nexusMetamorfoseDefinirMacas = (n) => { /* teste: ajusta o contador e aplica a regra de estágio */
    if (!metamorfoseAtiva()) return false;
    metamorfoseMacas = n;
    metamorfoseVerificarEstagio();
    return true;
};

/* =========================================================
   ONDA 4 — RELÓGIO VIVO (3º modo novo)
   ---------------------------------------------------------
   A arena segue a hora real do jogador (relógio do dispositivo):
   manhã (05–12) clara, tarde (12–18) quente, noite (18–05) escura
   com as maçãs valendo o dobro — a noite é desafio, não punição,
   e o dobro compensa a visibilidade menor. Às 03:33 nasce uma
   maçã lendária (+33 pts, +33 🪙, 20 s no mapa). SEM FOMO: a
   mesma lendária, com o mesmo bônus, nasce a cada 33 maçãs
   comidas na partida — quem não joga às 03:33 consegue igual.
   A hora aparece no HUD do modo; o período é só um véu estático
   (1 fillRect por quadro), sem animação e sem custo de FPS.
========================================================= */
function relogioVivoAtivo() { return mapMode === 'RelogioVivo' && !historiaAtiva; }
function relogioVivoAgora() {
    if (relogioHoraForcada) return { h: relogioHoraForcada.h, m: relogioHoraForcada.m };
    const d = new Date();
    return { h: d.getHours(), m: d.getMinutes() };
}
function relogioVivoPeriodo(hora) { return (hora >= 5 && hora < 12) ? 'manha' : (hora >= 12 && hora < 18) ? 'tarde' : 'noite'; }
function relogioVivoEhNoite() { return relogioVivoPeriodo(relogioVivoAgora().h) === 'noite'; }
function relogioVivoEh0333() { const a = relogioVivoAgora(); return a.h === 3 && a.m === 33; }
function relogioAvisar(texto, segundos) { relogioMensagem = texto; relogioMensagemAte = gameTime + (segundos || 3); }
function relogioSpawnLendaria(origem) {
    const p = spawnUmaMaca();
    if (!p) return false;
    relogioLendaria = p;
    relogioLendariaExpiraEm = gameTime + RELOGIO_LENDARIA_DURACAO_S;
    relogioAvisar(`🌟 Maçã lendária! ${origem === '03:33' ? 'São 03:33 — a Hora NEXUS!' : 'Você comeu 33 maçãs!'} Vale +${RELOGIO_LENDARIA_BONUS_PONTOS} pts — pegue antes que suma!`, 4);
    somDourada();
    return true;
}
function atualizarRelogioVivo() {
    if (!relogioVivoAtivo() || !run) return;
    if (relogioVivoEh0333() && !relogioLendaria && !relogioLendaria0333Dada) {
        relogioLendaria0333Dada = true;
        relogioSpawnLendaria('03:33');
    }
    if (relogioLendaria && gameTime > relogioLendariaExpiraEm) {
        relogioLendaria = null;
        relogioAvisar('A maçã lendária se apagou... outra nasce a cada 33 maçãs comidas.', 3);
    }
}
function relogioAoComer() {
    if (!relogioVivoAtivo()) return;
    relogioMacas++;
    if (relogioMacas % RELOGIO_LENDARIA_CADA_MACAS === 0 && !relogioLendaria) relogioSpawnLendaria('33');
}
function comerLendariaRelogio() {
    const pos = relogioLendaria;
    score += RELOGIO_LENDARIA_BONUS_PONTOS;
    coinsThisRun += RELOGIO_LENDARIA_BONUS_MOEDAS;
    grow += 3;
    relogioLendaria = null;
    if (pos) {
        nexusComerFeedback(pos.x, pos.y, { dourada: true });
        nexusFlutuanteComer(pos.x, pos.y, '+' + RELOGIO_LENDARIA_BONUS_PONTOS, true);
    }
    if (s.length) nexusBaforadaFogo(s[0].x, s[0].y); /* DRAGÃO ORIENTAL — baforada ao comer a lendária do Relógio Vivo */
    somDourada();
    nexusPulsoCorpoDisparar();
    nexusBordaPulsoDisparar(true);
    relogioAvisar(`🌟 Maçã lendária comida! +${RELOGIO_LENDARIA_BONUS_PONTOS} pts e +${RELOGIO_LENDARIA_BONUS_MOEDAS} 🪙`, 3);
}
window.__nexusRelogioVivo = () => {
    const agora = relogioVivoAgora();
    return {
        modo: mapMode, ativo: relogioVivoAtivo(),
        hora: agora.h, minuto: agora.m,
        periodo: relogioVivoPeriodo(agora.h), noite: relogioVivoEhNoite(), eh0333: relogioVivoEh0333(),
        lendaria: relogioLendaria ? { ...relogioLendaria } : null,
        lendariaExpiraEm: relogioLendariaExpiraEm,
        macas: relogioMacas, score, gameTime, run,
        bonusPontos: RELOGIO_LENDARIA_BONUS_PONTOS, bonusMoedas: RELOGIO_LENDARIA_BONUS_MOEDAS,
        duracaoLendaria: RELOGIO_LENDARIA_DURACAO_S, cadaMacas: RELOGIO_LENDARIA_CADA_MACAS,
        mensagem: relogioMensagem
    };
};
window.__nexusRelogioVivoDefinirHora = (h, m) => { relogioHoraForcada = { h, m }; return true; };
window.__nexusRelogioVivoLimparHora = () => { relogioHoraForcada = null; return true; };
window.__nexusRelogioVivoForcarLendaria = () => relogioSpawnLendaria('teste');

/* Passo da partida com a cobra dividida: as duas cobras recebem o MESMO
   comando (dir/next) e andam juntas, em paralelo — sem botão novo. Cada
   cabeça come, morre e pontua por conta própria; só a morte das duas
   encerra a partida. Como andam em paralelo com deslocamento constante,
   as cabeças nunca se encontram — por isso a fusão acontece no portal
   (ou com outra maçã dourada), e não cabeça com cabeça. */
function moverMitose() {
    prevS = s.map(seg => ({ ...seg }));
    prevS2 = s2.map(seg => ({ ...seg }));
    dir = next;
    const novaCabeca = seg => {
        const h = { ...seg[0] };
        if (dir === 'UP') h.y--;
        if (dir === 'DOWN') h.y++;
        if (dir === 'LEFT') h.x--;
        if (dir === 'RIGHT') h.x++;
        return h;
    };
    const foraDoMapa = h => celulasOcupadasPorSegmento(h).some(c => c.x < 0 || c.x >= mapSize || c.y < 0 || c.y >= mapSize);
    const bateuNoCorpo = (h, corpo, outra) => {
        const celulasHead = celulasOcupadasPorSegmento(h);
        const emCorpo = corpo.some((p, i) => {
            if (i === 0) return false;
            return celulasOcupadasPorSegmento(p).some(bc => celulasHead.some(hc => hc.x === bc.x && hc.y === bc.y));
        });
        const emOutra = outra.some(p => celulasOcupadasPorSegmento(p).some(bc => celulasHead.some(hc => hc.x === bc.x && hc.y === bc.y)));
        return emCorpo || emOutra;
    };
    const comerNaCelula = (h, qual) => {
        const celulasHead = celulasOcupadasPorSegmento(h);
        const naCelula = c => celulasHead.some(hc => hc.x === c.x && hc.y === c.y);
        const idxComida = foods.findIndex(f => naCelula(f));
        if (idxComida !== -1) {
            if (!devAtivo() && !historiaAtiva) { registrarMetricaMissao('apples', (missionState.apples || 0) + 1); }
            const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
            score += devVal('valorMaca') ?? ptsBase;
            if (qual === 'A') grow += devVal('crescimento') ?? ptsBase;
            else grow2 += devVal('crescimento') ?? ptsBase;
            coinsThisRun += devVal('moedasMaca') ?? 2;
            color = C[Math.floor(Math.random() * C.length)];
            const comida = foods[idxComida]; /* ponto exato da maçã (ITEM 2) */
            foods.splice(idxComida, 1);
            preencherMacas();
            nexusComerFeedback(comida.x, comida.y); /* ITEM 2 — explosão + anel */
            somComer(); /* ITEM 1 — som: comer maçã na Mitose */
            nexusPulsoCorpoDisparar(); /* ITEM 3 — pulso de brilho ao comer (Mitose) */
            nexusBordaPulsoDisparar(false); /* ITEM 5 — pulso de brilho na borda ao comer (Mitose) */
            if (!rgbOn && score >= nextRgbScore) { rgbOn = true; spawnRgb(); nextRgbScore += 10; }
            if (historiaAtiva) historiaMacasComidas++;
        }
        if (rgbOn && rgb && naCelula(rgb)) {
            const ptsBaseRgb = D[diff][1] * MULTIPLICADOR_MACA;
            const multRgb = devVal('multRgb') ?? 5;
            score += Math.round(multRgb * (devVal('valorMaca') ?? ptsBaseRgb));
            const ganho = Math.min(500, Math.round(multRgb * (devVal('crescimento') ?? ptsBaseRgb)));
            if (qual === 'A') grow += ganho; else grow2 += ganho;
            coinsThisRun += devVal('moedasRgb') ?? 4;
            color = C[Math.floor(Math.random() * C.length)];
            const rgbComida = rgb; /* ponto exato da maçã RGB (ITEM 2) */
            nexusComerFeedback(rgbComida.x, rgbComida.y); /* ITEM 2 — explosão + anel */
            rgbOn = false;
            rgb = null;
            if (foods.length) {
                const idxRealoca = Math.floor(Math.random() * foods.length);
                const novaPos = spawnUmaMaca();
                if (novaPos) foods[idxRealoca] = novaPos;
            }
            somComer(); /* ITEM 1 — som: comer maçã RGB na Mitose */
            nexusPulsoCorpoDisparar(); /* ITEM 3 — pulso de brilho ao comer (Mitose RGB) */
        }
        if (macaDourada && naCelula(macaDourada)) { comerMacaDourada(qual); return 'fundiu'; }
        if (portalFusao && naCelula(portalFusao)) { fundirCobras(qual); return 'fundiu'; }
        return null;
    };

    const hA = novaCabeca(s), hB = novaCabeca(s2);
    const morreA = foraDoMapa(hA) || celulasOcupadasPorSegmento(hA).some(isObstacle) || bateuNoCorpo(hA, s, s2.slice(1));
    /* Se A morreu, o corpo dela some — B não deve morrer batendo num cadáver. */
    const morreB = foraDoMapa(hB) || celulasOcupadasPorSegmento(hB).some(isObstacle) || bateuNoCorpo(hB, s2, morreA ? [] : s.slice(1));
    if (morreA && morreB) { end(); return; }

    if (!morreA) {
        s.unshift(hA);
        if (comerNaCelula(hA, 'A') === 'fundiu') return;
        if (grow > 0) grow--; else s.pop();
    }
    if (!s2) return; /* fusão pela cobra A (ou estado inválido): fim do passo */
    if (!morreB) {
        s2.unshift(hB);
        if (comerNaCelula(hB, 'B') === 'fundiu') return;
        if (grow2 > 0) grow2--; else s2.pop();
    }
    /* Morte de uma só: a sobrevivente vira a cobra única e a partida continua. */
    if (morreA) {
        s = s2; prevS = prevS2; grow = grow2;
        s2 = null; prevS2 = []; grow2 = 0;
        portalFusao = null;
        mitoseAvisar('💥 Uma cobra bateu — a outra continua!', 3.5);
    } else if (morreB) {
        s2 = null; prevS2 = []; grow2 = 0;
        portalFusao = null;
        mitoseAvisar('💥 Uma cobra bateu — a outra continua!', 3.5);
    }
}

function move() {
    if (s2) { moverMitose(); return; }
    prevS = s.map(seg => ({ ...seg }));
    dir = next;
    const escala = escalaAtual();
    const h = { ...s[0] };
    if (dir === 'UP') h.y--;
    if (dir === 'DOWN') h.y++;
    if (dir === 'LEFT') h.x--;
    if (dir === 'RIGHT') h.x++;

    if (mapMode === 'SemParede') {
        if (h.x < 0) h.x = mapSize - 1;
        if (h.x >= mapSize) h.x = 0;
        if (h.y < 0) h.y = mapSize - 1;
        if (h.y >= mapSize) h.y = 0;
    } else {
        const foraDosLimites = celulasOcupadasPorSegmento(h).some(c => c.x < 0 || c.x >= mapSize || c.y < 0 || c.y >= mapSize);
        if (foraDosLimites) { end(); return; }
    }

    const celulasHead = celulasOcupadasPorSegmento(h);
    const colidiuObstaculo = celulasHead.some(c => isObstacle(c));
    const ignoraAte = escala > 1 ? escala * 2 : 0;
    const colidiuCorpo = s.some((p, i) => {
        if (i === 0) return false;
        if (escala > 1 && i <= ignoraAte) return false;
        const celulasCorpo = celulasOcupadasPorSegmento(p);
        return celulasCorpo.some(bc => celulasHead.some(hc => hc.x === bc.x && hc.y === bc.y));
    });
    if (colidiuObstaculo || colidiuCorpo) { end(); return; }

    s.unshift(h);

    const idxComida = foods.findIndex(f => celulasHead.some(c => c.x === f.x && c.y === f.y));
    if (idxComida !== -1) {
        if (!devAtivo() && !historiaAtiva) { registrarMetricaMissao('apples', (missionState.apples || 0) + 1); }
        const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
        score += devVal('valorMaca') ?? ptsBase;
        if (relogioVivoAtivo() && relogioVivoEhNoite()) score += devVal('valorMaca') ?? ptsBase; /* ONDA 4 — Relógio Vivo: à noite a maçã vale o dobro */
        grow += devVal('crescimento') ?? ptsBase;
        if (metamorfoseAtiva() && metamorfoseEstagio === 2) grow += METAMORFOSE_ESTAGIOS[2].crescimentoExtra; /* ONDA 4 — Metamorfose: Ancestral cresce +1 segmento extra por maçã */
        coinsThisRun += devVal('moedasMaca') ?? 2;
        color = C[Math.floor(Math.random() * C.length)];
        if (mapMode === 'Velocidade') velocidadeExtraApple = Math.min(velocidadeExtraApple + 0.3, 10);
        const comida = foods[idxComida]; /* ponto exato da maçã (ITEM 2) */
        foods.splice(idxComida, 1);
        preencherMacas();
        nexusComerFeedback(comida.x, comida.y); /* ITEM 2 — explosão + anel */
        nexusAoComer(devVal('valorMaca') ?? ptsBase);
        if (metamorfoseAtiva()) metamorfoseAoComer(); /* ONDA 4 — Metamorfose: conta a maçã para o estágio */
        if (relogioVivoAtivo()) relogioAoComer(); /* ONDA 4 — Relógio Vivo: conta a maçã para a lendária de 33 */
        if (!rgbOn && score >= nextRgbScore) { rgbOn = true; spawnRgb(); nextRgbScore += 10; }
        if (historiaAtiva) historiaMacasComidas++;
    }

    /* ONDA 4 — Pomar: maçã de árvore comida no passo. */
    if (pomarAtivo()) pomarComerSeHouver(celulasHead);

    if (rgbOn && rgb && celulasHead.some(c => c.x === rgb.x && c.y === rgb.y)) {
        const ptsBaseRgb = D[diff][1] * MULTIPLICADOR_MACA;
        const multRgb = devVal('multRgb') ?? 5;
        score += Math.round(multRgb * (devVal('valorMaca') ?? ptsBaseRgb));
        grow += Math.min(500, Math.round(multRgb * (devVal('crescimento') ?? ptsBaseRgb)));
        coinsThisRun += devVal('moedasRgb') ?? 4;
        color = C[Math.floor(Math.random() * C.length)];
        const rgbComida = rgb; /* ponto exato da maçã RGB (ITEM 2) */
        nexusComerFeedback(rgbComida.x, rgbComida.y); /* ITEM 2 — explosão + anel */
        rgbOn = false;
        rgb = null;
        if (foods.length) {
            const idxRealoca = Math.floor(Math.random() * foods.length);
            const novaPos = spawnUmaMaca();
            if (novaPos) foods[idxRealoca] = novaPos;
        }
        nexusAoComer(Math.round(multRgb * (devVal('valorMaca') ?? ptsBaseRgb)));
    }

    /* Easter egg: a cobra come a maçã dourada secreta (só no clássico 2D). */
    if (macaSecreta && celulasHead.some(c => c.x === macaSecreta.x && c.y === macaSecreta.y)) {
        comerMacaSecreta();
    }

    /* ONDA 4 — Relógio Vivo: a cobra come a maçã lendária. */
    if (relogioLendaria && celulasHead.some(c => c.x === relogioLendaria.x && c.y === relogioLendaria.y)) {
        comerLendariaRelogio();
    }

    /* Mitose: a cobra inteira também come a dourada — e é aqui que ela se divide. */
    if (macaDourada && celulasHead.some(c => c.x === macaDourada.x && c.y === macaDourada.y)) {
        comerMacaDourada('A');
        if (s2) return; /* dividiu: passo encerrado com as duas cobras no lugar */
    }

    if (grow > 0) grow--; else s.pop();
}

/* =========================================================
   DESENHAR MAÇÃ
========================================================= */
function desenharMaca(gM, mx, my, cellM, tempoM, semGlow, hueM, destaque) {
    const pulsoM = Math.sin(tempoM / 320 + (mx + my) * 0.35) * 0.5 + 0.5;
    const cxa = mx + cellM / 2;
    const cya = my + cellM * 0.56;
    const raio = cellM * (0.29 + pulsoM * 0.025);
    const eRgb = typeof hueM === 'number';
    const hue = eRgb ? hueM : 0;
    /* ONDA 1 — a maçã é o maior criador de gradientes por quadro
       (28 maçãs no Clássico, 1 por maçã por quadro): o brilho radial
       é cacheado por (célula, cor, pulso quantizado) em coordenadas
       locais, com o arco desenhado sob translate. O raio desenhado
       continua exato; só a geometria do gradiente é quantizada
       (passo 0.05 px numa célula de 20 px — invisível). */
    const brilhoM = nexusGradiente('Maca|' + cellM + '|' + (eRgb ? 'rgb' + Math.round(hue / 6) : 'vermelha') + '|' + Math.round(pulsoM * 10), () => {
        const gr = gM.createRadialGradient(cellM / 2 - raio * 0.3, cellM * 0.56 - raio * 0.35, raio * 0.15, cellM / 2, cellM * 0.56, raio * 1.15);
        if (eRgb) {
            gr.addColorStop(0, `hsl(${hue}, 95%, 68%)`);
            gr.addColorStop(0.45, `hsl(${hue}, 85%, 50%)`);
            gr.addColorStop(1, `hsl(${(hue + 40) % 360}, 80%, 28%)`);
        } else {
            gr.addColorStop(0, '#ff6b5e');
            gr.addColorStop(0.45, '#e8262f');
            gr.addColorStop(1, '#9c0f18');
        }
        return gr;
    });
    gM.save(); gM.translate(mx, my);
    gM.fillStyle = brilhoM;
    gM.beginPath();
    gM.arc(cellM / 2, cellM * 0.56, raio, 0, Math.PI * 2);
    gM.fill();
    gM.restore();
    /* Contorno neon: anel claro em volta da maçã para ela saltar aos
       olhos em qualquer tema (Lava, Monocromo, Neon...). Barato: 2
       traços por maçã, sem shadowBlur. A maçã mais próxima da cobra
       (destaque) pulsa mais forte, guiando o jogador até ela. */
    const anelRaio = raio * (1.3 + pulsoM * 0.06 + (destaque ? 0.12 + Math.sin(tempoM / 160) * 0.07 : 0));
    gM.strokeStyle = eRgb ? `hsla(${hue}, 100%, 72%, .95)` : 'rgba(255, 215, 90, .95)';
    gM.lineWidth = Math.max(1.5, cellM * 0.07);
    gM.beginPath();
    gM.arc(cxa, cya, anelRaio, 0, Math.PI * 2);
    gM.stroke();
    gM.strokeStyle = 'rgba(255, 255, 255, .55)';
    gM.lineWidth = Math.max(1, cellM * 0.04);
    gM.beginPath();
    gM.arc(cxa, cya, anelRaio * 0.88, 0, Math.PI * 2);
    gM.stroke();
    /* ONDA 5 — ITEM 2 · anel duplo: neste tema a maçã vermelha tem
       contraste < 3:1 contra o chão (ver CONTRASTE_MACA_TEMA) — um
       anel externo extra, branco e grosso, reforça a fronteira da
       fruta sem mudar a cor do tema. Só na maçã vermelha (as RGB e
       douradas têm matiz próprio) e só 1 traço a mais por maçã. É
       legibilidade, não efeito: desenha mesmo com EFEITOS off. */
    if (!eRgb && typeof theme !== 'undefined' && typeof macaAnelDuploTema === 'function' && macaAnelDuploTema(theme)) {
        gM.strokeStyle = 'rgba(255, 255, 255, .85)';
        gM.lineWidth = Math.max(2, cellM * 0.09);
        gM.beginPath();
        gM.arc(cxa, cya, anelRaio * 1.22, 0, Math.PI * 2);
        gM.stroke();
    }
    gM.fillStyle = eRgb ? `hsla(${(hue + 60) % 360}, 100%, 88%, .5)` : 'rgba(255, 255, 255, .48)';
    gM.beginPath();
    gM.ellipse(cxa - raio * 0.34, cya - raio * 0.32, raio * 0.24, raio * 0.15, -0.6, 0, Math.PI * 2);
    gM.fill();
    if (semGlow) return;
    gM.strokeStyle = eRgb ? `hsl(${(hue + 20) % 360}, 60%, 25%)` : '#5c3a12';
    gM.lineWidth = Math.max(1, cellM * 0.05);
    gM.lineCap = 'round';
    gM.beginPath();
    gM.moveTo(cxa, cya - raio * 0.82);
    gM.quadraticCurveTo(cxa + raio * 0.08, cya - raio * 1.15, cxa + raio * 0.22, cya - raio * 1.28);
    gM.stroke();
    gM.lineCap = 'butt';
    gM.fillStyle = eRgb ? `hsl(${(hue + 90) % 360}, 65%, 35%)` : '#3f8c1e';
    gM.beginPath();
    gM.ellipse(cxa + raio * 0.52, cya - raio * 1.1, raio * 0.4, raio * 0.18, -0.5, 0, Math.PI * 2);
    gM.fill();
}

/* =========================================================
   CENÁRIOS ANIMADOS DOS TEMAS

   O fundo estático de cada tema (montanhas, silhuetas,
   gradientes, luzes) é desenhado UMA vez em um canvas
   invisível e colado por drawImage a cada quadro. Por
   cima passam só as partículas animadas (chuva, brasas,
   pétalas...). Cenário rico sem pesar no celular.
========================================================= */
/* =========================================================
   CENÁRIO ANIMADO DO TEMA (apenas Cosmos)

   [v36] Os outros 5 cenários animados (Abismo, Vulcão,
   Tempestade, Retrô, Sakura) foram removidos — só o Cosmos
   ficou, com fundo estático cacheado + elementos animados.
========================================================= */

/* Cenário do tema Cosmos: nebulosas, estrelas titilando,
   buraco negro com disco de acreção girando e um planeta
   distante com anel — tudo animado atrás da partida.
   Os gradientes caros são criados UMA vez (cache) e
   reutilizados a cada quadro. */
let cosmosCache = { chave: '', nebulosas: [], halo: null, nucleo: null, esfera: null, galaxias: [], bhx: 0, bhy: 0, raioB: 0, plx: 0, ply: 0, raioP: 0 };
function desenharCosmos(area, cell) {
    const agora = Date.now();
    const rnd = n => {
        const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
    };
    const chave = [Math.round(area.x), Math.round(area.y), Math.round(area.size), Math.round(cell)].join('|');
    if (cosmosCache.chave !== chave) {
        cosmosCache = { chave, nebulosas: [], halo: null, nucleo: null, esfera: null, galaxias: [], bhx: 0, bhy: 0, raioB: 0, plx: 0, ply: 0, raioP: 0 };
        cosmosCache.nebulosas = [[0.28, 0.6, [120, 60, 220], 0.16, 0.36],
         [0.78, 0.22, [60, 110, 230], 0.15, 0.3],
         [0.55, 0.85, [200, 70, 160], 0.12, 0.26],
         [0.12, 0.18, [40, 190, 180], 0.11, 0.2],
         [0.9, 0.55, [90, 60, 200], 0.12, 0.24],
         [0.4, 0.4, [160, 100, 255], 0.09, 0.3]].map(nb => {
            const nx = area.x + area.size * nb[0];
            const ny = area.y + area.size * nb[1];
            const nr = area.size * nb[4];
            const neb = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
            neb.addColorStop(0, `rgba(${nb[2][0]}, ${nb[2][1]}, ${nb[2][2]}, ${nb[3]})`);
            neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
            return { grad: neb, x: nx, y: ny, r: nr };
        });
        cosmosCache.bhx = area.x + area.size * (0.2 + rnd(7) * 0.12);
        cosmosCache.bhy = area.y + area.size * (0.3 + rnd(17) * 0.12);
        cosmosCache.raioB = cell * 2.6;
        const haloB = ctx.createRadialGradient(cosmosCache.bhx, cosmosCache.bhy, cosmosCache.raioB, cosmosCache.bhx, cosmosCache.bhy, cosmosCache.raioB * 2.6);
        haloB.addColorStop(0, 'rgba(120, 80, 255, .18)');
        haloB.addColorStop(0.5, 'rgba(60, 30, 140, .08)');
        haloB.addColorStop(1, 'rgba(0, 0, 0, 0)');
        cosmosCache.halo = haloB;
        const nucleo = ctx.createRadialGradient(cosmosCache.bhx, cosmosCache.bhy, cosmosCache.raioB * 0.15, cosmosCache.bhx, cosmosCache.bhy, cosmosCache.raioB);
        nucleo.addColorStop(0, 'rgba(0, 0, 0, 1)');
        nucleo.addColorStop(0.72, 'rgba(2, 0, 10, .96)');
        nucleo.addColorStop(1, 'rgba(20, 8, 50, 0)');
        cosmosCache.nucleo = nucleo;
        cosmosCache.plx = area.x + area.size * 0.8;
        cosmosCache.ply = area.y + area.size * 0.74;
        cosmosCache.raioP = cell * 1.5;
        const esfera = ctx.createRadialGradient(cosmosCache.plx - cosmosCache.raioP * 0.35, cosmosCache.ply - cosmosCache.raioP * 0.35, cosmosCache.raioP * 0.15, cosmosCache.plx, cosmosCache.ply, cosmosCache.raioP);
        esfera.addColorStop(0, '#7ab8ff');
        esfera.addColorStop(0.6, '#2c4a9e');
        esfera.addColorStop(1, '#101a3c');
        cosmosCache.esfera = esfera;
        cosmosCache.galaxias = [0, 1, 2].map(gal => {
            const rgG = cell * (1.1 + gal * 0.4);
            const nucleoG = ctx.createRadialGradient(0, 0, 0, 0, 0, rgG * 0.35);
            nucleoG.addColorStop(0, 'rgba(255, 245, 220, .5)');
            nucleoG.addColorStop(1, 'rgba(255, 245, 220, 0)');
            return nucleoG;
        });
    }
    const C = cosmosCache;
    C.nebulosas.forEach((nb, idxN) => {
        const respira = 1 + Math.sin(agora / 4200 + idxN * 2.1);
        ctx.globalAlpha = 0.75 + respira * 0.12;
        ctx.fillStyle = nb.grad;
        ctx.fillRect(nb.x - nb.r, nb.y - nb.r, nb.r * 2, nb.r * 2);
    });
    ctx.globalAlpha = 1;
    for (let st = 0; st < 50; st++) {
        const xs = area.x + rnd(st + 1) * (area.size - cell * 2) + cell;
        const ys = area.y + rnd(st + 51) * (area.size - cell * 2) + cell;
        const tit = Math.sin(agora / (250 + (st % 5) * 90) + st * 2.4) * 0.5 + 0.5;
        const classe = st % 9;
        const tam = Math.max(1, cell * (classe === 0 ? 0.15 : classe < 3 ? 0.11 : 0.07));
        const corE = classe === 0 ? `rgba(200, 220, 255, ${0.35 + tit * 0.6})`
            : classe === 3 ? `rgba(255, 230, 190, ${0.3 + tit * 0.55})`
            : `rgba(255, 255, 255, ${0.18 + tit * 0.55})`;
        ctx.fillStyle = corE;
        ctx.fillRect(xs, ys, tam, tam);
        if (classe === 0) {
            ctx.fillStyle = `rgba(200, 220, 255, ${0.12 + tit * 0.15})`;
            ctx.fillRect(xs - tam * 0.9, ys + tam * 0.3, tam * 2.8, tam * 0.4);
            ctx.fillRect(xs + tam * 0.3, ys - tam * 0.9, tam * 0.4, tam * 2.8);
        }
    }
    for (let gal = 0; gal < 3; gal++) {
        const gx = area.x + area.size * (0.1 + rnd(gal * 13 + 700) * 0.8);
        const gy = area.y + area.size * (0.1 + rnd(gal * 13 + 800) * 0.8);
        const rg = cell * (1.1 + gal * 0.4);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(agora / (16000 + gal * 7000));
        for (let braco = 0; braco < 2; braco++) {
            ctx.strokeStyle = `rgba(${170 + braco * 40}, ${180 + braco * 20}, 255, .22)`;
            ctx.lineWidth = Math.max(1, cell * 0.07);
            ctx.beginPath();
            for (let espir = 0; espir <= 10; espir++) {
                const angE = espir / 10 * Math.PI * 1.4 + braco * Math.PI;
                const raioE = rg * espir / 10;
                const px2 = Math.cos(angE) * raioE;
                const py2 = Math.sin(angE) * raioE * 0.55;
                if (espir === 0) ctx.moveTo(px2, py2);
                else ctx.lineTo(px2, py2);
            }
            ctx.stroke();
        }
        ctx.fillStyle = C.galaxias[gal];
        ctx.beginPath();
        ctx.arc(0, 0, rg * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    for (let cons = 0; cons < 3; cons++) {
        const baseX = area.x + area.size * (0.14 + rnd(cons * 9 + 90) * 0.68);
        const baseY = area.y + area.size * (0.14 + rnd(cons * 9 + 130) * 0.6);
        const escalaC = cell * 2.6;
        const pontos = [];
        for (let pt = 0; pt < 5; pt++) {
            pontos.push([
                baseX + (rnd(cons * 31 + pt * 7 + 200) - 0.5) * escalaC * 3,
                baseY + (rnd(cons * 31 + pt * 7 + 300) - 0.5) * escalaC * 3
            ]);
        }
        const faseC = Math.floor((agora / 1000 + cons * 3) % 9);
        ctx.lineWidth = Math.max(1, cell * 0.035);
        for (let seg = 0; seg < 4; seg++) {
            const acesaSeg = faseC > seg;
            ctx.strokeStyle = `rgba(190, 210, 255, ${acesaSeg ? 0.4 : 0.08})`;
            ctx.beginPath();
            ctx.moveTo(pontos[seg][0], pontos[seg][1]);
            ctx.lineTo(pontos[seg + 1][0], pontos[seg + 1][1]);
            ctx.stroke();
        }
        pontos.forEach((ptC, idxC) => {
            const acesaPt = faseC > idxC;
            const titC = Math.sin(agora / 300 + idxC * 3 + cons) * 0.5 + 0.5;
            ctx.fillStyle = `rgba(230, 240, 255, ${acesaPt ? 0.55 + titC * 0.45 : 0.2 + titC * 0.15})`;
            const tamC = Math.max(1.5, cell * (acesaPt ? 0.1 : 0.07));
            ctx.fillRect(ptC[0] - tamC / 2, ptC[1] - tamC / 2, tamC, tamC);
        });
    }
    const ciclo = Math.floor(agora / 9000);
    const prog = (agora % 9000) / 950;
    if (prog < 1) {
        const inicioX = area.x + area.size * (0.08 + rnd(ciclo * 3 + 400) * 0.6);
        const inicioY = area.y + area.size * (0.06 + rnd(ciclo * 3 + 500) * 0.35);
        const vel = area.size * 0.3;
        const cxS = inicioX + vel * prog;
        const cyS = inicioY + vel * prog * 0.55;
        const caudaS = vel * 0.16;
        const rastro = ctx.createLinearGradient(cxS - caudaS, cyS - caudaS * 0.55, cxS, cyS);
        rastro.addColorStop(0, 'rgba(255, 255, 255, 0)');
        rastro.addColorStop(1, 'rgba(210, 235, 255, .9)');
        ctx.strokeStyle = rastro;
        ctx.lineWidth = Math.max(1, cell * 0.06);
        ctx.beginPath();
        ctx.moveTo(cxS - caudaS, cyS - caudaS * 0.55);
        ctx.lineTo(cxS, cyS);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cxS - cell * 0.04, cyS - cell * 0.04, Math.max(1.5, cell * 0.08), Math.max(1.5, cell * 0.08));
    }
    const angCom = agora / 22000;
    const ccx = area.x + area.size / 2;
    const ccy = area.y + area.size / 2;
    const raioOrbX = area.size * 0.4;
    const raioOrbY = area.size * 0.32;
    for (let k = 6; k >= 0; k--) {
        const angK = angCom - k * 0.035;
        const cxK = ccx + Math.cos(angK) * raioOrbX;
        const cyK = ccy + Math.sin(angK) * raioOrbY;
        ctx.fillStyle = `rgba(150, 210, 255, ${0.5 * (1 - k / 7)})`;
        ctx.beginPath();
        ctx.arc(cxK, cyK, Math.max(1, cell * (k === 0 ? 0.13 : 0.1 - k * 0.012)), 0, Math.PI * 2);
        ctx.fill();
    }
    const bhx = C.bhx, bhy = C.bhy, raioB = C.raioB;
    ctx.fillStyle = C.halo;
    ctx.fillRect(bhx - raioB * 2.6, bhy - raioB * 2.6, raioB * 5.2, raioB * 5.2);
    ctx.save();
    ctx.translate(bhx, bhy);
    ctx.rotate(agora / 2600);
    for (let anel = 0; anel < 3; anel++) {
        ctx.strokeStyle = anel === 0
            ? 'rgba(255, 170, 70, .85)'
            : anel === 1
                ? 'rgba(210, 130, 255, .6)'
                : 'rgba(130, 170, 255, .38)';
        ctx.lineWidth = Math.max(1, cell * (0.15 - anel * 0.04));
        ctx.beginPath();
        ctx.ellipse(0, 0, raioB * (1.05 + anel * 0.4), raioB * (0.42 + anel * 0.2), 0.35, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = C.nucleo;
    ctx.beginPath();
    ctx.arc(bhx, bhy, raioB, 0, Math.PI * 2);
    ctx.fill();
    const plx = C.plx, ply = C.ply, raioP = C.raioP;
    ctx.fillStyle = C.esfera;
    ctx.beginPath();
    ctx.arc(plx, ply, raioP, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(plx, ply);
    ctx.rotate(-0.4 + Math.sin(agora / 5000) * 0.08);
    [[1.55, 'rgba(255, 210, 150, .6)', cell * 0.1], [1.85, 'rgba(200, 170, 255, .4)', cell * 0.07]].forEach(rg => {
        ctx.strokeStyle = rg[1];
        ctx.lineWidth = Math.max(1, rg[2]);
        ctx.beginPath();
        ctx.ellipse(0, 0, raioP * rg[0], raioP * rg[0] * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
    });
    ctx.restore();
    for (let lua = 0; lua < 2; lua++) {
        const angL = agora / (2600 + lua * 1700) + lua * 2.6;
        const lxL = plx + Math.cos(angL) * raioP * (2.2 + lua * 0.5);
        const lyL = ply + Math.sin(angL) * raioP * (2.2 + lua * 0.5) * 0.45;
        ctx.fillStyle = lua === 0 ? 'rgba(220, 225, 240, .9)' : 'rgba(200, 180, 220, .8)';
        ctx.beginPath();
        ctx.arc(lxL, lyL, Math.max(1.5, cell * (lua === 0 ? 0.14 : 0.1)), 0, Math.PI * 2);
        ctx.fill();
    }
}

/* Orçamento de frames: o xadrez do tabuleiro (75×75 = 5.625 fillRects)
   era redesenhado a cada quadro. Agora é pré-renderizado uma única vez
   num canvas offscreen por (tema, mapa, célula, tamanho, dpr) e colado
   com um único drawImage por quadro. O visual é idêntico. */
let fundoTabuleiroCache = { chave: '', canvas: null };
function obterFundoTabuleiro(area, cell, t) {
    /* Sem área visível (ex.: draw() inicial com o canvas escondido):
       não há o que pré-renderizar — o chamador pula o drawImage. */
    if (!area || area.size <= 0 || cell <= 0) return null;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const chave = [theme, mapSize, Math.round(cell * 100) / 100, Math.round(area.size * 100) / 100, d].join('|');
    if (fundoTabuleiroCache.chave === chave && fundoTabuleiroCache.canvas) return fundoTabuleiroCache.canvas;
    const off = document.createElement('canvas');
    off.width = Math.ceil(area.size * d);
    off.height = Math.ceil(area.size * d);
    const g = off.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    const tamCel = Math.ceil(cell) + 1;
    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            g.fillStyle = (x + y) % 2 ? col(t[2]) : col(t[1]);
            g.fillRect(x * cell, y * cell, tamCel, tamCel);
        }
    }
    fundoTabuleiroCache = { chave, canvas: off };
    return off;
}
function draw() {
    const agoraDesenho = performance.now();
    const r = cv.getBoundingClientRect();
    const t = T[theme];
    const area = getMapArea();
    const cell = area.cell;
    const intervaloAtual = 1000 / velocidadeAtual();
    const tLerp = (paused || !run) ? 1 : Math.min(1, (performance.now() - lastMove) / intervaloAtual);

    ctx.clearRect(0, 0, r.width, r.height);
    ctx.fillStyle = col(t[0]);
    ctx.fillRect(0, 0, r.width, r.height);

    const fundoTabuleiro = obterFundoTabuleiro(area, cell, t);
    if (fundoTabuleiro) ctx.drawImage(fundoTabuleiro, area.x, area.y, area.size, area.size);

    /* ONDA 4 — Relógio Vivo: a arena segue a hora real (véu estático,
       1 fillRect por quadro; a cobra e as maçãs são desenhadas depois,
       por cima, e continuam brilhantes — inclusive à noite). */
    if (relogioVivoAtivo()) {
        const perRelogio = relogioVivoPeriodo(relogioVivoAgora().h);
        if (perRelogio === 'tarde') { ctx.fillStyle = 'rgba(255, 170, 60, 0.05)'; ctx.fillRect(area.x, area.y, area.size, area.size); }
        else if (perRelogio === 'noite') { ctx.fillStyle = 'rgba(4, 8, 24, 0.38)'; ctx.fillRect(area.x, area.y, area.size, area.size); }
    }

    /* Borda reativa: dourada em combo (3+ maçãs seguidas); pulso
       vermelho nos 3 s antes do mapa encolher. */
    ctx.strokeStyle = nexusCombo.n >= 3 ? '#ffd34d' : col(t[3]);
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);
    nexusBordaPulsoDesenhar(area, cell, agoraDesenho); /* ITEM 5 — pulso de brilho na borda ao comer */
    if (run && modoEncolheMapa() && mapSize > MAPA_MINIMO && gameTime > 1) {
        const ateEncolher = 60 - (gameTime % 60);
        if (ateEncolher <= 3) {
            ctx.save();
            ctx.globalAlpha = 0.4 + 0.3 * Math.sin(agoraDesenho / 120);
            ctx.strokeStyle = '#ff6b5e';
            ctx.lineWidth = Math.max(2, cell * 0.18);
            ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);
            ctx.restore();
        }
    }

    if (area.size > 0 && cell > 0) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        try {
            if (theme === 'Cosmos') desenharCosmos(area, cell, Date.now());
        } catch (_e) { console.warn('Erro no cenário:', _e); }
        ctx.restore();
    }

    if (obstacles.size) {
        obstacles.forEach(key => {
            const [ox, oy] = key.split(',').map(Number);
            const obsX = area.x + ox * cell, obsY = area.y + oy * cell;
            const obsT = Math.ceil(cell) + 1;
            ctx.fillStyle = '#000000';
            ctx.fillRect(obsX, obsY, obsT, obsT);
            ctx.fillStyle = 'rgba(255, 255, 255, .16)';
            ctx.fillRect(obsX, obsY, obsT, Math.max(1, cell * 0.14));
        });
    }

    /* Maçã mais próxima da cabeça: ganha o contorno neon pulsante,
       para guiar o jogador até ela. Custo desprezível (poucas maçãs). */
    let macaProxima = null, macaProximaDist = Infinity;
    if (s.length) {
        const cabeca = s[0];
        foods.forEach(f => {
            const d = Math.abs(f.x - cabeca.x) + Math.abs(f.y - cabeca.y);
            if (d < macaProximaDist) { macaProximaDist = d; macaProxima = f; }
        });
    }
    foods.forEach(f => { desenharMacaComNascimento(ctx, area.x + f.x * cell, area.y + f.y * cell, cell, agoraDesenho, false, undefined, f === macaProxima, f.nasceuEm); });

    /* ONDA 4 — Pomar: sementes e árvores (com as maçãs da árvore). */
    pomarDesenhar(ctx, area, cell, agoraDesenho);

    /* Mitose: maçã dourada (tom 45 = dourado, anel pulsante próprio) e portal de fusão. */
    if (macaDourada) {
        desenharMacaComNascimento(ctx, area.x + macaDourada.x * cell, area.y + macaDourada.y * cell, cell, agoraDesenho, false, 45, false, macaDourada.nasceuEm);
        const pulsoD = 0.5 + Math.sin(agoraDesenho / 240) * 0.5;
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.55 + pulsoD * 0.45})`;
        ctx.lineWidth = Math.max(2, cell * 0.12);
        ctx.beginPath();
        ctx.arc(area.x + (macaDourada.x + 0.5) * cell, area.y + (macaDourada.y + 0.5) * cell, cell * (0.62 + pulsoD * 0.12), 0, Math.PI * 2);
        ctx.stroke();
    }
    /* Easter egg: a maçã dourada secreta brilha no canto do mapa
       (mesmo desenho dourado da Mitose, sem brilho por sombra). */
    if (macaSecreta) {
        desenharMacaComNascimento(ctx, area.x + macaSecreta.x * cell, area.y + macaSecreta.y * cell, cell, agoraDesenho, false, 45, false, macaSecreta.nasceuEm);
        const pulsoS = 0.5 + Math.sin(agoraDesenho / 240) * 0.5;
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.55 + pulsoS * 0.45})`;
        ctx.lineWidth = Math.max(2, cell * 0.12);
        ctx.beginPath();
        ctx.arc(area.x + (macaSecreta.x + 0.5) * cell, area.y + (macaSecreta.y + 0.5) * cell, cell * (0.62 + pulsoS * 0.12), 0, Math.PI * 2);
        ctx.stroke();
    }
    /* ONDA 4 — Relógio Vivo: maçã lendária (dourada, anel + segundos restantes). */
    if (relogioLendaria) {
        desenharMacaComNascimento(ctx, area.x + relogioLendaria.x * cell, area.y + relogioLendaria.y * cell, cell, agoraDesenho, false, 45, false, relogioLendaria.nasceuEm);
        const pulsoL = 0.5 + Math.sin(agoraDesenho / 240) * 0.5;
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.55 + pulsoL * 0.45})`;
        ctx.lineWidth = Math.max(2, cell * 0.12);
        ctx.beginPath();
        ctx.arc(area.x + (relogioLendaria.x + 0.5) * cell, area.y + (relogioLendaria.y + 0.5) * cell, cell * (0.62 + pulsoL * 0.12), 0, Math.PI * 2);
        ctx.stroke();
        ctx.save();
        ctx.fillStyle = 'rgba(255, 215, 0, 0.95)';
        ctx.font = `bold ${Math.max(12, cell * 0.7)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(Math.max(0, Math.ceil(relogioLendariaExpiraEm - gameTime)) + 's', area.x + (relogioLendaria.x + 0.5) * cell, area.y + (relogioLendaria.y - 0.45) * cell);
        ctx.restore();
    }
    if (portalFusao) {
        const cxp = area.x + (portalFusao.x + 0.5) * cell, cyp = area.y + (portalFusao.y + 0.5) * cell;        const pulsoP = 0.5 + Math.sin(agoraDesenho / 300) * 0.5;
        /* ONDA 1 — aviso de expiração: nos últimos 3 s o anel fica
           laranja (antes era ciano) e mostra a contagem 3·2·1 acima do
           portal; com EFEITOS ligado ele pisca (~4 Hz). Sem EFEITOS
           não há pisca — só a cor e o número, que são informação. */
        const restaPortal = portalExpiraEm - gameTime;
        const portalAvisando = restaPortal <= 3;
        let alfaAnel = 0.6 + pulsoP * 0.4, corAnel = '126, 249, 255';
        if (portalAvisando) {
            corAnel = '255, 140, 60';
            alfaAnel = nexusEfeitosLigados() ? (Math.floor(agoraDesenho / 150) % 2 === 0 ? 0.95 : 0.25) : 0.9;
        }
        ctx.strokeStyle = `rgba(${corAnel}, ${alfaAnel})`;
        ctx.lineWidth = Math.max(2, cell * 0.1);
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * (0.55 + pulsoP * 0.1), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.9)';
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * 0.3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 215, 0, 0.9)';
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * 0.12, 0, Math.PI * 2); ctx.fill();
        if (portalAvisando) {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 215, 0, 0.95)';
            ctx.font = `bold ${Math.max(12, cell * 0.7)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(Math.max(1, Math.ceil(restaPortal))), cxp, cyp - cell * 0.95);
            ctx.restore();
        }
    }

    if (rgbOn && rgb) {
        desenharMacaComNascimento(ctx, area.x + rgb.x * cell, area.y + rgb.y * cell, cell, agoraDesenho, false, (agoraDesenho / 6) % 360, false, rgb.nasceuEm);
    }

    /* ITEM 3 — rastro neon suave atrás da cauda: registra a célula
       da cauda a cada quadro (só entra célula nova) e desenha os
       pontos antes da cobra, para a cobra ficar por cima. */
    if (s.length) nexusRastroRegistrar(nexusRastroCauda, s[s.length - 1], agoraDesenho);
    if (s2 && s2.length) nexusRastroRegistrar(nexusRastroCauda2, s2[s2.length - 1], agoraDesenho);
    nexusDesenharRastroCobra(ctx, nexusRastroCauda, area, cell, agoraDesenho, color);
    if (s2) nexusDesenharRastroCobra(ctx, nexusRastroCauda2, area, cell, agoraDesenho, clarearCor(color, 0.55));
    /* ONDA 2 item 1 — rastro de partículas por família de skin: 1
       partícula pequena por ponto do rastro genérico (mesmos 6
       pontos, mesmo teto), desenhada por cima do círculo suave. */
    nexusO2DesenharRastro(ctx, nexusRastroCauda, area, cell, agoraDesenho, skin);
    if (s2) nexusO2DesenharRastro(ctx, nexusRastroCauda2, area, cell, agoraDesenho, skin);
    /* ONDA 2 — centros interpolados da cobra principal, calculados
       1× por quadro e reutilizados pelo portal, pelos raios e pelo
       campo (o HUD abaixo calcula os dele separadamente). */
    const centrosOnda2 = (run && !paused && nexusEfeitosLigados() && s.length) ? nexusCentrosCorpo(area, cell, tLerp) : null;
    /* ONDA 2 item 4 — Portal Dimensional atrás da cabeça (antes do
       corpo, para ficar por trás dele): 2 anéis + 8 orbitais. */
    if (centrosOnda2) {
        const cabO2 = centrosOnda2[0];
        const angDirO2 = { UP: -Math.PI / 2, DOWN: Math.PI / 2, LEFT: Math.PI, RIGHT: 0 }[dir] || 0;
        nexusO2PortalDesenhar(ctx, cabO2.x - Math.cos(angDirO2) * cell * 1.15, cabO2.y - Math.sin(angDirO2) * cell * 1.15, cell, agoraDesenho);
    }

    /* ITEM 4 — morte tecnológica: com a cobra desmontada, o corpo não
       é desenhado (os quadrados da desmontagem ocupam o lugar dele). */
    if (!nexusFimOcultarCobra) {
    /* Corpo contínuo: espinha dorsal lisa sob os segmentos — uma
       única linha grossa com junções arredondadas preenche os
       vãos nas curvas, sem redesenhar segmento por segmento.
       O Dragão Lendário NÃO usa esta espinha genérica (cor da skin
       aleatória): ele desenha o seu próprio corpo contínuo oriental,
       dentro de desenharUmaCobra — vale também para a 2ª cobra. */
    if (s.length > 1 && skin !== 'DragaoLendario') {
        const centrosEspinha = nexusCentrosCorpo(area, cell, tLerp);
        ctx.save();
        ctx.strokeStyle = corEscura(color);
        ctx.lineWidth = Math.max(1, cell * escalaAtual() * 0.8);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath();
        centrosEspinha.forEach((c, idx) => { if (idx === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y); });
        ctx.stroke();
        ctx.restore();
    }

    const LIMITE_DETALHE = 20;
    /* A 2ª cobra usa a mesma skin, com a cor clareada — legível sem confundir.
       A cabeça de dragão (skin Dragão Lendário) vale só para a cobra principal;
       nas demais, a cabeça redonda com olhos direcionais dos gráficos. */
    const desenharUmaCobra = (seg, prev, maisClara) => {
        const corOriginal = color;
        if (maisClara) color = clarearCor(color, 0.55);
        const alfaPulsoCorpo = nexusPulsoCorpoAlfa(agoraDesenho); /* ITEM 3 — um cálculo por cobra, não por segmento */
        const tSkinCabeca = nexusEfeitosLigados() ? Date.now() : 0; /* DRAGÃO ORIENTAL — olhos pulsando; off = parado */
        /* DRAGÃO ORIENTAL — corpo contínuo: um caminho único pelos
           centros interpolados (base vermelha, bordas douradas, escamas
           e juba), desenhado antes dos segmentos; vale para a cobra
           principal e para a 2ª cobra da Mitose. Enquanto ele está
           ativo, desenharSegmento não desenha o corpo de novo. */
        if (skin === 'DragaoLendario' && seg.length > 1) {
            desenharCorpoDragaoOriental(seg, prev, area, cell, tLerp, tSkinCabeca, maisClara);
        }
        seg.forEach((p, i) => {
            const src = (i === 0) ? prev[0] : prev[i - 1];
            let gx = p.x, gy = p.y;
            if (src) {
                let dx = p.x - src.x, dy = p.y - src.y;
                if (dx > mapSize / 2) dx -= mapSize; else if (dx < -mapSize / 2) dx += mapSize;
                if (dy > mapSize / 2) dy -= mapSize; else if (dy < -mapSize / 2) dy += mapSize;
                gx = src.x + dx * tLerp;
                gy = src.y + dy * tLerp;
            }
            const px = area.x + gx * cell;
            const py = area.y + gy * cell;
            const celulaDesenho = cell * escalaAtual();
            ctx.save();
            desenharSegmento(px, py, celulaDesenho, i, seg.length, ctx, i > LIMITE_DETALHE);
            /* Onda no corpo ao comer: um pulso claro viaja da cabeça
               à cauda em ~650 ms; em combo (3+) o pulso é dourado. */
            if (nexusEfeitosLigados() && nexusOndaCorpoInicio) {
                const idadeOnda = agoraDesenho - nexusOndaCorpoInicio;
                if (idadeOnda < 650) {
                    const idxOnda = (idadeOnda / 650) * seg.length;
                    const dOnda = Math.abs(i - idxOnda);
                    if (dOnda < 3.5) {
                        ctx.globalAlpha = (1 - dOnda / 3.5) * 0.45;
                        ctx.fillStyle = nexusCombo.n >= 3 ? '#ffd34d' : '#aef4ff';
                        ctx.beginPath(); ctx.arc(px + celulaDesenho / 2, py + celulaDesenho / 2, celulaDesenho * 0.45, 0, Math.PI * 2); ctx.fill();
                        ctx.globalAlpha = 1;
                    }
                } else nexusOndaCorpoInicio = 0;
            }
            /* ITEM 3 — pulso de brilho ao comer: o corpo inteiro
               acende junto e apaga em ~320 ms (a onda acima viaja;
               isto é um flash simultâneo, sem duplicar a onda). */
            if (alfaPulsoCorpo > 0) nexusDesenharPulsoSegmento(ctx, px, py, celulaDesenho, alfaPulsoCorpo);
            /* Brilho dourado sutil nos 3 primeiros segmentos em combo. */
            if (nexusEfeitosLigados() && nexusCombo.n >= 3 && i < 3) {
                ctx.globalAlpha = 0.15 + 0.08 * Math.sin(agoraDesenho / 200 + i);
                ctx.fillStyle = '#ffd34d';
                ctx.beginPath(); ctx.arc(px + celulaDesenho / 2, py + celulaDesenho / 2, celulaDesenho * 0.45, 0, Math.PI * 2); ctx.fill();
                ctx.globalAlpha = 1;
            }
            if (i < 4) {
                /* DRAGÃO ORIENTAL — aura quente no lugar da ciano. */
                if (skin === 'DragaoLendario') desenharAuraDragao(px, py, celulaDesenho, i, agoraDesenho);
                else desenharAuraNexus(px, py, celulaDesenho, i, agoraDesenho);
                desenharCampoEletricoNexus(px, py, celulaDesenho, i, agoraDesenho);
            }
            if (i === 0) desenharPulsoComidaNexus(px, py, celulaDesenho, agoraDesenho);
            ctx.restore();
            if (i === 0) {
                if (skin === 'DragaoLendario') {
                    /* VERIFICAÇÃO 28/12 — as duas cobras da Mitose são
                       dragões: a 2ª (maisClara) também ganha a cabeça
                       dracônica. Antes caía no desenharCabecaNexus
                       genérico e ficava uma cabeça pálida num corpo de
                       dragão. O clarão continua só na principal (é o
                       flash de comer a maçã). */
                    desenharCabecaDragao(px, py, celulaDesenho, tSkinCabeca);
                    if (!maisClara) desenharClaraoDragao(px, py, celulaDesenho, agoraDesenho);
                } else {
                    desenharCabecaNexus(px, py, celulaDesenho, seg[0]);
                }
            }
        });
        /* DRAGÃO ORIENTAL — cauda dracônica (cone afilado + tufo dourado)
           e chamas nas juntas, depois dos segmentos. */
        if (skin === 'DragaoLendario' && seg.length > 2) desenharCaudaDragao(seg, prev, area, cell, tLerp);
        if (skin === 'DragaoLendario') desenharChamasDragao(seg, prev, area, cell, tLerp, tSkinCabeca);
        nexusDragaoCorpoAtivo = false; /* fim do corpo contínuo desta cobra */
        color = corOriginal;
    };
    desenharUmaCobra(s, prevS, false);
    if (s2) desenharUmaCobra(s2, prevS2, true);
    if (skin === 'DragaoLendario' && s.length > 2 && nexusEfeitosLigados()) desenharRastroDragao(area, cell, agoraDesenho);
    } /* ITEM 4 — fim do guarda da cobra desmontada */
    /* ONDA 2 itens 2 e 3 — raios elétricos (teto 2/s) e Campo de
       Energia (só combo ×5+, some suave): por cima do corpo, com
       os mesmos centros do portal. Sem centros (efeitos off,
       pausa ou cobra morta), o campo ainda é atualizado para
       sumir suavemente e o raio é limpo. */
    if (centrosOnda2) {
        nexusO2RaioAtualizar(agoraDesenho, centrosOnda2, cell);
        nexusO2RaioDesenhar(ctx, agoraDesenho, cell);
        nexusO2CampoAtualizar(agoraDesenho);
        nexusO2CampoDesenhar(ctx, centrosOnda2, cell, agoraDesenho);
    } else {
        nexusO2RaioAtualizar(agoraDesenho, null, cell);
        nexusO2CampoAtualizar(agoraDesenho);
    }
    /* HUD diegético na cabeça: seta para a maçã mais próxima
       (só quando não está à frente), anel dourado perto do
       recorde e anel vermelho com inimigo perto (História). */
    if (run && !paused && s.length) {
        const centros = nexusCentrosCorpo(area, cell, tLerp);
        const cab = centros[0];
        if (cab) {
            /* ONDA 4 — Metamorfose: anel do estágio ao redor da cabeça. */
            metamorfoseDesenharAnel(ctx, cab.x, cab.y, cell);
            if (nexusEfeitosLigados() && foods.length) {
                let alvoSeta = null, melhorSeta = Infinity;
                const alvosSeta = (rgbOn && rgb) ? foods.concat([rgb]) : foods;
                for (const a of alvosSeta) {
                    const d2 = (a.x - s[0].x) * (a.x - s[0].x) + (a.y - s[0].y) * (a.y - s[0].y);
                    if (d2 < melhorSeta) { melhorSeta = d2; alvoSeta = a; }
                }
                if (alvoSeta && melhorSeta > 6) {
                    const angAlvo = Math.atan2(alvoSeta.y - s[0].y, alvoSeta.x - s[0].x);
                    const angDir = { UP: -Math.PI / 2, DOWN: Math.PI / 2, LEFT: Math.PI, RIGHT: 0 }[dir] || 0;
                    let dif = angAlvo - angDir;
                    while (dif > Math.PI) dif -= Math.PI * 2;
                    while (dif < -Math.PI) dif += Math.PI * 2;
                    if (Math.abs(dif) > 0.45) {
                        ctx.save();
                        ctx.translate(cab.x + Math.cos(angAlvo) * cell * 1.05, cab.y + Math.sin(angAlvo) * cell * 1.05);
                        ctx.rotate(angAlvo);
                        ctx.globalAlpha = 0.8;
                        ctx.fillStyle = '#38eaff';
                        ctx.beginPath();
                        ctx.moveTo(cell * 0.34, 0);
                        ctx.lineTo(-cell * 0.2, -cell * 0.22);
                        ctx.lineTo(-cell * 0.2, cell * 0.22);
                        ctx.closePath(); ctx.fill();
                        ctx.restore();
                    }
                }
            }
            /* ITEM 3 — linhas de velocidade: só com a cobra rápida ou em combo alto. */
            if (nexusLinhasVelocidadeAtivas(velocidadeAtual(), nexusCombo.n)) {
                const angDir = { UP: -Math.PI / 2, DOWN: Math.PI / 2, LEFT: Math.PI, RIGHT: 0 }[dir] || 0;
                nexusDesenharLinhasVelocidade(ctx, cab.x, cab.y, cell, angDir, agoraDesenho);
            }
            const melhorRecorde = missionState.best || 0;
            if (!historiaAtiva && melhorRecorde > 0 && score > 0 && score >= melhorRecorde - 10) {
                ctx.save();
                ctx.globalAlpha = score >= melhorRecorde ? 0.6 : 0.35 + 0.2 * Math.sin(agoraDesenho / 200);
                ctx.strokeStyle = '#ffd34d';
                ctx.lineWidth = Math.max(1, cell * 0.09);
                ctx.beginPath(); ctx.arc(cab.x, cab.y, cell * 1.3, 0, Math.PI * 2); ctx.stroke();
                ctx.restore();
            }
            if (historiaAtiva && historiaInimigos.length) {
                let menorDist = Infinity;
                for (const inimigo of historiaInimigos) {
                    const hI = inimigo.segs[0];
                    if (!hI) continue;
                    const dI = Math.hypot(hI.x - s[0].x, hI.y - s[0].y);
                    if (dI < menorDist) menorDist = dI;
                }
                if (menorDist < 8) {
                    ctx.save();
                    ctx.globalAlpha = 0.3 + 0.25 * Math.sin(agoraDesenho / 140);
                    ctx.strokeStyle = '#ff5a4d';
                    ctx.lineWidth = Math.max(1, cell * 0.1);
                    ctx.beginPath(); ctx.arc(cab.x, cab.y, cell * 1.45, 0, Math.PI * 2); ctx.stroke();
                    ctx.restore();
                }
            }
        }
    }
    desenharEfeitosNexus(area, cell, agoraDesenho);
    if (historiaAtiva) desenharInimigosHistoria(area, cell);
}

/* DRAGÃO ORIENTAL — corpo contínuo de verdade (28/12/2026, do zero):
   UM caminho único e suave passando pelos centros interpolados de TODOS
   os segmentos (traço grosso, juntas e pontas redondas, sem nenhuma
   forma por segmento): base vermelho-profunda, faixa central mais viva,
   bordas douradas nos dois lados, escamas em arcos meia-lua orientados
   pela tangente local e a juba dourada/vermelha ondulando no lado de
   fora da curva. Vale para a cobra principal e para a 2ª da Mitose
   (maisClara clareia a paleta). Com EFEITOS desligado tSkin é 0 e a
   juba e as escamas congelam no mesmo quadro — o desenho base, sem
   partículas, já é um dragão. Barato: 5 traços + ~2 arcos por segmento,
   sem gradiente por quadro e sem shadowBlur por segmento. */
function desenharCorpoDragaoOriental(seg, prev, area, cell, tLerp, tSkin, maisClara, gCtx, cdFixo) {
    if (seg.length < 2) return;
    /* gCtx/cdFixo: a prévia da loja desenha o MESMO corpo contínuo num
       outro canvas (gP) e sem escala de mapa — sem eles, a prévia
       voltaria a desenhar elos por segmento (discos). No jogo os
       dois são undefined e o comportamento é exatamente o de antes. */
    const g = gCtx || ctx;
    nexusDragaoCorpoAtivo = true;
    const cd = cdFixo || cell * escalaAtual();
    const centros = seg.map((p, i) => {
        const c = nexusInterpolarCentro(p, (i === 0) ? prev[0] : prev[i - 1], tLerp);
        return [area.x + c.x * cell + cd / 2, area.y + c.y * cell + cd / 2];
    });
    const tang = centros.map((c, i) => {
        const a = centros[Math.max(0, i - 1)], b = centros[Math.min(centros.length - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1];
        const m = Math.hypot(dx, dy) || 1;
        return [dx / m, dy / m];
    });
    const traco = (pts, largura, cor) => {
        g.save();
        g.strokeStyle = cor;
        g.lineWidth = Math.max(1, largura);
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.beginPath();
        pts.forEach((p, i) => { if (i === 0) g.moveTo(p[0], p[1]); else g.lineTo(p[0], p[1]); });
        g.stroke();
        g.restore();
    };
    /* Base vermelho-profunda + faixa central viva: a borda escura que
       sobra nas laterais dá o volume do tubo. */
    traco(centros, cd * 0.98, maisClara ? '#b01a20' : '#7d0c12');
    traco(centros, cd * 0.62, maisClara ? '#d42a24' : '#a3131a');
    /* Bordas douradas e juba: polilinhas deslocadas ao longo das
       normais, seguindo as curvas do corpo. O caminho é DENSIFICADO
       (4 pontos por trecho) e a normal de cada ponto denso é a
       perpendicular da tangente local (diferença central sobre os
       pontos densos): na curva de 90° a direção gira aos poucos e a
       borda descreve um arco suave a 0,40 célula do centro, sempre
       dentro do tubo (0,49) — sem furar para fora na curva e sem o
       "V" que o miter limitado deixava no vértice. */
    const denso = [];
    for (let i = 0; i < centros.length - 1; i++) {
        for (let k = 0; k < 4; k++) {
            const t = k / 4;
            denso.push([centros[i][0] + (centros[i + 1][0] - centros[i][0]) * t, centros[i][1] + (centros[i + 1][1] - centros[i][1]) * t, i + t]);
        }
    }
    denso.push([centros[centros.length - 1][0], centros[centros.length - 1][1], centros.length - 1]);
    const normDensa = denso.map((p, i) => {
        const a = denso[Math.max(0, i - 1)], b = denso[Math.min(denso.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const m = Math.hypot(dx, dy) || 1;
        return [-dy / m, dx / m];
    });
    const rim = (sinal) => denso.map((p, i) => {
        const n = normDensa[i];
        return [p[0] + n[0] * sinal * cd * 0.40, p[1] + n[1] * sinal * cd * 0.40];
    });
    traco(rim(1), Math.max(1, cd * 0.06), 'rgba(255, 200, 80, 0.9)');
    traco(rim(-1), Math.max(1, cd * 0.06), 'rgba(255, 200, 80, 0.9)');
    /* Escamas: arcos meia-lua sobrepostos ao longo de todo o corpo, um
       no centro de cada segmento e um no meio do caminho até o próximo,
       sempre com a abertura para trás (como telhas) e brilho animado. */
    g.save();
    g.lineWidth = Math.max(1, cd * 0.045);
    g.lineCap = 'round';
    const arcoEscama = (cx, cy, ang, raio, alfa) => {
        g.strokeStyle = `rgba(255, 190, 90, ${alfa.toFixed(2)})`;
        g.beginPath();
        g.arc(cx, cy, raio, ang + Math.PI / 2, ang + Math.PI * 1.5);
        g.stroke();
    };
    for (let i = 1; i < centros.length; i++) {
        const c = centros[i], ang = Math.atan2(tang[i][1], tang[i][0]);
        const alfa = 0.30 + 0.16 * (0.5 + 0.5 * Math.sin(tSkin / 420 + i * 0.45));
        arcoEscama(c[0], c[1], ang, cd * 0.32, alfa);
        if (i < centros.length - 1) {
            const n = centros[i + 1];
            const angM = Math.atan2((tang[i][1] + tang[i + 1][1]) / 2, (tang[i][0] + tang[i + 1][0]) / 2);
            arcoEscama((c[0] + n[0]) / 2, (c[1] + n[1]) / 2, angM, cd * 0.28, alfa * 0.75);
        }
    }
    g.restore();
    /* Juba: crina dourada sobre vermelha correndo ao longo da espinha,
       deslocada para o lado de fora da curva, com amplitude animada
       por sin(tSkin) — movimento próprio, seguindo a direção. */
    const juba = denso.map((p, i) => {
        const n = normDensa[i];
        const onda = 0.46 + 0.10 * Math.sin(tSkin / 260 + p[2] * 0.85);
        return [p[0] + n[0] * cd * onda, p[1] + n[1] * cd * onda];
    });
    traco(juba, Math.max(1, cd * 0.20), 'rgba(194, 42, 18, 0.95)');
    traco(juba, Math.max(1, cd * 0.10), '#ffb020');
}
function desenharCabecaDragao(px, py, cell, tSkin, gCtx, dirV) {
    /* DRAGÃO ORIENTAL — cabeça própria de dragão (28/12/2026, do zero):
       focinho alongado vermelho com narinas, chifres dourados ramificados
       estilo oriental (galhos de cervo, viga + 2 galhos por lado), olhos
       âmbar luminosos com brilho pulsando, bigodes dourados longos
       fluindo para trás, mandíbula com dentes e tufo de juba dourada na
       nuca. O brilho do olho é um halo de círculos concêntricos, sem blur —
       e pulsa com sin(tSkin/300): alfa 0,5 + 0,3·sin. Com
       EFEITOS desligado tSkin é 0 e tudo congela no mesmo quadro. */
    tSkin = tSkin || 0;
    /* gCtx/dirV: a prévia da loja desenha a MESMA cabeça num outro
       canvas e com a direção da cobrinha da prévia. No jogo são
       undefined e a cabeça é exatamente a de antes. */
    const g = gCtx || ctx;
    const dirH = dirV || dir;
    const tras = { UP: [0, 1], DOWN: [0, -1], LEFT: [1, 0], RIGHT: [-1, 0] }[dirH] || [-1, 0];
    const lado = { UP: [1, 0], DOWN: [1, 0], LEFT: [0, 1], RIGHT: [0, 1] }[dirH] || [0, 1];
    const frente = [-tras[0], -tras[1]];
    const cx = px + cell * 0.5, cy = py + cell * 0.5;
    const angDir = Math.atan2(frente[1], frente[0]);
    /* Ponto no espaço da cabeça: f = para frente, l = para o lado. */
    const P = (f, l) => [cx + frente[0] * f * cell + lado[0] * l * cell, cy + frente[1] * f * cell + lado[1] * l * cell];
    /* Traço curvo suave por uma lista de pontos (quadráticas pelos
       pontos médios), com pontas redondas. */
    const tracoCurva = (pts, largura, cor) => {
        g.save();
        g.strokeStyle = cor;
        g.lineWidth = Math.max(1, largura);
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
            g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        g.stroke();
        g.restore();
    };
    /* Chifres dourados ramificados: viga principal curvada para trás
       com 2 galhos cada lado, traço duplo (ouro escuro + ouro vivo). */
    [-1, 1].forEach(sinal => {
        const viga = [P(-0.02, sinal * 0.26), P(-0.28, sinal * 0.52), P(-0.58, sinal * 0.56), P(-0.82, sinal * 0.38)];
        const galho1 = [P(-0.28, sinal * 0.52), P(-0.36, sinal * 0.74), P(-0.46, sinal * 0.82)];
        const galho2 = [P(-0.58, sinal * 0.56), P(-0.72, sinal * 0.76), P(-0.88, sinal * 0.80)];
        [[0.11, '#b97f10'], [0.07, '#ffd75a']].forEach(([w, cor]) => {
            tracoCurva(viga, cell * w, cor);
            tracoCurva(galho1, cell * w * 0.8, cor);
            tracoCurva(galho2, cell * w * 0.8, cor);
        });
    });
    /* Tufo de juba dourada na nuca: 3 mechas curvadas para trás. */
    const ondN = Math.sin(tSkin / 260) * 0.05;
    [-0.18, 0, 0.18].forEach(dl => {
        const mecha = [P(-0.42, dl * 0.4), P(-0.64, dl), P(-0.84, dl * 1.15 + ondN)];
        tracoCurva(mecha, cell * 0.12, '#c22a12');
        tracoCurva(mecha, cell * 0.06, '#ffb020');
    });
    /* Focinho alongado: elipse vermelha para frente, com luz no centro
       e contorno escuro. */
    g.save();
    g.translate(cx + frente[0] * cell * 0.34, cy + frente[1] * cell * 0.34);
    g.rotate(angDir);
    g.fillStyle = '#a3131a';
    g.beginPath(); g.ellipse(0, 0, cell * 0.40, cell * 0.30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c01a20';
    g.beginPath(); g.ellipse(0, 0, cell * 0.32, cell * 0.20, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5d080d';
    g.lineWidth = Math.max(1, cell * 0.03);
    g.beginPath(); g.ellipse(0, 0, cell * 0.40, cell * 0.30, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
    /* Narinas escuras na ponta do focinho. */
    g.fillStyle = '#1a0505';
    [-1, 1].forEach(sinal => {
        const n = P(0.62, sinal * 0.10);
        g.beginPath();
        g.arc(n[0], n[1], Math.max(1, cell * 0.035), 0, Math.PI * 2);
        g.fill();
    });
    /* Linha da mandíbula nas laterais do focinho. */
    g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    g.lineWidth = Math.max(1, cell * 0.03);
    [-1, 1].forEach(sinal => {
        const m1 = P(0.08, sinal * 0.30), m2 = P(0.58, sinal * 0.20);
        g.beginPath();
        g.moveTo(m1[0], m1[1]);
        g.lineTo(m2[0], m2[1]);
        g.stroke();
    });
    /* Dentes brancos nos cantos da boca. */
    g.fillStyle = '#f5efdd';
    [-1, 1].forEach(sinal => {
        const b = P(0.20, sinal * 0.30), t = P(0.44, sinal * 0.38), b2 = P(0.24, sinal * 0.38);
        g.beginPath();
        g.moveTo(b[0], b[1]);
        g.lineTo(t[0], t[1]);
        g.lineTo(b2[0], b2[1]);
        g.closePath();
        g.fill();
    });
    /* Olhos âmbar luminosos com halo pulsando e pupila em fenda. */
    const brilhoOlho = 0.5 + 0.3 * Math.sin(tSkin / 300);
    [-1, 1].forEach(sinal => {
        const o = P(0.14, sinal * 0.22);
        g.fillStyle = `rgba(255, 200, 60, ${brilhoOlho.toFixed(2)})`;
        g.beginPath();
        g.arc(o[0], o[1], cell * 0.20, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffcf3d';
        g.beginPath();
        g.arc(o[0], o[1], cell * 0.14, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1a0505';
        g.beginPath();
        g.ellipse(o[0], o[1], Math.max(1, cell * 0.028), cell * 0.065, angDir, 0, Math.PI * 2);
        g.fill();
    });
    /* Bigodes dracônicos: 2 por lado, longos, curvados e fluindo para
       trás, com ondulação animada por sin(tSkin). */
    [-1, 1].forEach(sinal => {
        const o1 = Math.sin(tSkin / 240 + sinal * 1.2) * 0.10;
        const o2 = Math.sin(tSkin / 240 + sinal * 1.2 + 1.1) * 0.12;
        tracoCurva([P(0.48, sinal * 0.24), P(0.05, sinal * (0.60 + o1)), P(-0.52, sinal * (0.52 + o2))], Math.max(1, cell * 0.055), '#ffcf5e');
        tracoCurva([P(0.40, sinal * 0.30), P(0.10, sinal * (0.66 + o1)), P(-0.28, sinal * (0.62 + o2))], Math.max(1, cell * 0.045), 'rgba(255, 207, 94, 0.75)');
    });
}

/* DRAGÃO ORIENTAL — chamas douradas comedidas nas juntas perto da
   cabeça: 3 línguas de fogo pequenas nas juntas 1–2, 2–3 e 3–4,
   lambendo para trás (em direção ao rabo) e tremulando com sin(tSkin).
   Desenhado DEPOIS dos segmentos (como a cauda): na junta, a chama
   desenhada dentro do ramo do segmento ficaria por baixo do segmento
   seguinte. Só com EFEITOS ligado — com o botão desligado some
   (regra da onda 0). */
function desenharChamasDragao(seg, prev, area, cell, tLerp, tSkin) {
    if (!nexusEfeitosLigados() || seg.length < 5) return;
    const cd = cell * escalaAtual();
    for (let j = 1; j <= 3; j++) {
        const cA = nexusInterpolarCentro(seg[j], prev[j - 1], tLerp);
        const cB = nexusInterpolarCentro(seg[j + 1], prev[j], tLerp);
        const xA = area.x + cA.x * cell + cd / 2, yA = area.y + cA.y * cell + cd / 2;
        const xB = area.x + cB.x * cell + cd / 2, yB = area.y + cB.y * cell + cd / 2;
        let dx = xB - xA, dy = yB - yA;
        const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
        const fx = (xA + xB) / 2, fy = (yA + yB) / 2;
        const fl = cd * (0.10 + 0.035 * Math.sin(tSkin / 180 + j * 1.3));
        const px = -dy, py = dx;
        ctx.fillStyle = 'rgba(255, 140, 30, 0.9)';
        ctx.beginPath();
        ctx.moveTo(fx + dx * fl * 1.5, fy + dy * fl * 1.5);
        ctx.quadraticCurveTo(fx + px * fl, fy + py * fl, fx - dx * fl * 0.7, fy - dy * fl * 0.7);
        ctx.quadraticCurveTo(fx - px * fl, fy - py * fl, fx + dx * fl * 1.5, fy + dy * fl * 1.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 220, 90, 0.9)';
        ctx.beginPath();
        ctx.arc(fx, fy, fl * 0.55, 0, Math.PI * 2);
        ctx.fill();
    }
}
function desenharCaudaDragao(seg, prev, area, cell, tLerp, gCtx, cdFixo, dirV) {
    /* DRAGÃO ORIENTAL — cauda dracônica bem definida (28/12/2026, do
       zero): o corpo afina suavemente num cone vermelho-profundo que
       nasce já dentro da ponta redonda do corpo e termina num tufo
       dourado em forma de folha/barbatana — não um quadrado, não um
       losango de osso. Desenhada depois dos segmentos, com a mesma
       interpolação do desenho. */
    const n = seg.length;
    if (n < 3) return;
    const cUlt = nexusInterpolarCentro(seg[n - 1], prev[n - 2] || seg[n - 2], tLerp);
    const cAnt = nexusInterpolarCentro(seg[n - 2], prev[n - 3] || seg[n - 3] || seg[n - 2], tLerp);
    const g = gCtx || ctx;
    const cd = cdFixo || cell * escalaAtual();
    const x1 = area.x + cUlt.x * cell + cd / 2, y1 = area.y + cUlt.y * cell + cd / 2;
    const x0 = area.x + cAnt.x * cell + cd / 2, y0 = area.y + cAnt.y * cell + cd / 2;
    let dx = x1 - x0, dy = y1 - y0;
    const m = Math.hypot(dx, dy);
    if (m < 0.01) { /* rabo parado no mesmo ponto: usa a direção global */
        const v = { UP: [0, 1], DOWN: [0, -1], LEFT: [1, 0], RIGHT: [-1, 0] }[dirV || dir] || [-1, 0];
        dx = v[0]; dy = v[1];
    } else { dx /= m; dy /= m; }
    const px = -dy, py = dx;
    /* Cone afilado: base larga dentro do corpo, ponta a 0,85 célula. */
    g.fillStyle = '#7d0c12';
    g.beginPath();
    g.moveTo(x1 - dx * cd * 0.25 - px * cd * 0.42, y1 - dy * cd * 0.25 - py * cd * 0.42);
    g.lineTo(x1 + dx * cd * 0.85, y1 + dy * cd * 0.85);
    g.lineTo(x1 - dx * cd * 0.25 + px * cd * 0.42, y1 - dy * cd * 0.25 + py * cd * 0.42);
    g.closePath(); g.fill();
    g.fillStyle = '#a3131a';
    g.beginPath();
    g.moveTo(x1 - dx * cd * 0.25 - px * cd * 0.26, y1 - dy * cd * 0.25 - py * cd * 0.26);
    g.lineTo(x1 + dx * cd * 0.85, y1 + dy * cd * 0.85);
    g.lineTo(x1 - dx * cd * 0.25 + px * cd * 0.26, y1 - dy * cd * 0.25 + py * cd * 0.26);
    g.closePath(); g.fill();
    /* Tufo dourado na ponta: folha/barbatana em 2 tons de ouro. */
    const tx = x1 + dx * cd * 0.85, ty = y1 + dy * cd * 0.85;
    g.fillStyle = '#ffb020';
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + px * cd * 0.17, ty + py * cd * 0.17, tx + dx * cd * 0.36, ty + dy * cd * 0.36);
    g.quadraticCurveTo(tx - px * cd * 0.17, ty - py * cd * 0.17, tx, ty);
    g.fill();
    g.fillStyle = '#ffd75a';
    g.beginPath();
    g.moveTo(tx + dx * cd * 0.05, ty + dy * cd * 0.05);
    g.quadraticCurveTo(tx + px * cd * 0.09, ty + py * cd * 0.09, tx + dx * cd * 0.24, ty + dy * cd * 0.24);
    g.quadraticCurveTo(tx - px * cd * 0.09, ty - py * cd * 0.09, tx + dx * cd * 0.05, ty + dy * cd * 0.05);
    g.fill();
}
function desenharRastroDragao(area, cell, agora) {
    /* DRAGÃO ORIENTAL — rastro de brasas douradas atrás do rabo: 5
       brasas douradas + 3 cinzas subindo, seguindo a DIREÇÃO do
       movimento (vetor de `dir`) — antes o rastro só andava no eixo
       -x e não seguia o rabo nas curvas. Só é chamado com EFEITOS
       ligado — com o botão desligado o rastro some, como o rastro de
       partículas da onda 2 (regra da onda 0). */
    const rabo = s[s.length - 1];
    if (!rabo) return;
    const vd = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[dir] || [1, 0];
    const perp = [-vd[1], vd[0]];
    const bx = area.x + (rabo.x + 0.5) * cell, by = area.y + (rabo.y + 0.5) * cell;
    for (let k = 0; k < 5; k++) {
        const fase = (agora / 500 + k * 0.55) % 1;
        const alfa = (1 - fase) * 0.6;
        ctx.fillStyle = `rgba(255, ${180 + k * 12}, 70, ${alfa})`; /* brasa dourada */
        ctx.beginPath();
        ctx.arc(bx - vd[0] * (k + 1) * cell * 0.32 * fase + perp[0] * Math.sin(agora / 300 + k) * cell * 0.12,
            by - vd[1] * (k + 1) * cell * 0.32 * fase + perp[1] * Math.sin(agora / 300 + k) * cell * 0.12,
            cell * (0.11 + fase * 0.07), 0, Math.PI * 2);
        ctx.fill();
    }
    for (let j = 0; j < 3; j++) {
        const faseC = (agora / 900 + j * 0.33) % 1;
        ctx.fillStyle = `rgba(210, 205, 195, ${(1 - faseC) * 0.35})`;
        ctx.beginPath();
        ctx.arc(bx - vd[0] * cell * (0.5 + j * 0.45) + perp[0] * Math.sin(agora / 400 + j * 2) * cell * 0.1,
            by - vd[1] * cell * (0.5 + j * 0.45) - faseC * cell * 0.8,
            cell * (0.05 + faseC * 0.05), 0, Math.PI * 2);
        ctx.fill();
    }
}
function hud() {
    $('score').textContent = score;
    const badgeCombo = $('nexusComboBadge');
    if (badgeCombo) nexusComboBadgeAtualizar(badgeCombo); /* ITEM 5 — selo de combo com visual tech */
    if (mapMode === 'Tempo') $('time').textContent = Math.max(0, Math.ceil(LIMITE_TEMPO_MODO - gameTime)) + 's';
    else $('time').textContent = Math.floor(gameTime) + 's';
    $('lvl').textContent = 'Nível ' + level;
    /* Mitose: indicador discreto no HUD — dividida, ou dourada no mapa. */
    const badgeMitose = $('mitoseBadge');
    if (badgeMitose) {
        if (s2) { badgeMitose.textContent = '✂️ MITOSE ×2'; badgeMitose.classList.remove('hide'); }
        else if (mitoseAtiva() && macaDourada) { badgeMitose.textContent = '🌟 MAÇÃ DOURADA!'; badgeMitose.classList.remove('hide'); }
        else badgeMitose.classList.add('hide');
    }
    /* ONDA 4 — Pomar: sementes brotando + árvores vivas no HUD. */
    const badgePomar = $('pomarBadge');
    if (badgePomar) {
        if (pomarAtivo()) { badgePomar.textContent = `🌱 POMAR · ${pomarSementes.length} brotando · ${pomarArvores.length} árvores`; badgePomar.classList.remove('hide'); }
        else badgePomar.classList.add('hide');
    }
    /* ONDA 4 — Metamorfose: estágio atual e progresso no HUD. */
    const badgeMetamorfose = $('metamorfoseBadge');
    if (badgeMetamorfose) {
        if (metamorfoseAtiva()) {
            const estM = METAMORFOSE_ESTAGIOS[metamorfoseEstagio];
            badgeMetamorfose.textContent = metamorfoseEstagio < 2
                ? `🐛 ${estM.nome.toUpperCase()} · ${metamorfoseMacas % METAMORFOSE_MACAS_POR_ESTAGIO}/${METAMORFOSE_MACAS_POR_ESTAGIO}`
                : `🐛 ${estM.nome.toUpperCase()} · ${metamorfoseMacas} 🍎`;
            badgeMetamorfose.classList.remove('hide');
        } else badgeMetamorfose.classList.add('hide');
    }
    /* ONDA 4 — Relógio Vivo: hora real e período no HUD. */
    const badgeRelogio = $('relogioVivoBadge');
    if (badgeRelogio) {
        if (relogioVivoAtivo()) {
            const ag = relogioVivoAgora();
            const perNome = { manha: 'MANHÃ', tarde: 'TARDE', noite: 'NOITE' }[relogioVivoPeriodo(ag.h)];
            badgeRelogio.textContent = `🕐 ${String(ag.h).padStart(2, '0')}:${String(ag.m).padStart(2, '0')} · ${perNome}${relogioVivoEhNoite() ? ' · 🍎 ×2' : ''}`;
            badgeRelogio.classList.remove('hide');
        } else badgeRelogio.classList.add('hide');
    }
    /* ONDA 4 — Pomar: o botão PLANTAR só existe no modo Pomar. */
    const btnPlantar = $('pomarPlantarBtn');
    if (btnPlantar) btnPlantar.classList.toggle('hide', !pomarAtivo());
    if (mapMode === 'Caos' && gameTime < mensagemEventoAte) {
        $('toastEvento').textContent = mensagemEvento;
        $('toastEvento').classList.remove('hide');
    } else if (mitoseMensagem && gameTime < mitoseMensagemAte) {
        $('toastEvento').textContent = mitoseMensagem;
        $('toastEvento').classList.remove('hide');
    } else if (pomarMensagem && gameTime < pomarMensagemAte) {
        $('toastEvento').textContent = pomarMensagem;
        $('toastEvento').classList.remove('hide');
    } else if (metamorfoseMensagem && gameTime < metamorfoseMensagemAte) {
        $('toastEvento').textContent = metamorfoseMensagem;
        $('toastEvento').classList.remove('hide');
    } else if (relogioMensagem && gameTime < relogioMensagemAte) {
        $('toastEvento').textContent = relogioMensagem;
        $('toastEvento').classList.remove('hide');
    } else {
        $('toastEvento').classList.add('hide');
    }
    const label = document.querySelector('#wrap label');
    if (label) label.textContent = `MAPA ${mapSize}×${mapSize} · ${MAPMODE_LABEL[mapMode]}${devAtivo() ? ' · 🛠 DEV' : ''}`;
    if (historiaAtiva) atualizarPainelHistoria();
}

let nexusFpsFrames = 0;
let nexusFpsStartedAt = 0;
/* Contador de FPS global: sempre visível no canto inferior esquerdo, em todas as telas.
   Loop próprio via requestAnimationFrame, independente do loop da partida; a guarda
   window.__nexusFpsGlobalIniciado impede criar um segundo contador/loop. */
/* ONDA 0 — contador de FPS honesto: média móvel dos últimos 30 quadros
   (antes era uma janela instantânea de 500 ms, que mostrava 60 quando o
   rAF real era 44 e 9–10 quando era 28). O número exibido agora é a
   média dos deltas recentes, atualizada a cada 500 ms. Mesma posição
   e mesmo visual — só o cálculo mudou. */
let nexusFpsGlobalAmostras = []; /* deltas (ms) dos últimos quadros, máx. 30 */
let nexusFpsGlobalUltimo = 0;
let nexusFpsGlobalProximaExibicao = 0;
let nexusFpsGlobalRodando = false;
function nexusFpsGlobalLoop(now) {
    /* Orçamento de frames: com a aba oculta o rAF não dispara mesmo,
       mas o loop ficava reagendado para sempre. Aqui ele para de vez
       (e recomeça no visibilitychange) em vez de ficar acordado. */
    if (document.hidden) { nexusFpsGlobalRodando = false; nexusFpsGlobalAmostras.length = 0; nexusFpsGlobalUltimo = 0; nexusFpsGlobalProximaExibicao = 0; return; }
    if (nexusFpsGlobalUltimo) {
        const delta = now - nexusFpsGlobalUltimo;
        if (delta > 0 && delta < 1000) {
            nexusFpsGlobalAmostras.push(delta);
            if (nexusFpsGlobalAmostras.length > 30) nexusFpsGlobalAmostras.shift();
        }
    }
    nexusFpsGlobalUltimo = now;
    if (!nexusFpsGlobalProximaExibicao) nexusFpsGlobalProximaExibicao = now + 500;
    if (now >= nexusFpsGlobalProximaExibicao && nexusFpsGlobalAmostras.length) {
        const media = nexusFpsGlobalAmostras.reduce((a, b) => a + b, 0) / nexusFpsGlobalAmostras.length;
        const el = document.getElementById('fpsGlobalValor');
        if (el) el.textContent = Math.round(1000 / media);
        nexusFpsGlobalProximaExibicao = now + 500;
    }
    requestAnimationFrame(nexusFpsGlobalLoop);
}
if (!window.__nexusFpsGlobalIniciado && document.getElementById('fpsGlobal')) {
    window.__nexusFpsGlobalIniciado = true;
    nexusFpsGlobalRodando = true;
    requestAnimationFrame(nexusFpsGlobalLoop);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && window.__nexusFpsGlobalIniciado && !nexusFpsGlobalRodando) {
            nexusFpsGlobalRodando = true;
            requestAnimationFrame(nexusFpsGlobalLoop);
        }
    });
}
function loop(now) {
    if (presaAtivo) return; /* PRESA: o loop próprio (presaLoop) comanda. */
    if (slitherAtivo) return; /* NEXUS ARENA SNAKE: o loop próprio (slitherLoop) comanda. */
    if (!run) return;
    nexusFpsFrames++;
    if (!nexusFpsStartedAt) nexusFpsStartedAt = now;
    if (now - nexusFpsStartedAt >= 500) {
        const fpsEl = $('nexusFPSValor');
        if (fpsEl) fpsEl.textContent = Math.round(nexusFpsFrames * 1000 / (now - nexusFpsStartedAt));
        nexusFpsFrames = 0;
        nexusFpsStartedAt = now;
    }
    if (!paused) {
        gameTime = (now - start - totalPaused) / 1000;
        if (gameTime < 0) gameTime = 0;
        const novoNivel = 1 + Math.floor(gameTime / 20);
        if (novoNivel !== level) { level = novoNivel; exibirDicaContextual('nivel'); /* Etapa 2: dica ao subir de nível na partida. */ }
        if (mapMode === 'Tempo' && gameTime >= LIMITE_TEMPO_MODO) { fimPorTempo = true; end(); return; }
        if (mapMode === 'Caos' && gameTime >= proximoEventoCaos) dispararEventoCaos();
        if (mitoseAtiva()) atualizarMitose();
        if (pomarAtivo()) atualizarPomar(); /* ONDA 4 — Pomar: sementes brotam */
        if (relogioVivoAtivo()) atualizarRelogioVivo(); /* ONDA 4 — Relógio Vivo: 03:33 e expiração da lendária */
        atualizarMacaSecreta(); /* easter egg: surge/some no clássico 2D */
        const intervaloMovimento = 1000 / velocidadeAtual();
        if (now - lastMove >= intervaloMovimento) {
            lastMove += intervaloMovimento;
            move();
            if (historiaAtiva && historiaInimigos.length) {
                moverInimigosHistoria();
                verificarColisaoInimigosHistoria();
            }
        }
        if (modoEncolheMapa()) {
            const reducoes = Math.floor(gameTime / 60);
            const tamanhoEsperado = Math.max(MAPA_MINIMO, mapaInicialAtual - reducoes * 2);
            if (tamanhoEsperado < mapSize) shrinkMap();
        }
        if (historiaAtiva) verificarObjetivoHistoria();
        hud();
        draw();
    }
    requestAnimationFrame(loop);
}

const TELAS = ['home', 'playerProfile', 'settingsPage', 'missionPage', 'achievementsPage', 'communityPage', 'areaGeralPage', 'contaPage', 'themesPage', 'difficultyPage', 'modesPage', 'notasAtualizacao', 'ranking', 'game', 'menuSkins', 'historiaNiveis', 'historiaCutscene', 'historiaEpilogo', 'historiaLivro', 'revisaoResultado', 'slitherPage'];
let nexusLogoRaf = null;
let nexusLogoLastFrame = 0;
/* Otimização de desempenho (FPS): a parte estática do logo — brilho radial,
   elipse fixa e a letra "N" com sombra — era redesenhada a cada quadro
   (createRadialGradient + shadowBlur a cada ~32 ms custava ~10 FPS no
   Chromium headless 1440x900). Agora ela é pré-renderizada uma única vez
   num canvas offscreen e só o anel giratório e o arco pulsante são
   redesenhados por quadro. O visual é o mesmo. */
let nexusLogoStatic = null;
let nexusLogoStaticDpr = 0;
function desenharLogoNexus(tempo = 0) {
    const canvas = $('nexusLogo');
    if (!canvas || $('home').classList.contains('hide')) { nexusLogoRaf = null; return; }
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && tempo - nexusLogoLastFrame < 32 && nexusLogoLastFrame !== 0) {
        nexusLogoRaf = requestAnimationFrame(desenharLogoNexus); return;
    }
    nexusLogoLastFrame = tempo;
    const ctxLogo = canvas.getContext('2d');
    if (!ctxLogo) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 160;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr; canvas.height = size * dpr;
        nexusLogoStatic = null; /* tamanho mudou: refazer a camada estática */
    }
    const cx = 80, cy = 78, pulse = 0.5 + Math.sin(tempo / 950) * 0.5;
    if (!nexusLogoStatic || nexusLogoStaticDpr !== dpr) {
        nexusLogoStatic = document.createElement('canvas');
        nexusLogoStatic.width = size * dpr; nexusLogoStatic.height = size * dpr;
        nexusLogoStaticDpr = dpr;
        const g = nexusLogoStatic.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const glow = g.createRadialGradient(cx, cy, 12, cx, cy, 78);
        glow.addColorStop(0, 'rgba(37,190,255,.22)'); glow.addColorStop(1, 'rgba(37,190,255,0)');
        g.fillStyle = glow; g.fillRect(0, 0, size, size);
        g.strokeStyle = 'rgba(88,219,255,.78)'; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(cx, cy, 48, 31, -0.55, 0, Math.PI * 2); g.stroke();
        g.shadowColor = '#61dcff'; g.shadowBlur = 15;
        g.fillStyle = '#e7fbff'; g.font = '700 51px "Space Grotesk", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', cx, cy + 1);
        g.shadowBlur = 0;
    }
    ctxLogo.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxLogo.clearRect(0, 0, size, size);
    ctxLogo.drawImage(nexusLogoStatic, 0, 0, size, size);
    ctxLogo.save(); ctxLogo.translate(cx, cy); ctxLogo.rotate(tempo / 7000);
    ctxLogo.strokeStyle = `rgba(91,222,255,${0.24 + pulse * 0.16})`; ctxLogo.lineWidth = 1;
    ctxLogo.setLineDash([4, 7]); ctxLogo.beginPath(); ctxLogo.ellipse(0, 0, 60, 23, 0.34, 0, Math.PI * 2); ctxLogo.stroke();
    ctxLogo.restore();
    ctxLogo.strokeStyle = `rgba(116,239,255,${0.45 + pulse * 0.35})`; ctxLogo.lineWidth = 1.7;
    ctxLogo.beginPath(); ctxLogo.arc(cx, cy, 38, -Math.PI * .72, Math.PI * .83); ctxLogo.stroke();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { nexusLogoRaf = null; return; }
    nexusLogoRaf = requestAnimationFrame(desenharLogoNexus);
}
/* Navegação da Central: SÓ o botão da área aberta fica com o gradiente
   (.is-ativo). Antes nada atualizava os botões ao trocar de tela, e a
   Arena Snake ainda tinha gradiente fixo no CSS — JOGO e ARENA SNAKE
   pareciam ativos ao mesmo tempo. Área Geral cobre também Conta,
   Comunidade e Notas abertas por ela; o resto é JOGO. */
function atualizarNavAreas(idTela) {
    const area = idTela === 'slitherPage' ? 'openSlitherPage'
        : (idTela === 'areaGeralPage' || idTela === 'contaPage' || idTela === 'communityPage' || (idTela === 'notasAtualizacao' && notasOrigem === 'geral')) ? 'openAreaGeral'
        : 'areaJogo';
    ['areaJogo', 'openSlitherPage', 'openAreaGeral'].forEach(idBotao => {
        const botao = $(idBotao);
        if (!botao) return;
        const ativo = idBotao === area;
        botao.classList.toggle('is-ativo', ativo);
        if (ativo) botao.setAttribute('aria-current', 'page'); else botao.removeAttribute('aria-current');
    });
}
function showScreen(id) {
    atualizarNavAreas(id);
    if (id !== 'game') esconderPainelHistoria();
    TELAS.forEach(s => { const el = $(s); if (el) el.classList.add('hide'); });
    const alvo = $(id);
    if (!alvo) { console.error(`Tela não encontrada: ${id}`); return; }
    alvo.classList.remove('hide');
    if (id === 'home') {
        if (nexusLogoRaf !== null) cancelAnimationFrame(nexusLogoRaf);
        nexusLogoRaf = requestAnimationFrame(desenharLogoNexus);
        atualizarStatusJogador();
    } else if (id === 'missionPage') {
        renderMissoes();
    } else if (id === 'achievementsPage') {
        renderConquistas();
    } else if (id === 'contaPage') {
        atualizarUIAuth(); /* v51: Conta/Login mora na Área Geral. */
    } else if (id === 'areaGeralPage') {
        atualizarResumoComunidade();
    } else if (id === 'communityPage') {
        renderComunidade();
    } else if (id === 'themesPage') {
        draftTheme = theme; renderTemas();
    } else if (id === 'difficultyPage') {
        draftDiff = diff; renderDificuldades();
    } else if (id === 'modesPage') {
        draftMode = mapMode; renderModos();
    } else if (id === 'playerProfile') {
        atualizarStatusJogador();
    } else if (id === 'revisaoResultado') {
        renderRevisaoResultado();
    } else if (id === 'slitherPage') {
        slitherRenderPagina(); /* v4: aba própria da Arena Snake */
    } else if (nexusLogoRaf !== null) {
        cancelAnimationFrame(nexusLogoRaf); nexusLogoRaf = null;
    }
}
const mediaParallaxReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
let parallaxRaf = 0;
/* 2ª otimização (FPS): cada movimento do mouse atualizava 6 variáveis CSS no
   :root a cada quadro — repintura do fundo inteiro + reinício da transição de
   tilt do console. Agora as atualizações são limitadas a 1 a cada 100 ms (a
   transição de 350 ms do console suaviza o movimento entre elas) e o brilho
   do fundo virou uma camada por transform (--pointer-glow-x/y), sem repintura. */
let parallaxUltimaAtualizacao = 0;
document.addEventListener('pointermove', evento => {
    const intro = $('nexusIntro');
    const introVisivel = intro && !intro.classList.contains('nexus-intro-out');
    const centralVisivel = !$('home').classList.contains('hide');
    if (mediaParallaxReduzido.matches || ehMobile || (!centralVisivel && !introVisivel) || parallaxRaf) return;
    const x = ((evento.clientX / innerWidth) - 0.5) * 2;
    const y = ((evento.clientY / innerHeight) - 0.5) * 2;
    parallaxRaf = requestAnimationFrame(() => {
        const agora = performance.now();
        if (agora - parallaxUltimaAtualizacao < 100) { parallaxRaf = 0; return; }
        parallaxUltimaAtualizacao = agora;
        document.documentElement.style.setProperty('--pointer-glow-x', `${(x * 5).toFixed(2)}vw`);
        document.documentElement.style.setProperty('--pointer-glow-y', `${(y * 4).toFixed(2)}vh`);
        if (introVisivel) {
            document.documentElement.style.setProperty('--intro-pointer-x', `${(x * 14).toFixed(1)}px`);
            document.documentElement.style.setProperty('--intro-pointer-y', `${(y * 11).toFixed(1)}px`);
        }
        parallaxRaf = 0;
    });
}, { passive: true });
function atualizarStatusJogador() {
    if ($('homeCoins')) $('homeCoins').textContent = coins;
    if ($('homeLevel')) $('homeLevel').textContent = playerLevel();
    const progresso = $('homeStoryProgress');
    if (progresso) {
        const concluidas = Array.isArray(historiaProgresso.completos) ? historiaProgresso.completos.length : 0;
        progresso.textContent = concluidas ? `${concluidas} / ${HISTORIA_NIVEIS.length} FASES CONCLUÍDAS` : 'JORNADA DISPONÍVEL';
    }
    const apelido = (nickDaConta || name || localStorage.snakeName || 'JOGADOR').trim() || 'JOGADOR';
    const skinNome = SKIN_INFO[skin] && SKIN_INFO[skin].nome || skin;
    const temaNome = THEME_LABEL[theme] || theme;
    [['homeNick', apelido], ['profileNickPage', apelido], ['profileLevel', playerLevel()], ['profileLevelPage', playerLevel()], ['profileXP', totalXP], ['profileXPPage', `${totalXP} XP`], ['profileCoins', coins], ['profileCoinsPage', coins], ['profileSkin', skinNome], ['profileSkinPage', skinNome], ['profileTheme', temaNome], ['profileThemePage', temaNome], ['settingThemeLabel', temaNome], ['settingDifficultyLabel', diff], ['settingModeLabel', MAPMODE_LABEL[mapMode]], ['settingsThemeValue', temaNome], ['settingsDifficultyValue', diff], ['settingsModeValue', MAPMODE_LABEL[mapMode]], ['settingsEfeitosValue', nexusEfeitosAtivos ? 'Ligados' : 'Desligados'], ['settingsSomValue', nexusSomMudo ? 'Desligado' : 'Ligado'], ['homeConfigSummary', `${temaNome} · ${diff} · ${MAPMODE_LABEL[mapMode]}`]].forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
    nexusSomAtualizarBotoes(); /* ITEM 1 — som: HUD e Configurações refletem o mudo */
    atualizarResumoMissoes();
    atualizarResumoConquistas();
}

function startRound() {
    nexusFimCancelar(); /* ITEM 4 — nova rodada nunca herda uma morte em curso */
    /* NEXUS ARENA SNAKE (Fase 1): motor próprio — não usa reset()/loop() clássicos. */
    if (mapMode === 'Slither') { slitherStartRound(); return; }
    /* PRESA: motor próprio — não usa reset()/loop() clássicos nem conta para missões/conquistas. */
    if (mapMode === 'Presa') { presaStartRound(); return; }
    reset();
    fimPorTempo = false;
    nexusPartidaId++; /* Etapa 2: identifica a partida para a dica de início. */
    conquistaStats().starts++;
    salvarConquistas();
    run = false;
    paused = false;
    nexusCombo = { n: 0, ultimo: 0 };
    nexusNovoRecorde = false;
    nexusFlutuantes.length = 0;
    nexusOndaCorpoInicio = 0;
    nexusRastroLimpar(); /* ITEM 3 — rastro zerado a cada rodada */
    nexusFpsFrames = 0;
    nexusFpsStartedAt = 0;
    const appEl = document.querySelector('.app');
    if (appEl) appEl.classList.add('semHeader');
    showScreen('game');
    resize();
    draw();
    iniciarContagemRegressiva();
}
function begin() {
    nexusSomDesbloquear(); /* ITEM 1 — som: o gesto do INICIAR PARTIDA libera o áudio */
    name = ($('name').value.trim().slice(0, 12)) || 'Jogador';
    $('name').value = name;
    localStorage.snakeName = name;
    startRound();
}

let nexusContagemIntervalo = null;
function iniciarContagemRegressiva() {
    let restante = 3;
    const elContagem = $('contagem');
    elContagem.textContent = restante;
    elContagem.classList.remove('hide');
    /* o intervalo fica guardado para poder ser cancelado (ex.: se um dia
       o jogador puder sair no meio da contagem, a partida não começa
       sozinha depois — hoje o cabeçalho some na partida, então o caso
       não é alcançável pela interface, mas o home() já limpa por segurança). */
    if (nexusContagemIntervalo) clearInterval(nexusContagemIntervalo);
    nexusContagemIntervalo = setInterval(() => {
        restante--;
        if (restante > 0) { elContagem.textContent = restante; return; }
        clearInterval(nexusContagemIntervalo);
        nexusContagemIntervalo = null;
        elContagem.classList.add('hide');
        start = performance.now();
        totalPaused = 0;
        pausedAt = 0;
        const now = performance.now();
        lastMove = now;
        prevS = s.map(seg => ({ ...seg }));
        run = true;
        /* DRAGÃO ORIENTAL — a entrada começa aqui (a partida
           começou de verdade): brasas + anel dourado por ~900 ms. */
        if (skin === 'DragaoLendario' && nexusEfeitosLigados()) nexusEntradaDragaoInicio = performance.now();
        /* NEXUS ARENA SNAKE (Fase 1): o loop próprio assume a partir daqui. */
        if (mapMode === 'Slither') { slitherIniciarLoop(); return; }
        agendarDicaInicioPartida(); /* Etapa 2: dica contextual no início da partida. */
        paused = false;
        if (mapMode === 'Presa') { presaIniciarLoop(); return; }
        requestAnimationFrame(loop);
    }, 1000);
}

function ensureOverlayInfo() {
    let el = document.getElementById('overlayInfo');
    if (!el) {
        el = document.createElement('p');
        el.id = 'overlayInfo';
        el.style.opacity = '0.85';
        el.style.margin = '-8px 0 18px';
        el.style.fontSize = '14px';
        document.querySelector('#overlay h2').insertAdjacentElement('afterend', el);
    }
    return el;
}
/* ONDA 5 — ITEM 7 · linha de estatísticas da partida clássica
   (maçãs, tempo, melhor combo, recorde anterior × atual). Só no
   resultado clássico 2D: Arena, Presa e História têm telas
   próprias e não a usam. */
function ensureOverlayEstatisticas() {
    let el = document.getElementById('overlayEstatisticas');
    if (!el) {
        el = document.createElement('p');
        el.id = 'overlayEstatisticas';
        el.style.opacity = '0.9';
        el.style.margin = '-12px 0 18px';
        el.style.fontSize = '14px';
        const info = document.getElementById('overlayInfo');
        if (info) info.insertAdjacentElement('afterend', el);
        else document.querySelector('#overlay h2').insertAdjacentElement('afterend', el);
    }
    return el;
}
function mostrarEstatisticasClassicas() {
    const el = ensureOverlayEstatisticas();
    const recordeFinal = Math.max(nexusRecordeAnteriorPartida, score);
    el.textContent = `🍎 ${nexusEstatPartida.macas} maçãs · ⏱ ${formatarTempo(gameTime)} · 🔥 melhor combo ×${nexusEstatPartida.melhorCombo} · recorde ${nexusRecordeAnteriorPartida} → ${recordeFinal} pts` + (nexusNovoRecorde ? ' · 🏆 NOVO RECORDE!' : '');
    el.classList.remove('hide');
}
function esconderEstatisticasClassicas() {
    const el = document.getElementById('overlayEstatisticas');
    if (el) el.classList.add('hide');
}
function showGameOverOverlay() {
    somDerrota(); /* ITEM 1 — som: fim de jogo/derrota (clássico e Arena) */
    historiaResultadoCutsceneParar(); /* ONDA 3 — a cutscene de resultado é só da História */
    document.querySelector('#overlay h2').textContent = '💀 GAME OVER';
    ensureOverlayInfo().textContent = devAtivo()
        ? `${name}: ${score} pts · ${formatarTempo(gameTime)} · 🛠 dev: não conta no ranking`
        : `${name}: ${score} pts · ${formatarTempo(gameTime)} · +${coinsThisRun} 🪙`;
    $('cont').textContent = '🔁 JOGAR DE NOVO';
    $('reset').classList.add('hide');
    /* ONDA 5 — ITEM 7 · estatísticas só no resultado clássico 2D
       (a Arena escreve o próprio resumo depois desta função e a
       Presa/História têm telas próprias). */
    if (!slitherAtivo && !presaAtivo && !historiaAtiva) mostrarEstatisticasClassicas();
    else esconderEstatisticasClassicas();
    const h2Fim = document.querySelector('#overlay h2');
    if (nexusNovoRecorde) {
        h2Fim.textContent = '🏆 NOVO RECORDE!';
        h2Fim.classList.add('nexus-recorde');
        ensureOverlayInfo().textContent += ' · 🏆 NOVO RECORDE!';
    } else h2Fim.classList.remove('nexus-recorde');
    const btnRevisaoFim = $('btnRevisaoOverlay'); /* Etapa 2: revisão só no resultado da História. */
    if (btnRevisaoFim) btnRevisaoFim.classList.add('hide');
    const painelFim = $('overlayAvaliacao');
    if (painelFim) painelFim.innerHTML = '';
    esconderPainelHistoria();
    nexusFimMarcarPainel(); /* ITEM 4 — scanlines + varredura no painel de resultado */
    $('overlay').classList.remove('hide');
}
function resetOverlayParaPausa() {
    historiaResultadoCutsceneParar(); /* ONDA 3 — a cutscene de resultado só vive no resultado da História */
    nexusFimDesmarcarPainel(); /* ITEM 4 — o painel de pausa não tem scanlines */
    $('overlay').classList.remove('anim-vitoria', 'anim-falha');
    const h2Pausa = document.querySelector('#overlay h2');
    h2Pausa.textContent = 'PAUSADO';
    h2Pausa.classList.remove('nexus-recorde');
    const info = document.getElementById('overlayInfo');
    if (info) info.remove();
    esconderEstatisticasClassicas(); /* ONDA 5 — ITEM 7 · a pausa não mostra estatísticas de partida */
    const painel = $('overlayAvaliacao'); /* Etapa 2: limpa a avaliação ao voltar para pausa. */
    if (painel) painel.innerHTML = '';
    const btnRevisao = $('btnRevisaoOverlay');
    if (btnRevisao) btnRevisao.classList.add('hide');
    revisaoFaseAtual = null;
    $('cont').textContent = '▶ CONTINUAR';
    $('reset').classList.remove('hide');
}

function end() {
    if (!run) return;
    /* ITEM 4 — o jogo estava rodando: a morte pode desmontar a cobra. */
    const jogoRodando = run;
    run = false;
    nexusCombo.n = 0;
    /* Recorde da partida: calculado antes de atualizar o melhor. */
    nexusNovoRecorde = !devAtivo() && !historiaAtiva && score > 0 && score > (missionState.best || 0);
    nexusRecordeAnteriorPartida = missionState.best || 0; /* ONDA 5 — ITEM 7 · recorde anterior, para a tela de resultado */
    const dicaEl = $('toastDica'); /* Etapa 2: esconde a dica ao fim da partida. */
    if (dicaEl) dicaEl.classList.add('hide');
    vibrar([120, 60, 140]);
    /* modo dev ativo = partida não oficial: sem moedas/XP/ranking */
    const oficial = !devAtivo();
    if (oficial) {
        coins += coinsThisRun;
        somarXP(score);
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        if (!historiaAtiva) {
            registrarMetricaMissao('runs', (missionState.runs || 0) + 1);
            registrarMetricaMissao('best', Math.max(missionState.best || 0, score));
            registrarEstatisticaPartida();
        }
    }

    if (historiaAtiva) {
        /* ITEM 4 — derrota na História: desmonta a cobra e só depois mostra o resultado. */
        const mostrarDerrotaHistoria = () => mostrarResultadoHistoria(false, HISTORIA_NIVEIS[historiaNivelAtual - 1]);
        if (!nexusFimDisparar(mostrarDerrotaHistoria, 'historia', jogoRodando)) mostrarDerrotaHistoria();
        return;
    }

    if (oficial) {
        rank.push({ name, score, time: Math.floor(gameTime), modo: mapMode, diff, criado_em: new Date().toISOString() });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), mapMode);
        salvarProgresso();
    }
    /* ITEM 4 — morte no clássico: desmonta a cobra e só depois mostra o resultado. */
    if (!nexusFimDisparar(() => showGameOverOverlay(), 'classico', jogoRodando)) showGameOverOverlay();
}

function home() {
    /* cancela uma contagem regressiva pendente: sem isso, sair no meio
       da contagem faria a partida começar sozinha depois. */
    if (nexusContagemIntervalo) { clearInterval(nexusContagemIntervalo); nexusContagemIntervalo = null; }
    /* NEXUS ARENA SNAKE: a partida Arena Snake não conta para a sequência de
       conquistas (nem começa, nem abandona) — só o clássico mexe nisso. */
    if (run && !slitherAtivo && !presaAtivo) abandonarSequencia();
    if (slitherAtivo) {
        slitherEncerrar();
        /* Voltar à Central depois da Arena restaura o modo 2D salvo: o
           INICIAR não abre o offline e o MAPA não mostra Arena Snake. */
        mapMode = localStorage.snakeMapMode || 'Classico';
        if (!MAPMODES_2D.includes(mapMode)) { mapMode = 'Classico'; localStorage.snakeMapMode = 'Classico'; }
    }
    if (presaAtivo) presaEncerrar();
    run = false;
    paused = false;
    nexusFimCancelar(); /* ITEM 4 — sair no meio da morte cancela o efeito sem mostrar o resultado */
    const appEl = document.querySelector('.app');
    if (appEl) appEl.classList.remove('semHeader');
    $('overlay').classList.add('hide');
    resetOverlayParaPausa();
    showScreen('home');
    atualizarStatusJogador();
}

let rankModoSelecionado = null;
/* =========================================================
   ONDA 5 — ITEM 4 · RANKING COM PERÍODO
   Semana = vitrine viva (só entradas dos últimos 7 dias);
   eterno = hall da fama (tudo). A ordem NÃO muda: continua
   pontos desc, data asc — o período só filtra, nunca reordena
   nem apaga nada. A tabela já gravava `criado_em` no servidor;
   o ranking local passa a gravar também (em end()). Entrada
   sem data (local antigo) só aparece no eterno, como "sem data".
   Selo de era: quando a régua mudar, muda o NEXUS_RANKING_ERA
   e o hall da fama passa a mostrar a era da entrada.
========================================================= */
const NEXUS_RANKING_ERA = { id: 'era-1', rotulo: 'Era 1 · regras atuais (desde a v57)' };
const RANKING_SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
/* Padrão = eterno: o jogador que já tem entradas (inclusive as antigas,
   sem data) continua vendo o ranking como antes — nada some ao abrir.
   A semana é a vitrine viva, a um toque no seletor. */
let rankPeriodoSelecionado = 'eterno';
function formatarDataRanking(iso) {
    try {
        const d = new Date(iso);
        if (isNaN(d)) return '';
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    } catch { return ''; }
}
function rankingDentroDoPeriodo(entrada, periodo) {
    if (periodo !== 'semana') return true;
    const iso = entrada && (entrada.criado_em || entrada.data);
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return Number.isFinite(t) && (Date.now() - t) <= RANKING_SEMANA_MS && t <= Date.now();
}
function rankingTextoEra(periodo) {
    if (periodo === 'semana') {
        const fim = new Date();
        const inicio = new Date(Date.now() - RANKING_SEMANA_MS);
        return `📅 Semana · vitrine viva · ${formatarDataRanking(inicio.toISOString())} a ${formatarDataRanking(fim.toISOString())}`;
    }
    return `🏛 Hall da Fama · ${NEXUS_RANKING_ERA.rotulo}`;
}
function rankingAtualizarEra() {
    const el = $('rankingEra');
    if (el) el.textContent = rankingTextoEra(rankPeriodoSelecionado);
}
function popularSeletorModoRanking() {
    const select = $('rankModoSelect');
    if (select.options.length === 0) {
        MAPMODES.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = MAPMODE_LABEL[m];
            select.appendChild(opt);
        });
    }
    if (!rankModoSelecionado) rankModoSelecionado = mapMode;
    select.value = rankModoSelecionado;
}
function renderRankingLocal() {
    rankingAtualizarEra();
    const linhas = rank
        .filter(r => (!r.modo || r.modo === rankModoSelecionado) && rankingDentroDoPeriodo(r, rankPeriodoSelecionado))
        .sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time)
        .slice(0, 10);
    if (!linhas.length) {
        $('scores').innerHTML = `<div class="row"><span>${rankPeriodoSelecionado === 'semana' ? 'Nenhuma partida neste modo nesta semana ainda.' : 'Nenhuma partida neste modo ainda.'}</span><b>—</b></div>`;
        return;
    }
    $('scores').innerHTML =
        `<div class="row"><span>📴 Ranking local (sem conexão com o global)</span><b></b></div>` +
        linhas.map((r, i) => {
            const safeName = String(r.name || 'Jogador').replace(/[<>&]/g, '');
            const data = formatarDataRanking(r.criado_em || r.data) || 'sem data';
            return `<div class="row rankRow"><span>${i + 1}. ${safeName}</span><b>${r.score} pts · ${formatarTempo(r.time)} · ${r.diff || ''} · ${data}</b></div>`;
        }).join('');
}
async function carregarEExibirRanking() {
    rankingAtualizarEra();
    $('scores').innerHTML = `<div class="row"><span>Carregando ranking...</span><b>...</b></div>`;
    const rankingGlobal = await carregarRanking(rankModoSelecionado);
    if (!rankingGlobal || !rankingGlobal.length) { renderRankingLocal(); return; }
    const linhas = rankingGlobal.filter(r => rankingDentroDoPeriodo(r, rankPeriodoSelecionado));
    if (!linhas.length) { renderRankingLocal(); return; }
    $('scores').innerHTML = linhas.map((r, i) => {
        const safeName = String(r.nome).replace(/[<>&]/g, '');
        const dificuldade = String(r.dificuldade || 'Normal').replace(/[<>&]/g, '');
        const tempoFormatado = formatarTempo(r.tempo);
        const data = formatarDataRanking(r.criado_em) || 'sem data';
        return `<div class="row rankRow"><span>${i + 1}. ${safeName}</span><b>${r.pontuacao} pts · ${tempoFormatado} · ${dificuldade} · ${data}</b></div>`;
    }).join('');
}
async function showRank() { showScreen('ranking'); popularSeletorModoRanking(); await carregarEExibirRanking(); }
$('rankModoSelect').onchange = () => { rankModoSelecionado = $('rankModoSelect').value; carregarEExibirRanking(); };
/* ONDA 5 — ITEM 4 · seletor de período do ranking (semana/eterno). */
const rankPeriodoSelectEl = $('rankPeriodoSelect');
if (rankPeriodoSelectEl) {
    rankPeriodoSelectEl.value = rankPeriodoSelecionado;
    rankPeriodoSelectEl.onchange = () => { rankPeriodoSelecionado = rankPeriodoSelectEl.value; carregarEExibirRanking(); };
}
if (typeof window !== 'undefined' && window.__onda5) {
    window.__onda5.ranking = {
        era: NEXUS_RANKING_ERA,
        dentroDoPeriodo: rankingDentroDoPeriodo,
        textoEra: rankingTextoEra,
        periodo: () => rankPeriodoSelecionado
    };
}

function togglePause() {
    if (!run) return;
    if (!paused) {
        paused = true;
        pausedAt = performance.now();
        resetOverlayParaPausa();
        $('overlay').classList.remove('hide');
        return;
    }
    const agora = performance.now();
    totalPaused += agora - pausedAt;
    paused = false;
    lastMove = agora;
    $('overlay').classList.add('hide');
}

/* =========================================================
   MODO HISTÓRIA

   Contexto: uma tempestade cósmica varreu o ninho da
   cobrinha para longe. Guiada por um brilho distante, ela
   atravessa 20 terras diferentes até encontrar o caminho de
   volta pra casa, lá no fundo do Cosmos.

   Cada fase tem: tema visual, dificuldade, modo de mapa,
   um objetivo (comer X maçãs / alcançar X pontos / sobreviver
   X segundos) e uma cutscene simples antes de começar.
   O progresso do Modo História fica separado do progresso
   do modo arcade (nível/moedas continuam os mesmos, mas o
   avanço de fases é salvo à parte).
========================================================= */
const HISTORIA_NIVEIS = [
    /* JORNADA I — O CAMINHO DE VOLTA (fases 1–20): a cobrinha acorda
       sozinha, o ninho sumiu na tempestade cósmica e ela segue o brilho
       até voltar para casa. Curva: 1–5 fácil, 6–12 moderado,
       13–20 desafiador mas justo. Insano só a partir da 11, e só em
       objetivos de pontos (onde Insano vale 2 pts por maçã). Mapa
       dimensionado pelo objetivo: maçãs 8–10 → ~30, 12–14 → ~35,
       16–20 → ~40; sobreviver → 45–55; pontos → 55–60; SemParede
       continua grande (55–60) porque atravessar a borda é o desafio.
       ONDA 3: o tipo 'sobreviver' é a sobrevivência pura — sobreviva N s
       com a sombra caçando (sem meta de maçãs nem de pontos). A estreia
       do inimigo é na fase 5, separada da estreia do Espelho (fase 9);
       'tempo' continua sendo só o relógio. */
    { id: 1, nome: 'O Despertar', tema: 'Grama', dificuldade: 'Normal', modo: 'Classico', mapa: 30, velocidade: 0.85, objetivo: { tipo: 'macas', valor: 8 },
        historia: 'A cobrinha acorda sozinha num campo verde e silencioso. O ninho sumiu na tempestade cósmica da noite passada — só resta um brilho fraco no horizonte, chamando por ela.' },
    { id: 2, nome: 'Sinais na Floresta', tema: 'Floresta', dificuldade: 'Normal', modo: 'Classico', mapa: 45, velocidade: 0.9, objetivo: { tipo: 'tempo', valor: 20 },
        historia: 'Entre as árvores altas, rastros frescos cruzam o chão. Algo passou por ali há pouco, na mesma direção do brilho — e deixou pegadas que parecem... familiares.' },
    { id: 3, nome: 'Dunas Sem Fim', tema: 'Deserto', dificuldade: 'Normal', modo: 'SemParede', mapa: 55, velocidade: 0.9, objetivo: { tipo: 'macas', valor: 10 },
        historia: 'O calor do deserto engole os passos e a areia não guarda rastros. Aqui não há paredes para se apoiar: só a cobrinha, o sol e a vontade de continuar.' },
    { id: 4, nome: 'Ecos do Mar', tema: 'Oceano', dificuldade: 'Normal', modo: 'Classico', mapa: 32, velocidade: 0.95, objetivo: { tipo: 'macasEmTempo', macas: 6, tempo: 25 },
        historia: 'A costa surge de repente. Nas ondas ecoa uma canção que a cobrinha jura já ter ouvido em casa, quando era filhote. A maré está subindo — é melhor se apressar.' },
    { id: 5, nome: 'Frio Cortante', tema: 'Gelo', dificuldade: 'Normal', modo: 'Classico', mapa: 45, velocidade: 1.0, inimigos: 1, objetivo: { tipo: 'sobreviver', valor: 30 },
        historia: 'Um campo gelado se estende até onde a vista alcança, mas o brilho no horizonte pulsa mais forte aqui. Está cada vez mais perto — e o frio já não assusta tanto. Entre os flocos, uma sombra se move pela primeira vez: ela caça, mas é mais lenta que você. Resista.' },
    { id: 6, nome: 'Sob o Pôr do Sol', tema: 'PorDoSol', dificuldade: 'Normal', modo: 'Classico', mapa: 36, velocidade: 1.0, objetivo: { tipo: 'macas', valor: 14 },
        historia: 'O céu incendeia em laranja e rosa. Por um instante a cobrinha para só para admirar — e sente uma saudade tão grande de casa que até dói. Mas saudade também é combustível.' },
    { id: 7, nome: 'Trilhas de Menta', tema: 'Menta', dificuldade: 'Normal', modo: 'Infinito', mapa: 50, velocidade: 1.0, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Um vale de folhas verde-claras, quieto demais. O silêncio pesa, o caminho não acaba — mas quem atravessou um deserto e um mar gelado não desiste de um vale.' },
    { id: 8, nome: 'Vinhas Antigas', tema: 'Vinho', dificuldade: 'Normal', modo: 'Classico', mapa: 34, velocidade: 1.05, objetivo: { tipo: 'macasEmTempo', macas: 8, tempo: 30 },
        historia: 'Ruínas cobertas de vinhas escuras escondem passagens antigas. Alguém morou aqui há muito tempo — talvez outros viajantes como ela. Se eles conseguiram, ela também consegue.' },
    { id: 9, nome: 'Veios de Cobre', tema: 'Cobre', dificuldade: 'Normal', modo: 'Espelho', mapa: 36, velocidade: 1.0, inimigos: 1, objetivo: { tipo: 'macas', valor: 14 },
        historia: 'O chão brilha com veios metálicos avermelhados — e a cobrinha não está sozinha de novo: outra sombra rasteja na direção contrária, e tudo aqui parece ao contrário.' },
    { id: 10, nome: 'A Sombra da Ametista', tema: 'Ametista', dificuldade: 'Normal', modo: 'Obstaculos', mapa: 48, velocidade: 1.05, inimigos: 1, objetivo: { tipo: 'tempo', valor: 25 },
        historia: 'Cristais roxos gigantes bloqueiam a passagem e uma cobra sombria surge das rachaduras, caçando. Sobreviver aqui é fugir, não lutar — e a cobrinha já está na metade do caminho.' },
    { id: 11, nome: 'Campos de Esmeralda', tema: 'Esmeralda', dificuldade: 'Insano', modo: 'Classico', mapa: 58, velocidade: 1.05, objetivo: { tipo: 'pontos', valor: 50 },
        historia: 'Depois do perigo, um respiro: campos verdes e calmos. A cobrinha recupera o fôlego, come sem pressa e lembra por que começou — casa não é um lugar, é quem espera por ela.' },
    { id: 12, nome: 'Circuitos Quebrados', tema: 'Cyberpunk', dificuldade: 'Normal', modo: 'Obstaculos', mapa: 36, velocidade: 1.1, objetivo: { tipo: 'macasEmTempo', macas: 10, tempo: 30 },
        historia: 'Estruturas neon abandonadas formam um labirinto. Algo aqui parece ter sido construído — e destruído — por outra criatura em fuga, igual a ela. Talvez ela não seja a primeira. Mas vai ser a que chega.' },
    { id: 13, nome: 'Silêncio Monocromo', tema: 'Monocromo', dificuldade: 'Normal', modo: 'Classico', mapa: 50, velocidade: 1.05, inimigos: 1, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Um mundo sem cor, cinza do chão ao céu — e uma sombra sem rosto que se move entre os tons de cinza, quase invisível até estar perto demais. Aqui, sobreviver é enxergar o que não se vê.' },
    { id: 14, nome: 'O Rio de Lava', tema: 'Lava', dificuldade: 'Insano', modo: 'Classico', mapa: 60, velocidade: 1.15, objetivo: { tipo: 'pontos', valor: 60 },
        historia: 'O calor aqui é o mais intenso da jornada inteira. Um único deslize seria fatal — mas o brilho está tão próximo que já dá para sentir seu calor diferente, um calor de lar.' },
    { id: 15, nome: 'Fronteira Sem Fim', tema: 'Galaxia', dificuldade: 'Normal', modo: 'SemParede', mapa: 60, velocidade: 1.1, inimigos: 1, objetivo: { tipo: 'macas', valor: 18 },
        historia: 'O espaço aqui se dobra sobre si mesmo: sair por um lado faz reaparecer do outro. E a cobrinha não é a única coisa que atravessa essas dobras — algo a segue entre as estrelas.' },
    { id: 16, nome: 'Luzes de Neon', tema: 'Neon', dificuldade: 'Normal', modo: 'Espelho', mapa: 50, velocidade: 1.1, inimigos: 2, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Uma cidade de luzes vazia, brilhante e rápida demais — e duas sombras que conhecem cada beco melhor do que ela. Aqui tudo é espelho: até o medo dela, refletido de volta.' },
    { id: 17, nome: 'A Fúria do Coral', tema: 'Coral', dificuldade: 'Normal', modo: 'Obstaculos', mapa: 38, velocidade: 1.15, objetivo: { tipo: 'macasEmTempo', macas: 12, tempo: 35 },
        historia: 'Rochas quentes bloqueiam quase todo o caminho e o chão treme sem aviso. É a terra mais hostil até agora — mas também a mais próxima do fim. Falta tão pouco que dá para sentir.' },
    { id: 18, nome: 'Antes da Tempestade', tema: 'Dark', dificuldade: 'Normal', modo: 'Caos', mapa: 52, velocidade: 1.1, inimigos: 2, objetivo: { tipo: 'tempo', valor: 35 },
        historia: 'O céu escurece de repente. É a mesma tempestade de quando tudo começou — só que dessa vez duas sombras vieram junto, e a cobrinha vai atravessá-la de volta. Sem medo. Com pressa.' },
    { id: 19, nome: 'Ecos do Passado', tema: 'Lua', dificuldade: 'Normal', modo: 'Classico', mapa: 42, velocidade: 1.1, objetivo: { tipo: 'macas', valor: 20 },
        historia: 'Sob uma lua enorme, tudo parece uma lembrança antiga e quase esquecida. A cobrinha reconhece esse lugar: foi aqui que a jornada realmente começou. E é aqui que ela quase termina.' },
    { id: 20, nome: 'O Caminho de Volta', tema: 'Cosmos', dificuldade: 'Insano', modo: 'Classico', mapa: 55, velocidade: 1.2, inimigos: 1, objetivo: { tipo: 'pontos', valor: 40 },
        historia: 'O brilho finalmente revela sua origem: um ninho girando devagar entre as estrelas, esperando. Duas últimas sombras tentam impedir a passagem — essa é a última terra antes de casa. Vai com tudo!' },
    /* JORNADA II — A LUZ QUE FALTAVA (fases 21–30): a cobrinha voltou
       para casa, mas o ninho voltou apagado — a tempestade roubou sua
       luz. Para reacendê-lo ela precisa recolher as 10 Brasas da Volta,
       espalhadas por terras novas, e no fim despertar o Dragão que
       sempre dormiu dentro dela. */
    { id: 21, nome: 'O Ninho Apagado', tema: 'AuroraBorealis', dificuldade: 'Normal', modo: 'Classico', mapa: 50, velocidade: 1.05, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Casa! O ninho está aqui, inteiro — mas apagado, sem brilho nenhum. A tempestade levou sua luz. No céu, dez brasas distantes piscam como um mapa: a jornada não acabou, só mudou de motivo.' },
    { id: 22, nome: 'Trilha de Neon', tema: 'NeonPulse', dificuldade: 'Normal', modo: 'SemParede', mapa: 55, velocidade: 1.1, objetivo: { tipo: 'macas', valor: 16 },
        historia: 'A primeira brasa pulsa num corredor de neon que não tem fim nem borda. A cobrinha desliza entre as luzes e percebe: voltar para casa a deixou mais rápida — e mais corajosa.' },
    { id: 23, nome: 'O Vazio Cibernético', tema: 'CyberVoid', dificuldade: 'Normal', modo: 'Obstaculos', mapa: 36, velocidade: 1.1, objetivo: { tipo: 'macasEmTempo', macas: 10, tempo: 35 },
        historia: 'Um lugar que nem parece lugar: telas apagadas, fios soltos, silêncio de máquina desligada. A segunda brasa brilha fraca atrás dos escombros — e o tempo aqui corre diferente.' },
    { id: 24, nome: 'Jardim de Rosa', tema: 'Rosa', dificuldade: 'Insano', modo: 'Classico', mapa: 60, velocidade: 1.15, inimigos: 1, objetivo: { tipo: 'pontos', valor: 60 },
        historia: 'Um jardim cor-de-rosa, bonito demais para ser verdade — e é. Uma sombra se esconde entre as pétalas, esperando um descuido. Beleza também pode morder.' },
    { id: 25, nome: 'O Tesouro de Ouro', tema: 'Ouro', dificuldade: 'Normal', modo: 'Infinito', mapa: 50, velocidade: 1.1, inimigos: 1, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Tudo aqui brilha como ouro, mas a cobrinha já aprendeu: o que brilha nem sempre é o que importa. A quarta brasa vale mais que todo esse tesouro — e alguém discorda.' },
    { id: 26, nome: 'Pântano Sussurrante', tema: 'Pantano', dificuldade: 'Normal', modo: 'Espelho', mapa: 42, velocidade: 1.15, inimigos: 1, objetivo: { tipo: 'macas', valor: 20 },
        historia: 'A água escura sussurra coisas que a cobrinha não quer ouvir — e tudo se move ao contrário. A quinta brasa está no meio do pântano, e o pântano sabe disso.' },
    { id: 27, nome: 'No Olho da Tempestade', tema: 'Tempestade', dificuldade: 'Normal', modo: 'Caos', mapa: 38, velocidade: 1.15, inimigos: 2, objetivo: { tipo: 'macasEmTempo', macas: 10, tempo: 40 },
        historia: 'Desta vez a tempestade não a pegou de surpresa: a cobrinha entrou nela por vontade própria. Raios, vento, duas sombras — e a sexta brasa bem no centro do caos, esperando.' },
    { id: 28, nome: 'Véu Violeta', tema: 'Violeta', dificuldade: 'Insano', modo: 'Classico', mapa: 55, velocidade: 1.2, inimigos: 2, objetivo: { tipo: 'pontos', valor: 40 },
        historia: 'Um véu roxo cobre o céu e o mundo fica estranho, lento e bonito ao mesmo tempo. Duas sombras guardam a sétima brasa — e a cobrinha já não foge de sombras. Ela passa por elas.' },
    { id: 29, nome: 'Âmbar Final', tema: 'Ambar', dificuldade: 'Normal', modo: 'Obstaculos', mapa: 55, velocidade: 1.2, inimigos: 2, objetivo: { tipo: 'tempo', valor: 40 },
        historia: 'A nona brasa queima dentro de um âmbar antigo, guardada por pedras e sombras. Quarenta segundos. É só o que falta antes do fim — e quarenta segundos nunca pareceram tão longos.' },
    { id: 30, nome: 'O Despertar do Dragão', tema: 'Crepusculo', dificuldade: 'Insano', modo: 'Classico', mapa: 42, velocidade: 1.25, inimigos: 1, objetivo: { tipo: 'macas', valor: 20 },
        historia: 'A última brasa não está num lugar — está dentro dela. O céu se parte em crepúsculo, as escamas ardem e a cobrinha entende: ela nunca foi só uma cobrinha. Coma as 20 maçãs, reacenda o ninho e desperte o Dragão!' }
];

let historiaAtiva = false;
let historiaNivelAtual = null;
let historiaObjetivo = null;
let historiaMacasComidas = 0;
let historiaVelocidadeMult = 1;
let historiaMapaInicial = null;
let historiaDificuldadeEscolhida = 'Normal';
let historiaInimigos = [];
let historiaInimigoContadorTick = 0;
let overlayModoHistoria = null;
let historiaProgresso = (() => {
    try {
        const salvo = JSON.parse(localStorage.snakeHistoriaProgresso || '{}');
        const completos = Array.isArray(salvo.completos)
            ? [...new Set(salvo.completos.filter(id => Number.isInteger(id) && id >= 1 && id <= HISTORIA_NIVEIS.length))]
            : [];
        const desbloqueado = Number.isInteger(salvo.desbloqueado)
            ? Math.min(HISTORIA_NIVEIS.length + 1, Math.max(1, salvo.desbloqueado))
            : 1;
        /* Melhores tempos por fase (segundos): só vitórias contam, e só o
           menor tempo fica guardado. Save antigo não tem o campo — começa
           vazio e ninguém perde progresso. */
        const melhoresTempos = {};
        if (salvo.melhoresTempos && typeof salvo.melhoresTempos === 'object') {
            for (const [k, v] of Object.entries(salvo.melhoresTempos)) {
                const id = Number(k);
                if (Number.isInteger(id) && id >= 1 && id <= HISTORIA_NIVEIS.length &&
                    typeof v === 'number' && isFinite(v) && v > 0) melhoresTempos[id] = v;
            }
        }
        return {
            desbloqueado,
            completos,
            melhoresTempos
        };
    } catch { return { desbloqueado: 1, completos: [], melhoresTempos: {} }; }
})();

function descreverObjetivoHistoria(o) {
    if (o.tipo === 'macas') return `🎯 Coma ${o.valor} maçãs`;
    if (o.tipo === 'pontos') return `🎯 Alcance ${o.valor} pontos`;
    if (o.tipo === 'tempo') return `🎯 Sobreviva ${o.valor} segundos`;
    if (o.tipo === 'sobreviver') return `🎯 Sobreviva ${o.valor} s fugindo das sombras`;
    if (o.tipo === 'macasEmTempo') return `🎯 Coma ${o.macas} maçãs em ${o.tempo}s!`;
    return '';
}

/* Painel lateral do objetivo (desktop): preenche o espaço vazio à
   esquerda da arena durante a partida da História, com o progresso
   ao vivo. No celular fica escondido pelo CSS. */
let historiaPainelUltimo = '';
function textoProgressoHistoria() {
    const o = historiaObjetivo;
    if (!o) return '';
    if (o.tipo === 'macas') return `🍎 ${historiaMacasComidas}/${o.valor}`;
    if (o.tipo === 'pontos') return `⭐ ${score}/${o.valor} pts`;
    if (o.tipo === 'tempo') return `⏱ ${Math.max(0, o.valor - Math.floor(gameTime))} s restantes`;
    if (o.tipo === 'sobreviver') return `⏱ ${Math.max(0, o.valor - Math.floor(gameTime))} s restantes`;
    if (o.tipo === 'macasEmTempo') return `🍎 ${historiaMacasComidas}/${o.macas} · ⏱ ${Math.max(0, o.tempo - Math.floor(gameTime))} s`;
    return '';
}
function atualizarPainelHistoria() {
    const painel = $('historiaPainel');
    if (!painel || painel.classList.contains('hide')) return;
    const texto = textoProgressoHistoria();
    if (texto === historiaPainelUltimo) return;
    historiaPainelUltimo = texto;
    const el = $('historiaPainelProgresso');
    if (el) el.textContent = texto;
}
function mostrarPainelHistoria(nivel) {
    const painel = $('historiaPainel');
    if (!painel) return;
    const elFase = $('historiaPainelFase'), elObj = $('historiaPainelObjetivo'), elDica = $('historiaPainelDica');
    if (elFase) elFase.textContent = `Fase ${nivel.id}: ${nivel.nome}`;
    if (elObj) elObj.textContent = descreverObjetivoHistoria(nivel.objetivo);
    if (elDica) elDica.textContent = '💡 ' + ((DICAS_JOGO['historia_' + nivel.objetivo.tipo] || [''])[0]);
    historiaPainelUltimo = '';
    painel.classList.remove('hide');
    atualizarPainelHistoria();
}
function esconderPainelHistoria() {
    const painel = $('historiaPainel');
    if (painel) painel.classList.add('hide');
    historiaPainelUltimo = '';
}

function verificarObjetivoHistoria() {
    if (!historiaAtiva || !historiaObjetivo || !run) return;
    let atingiu = false;
    if (historiaObjetivo.tipo === 'macas' && historiaMacasComidas >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'pontos' && score >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'tempo' && gameTime >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'sobreviver' && gameTime >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'macasEmTempo') {
        if (historiaMacasComidas >= historiaObjetivo.macas) {
            atingiu = true;
        } else if (gameTime >= historiaObjetivo.tempo) {
            falharNivelHistoriaPorTempo();
            return;
        }
    }
    if (atingiu) venceuNivelHistoria();
}

function falharNivelHistoriaPorTempo() {
    if (!run) return;
    /* ITEM 4 — o jogo estava rodando: a morte pode desmontar a cobra. */
    const jogoRodando = run;
    run = false;
    if (!devAtivo()) {
        coins += coinsThisRun;
        somarXP(score);
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
    }
    vibrar([180]);
    /* ITEM 4 — derrota por tempo na História: desmonta a cobra antes do resultado. */
    const mostrarDerrotaTempo = () => mostrarResultadoHistoria(false, HISTORIA_NIVEIS[historiaNivelAtual - 1]);
    if (!nexusFimDisparar(mostrarDerrotaTempo, 'historia', jogoRodando)) mostrarDerrotaTempo();
}

/* =========================================================
   COBRAS INIMIGAS (fases de fuga do Modo História)
========================================================= */
function criarInimigosHistoria(qtd) {
    historiaInimigos = [];
    historiaInimigoContadorTick = 0;
    if (!qtd) return;
    for (let k = 0; k < qtd; k++) {
        let px = 5, py = 5, tentativas = 0;
        do {
            px = Math.floor(4 + Math.random() * (mapSize - 8));
            py = Math.floor(4 + Math.random() * (mapSize - 8));
            tentativas++;
        } while (tentativas < 200 && Math.hypot(px - s[0].x, py - s[0].y) < mapSize * 0.3);
        const segs = [];
        for (let seg = 0; seg < 5; seg++) segs.push({ x: px - seg, y: py });
        historiaInimigos.push({ segs, dir: { x: 1, y: 0 } });
    }
}
function moverInimigosHistoria() {
    if (!historiaInimigos.length) return;
    historiaInimigoContadorTick++;
    if (historiaInimigoContadorTick % 2 !== 0) return; // um pouco mais lentas que o jogador
    historiaInimigos.forEach(inimigo => {
        const head = inimigo.segs[0];
        const alvo = s[0];
        const dx = alvo.x - head.x, dy = alvo.y - head.y;
        const candidatos = [];
        if (Math.abs(dx) >= Math.abs(dy)) {
            candidatos.push({ x: Math.sign(dx) || 1, y: 0 });
            candidatos.push({ x: 0, y: Math.sign(dy) || 1 });
        } else {
            candidatos.push({ x: 0, y: Math.sign(dy) || 1 });
            candidatos.push({ x: Math.sign(dx) || 1, y: 0 });
        }
        [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }].forEach(d => {
            if (!candidatos.some(c => c.x === d.x && c.y === d.y)) candidatos.push(d);
        });
        let escolhido = null;
        for (const d of candidatos) {
            if (inimigo.segs.length > 1 && d.x === -inimigo.dir.x && d.y === -inimigo.dir.y) continue;
            const nx = head.x + d.x, ny = head.y + d.y;
            if (nx < 1 || ny < 1 || nx >= mapSize - 1 || ny >= mapSize - 1) continue;
            if (isObstacle({ x: nx, y: ny })) continue;
            escolhido = { x: nx, y: ny, dir: d };
            break;
        }
        if (!escolhido) return;
        inimigo.dir = escolhido.dir;
        inimigo.segs.unshift({ x: escolhido.x, y: escolhido.y });
        inimigo.segs.pop();
    });
}
function verificarColisaoInimigosHistoria() {
    if (!historiaAtiva || !historiaInimigos.length || !run) return;
    /* A sombra só te pega pela CABEÇA, não pelo corpo: antes, qualquer
       toque da inimiga em qualquer parte da cobra matava — e a cobra
       fica enorme nas fases de pontos (a cada maçã ela cresce 2 no
       Insano), então a inimiga só precisava cruzar o rastro dela para
       matar, mesmo com a cabeça a 12 células de distância. Isso
       tornava as fases longas com inimiga praticamente impossíveis
       (o bot morria aos 30-50 s com a cabeça longe). A perseguição
       continua letal — ela caça a cabeça, na metade da sua velocidade. */
    const cabeca = celulasOcupadasPorSegmento(s[0]);
    for (const inimigo of historiaInimigos) {
        for (const seg of inimigo.segs) {
            const colidiu = cabeca.some(c => c.x === seg.x && c.y === seg.y);
            if (colidiu) { end(); return; }
        }
    }
}
function desenharInimigosHistoria(area, cell) {
    if (!historiaInimigos.length) return;
    historiaInimigos.forEach(inimigo => {
        inimigo.segs.forEach((seg, idx) => {
            const px = area.x + seg.x * cell;
            const py = area.y + seg.y * cell;
            const m2 = cell * 0.06, tam2 = cell * 0.88;
            ctx.fillStyle = idx === 0 ? '#ff2d4e' : '#7a0f22';
            ctx.fillRect(px + m2, py + m2, tam2, tam2);
            if (idx === 0) {
                ctx.fillStyle = '#fff';
                const olho = Math.max(1.5, cell * 0.12);
                ctx.fillRect(px + cell * 0.25, py + cell * 0.25, olho, olho);
                ctx.fillRect(px + cell * 0.65, py + cell * 0.25, olho, olho);
            }
        });
    });
}

/* Regra da reprise (correção do bug achado na pesquisa da Ginga, rodada 439):
   a recompensa da fase (20+id×5 🪙 e 30+id×8 XP) só é paga na PRIMEIRA
   conclusão. Rejogar uma fase já concluída NÃO paga a recompensa da fase:
   só a economia normal da partida — as moedas das maçãs comidas
   (coinsThisRun, 2 por maçã) e o XP dos pontos (score), como no resto do
   jogo. A primeira conclusão continua pagando cheio, exatamente como antes
   (sem moedas de maçã nem XP de pontos — só a recompensa da fase). */
function venceuNivelHistoria() {
    if (!run) return;
    run = false;
    const nivel = HISTORIA_NIVEIS[historiaNivelAtual - 1];
    const jaConcluida = historiaProgresso.completos.includes(nivel.id);
    const tempoFim = gameTime;
    let recompensaMoedas = 0;
    let reprise = false;
    let novoMelhor = false;
    if (!devAtivo()) {
        if (!jaConcluida) {
            historiaProgresso.completos.push(nivel.id);
            historiaProgresso.desbloqueado = Math.max(historiaProgresso.desbloqueado, nivel.id + 1);
            recompensaMoedas = 20 + nivel.id * 5;
            const recompensaXP = 30 + nivel.id * 8;
            coins += recompensaMoedas;
            somarXP(recompensaXP);
        } else {
            reprise = true;
            coins += coinsThisRun;
            somarXP(score);
        }
        /* Melhor tempo da fase: só vitória oficial conta, e só o menor fica. */
        const anterior = historiaProgresso.melhoresTempos[nivel.id];
        if (anterior === undefined || tempoFim < anterior) {
            historiaProgresso.melhoresTempos[nivel.id] = Math.round(tempoFim * 10) / 10;
            novoMelhor = true;
        }
        localStorage.snakeHistoriaProgresso = JSON.stringify(historiaProgresso);
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        atualizarConquistasSeVisivel();
        verificarNovasConquistas(true);
    }
    let dragaoNovo = false;
    if (nivel.id >= HISTORIA_NIVEIS.length && !ownedSkins.has('DragaoLendario')) {
        ownedSkins.add('DragaoLendario');
        localStorage.snakeOwnedSkins = JSON.stringify([...ownedSkins]);
        dragaoNovo = true;
    }
    vibrar([40, 30, 40, 30, 80]);
    mostrarResultadoHistoria(true, nivel, recompensaMoedas, dragaoNovo,
        { reprise, moedasMacas: coinsThisRun, tempoFim, novoMelhor });
}

function concederDragaoHistoria() {
    /* Idempotente: garante a posse do Dragão para quem zerou as 30 fases
       (também usado pelo epílogo, caso o save já venha completo). */
    if (historiaZerada() && !ownedSkins.has('DragaoLendario')) {
        ownedSkins.add('DragaoLendario');
        localStorage.snakeOwnedSkins = JSON.stringify([...ownedSkins]);
        return true;
    }
    return false;
}
/* ONDA 3 — HISTÓRIA COM MEMÓRIA: texto de derrota com o que faltou.
   Usa o estado da tentativa que acabou (historiaMacasComidas, score,
   gameTime) — por isso só é chamado dentro de mostrarResultadoHistoria,
   antes de qualquer reset da partida. */
function textoDerrotaHistoria(nivel) {
    const o = nivel.objetivo;
    if (!o) return `Você não completou "${nivel.nome}". Tente de novo!`;
    if (o.tipo === 'macas') {
        const faltam = Math.max(0, o.valor - historiaMacasComidas);
        return `Faltaram ${faltam} maçã${faltam === 1 ? '' : 's'} — você comeu ${historiaMacasComidas} de ${o.valor} em "${nivel.nome}". Tente de novo!`;
    }
    if (o.tipo === 'pontos') {
        const faltam = Math.max(0, o.valor - score);
        return `Faltaram ${faltam} pontos — você fez ${score} de ${o.valor} em "${nivel.nome}". Tente de novo!`;
    }
    if (o.tipo === 'tempo' || o.tipo === 'sobreviver') {
        const resto = Math.max(0, Math.ceil(o.valor - gameTime));
        const vivido = Math.floor(gameTime);
        return `Faltaram ${resto} s — você resistiu ${vivido} s de ${o.valor} s em "${nivel.nome}". Tente de novo!`;
    }
    if (o.tipo === 'macasEmTempo') {
        const faltam = Math.max(0, o.macas - historiaMacasComidas);
        return `Faltaram ${faltam} maçã${faltam === 1 ? '' : 's'} — você comeu ${historiaMacasComidas} de ${o.macas} em ${o.tempo} s em "${nivel.nome}". Tente de novo!`;
    }
    return `Você não completou "${nivel.nome}". Tente de novo!`;
}

/* ONDA 3 — cutscene curta de vitória/derrota por fase (1 beat, ~1,2 s):
   reutiliza os 4 sprites PixelLab da cutscene de entrada (cabeça da
   cobrinha, maçã dourada, orbe de luz, sombra inimiga), com desenho
   procedural como fallback se o sprite não carregou. É só um enfeite no
   topo do overlay de resultado: os botões já estão visíveis e clicáveis
   desde o primeiro quadro — nada bloqueia, nada alonga a tela, e clicar
   em qualquer botão esconde o overlay e para a animação. Com EFEITOS
   desligado ou prefers-reduced-motion, desenha só o quadro final parado.
   Custo: 1 canvas 360×72, no máximo 3 drawImage + alguns círculos por
   quadro, por 1,2 s — e só no resultado da História. */
const HISTORIA_RESULTADO_DURACAO_MS = 1200;
let historiaResultadoRaf = null;
let historiaResultadoTipo = null;   /* 'vitoria' | 'derrota' | null */
let historiaResultadoTerminou = false;
function historiaResultadoCutsceneParar() {
    if (historiaResultadoRaf !== null) { cancelAnimationFrame(historiaResultadoRaf); historiaResultadoRaf = null; }
    const cv = $('historiaResultadoCutscene');
    if (cv) cv.classList.add('hide');
    historiaResultadoTipo = null;
}
function historiaResultadoCutsceneDesenhar(t, sucesso) {
    const cv = $('historiaResultadoCutscene');
    if (!cv) return;
    const c = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const meio = H / 2;
    if (sucesso) {
        /* Vitória: o orbe guia a cobrinha até a maçã dourada; ao chegar,
           uma explosão pequena de 6 faíscas douradas. */
        const chegada = Math.min(1, t / 0.6);
        const ease = 1 - (1 - chegada) * (1 - chegada);
        const xMaca = W - 52, xOrbe = 30 + ease * (xMaca - 90), xCobra = xOrbe - 34;
        if (spritePronto(SPRITE_MACA_CUTSCENE)) c.drawImage(SPRITE_MACA_CUTSCENE, xMaca - 22, meio - 22, 44, 44);
        else { c.fillStyle = '#ffd75a'; c.beginPath(); c.arc(xMaca, meio, 16, 0, Math.PI * 2); c.fill(); }
        if (spritePronto(SPRITE_ORBE_CUTSCENE)) c.drawImage(SPRITE_ORBE_CUTSCENE, xOrbe - 16, meio - 34, 32, 32);
        else { c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(xOrbe, meio - 18, 9, 0, Math.PI * 2); c.fill(); }
        if (spritePronto(SPRITE_COBRA_CUTSCENE)) c.drawImage(SPRITE_COBRA_CUTSCENE, xCobra - 24, meio - 16, 48, 32);
        else { c.fillStyle = '#37c978'; c.beginPath(); c.arc(xCobra, meio, 15, 0, Math.PI * 2); c.fill(); }
        if (t >= 0.6) {
            const k = (t - 0.6) / 0.4;
            c.fillStyle = `rgba(255, 215, 90, ${Math.max(0, 1 - k)})`;
            for (let i = 0; i < 6; i++) {
                const ang = (i / 6) * Math.PI * 2;
                c.beginPath();
                c.arc(xMaca + Math.cos(ang) * k * 26, meio + Math.sin(ang) * k * 20, 3, 0, Math.PI * 2);
                c.fill();
            }
        }
    } else {
        /* Derrota: a sombra avança da direita e a cobrinha recua e some. */
        const xSombra = (W - 10) - Math.min(1, t / 0.7) * (W / 2 - 10);
        const xCobra = 96 - Math.min(1, t) * 34;
        const alfaCobra = t < 0.5 ? 1 : Math.max(0.2, 1 - (t - 0.5) * 1.6);
        c.save();
        c.globalAlpha = alfaCobra;
        if (spritePronto(SPRITE_COBRA_CUTSCENE)) c.drawImage(SPRITE_COBRA_CUTSCENE, xCobra - 24, meio - 16, 48, 32);
        else { c.fillStyle = '#37c978'; c.beginPath(); c.arc(xCobra, meio, 15, 0, Math.PI * 2); c.fill(); }
        c.restore();
        if (spritePronto(SPRITE_SOMBRA_CUTSCENE)) c.drawImage(SPRITE_SOMBRA_CUTSCENE, xSombra - 26, meio - 18, 52, 36);
        else {
            c.fillStyle = '#3a0d1e';
            c.beginPath(); c.arc(xSombra, meio, 20, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#ff2d4e'; c.fillRect(xSombra - 8, meio - 6, 5, 5); c.fillRect(xSombra + 3, meio - 6, 5, 5);
        }
    }
}
function historiaResultadoCutsceneIniciar(sucesso) {
    const cv = $('historiaResultadoCutscene');
    if (!cv) return;
    historiaResultadoCutsceneParar();
    historiaResultadoTipo = sucesso ? 'vitoria' : 'derrota';
    historiaResultadoTerminou = false;
    cv.classList.remove('hide');
    /* Quadro final parado quando não há movimento (EFEITOS off ou
       prefers-reduced-motion): sem rAF, sem animação. */
    if (!nexusEfeitosLigados()) { historiaResultadoCutsceneDesenhar(1, sucesso); historiaResultadoTerminou = true; return; }
    const inicio = performance.now();
    const passo = (agora) => {
        /* Overlay escondido (jogador clicou num botão) = para aqui. */
        if ($('overlay').classList.contains('hide')) { historiaResultadoRaf = null; return; }
        const t = Math.min(1, (agora - inicio) / HISTORIA_RESULTADO_DURACAO_MS);
        historiaResultadoCutsceneDesenhar(t, sucesso);
        if (t < 1) historiaResultadoRaf = requestAnimationFrame(passo);
        else { historiaResultadoRaf = null; historiaResultadoTerminou = true; }
    };
    historiaResultadoRaf = requestAnimationFrame(passo);
}

function mostrarResultadoHistoria(sucesso, nivel, recompensaMoedas, dragaoNovo, opcoes) {
    if (sucesso) somVitoria(); else somDerrota(); /* ITEM 1 — som: vitória/derrota da História */
    historiaResultadoCutsceneIniciar(sucesso); /* ONDA 3 — cutscene curta de 1 beat no topo do resultado */
    const overlayEl = $('overlay');
    overlayEl.classList.remove('anim-vitoria', 'anim-falha');
    void overlayEl.offsetWidth; /* reinicia a animação a cada resultado */
    overlayEl.classList.add(sucesso ? 'anim-vitoria' : 'anim-falha');
    document.querySelector('#overlay h2').textContent = sucesso ? '⭐ FASE CONCLUÍDA!' : '💀 FASE NÃO CONCLUÍDA';
    const info = ensureOverlayInfo();
    if (sucesso) {
        if (opcoes && opcoes.reprise) {
            /* Reprise: a recompensa da fase já foi paga na primeira vez. */
            info.textContent = `"${nivel.nome}" concluída! Recompensa já recebida (reprise)` +
                (opcoes.moedasMacas ? ` · +${opcoes.moedasMacas} 🪙 das maçãs` : '');
        } else {
            info.textContent = `"${nivel.nome}" concluída! +${recompensaMoedas} 🪙`;
        }
        if (opcoes && !devAtivo()) {
            const melhor = historiaProgresso.melhoresTempos[nivel.id];
            if (melhor !== undefined) info.textContent += opcoes.novoMelhor
                ? ` · ⏱ Novo melhor tempo: ${formatarTempo(melhor)}!`
                : ` · ⏱ Melhor tempo: ${formatarTempo(melhor)}`;
        }
    } else {
        /* ONDA 3 — a derrota explica o que faltou, com o número: quantas
           maçãs, quantos pontos ou quantos segundos faltaram. */
        info.textContent = textoDerrotaHistoria(nivel);
    }
    if (sucesso && nivel.id === 20) info.textContent += ' · Primeira jornada completa! Mas o ninho voltou apagado — a luz dele precisa de você. A jornada continua…';
    if (sucesso && dragaoNovo) info.textContent += ' · 🐉 SKIN DRAGÃO DESBLOQUEADA!';
    if (devAtivo()) info.textContent += ' · 🛠 dev: nada foi salvo';
    const ultimaFase = nivel.id >= HISTORIA_NIVEIS.length;
    $('cont').textContent = sucesso ? (ultimaFase ? '🏁 FIM DA HISTÓRIA' : '➡ PRÓXIMA FASE') : '🔁 TENTAR DE NOVO';
    $('reset').classList.add('hide');
    nexusFimMarcarPainel(); /* ITEM 4 — scanlines + varredura no painel de resultado (vitória e derrota) */
    $('overlay').classList.remove('hide');
    overlayModoHistoria = { sucesso, nivelId: nivel.id };
    revisaoFaseAtual = { nivel, sucesso, recompensaMoedas }; /* Etapa 2: dados da revisão de resultado. */
    renderAvaliacaoOverlay(nivel);
    const painelAv = $('overlayAvaliacao');
    if (painelAv) painelAv.classList.add('hide'); /* feedback começa escondido: só aparece no DAR FEEDBACK */
    const btnFb = $('btnRevisaoOverlay');
    if (btnFb) btnFb.classList.remove('is-aberto');
    esconderPainelHistoria();
    const btnRevisaoHistoria = $('btnRevisaoOverlay');
    if (btnRevisaoHistoria) btnRevisaoHistoria.classList.remove('hide');
}

/* =========================================================
   PRESA — 11º modo: inversão de papéis, você é a maçã
   ---------------------------------------------------------
   DECISÃO DE EQUILÍBRIO (não corromper recordes): a Presa é
   uma variação separada, com ranking próprio (o ranking já é
   por modo: salvarRanking/carregarRanking filtram por `modo`
   e o ranking local guarda `modo` em cada linha — uma partida
   de Presa só entra no ranking da Presa). Como a Arena Snake,
   a Presa NÃO conta para missões nem conquistas: o fim de
   partida próprio não chama registrarMetricaMissao nem
   registrarEstatisticaPartida, e o startRound da Presa não
   incrementa conquistaStats().starts — por isso o objetivo
   "Explorador" continua com meta 9 (a Presa nunca entra em
   modesPlayed). Moedas e XP seguem a regra dos outros modos
   (coinsThisRun + score), e o resultado entra no ranking do
   modo, como na Arena Snake.
   Motor próprio e contínuo (não usa o move() de grade nem o
   loop() clássico), no mesmo canvas e na mesma arena 75×75:
   a maçã foge com movimento suave (ângulo + taxa de giro) e
   3 cobras inimigas caçam com IA de interceptação — mira à
   frente do jogador + corte lateral fixo por inimiga, com os
   três dispositivos anti-giro da Arena Snake v2/v3 (direção
   de giro travada por 500 ms, curva larga de 1,15 rad quando
   o alvo está atrás, e desenrosco se andar menos de 2,5
   células em 2 s). Paredes são letais para a maçã; as
   inimigas nunca saem da arena.
   Regras: sobreviver 60 s vence ("ESCAPOU!"); ser capturado
   ou bater na parede encerra ("CAPTURADO!" / "SEM SAÍDA!").
   Pontos por segundo vivo, com multiplicador de perigo pelo
   inimigo mais próximo (×1 longe, ×2, ×3, ×4 colado — o
   mesmo valor em toda partida, sem sorteio). Pedacinhos de
   energia (8 na arena) dão impulso de 1,5 s + 5 pts + 1 🪙.
   "Quase!" (inimigo a menos de 2,2 células sem capturar)
   vale +2 pts, com respiro de 2 s por inimiga. Proteção de
   3 s no início; inimigas nascem a 35% do mapa de distância.
   As 3 nascem no mesmo setor (um lado só, sorteado por partida),
   para a abertura ser legível e a partida não ser decidida por
   um cerco nos primeiros segundos; a caçada aperta com o tempo
   (as inimigas ganham velocidade e o aquecimento acaba aos 10 s).
========================================================= */
const PRESA_DURACAO = 60;            /* segundos para vencer */
const PRESA_VEL_JOGADOR = 14;        /* células/s */
const PRESA_VEL_BOOST = 21;          /* células/s com impulso */
const PRESA_BOOST_MS = 1500;
const PRESA_GIRO_JOGADOR = 7.5;      /* rad/s — resposta rápida */
const PRESA_QTD_INIMIGOS = 3;
const PRESA_VEL_INIMIGO = 10.2;      /* células/s (bem mais lenta que a maçã: dá para fugir em linha reta) */
const PRESA_RAMPA_INIMIGO = 0.025;   /* + por segundo vivido, teto +1,0 */
const PRESA_GIRO_INIMIGO = 3.4;      /* rad/s — curvas largas, sem giro no lugar */
const PRESA_PROTECAO_MS = 3000;
const PRESA_QTD_ENERGIA = 8;
const PRESA_PTS_SEGUNDO = 2;         /* base por segundo vivo */
const PRESA_PTS_ENERGIA = 5;
const PRESA_PTS_QUASE = 2;
const PRESA_CORES_INIMIGAS = [
    ['#ff2d4e', '#7a0f22'],
    ['#b5179e', '#5c0a52'],
    ['#ff7b00', '#7a3a00']
];
/* ONDA 5 — ITEM 5 · as 3 caçadoras têm nome (na ordem das cores:
   vermelha, violeta, laranja). O nome aparece sobre a cabeça
   delas na arena e no estado de teste — antes eram só "inimiga 1/2/3". */
const PRESA_NOMES_CACADORAS = ['Rubra', 'Violeta', 'Âmbar'];
/* ONDA 5 — ITEM 5 · sinal da skin na maçã-jogador: uma cor estável
   por skin (matiz do hash do id), desenhada como um pingente pequeno
   no topo da maçã. O corpo da maçã continua vermelho — a fronteira
   do vermelho não se apaga — e o sinal é estático (sem animação),
   por isso desenha mesmo com EFEITOS desligado. */
function presaCorSinalSkin() {
    let h = 0;
    const id = skin || 'Solida';
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return `hsl(${h % 360}, 85%, 60%)`;
}

let presaAtivo = false;              /* true do início ao fim da partida Presa */
let presaJogador = null;             /* {x, y, angulo, anguloAlvo, raio} em células */
let presaInimigos = [];              /* {pontos, caminho, comprimento, angulo, ...} */
let presaEnergia = [];               /* {x, y} em células */
let presaBoostAte = 0;
let presaProtecaoAte = 0;
let presaUltimoTick = 0;
let presaPtsFrac = 0;
let presaBits = 0;
let presaQuase = 0;
let presaMult = 1;
let presaDistMin = 99;
let presaMensagem = '';
let presaMensagemAte = 0;
let presaRastro = [];                /* rastro do impulso */
let presaFim = null;                 /* {vitoria, motivo} */
let presaSetorCaca = 0;              /* ângulo do setor onde as inimigas nascem (por partida) */

function presaNormAng(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}
function presaVelocidadeInimigo(e) {
    /* Aquecimento: nos primeiros 10 s as inimigas andam a 85% — dá tempo de
       ler a arena antes da caçada apertar; depois chegam a 100%. */
    const aquecimento = 0.85 + Math.min(0.15, gameTime * 0.015);
    const base = (PRESA_VEL_INIMIGO + Math.min(1.0, gameTime * PRESA_RAMPA_INIMIGO)) * aquecimento;
    return base * (e ? e.fatorVel : 1);
}
function presaPontoSeguro(distMinJogador) {
    let p = { x: mapSize / 2, y: mapSize / 2 }, tent = 0;
    do {
        p = { x: 3 + Math.random() * (mapSize - 6), y: 3 + Math.random() * (mapSize - 6) };
        tent++;
    } while (tent < 200 && Math.hypot(p.x - presaJogador.x, p.y - presaJogador.y) < distMinJogador);
    return p;
}
function presaCriarInimigo(indice) {
    const [cor, corEscura] = PRESA_CORES_INIMIGAS[indice % PRESA_CORES_INIMIGAS.length];
    /* As 3 nascem no MESMO setor (um lado só da arena, sorteado por partida):
       a abertura é sempre legível — dá para ver de onde vem o perigo e fugir
       para o lado aberto — em vez de nascerem cercando a maçã por todos os
       lados e decidirem a partida nos primeiros segundos. */
    let p, tent = 0;
    do {
        const ang = presaSetorCaca + (Math.random() - 0.5) * 1.2;
        const dist = mapSize * 0.35 + Math.random() * mapSize * 0.18;
        p = {
            x: Math.max(3, Math.min(mapSize - 3, presaJogador.x + Math.cos(ang) * dist)),
            y: Math.max(3, Math.min(mapSize - 3, presaJogador.y + Math.sin(ang) * dist))
        };
        tent++;
    } while (tent < 200 && Math.hypot(p.x - presaJogador.x, p.y - presaJogador.y) < mapSize * 0.3);
    const ang = Math.atan2(presaJogador.y - p.y, presaJogador.x - p.x);
    const pontos = [];
    for (let i = 0; i < 16; i++) pontos.push({ x: p.x - Math.cos(ang) * i * 0.5, y: p.y - Math.sin(ang) * i * 0.5 });
    return {
        pontos, caminho: 7.5, comprimento: 8, angulo: ang, anguloAlvo: ang,
        raio: 0.6, cor, corEscura, nome: PRESA_NOMES_CACADORAS[indice % PRESA_NOMES_CACADORAS.length],
        ladoCerco: indice % 2 === 0 ? 1 : -1,
        fatorVel: [1, 0.94, 1.05][indice % 3], /* cada inimiga tem seu ritmo: a caçada não é perfeita */
        giroDir: 1, giroAte: 0, decisaoEm: 0,
        checkX: p.x, checkY: p.y, checkAte: performance.now() + 2000,
        desenroscarAte: 0, quaseAte: 0
    };
}
function presaSpawnEnergia() {
    let p, tent = 0;
    do {
        p = { x: 3 + Math.random() * (mapSize - 6), y: 3 + Math.random() * (mapSize - 6) };
        tent++;
    } while (tent < 100 && (Math.hypot(p.x - presaJogador.x, p.y - presaJogador.y) < 6 ||
        presaEnergia.some(b => Math.hypot(b.x - p.x, b.y - p.y) < 4)));
    presaEnergia.push(p);
}
function presaReset() {
    mapSize = MAPA_INICIAL;
    mapaInicialAtual = MAPA_INICIAL;
    s = []; prevS = [];
    score = 0; coinsThisRun = 0; gameTime = 0; level = 1;
    fimPorTempo = false; foods = []; rgbOn = false; rgb = null;
    obstacles = new Set();
    presaJogador = { x: mapSize / 2, y: mapSize / 2, angulo: -Math.PI / 2, anguloAlvo: -Math.PI / 2, raio: 0.55 };
    presaSetorCaca = Math.random() * Math.PI * 2;
    presaInimigos = [];
    for (let i = 0; i < PRESA_QTD_INIMIGOS; i++) presaInimigos.push(presaCriarInimigo(i));
    presaEnergia = [];
    for (let i = 0; i < PRESA_QTD_ENERGIA; i++) presaSpawnEnergia();
    presaBoostAte = 0;
    presaProtecaoAte = performance.now() + PRESA_PROTECAO_MS;
    presaUltimoTick = performance.now();
    presaPtsFrac = 0; presaBits = 0; presaQuase = 0;
    presaMult = 1; presaDistMin = 99;
    presaMensagem = ''; presaMensagemAte = 0;
    presaRastro = []; presaFim = null;
    start = performance.now();
    totalPaused = 0; pausedAt = 0;
    lastMove = start;
}
function presaStartRound() {
    presaAtivo = true;
    presaReset();
    nexusPartidaId++;
    run = false;
    paused = false;
    nexusFpsFrames = 0;
    nexusFpsStartedAt = 0;
    const appEl = document.querySelector('.app');
    if (appEl) appEl.classList.add('semHeader');
    showScreen('game');
    resize();
    presaDraw();
    iniciarContagemRegressiva();
}
function presaIniciarLoop() {
    presaProtecaoAte = performance.now() + PRESA_PROTECAO_MS;
    presaUltimoTick = performance.now();
    requestAnimationFrame(presaLoop);
}
function presaEncerrar() {
    presaAtivo = false;
    const badge = $('presaBadge');
    if (badge) badge.classList.add('hide');
    const lvl = $('lvl');
    if (lvl) lvl.style.color = '';
    const toast = $('toastEvento');
    if (toast) toast.classList.add('hide');
}
function presaLoop(now) {
    if (!run || !presaAtivo) return;
    nexusFpsFrames++;
    if (!nexusFpsStartedAt) nexusFpsStartedAt = now;
    if (now - nexusFpsStartedAt >= 500) {
        const fpsEl = $('nexusFPSValor');
        if (fpsEl) fpsEl.textContent = Math.round(nexusFpsFrames * 1000 / (now - nexusFpsStartedAt));
        nexusFpsFrames = 0;
        nexusFpsStartedAt = now;
    }
    if (paused) { presaUltimoTick = now; requestAnimationFrame(presaLoop); return; }
    gameTime = (now - start - totalPaused) / 1000;
    if (gameTime < 0) gameTime = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - presaUltimoTick) / 1000));
    presaUltimoTick = now;
    presaAtualizar(dt, now);
    presaAtualizarHud();
    presaDraw();
    requestAnimationFrame(presaLoop);
}
function presaAtualizar(dt, agora) {
    if (!run) return;
    if (gameTime >= PRESA_DURACAO) { presaFimDeJogo(true, 'tempo'); return; }
    /* ONDA 1 — subpassos de colisão: com impulso (21 células/s) a maçã
       foge e a inimiga mais rápida (11,8 células/s) fecha 32,8
       células/s — num quadro de 50 ms isso é 1,64 célula, mais que a
       menor distância de captura (1,06), e a captura podia ser pulada.
       Divide o passo em n subpassos de no máximo 0,64 célula de
       aproximação relativa e verifica a colisão em cada um (n=1 a
       60 fps). A pontuação de sobrevivência usa o dt cheio, uma vez
       por quadro, para não multiplicar os pontos. */
    const nSub = Math.min(3, Math.max(1, Math.ceil(32.8 * dt / 0.636)));
    const dts = dt / nSub;
    for (let s = 0; s < nSub; s++) {
        presaMoverJogador(dts, agora);
        if (!run) return;
        presaMoverInimigos(dts, agora);
        presaComerEnergia(agora);
        presaVerificarColisoes(agora);
        if (!run) return;
    }
    presaPontuarSobrevivencia(dt);
}
function presaMoverJogador(dt, agora) {
    const j = presaJogador;
    const d = presaNormAng(j.anguloAlvo - j.angulo);
    const passo = Math.max(-PRESA_GIRO_JOGADOR * dt, Math.min(PRESA_GIRO_JOGADOR * dt, d));
    j.angulo = presaNormAng(j.angulo + passo);
    const vel = agora < presaBoostAte ? PRESA_VEL_BOOST : PRESA_VEL_JOGADOR;
    j.x += Math.cos(j.angulo) * vel * dt;
    j.y += Math.sin(j.angulo) * vel * dt;
    if (agora < presaBoostAte) {
        presaRastro.push({ x: j.x, y: j.y });
        if (presaRastro.length > 14) presaRastro.shift();
    } else if (presaRastro.length) presaRastro.shift();
    if (j.x < 0.6 || j.y < 0.6 || j.x > mapSize - 0.6 || j.y > mapSize - 0.6) {
        presaFimDeJogo(false, 'parede');
    }
}
/* IA da caçada: interceptação (mira à frente da maçã) + corte lateral
   fixo por inimiga. Alvo atrás vira curva larga com direção travada
   (anti-giro da Arena Snake v2/v3); perto da borda, mira no centro. */
function presaDecidirInimigo(e, agora) {
    if (agora < e.desenroscarAte) { e.anguloAlvo = e.angulo; return; }
    if (agora < e.decisaoEm) return;
    e.decisaoEm = agora + 140 + Math.random() * 60;
    const j = presaJogador;
    const cab = e.pontos[0];
    const dx = j.x - cab.x, dy = j.y - cab.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    const margem = Math.min(cab.x, mapSize - cab.x, cab.y, mapSize - cab.y);
    if (margem < 2) { e.anguloAlvo = Math.atan2(mapSize / 2 - cab.y, mapSize / 2 - cab.x); return; }
    const velJ = agora < presaBoostAte ? PRESA_VEL_BOOST : PRESA_VEL_JOGADOR;
    const t = Math.min(1.0, dist / presaVelocidadeInimigo(e));
    const tx = j.x + Math.cos(j.angulo) * velJ * t * 0.3;
    const ty = j.y + Math.sin(j.angulo) * velJ * t * 0.3;
    const px = -Math.sin(j.angulo), py = Math.cos(j.angulo);
    const alvoX = tx + px * e.ladoCerco * 1.5;
    const alvoY = ty + py * e.ladoCerco * 1.5;
    const angAlvo = Math.atan2(alvoY - cab.y, alvoX - cab.x);
    const dif = presaNormAng(angAlvo - e.angulo);
    if (Math.abs(dif) > 2.4) {
        if (agora >= e.giroAte) {
            e.giroDir = Math.sin(dif) >= 0 ? 1 : -1;
            e.giroAte = agora + 500;
        }
        e.anguloAlvo = presaNormAng(e.angulo + e.giroDir * 1.15);
    } else {
        e.anguloAlvo = angAlvo;
    }
}
function presaMoverInimigo(e, dt, agora) {
    const d = presaNormAng(e.anguloAlvo - e.angulo);
    const passo = Math.max(-PRESA_GIRO_INIMIGO * dt, Math.min(PRESA_GIRO_INIMIGO * dt, d));
    e.angulo = presaNormAng(e.angulo + passo);
    const vel = presaVelocidadeInimigo(e);
    const nx = Math.max(0.8, Math.min(mapSize - 0.8, e.pontos[0].x + Math.cos(e.angulo) * vel * dt));
    const ny = Math.max(0.8, Math.min(mapSize - 0.8, e.pontos[0].y + Math.sin(e.angulo) * vel * dt));
    const movido = Math.hypot(nx - e.pontos[0].x, ny - e.pontos[0].y);
    e.pontos.unshift({ x: nx, y: ny });
    e.caminho += movido;
    while (e.pontos.length > 2 && e.caminho > e.comprimento) {
        const n = e.pontos.length;
        e.caminho -= Math.hypot(e.pontos[n - 1].x - e.pontos[n - 2].x, e.pontos[n - 1].y - e.pontos[n - 2].y);
        e.pontos.pop();
    }
}
function presaMoverInimigos(dt, agora) {
    for (const e of presaInimigos) {
        presaDecidirInimigo(e, agora);
        presaMoverInimigo(e, dt, agora);
        /* Desenrosco: se andou menos de 2,5 células em 2 s, vai reto por 1 s. */
        if (agora >= e.checkAte) {
            const cab = e.pontos[0];
            if (Math.hypot(cab.x - e.checkX, cab.y - e.checkY) < 2.5) e.desenroscarAte = agora + 1000;
            e.checkX = cab.x; e.checkY = cab.y; e.checkAte = agora + 2000;
        }
    }
}
function presaComerEnergia(agora) {
    const j = presaJogador;
    for (let i = 0; i < presaEnergia.length; i++) {
        const b = presaEnergia[i];
        if (Math.hypot(b.x - j.x, b.y - j.y) < 1.0) {
            presaEnergia.splice(i, 1);
            presaBits++;
            score += PRESA_PTS_ENERGIA * D[diff][1];
            coinsThisRun += 1;
            presaBoostAte = agora + PRESA_BOOST_MS;
            presaMensagem = '⚡ IMPULSO! +5 pts';
            presaMensagemAte = gameTime + 1.5;
            /* ITEM 2 — explosão + anel no ponto exato do bit (cores dele). */
            nexusComerFeedback(b.x, b.y, { cores: NEXUS_COMER_CORES_ENERGIA });
            nexusPulsoCorpoDisparar(); /* ITEM 3 — flash na maçã ao pegar o bit */
            presaSpawnEnergia();
            somComer(); /* ITEM 1 — som: pegar bit de energia na Presa */
            break;
        }
    }
}
function presaPontuarSobrevivencia(dt) {
    const j = presaJogador;
    let dmin = 99;
    for (const e of presaInimigos) dmin = Math.min(dmin, Math.hypot(e.pontos[0].x - j.x, e.pontos[0].y - j.y));
    presaDistMin = dmin;
    presaMult = dmin > 18 ? 1 : dmin > 12 ? 2 : dmin > 6 ? 3 : 4;
    for (const e of presaInimigos) {
        const d = Math.hypot(e.pontos[0].x - j.x, e.pontos[0].y - j.y);
        if (d < 2.2 && gameTime > e.quaseAte) {
            e.quaseAte = gameTime + 2;
            presaQuase++;
            score += PRESA_PTS_QUASE * D[diff][1];
        }
    }
    presaPtsFrac += PRESA_PTS_SEGUNDO * presaMult * D[diff][1] * dt;
    const inteiro = Math.floor(presaPtsFrac);
    if (inteiro > 0) { score += inteiro; presaPtsFrac -= inteiro; }
    if (presaMult >= 4 && gameTime > presaMensagemAte) {
        presaMensagem = '⚠️ PERTO DEMAIS! ×4';
        presaMensagemAte = gameTime + 1.2;
    }
}
function presaVerificarColisoes(agora) {
    if (agora < presaProtecaoAte) return;
    const j = presaJogador;
    for (const e of presaInimigos) {
        const cab = e.pontos[0];
        if (Math.hypot(cab.x - j.x, cab.y - j.y) < j.raio + e.raio * 0.85) {
            presaFimDeJogo(false, 'captura');
            return;
        }
        for (let i = 2; i < e.pontos.length; i += 2) {
            const p = e.pontos[i];
            if (Math.hypot(p.x - j.x, p.y - j.y) < j.raio + 0.45) {
                presaFimDeJogo(false, 'captura');
                return;
            }
        }
    }
}
/* Fim de partida próprio: moedas/XP/ranking do modo, SEM missões e SEM
   conquistas (não chama registrarMetricaMissao nem
   registrarEstatisticaPartida — como a Arena Snake). */
function presaFimDeJogo(vitoria, motivo) {
    if (!run) return;
    /* ITEM 4 — o jogo estava rodando: a morte pode estourar a maçã. */
    const jogoRodando = run;
    run = false;
    presaFim = { vitoria, motivo };
    const oficial = !devAtivo();
    if (oficial) {
        if (vitoria) coinsThisRun += 10;
        coins += coinsThisRun;
        somarXP(score);
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        rank.push({ name, score, time: Math.floor(gameTime), modo: 'Presa', diff, criado_em: new Date().toISOString() });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), 'Presa');
        salvarProgresso();
    }
    vibrar(vitoria ? [40, 30, 40, 30, 80] : [120, 60, 140]);
    /* ITEM 4 — vitória não desmonta nada (só o painel com scan);
       derrota estoura a maçã em quadrados antes do resultado. */
    if (vitoria) { presaMostrarResultado(true, motivo); return; }
    if (!nexusFimDisparar(() => presaMostrarResultado(false, motivo), 'presa', jogoRodando)) presaMostrarResultado(false, motivo);
}
function presaMostrarResultado(vitoria, motivo) {
    if (vitoria) somVitoria(); else somDerrota(); /* ITEM 1 — som: vitória/derrota da Presa */
    historiaResultadoCutsceneParar(); /* ONDA 3 — a cutscene de resultado é só da História */
    const titulo = vitoria ? '🍎 ESCAPOU!' : (motivo === 'parede' ? '💀 SEM SAÍDA!' : '💀 CAPTURADO!');
    document.querySelector('#overlay h2').textContent = titulo;
    ensureOverlayInfo().textContent = devAtivo()
        ? `${name}: ${score} pts · ${formatarTempo(gameTime)} · 🛠 dev: não conta no ranking`
        : `${name}: ${score} pts · ${formatarTempo(gameTime)} · ⚡ ${presaBits} bits · 😱 ${presaQuase} quase · +${coinsThisRun} 🪙`;
    $('cont').textContent = '🔁 JOGAR DE NOVO';
    $('reset').classList.add('hide');
    const btnRevisaoFim = $('btnRevisaoOverlay');
    if (btnRevisaoFim) btnRevisaoFim.classList.add('hide');
    const painelFim = $('overlayAvaliacao');
    if (painelFim) painelFim.innerHTML = '';
    nexusFimMarcarPainel(); /* ITEM 4 — scanlines + varredura no painel de resultado (vitória e derrota) */
    $('overlay').classList.remove('hide');
}
function presaAtualizarHud() {
    $('score').textContent = score;
    $('time').textContent = Math.max(0, Math.ceil(PRESA_DURACAO - gameTime)) + 's';
    const lvl = $('lvl');
    lvl.textContent = 'PERIGO ×' + presaMult;
    lvl.style.color = presaMult >= 4 ? '#ff5b6e' : presaMult === 3 ? '#ffb020' : '';
    const badge = $('presaBadge');
    if (badge) {
        badge.classList.remove('hide');
        const boost = performance.now() < presaBoostAte;
        /* ONDA 5 — ITEM 5 · o selo mostra a skin que a maçã veste. */
        const nomeSkinPresa = (SKIN_INFO[skin] && SKIN_INFO[skin].nome) || skin;
        badge.textContent = boost ? `⚡ IMPULSO! · 🔋 ${presaBits} bits · ${nomeSkinPresa}` : `🍎 PRESA · ${nomeSkinPresa} · 🔋 ${presaBits} bits`;
        badge.classList.toggle('impulso', boost);
    }
    if (gameTime < presaMensagemAte) {
        $('toastEvento').textContent = presaMensagem;
        $('toastEvento').classList.remove('hide');
    } else {
        $('toastEvento').classList.add('hide');
    }
    const label = document.querySelector('#wrap label');
    if (label) label.textContent = `MAPA ${mapSize}×${mapSize} · Presa · FUJA 60 S`;
}
function presaDraw() {
    const agoraDesenho = performance.now();
    const r = cv.getBoundingClientRect();
    const t = T[theme];
    const area = getMapArea();
    const cell = area.cell;
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.fillStyle = col(t[0]);
    ctx.fillRect(0, 0, r.width, r.height);
    const fundoTabuleiroPresa = obterFundoTabuleiro(area, cell, t);
    if (fundoTabuleiroPresa) ctx.drawImage(fundoTabuleiroPresa, area.x, area.y, area.size, area.size);
    /* Borda vermelha quando o perigo está no máximo — um traço só, sem repintura pesada. */
    ctx.strokeStyle = presaMult >= 4 ? '#ff2d4e' : col(t[3]);
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);
    for (const b of presaEnergia) {
        const px = area.x + b.x * cell, py = area.y + b.y * cell;
        const pulso = 0.5 + Math.sin(agoraDesenho / 300 + b.x) * 0.5;
        ctx.fillStyle = 'rgba(64, 224, 255, .35)';
        ctx.beginPath(); ctx.arc(px, py, cell * (0.5 + pulso * 0.15), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#40e0ff';
        ctx.beginPath(); ctx.arc(px, py, cell * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(px - cell * 0.08, py - cell * 0.08, cell * 0.1, 0, Math.PI * 2); ctx.fill();
    }
    presaRastro.forEach((p, i) => {
        ctx.fillStyle = `rgba(255, 80, 80, ${0.12 + 0.25 * (i / presaRastro.length)})`;
        ctx.beginPath(); ctx.arc(area.x + p.x * cell, area.y + p.y * cell, cell * 0.4, 0, Math.PI * 2); ctx.fill();
    });
    for (const e of presaInimigos) {
        for (let i = e.pontos.length - 1; i >= 0; i -= 2) {
            const p = e.pontos[i];
            ctx.fillStyle = e.corEscura;
            ctx.beginPath(); ctx.arc(area.x + p.x * cell, area.y + p.y * cell, cell * 0.48, 0, Math.PI * 2); ctx.fill();
        }
        const cab = e.pontos[0];
        const hx = area.x + cab.x * cell, hy = area.y + cab.y * cell;
        ctx.fillStyle = e.cor;
        ctx.beginPath(); ctx.arc(hx, hy, cell * 0.68, 0, Math.PI * 2); ctx.fill();
        /* ONDA 5 — ITEM 5 · nome da caçadora sobre a cabeça (texto
           estático, 3 fillText por quadro — sem custo de efeito). */
        ctx.fillStyle = e.cor;
        ctx.font = `600 ${Math.max(10, cell * 0.5)}px 'Space Grotesk', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(e.nome || '', hx, hy - cell * 0.85);
        ctx.fillStyle = '#fff';
        const olho = Math.max(1.5, cell * 0.12);
        const ex = Math.cos(e.angulo), ey = Math.sin(e.angulo);
        const pxn = -ey, pyn = ex;
        ctx.beginPath(); ctx.arc(hx + ex * cell * 0.22 + pxn * cell * 0.24, hy + ey * cell * 0.22 + pyn * cell * 0.24, olho, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + ex * cell * 0.22 - pxn * cell * 0.24, hy + ey * cell * 0.22 - pyn * cell * 0.24, olho, 0, Math.PI * 2); ctx.fill();
    }
    const j = presaJogador;
    /* ITEM 4 — morte tecnológica: com a maçã estourada, ela não é
       desenhada (os quadrados do estouro ocupam o lugar dela). */
    if (j && !nexusFimOcultarCobra) {
        /* Anel pulsante ao redor da maçã — ela é pequena no celular e precisa ser achada num relance. */
        const jx = area.x + j.x * cell, jy = area.y + j.y * cell;
        const halo = 0.5 + Math.sin(agoraDesenho / 350) * 0.5;
        ctx.strokeStyle = `rgba(255, 90, 90, ${0.35 + halo * 0.3})`;
        ctx.lineWidth = Math.max(1.5, cell * 0.06);
        ctx.beginPath(); ctx.arc(jx, jy, cell * (0.95 + halo * 0.12), 0, Math.PI * 2); ctx.stroke();
        desenharMaca(ctx, area.x + (j.x - 0.75) * cell, area.y + (j.y - 0.75) * cell, cell * 1.5, agoraDesenho);
        /* ONDA 5 — ITEM 5 · a maçã veste a skin: um pingente pequeno na
           cor da skin equipada, no topo da maçã (o corpo continua
           vermelho). Estático — desenha mesmo com EFEITOS off. */
        ctx.fillStyle = presaCorSinalSkin();
        ctx.beginPath(); ctx.arc(jx + cell * 0.32, jy - cell * 0.52, Math.max(2, cell * 0.17), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, .9)';
        ctx.lineWidth = Math.max(1, cell * 0.04);
        ctx.beginPath(); ctx.arc(jx + cell * 0.32, jy - cell * 0.52, Math.max(2, cell * 0.17), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#111';
        const olhoJ = Math.max(1.5, cell * 0.13);
        const ex = Math.cos(j.angulo), ey = Math.sin(j.angulo);
        const pxn = -ey, pyn = ex;
        ctx.beginPath(); ctx.arc(jx + ex * cell * 0.15 + pxn * cell * 0.2, jy + ey * cell * 0.15 + pyn * cell * 0.2, olhoJ, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(jx + ex * cell * 0.15 - pxn * cell * 0.2, jy + ey * cell * 0.15 - pyn * cell * 0.2, olhoJ, 0, Math.PI * 2); ctx.fill();
        if (performance.now() < presaProtecaoAte) {
            ctx.strokeStyle = 'rgba(120, 220, 255, .9)';
            ctx.lineWidth = Math.max(2, cell * 0.08);
            ctx.beginPath(); ctx.arc(jx, jy, cell * 0.95, 0, Math.PI * 2); ctx.stroke();
        }
        /* ITEM 3 — flash na maçã ao pegar o bit + linhas de velocidade no impulso. */
        const alfaPulsoPresa = nexusPulsoCorpoAlfa(agoraDesenho);
        if (alfaPulsoPresa > 0) nexusDesenharPulsoSegmento(ctx, jx - cell * 0.75, jy - cell * 0.75, cell * 1.5, alfaPulsoPresa);
        if (nexusLinhasBoostAtivas(agoraDesenho, presaBoostAte)) nexusDesenharLinhasVelocidade(ctx, jx, jy, cell, j.angulo, agoraDesenho);
    }
    desenharEfeitosNexus(area, cell, agoraDesenho);
}
/* Mirar com teclado/D-pad: ângulo absoluto (a maçã vira rápido para ele). */
function presaMirarTeclado(angulo) {
    if (!presaAtivo || !presaJogador) return;
    presaJogador.anguloAlvo = angulo;
}
/* Arrastar o dedo/mouse na arena mira a maçã para o ponto (como na Arena Snake).
   ONDA 5 — ITEM 5 · mira contínua no mobile: antes só havia
   pointermove/pointerdown — no toque, o arrastar podia ser
   interrompido pela rolagem do navegador e o pointermove parava
   quando o dedo saía do canvas. Agora há também touchstart/
   touchmove com preventDefault (o dedo comanda sem rolar a página)
   e captura do ponteiro no pointerdown (o arrastar continua mesmo
   fora do canvas), para mouse e toque mirarem sem soltar. */
(function presaLigarControles() {
    const mirarPonto = (clientX, clientY) => {
        if (!presaAtivo || !run || paused || !presaJogador) return false;
        const r = cv.getBoundingClientRect();
        const area = getMapArea();
        const px = area.x + presaJogador.x * area.cell;
        const py = area.y + presaJogador.y * area.cell;
        const mx = clientX - r.left, my = clientY - r.top;
        if (Math.hypot(mx - px, my - py) < 12) return false;
        presaJogador.anguloAlvo = Math.atan2(my - py, mx - px);
        return true;
    };
    const paraAngulo = e => { mirarPonto(e.clientX, e.clientY); };
    cv.addEventListener('pointermove', paraAngulo);
    cv.addEventListener('pointerdown', e => {
        paraAngulo(e);
        /* Captura o ponteiro: o arrastar continua fora do canvas. */
        try { if (e.pointerId !== undefined && cv.setPointerCapture) cv.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
    });
    const mirarToque = e => {
        if (!presaAtivo || !run || paused || !presaJogador) return;
        if (!e.touches || !e.touches.length) return;
        e.preventDefault();
        mirarPonto(e.touches[0].clientX, e.touches[0].clientY);
    };
    cv.addEventListener('touchstart', mirarToque, { passive: false });
    cv.addEventListener('touchmove', mirarToque, { passive: false });
})();
/* Leitura e ações de estado para testes automatizados (somente testes). */
window.__presa = {
    get estado() {
        return {
            ativo: presaAtivo, rodando: run, pausado: paused, modo: mapMode,
            jogador: presaJogador ? { x: presaJogador.x, y: presaJogador.y, angulo: presaJogador.angulo, anguloAlvo: presaJogador.anguloAlvo } : null,
            inimigos: presaInimigos.map(e => ({ x: e.pontos[0].x, y: e.pontos[0].y, angulo: e.angulo, nome: e.nome })),
            nomesCacadoras: PRESA_NOMES_CACADORAS.slice(),
            skinEquipada: skin,
            corSinalSkin: presaCorSinalSkin(),
            energia: presaEnergia.map(b => ({ ...b })),
            bits: presaBits, quase: presaQuase, mult: presaMult, distMin: presaDistMin,
            score, gameTime, run, fim: presaFim,
            protegido: performance.now() < presaProtecaoAte,
            gameOverVisivel: !$('overlay').classList.contains('hide')
        };
    },
    versao: 'presa-v1',
    mirar(a) { if (presaJogador) presaJogador.anguloAlvo = a; },
    mirarTecla(a) { presaMirarTeclado(a); },
    semProtecao() { presaProtecaoAte = 0; },
    teleportarJogador(x, y) { if (presaJogador) { presaJogador.x = x; presaJogador.y = y; } },
    posicionarInimigo(i, x, y, angulo) {
        const e = presaInimigos[i];
        if (!e) return;
        const a = (typeof angulo === 'number') ? angulo : e.angulo;
        e.pontos = [];
        for (let k = 0; k < 16; k++) e.pontos.push({ x: x - Math.cos(a) * k * 0.5, y: y - Math.sin(a) * k * 0.5 });
        e.caminho = 7.5;
        e.angulo = a; e.anguloAlvo = a;
        e.decisaoEm = performance.now() + 10000;
    },
    afastarInimigos(dist) {
        if (!presaJogador) return;
        presaInimigos.forEach((e, i) => {
            const a = (i / Math.max(1, presaInimigos.length)) * Math.PI * 2;
            const x = Math.max(3, Math.min(mapSize - 3, presaJogador.x + Math.cos(a) * dist));
            const y = Math.max(3, Math.min(mapSize - 3, presaJogador.y + Math.sin(a) * dist));
            this.posicionarInimigo(i, x, y, a + Math.PI / 2);
        });
    },
    comerEnergiaNaFrente() {
        if (!presaJogador) return;
        const j = presaJogador;
        /* Reposiciona o bit mais próximo à frente da maçã (não cria um 9º). */
        let alvo = presaEnergia[0];
        for (const b of presaEnergia) {
            if (Math.hypot(b.x - j.x, b.y - j.y) < Math.hypot(alvo.x - j.x, alvo.y - j.y)) alvo = b;
        }
        if (alvo) { alvo.x = j.x + Math.cos(j.angulo) * 1.2; alvo.y = j.y + Math.sin(j.angulo) * 1.2; }
    },
    definirTempo(seg) { start = performance.now() - seg * 1000; totalPaused = 0; },
    matarJogador() { presaProtecaoAte = 0; presaFimDeJogo(false, 'captura'); }
};
if (typeof window !== 'undefined' && window.__onda5) {
    window.__onda5.presa = { nomes: PRESA_NOMES_CACADORAS, corSinalSkin: presaCorSinalSkin };
}

function renderHistoriaNiveis() {
    const capitulos = [
        { titulo: 'JORNADA I · O CAMINHO DE VOLTA', sub: 'O ninho sumiu na tempestade — siga o brilho até voltar para casa.', de: 1, ate: 20 },
        { titulo: 'JORNADA II · A LUZ QUE FALTAVA', sub: 'O ninho voltou apagado. Recolha as 10 Brasas da Volta e desperte o Dragão.', de: 21, ate: 30 }
    ];
    $('historiaNiveisLista').innerHTML = capitulos.map(cap => {
        const cards = HISTORIA_NIVEIS.filter(n => n.id >= cap.de && n.id <= cap.ate).map(nivel => {
            const desbloqueado = nivel.id <= historiaProgresso.desbloqueado || (devAtivo() && devConfig.desbloquearFases);
            const completo = historiaProgresso.completos.includes(nivel.id);
            const classes = ['botaoFaseHistoria'];
            if (completo) classes.push('completa');
            if (!desbloqueado) classes.push('bloqueada');
            const icone = completo ? '⭐' : (desbloqueado ? '▶' : '🔒');
            const dif = nivel.dificuldade === 'Insano' ? 'dif-insano' : 'dif-normal';
            /* Regra da reprise escrita no cartão: fase concluída já pagou a
               recompensa (não paga de novo) e mostra o melhor tempo. */
            const melhor = historiaProgresso.melhoresTempos[nivel.id];
            const linhaRecompensa = completo
                ? `<span class="faseRecompensa">✅ Recompensa já recebida${melhor !== undefined ? ` · ⏱ Melhor: ${formatarTempo(melhor)}` : ''}</span>`
                : '';
            /* Opinião visível no cartão: depois de avaliar, a avaliação
               aparece aqui (e muda quando for editada). */
            const avFase = avaliacaoRegistrada('fase', `fase-${nivel.id}`);
            const linhaAvaliacao = avFase
                ? `<span class="faseAvaliacao">Sua avaliação: ${AJUDA_AVALIACAO_NIVEIS[avFase.nivel]}${avFase.atual ? ` · ${formatarDataCurta(avFase.atual.data)}` : ''}</span>`
                : '';
            return `
            <div class="cartaoFaseHistoria">
            <button class="${classes.join(' ')}" ${desbloqueado ? `data-fase="${nivel.id}"` : 'disabled'}>
                <span class="faseNumero">${icone} Fase ${nivel.id} <span class="faseDif ${dif}">${nivel.dificuldade}</span></span>
                <span class="faseNome">${desbloqueado ? nivel.nome : '???'}</span>
                <span class="faseObjetivo">${desbloqueado ? descreverObjetivoHistoria(nivel.objetivo).replace('🎯 ', '') : 'Complete a fase anterior'}</span>
                ${linhaRecompensa}
                ${linhaAvaliacao}
            </button>${completo ? `
            <button type="button" class="botaoLerFase" data-ler-fase="${nivel.id}" title="Reler o capítulo ${nivel.id} no Livro da Jornada">📖 Reler</button>` : ''}
            </div>`;
        }).join('');
        return `<h3 class="historiaCapitulo">${cap.titulo}</h3><p class="historiaCapituloSub">${cap.sub}</p><div class="historiaNiveisGrid">${cards}</div>`;
    }).join('');
    $('historiaNiveisLista').querySelectorAll('[data-fase]').forEach(btn => {
        btn.onclick = () => abrirCutsceneHistoria(parseInt(btn.dataset.fase, 10));
    });
    /* ONDA 3 — "Reler" abre o livro no capítulo, sem abrir a fase. */
    $('historiaNiveisLista').querySelectorAll('[data-ler-fase]').forEach(btn => {
        btn.onclick = () => abrirLivroHistoria(parseInt(btn.dataset.lerFase, 10));
    });
    renderTrilhaHistoria();
    const total = HISTORIA_NIVEIS.length;
    const feitos = historiaProgresso.completos.length;
    $('historiaProgressoTexto').textContent = `${feitos} / ${total} fases concluídas${historiaZerada() ? ' · 🐉 Dragão despertado!' : ''}`;
}

/* =========================================================
   ONDA 3 — TRILHA DA JORNADA
   Segunda vista da lista de fases: um caminho vertical com um
   nó por fase. Cada nó é pintado com a cor do tema da fase
   (T[tema][3], a cor clara do tema) e acende quando a fase é
   concluída — a iluminação é por conclusão de fase, sem
   contador de brasas e sem mencionar número de brasas. A
   cobrinha equipada marca o ponto atual (a próxima fase a
   vencer) com o nome da skin. Entre a Jornada I e a Jornada II
   fica o portão do ninho. Clicar num nó desbloqueado abre a
   cutscene da fase, igual ao cartão da lista.
   ========================================================= */
let historiaVista = 'lista'; /* 'lista' | 'trilha' */
function corTemaHistoria(tema) {
    const t = T[tema] || T.Grama;
    return col(t[3]);
}
function renderTrilhaHistoria() {
    const trilho = $('historiaTrilha');
    if (!trilho) return;
    const atualId = historiaProgresso.desbloqueado <= HISTORIA_NIVEIS.length ? historiaProgresso.desbloqueado : null;
    const nomeSkin = (typeof SKIN_INFO !== 'undefined' && SKIN_INFO[skin]) ? SKIN_INFO[skin].nome : skin;
    let html = '';
    HISTORIA_NIVEIS.forEach(nivel => {
        const desbloqueado = nivel.id <= historiaProgresso.desbloqueado || (devAtivo() && devConfig.desbloquearFases);
        const completo = historiaProgresso.completos.includes(nivel.id);
        const atual = desbloqueado && !completo && nivel.id === atualId;
        const classes = ['trilhaNo'];
        if (completo) classes.push('trilhaNoCompleto');
        if (atual) classes.push('trilhaNoAtual');
        if (!desbloqueado) classes.push('trilhaNoBloqueado');
        const cor = corTemaHistoria(nivel.tema);
        const marcador = atual ? `<span class="trilhaVoce">🐍 Você está aqui · ${nomeSkin}</span>` : '';
        const corpo = `<span class="trilhaPonto" style="background:${cor};${completo ? `box-shadow:0 0 10px 2px ${cor};` : ''}">${completo ? '✓' : nivel.id}</span>
            <span class="trilhaTexto"><b>Fase ${nivel.id} — ${desbloqueado ? nivel.nome : '???'}</b>
            <span>${desbloqueado ? descreverObjetivoHistoria(nivel.objetivo).replace('🎯 ', '') : 'Complete a fase anterior'}</span>${marcador}</span>`;
        html += desbloqueado
            ? `<button type="button" class="${classes.join(' ')}" data-trilha-fase="${nivel.id}">${corpo}</button>`
            : `<div class="${classes.join(' ')}">${corpo}</div>`;
        /* Portão do ninho entre a Jornada I (1–20) e a Jornada II (21–30). */
        if (nivel.id === 20) html += `<div class="trilhaPortao" aria-label="Portão do ninho"><span class="trilhaPortaoArco">🚪</span><b>PORTÃO DO NINHO</b><span>daqui em diante, a Jornada II</span></div>`;
    });
    trilho.innerHTML = html;
    trilho.querySelectorAll('[data-trilha-fase]').forEach(btn => {
        btn.onclick = () => abrirCutsceneHistoria(parseInt(btn.dataset.trilhaFase, 10));
    });
}
function alternarVistaHistoria(vista) {
    historiaVista = vista === 'trilha' ? 'trilha' : 'lista';
    const lista = $('historiaNiveisLista'), trilho = $('historiaTrilha');
    if (lista) lista.classList.toggle('hide', historiaVista !== 'lista');
    if (trilho) trilho.classList.toggle('hide', historiaVista !== 'trilha');
    const bLista = $('historiaVistaLista'), bTrilha = $('historiaVistaTrilha');
    if (bLista) bLista.classList.toggle('ativo', historiaVista === 'lista');
    if (bTrilha) bTrilha.classList.toggle('ativo', historiaVista === 'trilha');
    if (historiaVista === 'trilha') renderTrilhaHistoria();
}

/* Acessor de teste (só leitura de estado + atalhos de navegação; não muda
   regras do jogo): usado pelo test-historia.cjs para jogar cada fase de
   verdade com um bot e para simular a vitória das demais pelo caminho
   oficial de vitória. */
window.__historia = {
    estado() {
        return {
            ativa: historiaAtiva, nivel: historiaNivelAtual,
            objetivo: historiaObjetivo ? { ...historiaObjetivo } : null,
            macas: historiaMacasComidas, score, gameTime, run,
            snake: s.map(p => ({ x: p.x, y: p.y })),
            foods: foods.map(p => ({ x: p.x, y: p.y })),
            obs: [...obstacles].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; }),
            inimigos: (historiaInimigos || []).flatMap(e => e.segs),
            mapSize, dir, modo: mapMode, tema: theme,
            progresso: { ...historiaProgresso, completos: [...historiaProgresso.completos], melhoresTempos: { ...(historiaProgresso.melhoresTempos || {}) } },
            dragao: ownedSkins.has('DragaoLendario'), skin, coins, totalXP
        };
    },
    virar(d) { setDir(d); },
    abrirFase(id) {
        historiaProgresso.desbloqueado = Math.max(historiaProgresso.desbloqueado, id);
        for (let k = 1; k < id; k++) if (!historiaProgresso.completos.includes(k)) historiaProgresso.completos.push(k);
        localStorage.snakeHistoriaProgresso = JSON.stringify(historiaProgresso);
        renderHistoriaNiveis(); abrirCutsceneHistoria(id);
    },
    comecar() { iniciarNivelHistoria(); },
    vencerAgora() {
        if (!historiaAtiva || !historiaObjetivo || !run) return false;
        if (historiaObjetivo.tipo === 'macas') historiaMacasComidas = historiaObjetivo.valor;
        if (historiaObjetivo.tipo === 'pontos') score = historiaObjetivo.valor;
        if (historiaObjetivo.tipo === 'tempo') { /* gameTime é derivado do relógio; usa o fim por tempo do modo Tempo? não — só marca e vence direto */ }
        if (historiaObjetivo.tipo === 'sobreviver') { venceuNivelHistoria(); return true; }
        if (historiaObjetivo.tipo === 'macasEmTempo') historiaMacasComidas = historiaObjetivo.macas;
        if (historiaObjetivo.tipo === 'tempo') { venceuNivelHistoria(); return true; }
        verificarObjetivoHistoria();
        return true;
    }
};

/* ONDA 3 — acessor de teste do Livro, da Trilha, da cutscene de resultado
   e do objetivo de sobrevivência (só leitura de estado + atalhos de
   navegação; não muda regras do jogo). */
window.__onda3 = {
    livro() {
        return {
            pagina: historiaLivroPagina,
            paginas: historiaLivroPaginas().map(p => ({ n: p.n, titulo: p.titulo, legivel: p.legivel, epilogo: p.epilogo })),
            salvo: lerLivroHistoria(),
            chave: HISTORIA_LIVRO_CHAVE
        };
    },
    abrirLivro(pagina) { abrirLivroHistoria(pagina); return historiaLivroPagina; },
    irPagina(n) { irParaPaginaLivro(n); return historiaLivroPagina; },
    trilha() {
        const nos = [...document.querySelectorAll('#historiaTrilha .trilhaNo')].map(el => ({
            fase: +(el.dataset.trilhaFase || (/Fase (\d+)/.exec(el.textContent) || [])[1] || 0),
            texto: el.textContent,
            cor: el.querySelector('.trilhaPonto')?.style.background || '',
            completo: el.classList.contains('trilhaNoCompleto'),
            atual: el.classList.contains('trilhaNoAtual'),
            bloqueado: el.classList.contains('trilhaNoBloqueado')
        }));
        return {
            vista: historiaVista,
            nos,
            portao: !!document.querySelector('#historiaTrilha .trilhaPortao'),
            texto: document.getElementById('historiaTrilha')?.textContent || ''
        };
    },
    resultado() {
        const cv = $('historiaResultadoCutscene');
        return {
            tipo: historiaResultadoTipo,
            terminou: historiaResultadoTerminou,
            duracaoMs: HISTORIA_RESULTADO_DURACAO_MS,
            visivel: !!(cv && !cv.classList.contains('hide')),
            texto: document.getElementById('overlayInfo')?.textContent || ''
        };
    },
    textoDerrota(id) { return textoDerrotaHistoria(HISTORIA_NIVEIS[id - 1]); },
    corTema(tema) { return corTemaHistoria(tema); }
};

function resetarHistoria() {
    const confirmou = window.confirm(
        'Quer mesmo recomeçar o Modo História?\n\n' +
        'As fases concluídas e desbloqueadas voltarão ao início. Moedas, XP e skins serão mantidos.'
    );
    if (!confirmou) return;
    historiaProgresso = { desbloqueado: 1, completos: [], melhoresTempos: {} };
    localStorage.snakeHistoriaProgresso = JSON.stringify(historiaProgresso);
    historiaAtiva = false;
    historiaNivelAtual = null;
    historiaObjetivo = null;
    historiaMacasComidas = 0;
    overlayModoHistoria = null;
    renderHistoriaNiveis();
    showScreen('historiaNiveis');
}

let historiaCutsceneRaf = null;
let historiaTypewriterTimer = null;

function abrirCutsceneHistoria(id) {
    const nivel = HISTORIA_NIVEIS[id - 1];
    if (!nivel) { renderHistoriaNiveis(); showScreen('historiaNiveis'); return; }
    historiaNivelAtual = id;
    historiaDificuldadeEscolhida = nivel.dificuldade;
    $('historiaCutsceneTitulo').textContent = `Fase ${id}: ${nivel.nome}`;
    const chipCapitulo = $('historiaCutsceneCapitulo');
    if (chipCapitulo) chipCapitulo.textContent = id <= 20 ? 'JORNADA I · O CAMINHO DE VOLTA' : 'JORNADA II · A LUZ QUE FALTAVA';
    const chipTema = $('historiaCutsceneTema');
    if (chipTema) chipTema.textContent = THEME_LABEL[nivel.tema] || nivel.tema;
    iniciarTypewriterCutscene(nivel.historia);
    const avisoInimigos = nivel.inimigos
        ? ` ⚠️ Fuja de ${nivel.inimigos} cobra${nivel.inimigos > 1 ? 's' : ''} inimiga${nivel.inimigos > 1 ? 's' : ''}!`
        : '';
    $('historiaCutsceneObjetivo').textContent = descreverObjetivoHistoria(nivel.objetivo) + avisoInimigos;
    /* Regra da reprise escrita no briefing: quanto paga na primeira vez,
       ou que a recompensa já foi recebida — mais o melhor tempo, se houver. */
    const jaConcluidaBriefing = historiaProgresso.completos.includes(id);
    const melhorBriefing = historiaProgresso.melhoresTempos[id];
    $('historiaCutsceneObjetivo').textContent += jaConcluidaBriefing
        ? ' · 🎁 Recompensa já recebida'
        : ` · 🎁 Recompensa: +${20 + id * 5} 🪙 · +${30 + id * 8} XP`;
    if (melhorBriefing !== undefined) $('historiaCutsceneObjetivo').textContent += ` · ⏱ Melhor tempo: ${formatarTempo(melhorBriefing)}`;
    renderDificuldadeHistoria();
    showScreen('historiaCutscene');
    animarCutsceneHistoria(nivel);
}

/* Efeito de "legenda de vídeo": o texto da cutscene aparece
   palavra por palavra, em vez de tudo de uma vez. */
function iniciarTypewriterCutscene(texto) {
    clearInterval(historiaTypewriterTimer);
    const el = $('historiaCutsceneTexto');
    el.textContent = '';
    const palavras = texto.split(' ');
    let i = 0;
    historiaTypewriterTimer = setInterval(() => {
        el.textContent += (i > 0 ? ' ' : '') + palavras[i];
        i++;
        if (i >= palavras.length) clearInterval(historiaTypewriterTimer);
    }, 45);
}

/* Sprites PixelLab da cutscene (assets/cutscene/): carregados uma vez
   na abertura do jogo, com o desenho procedural como fallback se a
   imagem falhar ou ainda não tiver carregado. */
const CUTSCENE_SPRITES = {};
function spriteCutscene(nome, arquivo) {
    if (!CUTSCENE_SPRITES[nome]) {
        const img = new Image();
        img.src = 'assets/cutscene/' + arquivo;
        CUTSCENE_SPRITES[nome] = img;
    }
    return CUTSCENE_SPRITES[nome];
}
const SPRITE_COBRA_CUTSCENE = spriteCutscene('cobra', 'cobra-cabeca.png');
const SPRITE_MACA_CUTSCENE = spriteCutscene('maca', 'maca-dourada.png');
const SPRITE_ORBE_CUTSCENE = spriteCutscene('orbe', 'orbe-luz.png');
const SPRITE_SOMBRA_CUTSCENE = spriteCutscene('sombra', 'sombra-inimiga.png');
function spritePronto(img) { return !!(img && img.complete && img.naturalWidth); }

/* Animação da cutscene — refeita do zero (v2): um "mini filme" em
   canvas, em loop de ~12 s com começo, meio e fim. A cobrinha é a
   protagonista: segue o brilho-guia voando à sua frente, acelera até
   a maçã, come (explosão de partículas douradas, ela cresce um pouco
   e comemora pulando) e outra maçã surge do outro lado — o ciclo
   recomeça na direção contrária. Nas fases com inimigas, sombras
   surgem da escuridão na hora da tensão, perseguem por trás e recuam
   assustadas quando ela come. Céu em parallax (estrelas em 2 camadas
   + nuvens/névoa), e cada família de tema tem elementos animados
   próprios (grama balançando + vagalumes, brasas subindo + bolhas de
   lava, neve caindo + cristais, chuva + relâmpago, aurora boreal).
   Tudo com desenho simples por quadro (sem shadowBlur, sem
   backdrop-filter); com prefers-reduced-motion, um único quadro
   parado é desenhado. */
function animarCutsceneHistoria(nivel) {
    const cnv = $('historiaCutsceneCanvas');
    if (!cnv) return;
    const g = cnv.getContext('2d');
    const w = cnv.width, h = cnv.height;
    const cores = T[nivel.tema] || T.Grama;
    const reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const chaoY = h - 30;
    const LOOP = 12000, COMER = 0.72, TENSAO = 0.52;
    const inicio = Date.now();
    let semente = (nivel.id * 2654435761) >>> 0;
    const aleat = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };
    const rgba = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
    const familia = (() => {
        const tema = nivel.tema;
        if (tema === 'Tempestade') return 'tempestade';
        if (['Grama', 'Floresta', 'Menta', 'Esmeralda', 'Pantano', 'Rosa', 'Coral'].includes(tema)) return 'natureza';
        if (['Lava', 'Deserto', 'Ouro', 'Ambar', 'Cobre', 'PorDoSol', 'Vinho'].includes(tema)) return 'quente';
        if (['Gelo', 'Ametista', 'Violeta', 'Monocromo'].includes(tema)) return 'frio';
        return 'ceu';
    })();
    /* Elementos fixos do cenário, sorteados uma vez por fase. */
    const estrelas = [];
    for (let i = 0; i < 26; i++) estrelas.push({ x: aleat() * w, y: aleat() * (chaoY - 14), r: 0.6 + aleat() * 1.1, fase: aleat() * 6.28, perto: i % 2 === 0 });
    const nuvens = [];
    for (let i = 0; i < 3; i++) nuvens.push({ x: aleat() * w, y: 14 + aleat() * 34, rx: 34 + aleat() * 26, v: 2 + aleat() * 3 });
    const grama = [];
    for (let i = 0; i < 14; i++) grama.push({ x: 6 + aleat() * (w - 12), alt: 6 + aleat() * 7, fase: aleat() * 6.28 });
    const vagalumes = [];
    for (let i = 0; i < 6; i++) vagalumes.push({ x: 20 + aleat() * (w - 40), y: 20 + aleat() * 60, fase: aleat() * 6.28 });
    const brasas = [];
    for (let i = 0; i < 10; i++) brasas.push({ x: 10 + aleat() * (w - 20), v: 0.7 + aleat() * 0.8, fase: aleat() });
    const bolhas = [];
    for (let i = 0; i < 3; i++) bolhas.push({ x: 40 + aleat() * (w - 80), r: 3 + aleat() * 2.5, fase: aleat() * 6.28 });
    const flocos = [];
    for (let i = 0; i < 12; i++) flocos.push({ x: aleat() * w, v: 0.6 + aleat() * 0.7, fase: aleat() });
    const cristais = [];
    for (let i = 0; i < 4; i++) cristais.push({ x: 30 + aleat() * (w - 60), alt: 7 + aleat() * 6, fase: aleat() * 6.28 });
    const chuva = [];
    for (let i = 0; i < 16; i++) chuva.push({ x: aleat() * w, y: aleat() * chaoY, v: 2.2 + aleat() * 1.6 });
    const macaA = { x: w - 52, y: chaoY - 9 };
    const macaB = { x: 52, y: chaoY - 9 };
    let particulas = [];
    let cicloAnterior = 0;
    let ultimoVolta = -1;
    let rastroOrbe = [];

    function desenharMaca(mx, my, t, alfa) {
        if (alfa <= 0) return;
        const pulso = Math.sin(t / 350) * 0.5 + 0.5;
        const halo = g.createRadialGradient(mx, my, 1, mx, my, 18 + pulso * 6);
        halo.addColorStop(0, `rgba(255, 90, 90, ${(0.45 + pulso * 0.25) * alfa})`);
        halo.addColorStop(1, 'rgba(255, 90, 90, 0)');
        g.fillStyle = halo;
        g.beginPath(); g.arc(mx, my, 18 + pulso * 6, 0, Math.PI * 2); g.fill();
        /* Sprite PixelLab da maçã dourada; fallback procedural se falhar. */
        if (spritePronto(SPRITE_MACA_CUTSCENE)) {
            const s = 26 + pulso * 4;
            g.globalAlpha = alfa;
            g.drawImage(SPRITE_MACA_CUTSCENE, mx - s / 2, my - s / 2 - 2, s, s);
            g.globalAlpha = 1;
            return;
        }
        g.globalAlpha = alfa;
        g.fillStyle = '#ff4d4d';
        g.beginPath(); g.arc(mx, my, 7, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.8)';
        g.beginPath(); g.arc(mx - 2.5, my - 2.5, 2, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#7cffb2';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(mx + 1, my - 6.5); g.quadraticCurveTo(mx + 5, my - 12, mx + 10, my - 9.5); g.stroke();
        g.globalAlpha = 1;
    }

    function desenhar(t) {
        const decorrido = t - inicio;
        const volta = Math.floor(decorrido / LOOP);
        const ciclo = (decorrido % LOOP) / LOOP;
        const dir = volta % 2 === 0 ? 1 : -1;
        const maca = volta % 2 === 0 ? macaA : macaB;
        const proximaMaca = volta % 2 === 0 ? macaB : macaA;
        const comecoX = dir === 1 ? 26 : w - 26;
        if (volta !== ultimoVolta) { ultimoVolta = volta; particulas = []; rastroOrbe = []; }

        /* --- Céu com as cores do tema --- */
        const ceu = g.createLinearGradient(0, 0, 0, chaoY);
        ceu.addColorStop(0, col(cores[0]));
        ceu.addColorStop(1, col(cores[1]));
        g.fillStyle = ceu;
        g.fillRect(0, 0, w, chaoY + 2);

        /* --- Estrelas em 2 camadas (parallax: as de perto andam mais) --- */
        for (const e of estrelas) {
            const desl = reduzido ? 0 : (t / (e.perto ? 26000 : 52000)) % 1 * w;
            const ex = (e.x - desl + w) % w;
            const br = 0.25 + (Math.sin(t / 700 + e.fase) * 0.5 + 0.5) * 0.55;
            g.fillStyle = `rgba(255,255,255,${br})`;
            g.beginPath(); g.arc(ex, e.y, e.r, 0, Math.PI * 2); g.fill();
        }
        /* --- Aurora boreal (só no tema Aurora) --- */
        if (nivel.tema === 'AuroraBorealis') {
            for (let r = 0; r < 2; r++) {
                g.strokeStyle = r === 0 ? 'rgba(127,238,206,.20)' : 'rgba(80,200,255,.14)';
                g.lineWidth = 10 - r * 4;
                g.lineCap = 'round';
                g.beginPath();
                for (let x = 0; x <= w; x += 14) {
                    const y = 26 + r * 16 + Math.sin(x / 70 + t / 1600 + r * 2) * 8;
                    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
                }
                g.stroke();
            }
        }
        /* --- Nuvens/névoa deslizando --- */
        for (const n of nuvens) {
            const nx = ((n.x + (reduzido ? 0 : t / 1000 * n.v)) % (w + 90)) - 45;
            g.fillStyle = rgba(cores[3], 0.10);
            g.beginPath(); g.ellipse(nx, n.y, n.rx, 9, 0, 0, Math.PI * 2); g.fill();
        }

        /* --- Chão com colina e linha do horizonte --- */
        g.fillStyle = col(cores[1]);
        g.globalAlpha = 0.9;
        g.fillRect(0, chaoY, w, h - chaoY);
        g.globalAlpha = 1;
        g.fillStyle = rgba(cores[2], 0.5);
        g.beginPath();
        g.moveTo(0, chaoY);
        for (let x = 0; x <= w; x += 12) g.lineTo(x, chaoY - 4 - Math.sin(x / 90 + 1.2) * 4);
        g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.fillRect(0, chaoY, w, 1.5);

        /* --- Elementos animados do tema --- */
        if (familia === 'natureza') {
            g.strokeStyle = rgba(cores[3], 0.75);
            g.lineWidth = 1.6;
            g.lineCap = 'round';
            for (const b of grama) {
                const balanco = reduzido ? 0 : Math.sin(t / 700 + b.fase) * 3;
                g.beginPath(); g.moveTo(b.x, h - 2); g.lineTo(b.x + balanco, h - 2 - b.alt); g.stroke();
            }
            for (const v of vagalumes) {
                const vx = v.x + Math.sin(t / 900 + v.fase) * 14;
                const vy = v.y + Math.cos(t / 700 + v.fase) * 8;
                const br = 0.35 + (Math.sin(t / 400 + v.fase) * 0.5 + 0.5) * 0.6;
                g.fillStyle = `rgba(255, 233, 168, ${br * 0.35})`;
                g.beginPath(); g.arc(vx, vy, 4.5, 0, Math.PI * 2); g.fill();
                g.fillStyle = `rgba(255, 240, 190, ${br})`;
                g.beginPath(); g.arc(vx, vy, 1.6, 0, Math.PI * 2); g.fill();
            }
        }
        if (familia === 'quente') {
            for (const b of brasas) {
                const prog = reduzido ? b.fase : ((t / 1600 * b.v + b.fase) % 1);
                const by = chaoY - prog * 86;
                const bx = b.x + Math.sin(t / 500 + b.fase * 9) * 6;
                g.fillStyle = `rgba(255, ${150 + Math.floor(prog * 60)}, 60, ${0.85 * (1 - prog)})`;
                g.beginPath(); g.arc(bx, by, 1.8, 0, Math.PI * 2); g.fill();
            }
            if (nivel.tema === 'Lava') {
                for (const b of bolhas) {
                    const pulso = Math.sin(t / 500 + b.fase) * 0.5 + 0.5;
                    g.fillStyle = `rgba(255, 140, 60, ${0.5 + pulso * 0.35})`;
                    g.beginPath(); g.arc(b.x, h - 6, b.r * (0.8 + pulso * 0.5), 0, Math.PI * 2); g.fill();
                }
            }
        }
        if (familia === 'frio') {
            for (const f of flocos) {
                const prog = reduzido ? f.fase : ((t / 1800 * f.v + f.fase) % 1);
                const fy = prog * chaoY;
                const fx = (f.x + Math.sin(t / 600 + f.fase * 7) * 8 + w) % w;
                g.fillStyle = `rgba(255,255,255,${0.75 * (1 - prog * 0.3)})`;
                g.beginPath(); g.arc(fx, fy, 1.6, 0, Math.PI * 2); g.fill();
            }
            for (const c of cristais) {
                const br = 0.4 + (Math.sin(t / 600 + c.fase) * 0.5 + 0.5) * 0.5;
                g.fillStyle = `rgba(200,230,255,${br})`;
                g.beginPath();
                g.moveTo(c.x, h - 2); g.lineTo(c.x - 4, h - 2 - c.alt); g.lineTo(c.x + 4, h - 2 - c.alt);
                g.closePath(); g.fill();
            }
        }

        /* --- Posição da cobrinha: calma no começo, acelera até a maçã --- */
        const progViagem = Math.min(Math.max((ciclo - 0.05) / (COMER - 0.05), 0), 1);
        const ease = Math.pow(progViagem, 1.6);
        const cabecaX = comecoX + (maca.x - comecoX) * ease;
        let cabecaY = chaoY - 9 + Math.sin(t / 260) * 2.5;
        if (ciclo > COMER && ciclo < 0.98) cabecaY -= Math.sin((ciclo - COMER) / (0.98 - COMER) * Math.PI) * 7;
        const escala = 1 + (ciclo > COMER ? 0.16 * Math.max(0, 1 - (ciclo - COMER) / 0.3) : 0);

        /* --- Maçã atual (some ao ser comida) e a próxima surgindo --- */
        if (ciclo < COMER) desenharMaca(maca.x, maca.y, t, 1);
        const alfaProxima = Math.min(Math.max((ciclo - 0.82) / 0.13, 0), 1);
        if (alfaProxima > 0) desenharMaca(proximaMaca.x, proximaMaca.y, t, alfaProxima);

        /* --- Brilho-guia: orbe de luz voando à frente, com rastro --- */
        const orbX = Math.min(Math.max(cabecaX + dir * 44, 14), w - 14);
        const orbY = cabecaY - 30 + Math.sin(t / 420) * 6;
        if (!reduzido) {
            rastroOrbe.push({ x: orbX, y: orbY });
            if (rastroOrbe.length > 16) rastroOrbe.shift();
        }
        for (let i = 0; i < rastroOrbe.length; i++) {
            const p = rastroOrbe[i];
            g.fillStyle = `rgba(255, 236, 160, ${(i / rastroOrbe.length) * 0.4})`;
            g.beginPath(); g.arc(p.x, p.y, 1 + (i / rastroOrbe.length) * 2.5, 0, Math.PI * 2); g.fill();
        }
        const pulsoOrbe = Math.sin(t / (ciclo >= TENSAO && ciclo < COMER ? 220 : 450)) * 0.5 + 0.5;
        const haloOrbe = g.createRadialGradient(orbX, orbY, 1, orbX, orbY, 22 + pulsoOrbe * 7);
        haloOrbe.addColorStop(0, `rgba(255, 236, 160, ${0.5 + pulsoOrbe * 0.3})`);
        haloOrbe.addColorStop(1, 'rgba(255, 236, 160, 0)');
        g.fillStyle = haloOrbe;
        g.beginPath(); g.arc(orbX, orbY, 22 + pulsoOrbe * 7, 0, Math.PI * 2); g.fill();
        /* Sprite PixelLab do orbe de luz; fallback procedural se falhar. */
        if (spritePronto(SPRITE_ORBE_CUTSCENE)) {
            const s = 26 + pulsoOrbe * 5;
            g.drawImage(SPRITE_ORBE_CUTSCENE, orbX - s / 2, orbY - s / 2, s, s);
        } else {
            g.fillStyle = `rgba(255, 244, 200, ${0.85 + pulsoOrbe * 0.15})`;
            g.beginPath(); g.arc(orbX, orbY, 4.5 + pulsoOrbe * 1.5, 0, Math.PI * 2); g.fill();
        }
        const anel = ((t / 1600) % 1);
        g.strokeStyle = `rgba(255, 236, 160, ${(1 - anel) * 0.4})`;
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(orbX, orbY, 8 + anel * 18, 0, Math.PI * 2); g.stroke();

        /* --- Sombras inimigas: surgem na tensão, perseguem, recuam ao comer --- */
        if (nivel.inimigos && ciclo >= TENSAO) {
            const q = ciclo < COMER ? (ciclo - TENSAO) / (COMER - TENSAO) : Math.max(0, 1 - (ciclo - COMER) / 0.1);
            const alfa = Math.min(1, q * 3) * 0.92;
            const bordaX = dir === 1 ? -24 : w + 24;
            for (let k = 0; k < nivel.inimigos; k++) {
                const alvoX = cabecaX - dir * (70 + k * 26);
                const sx = bordaX + q * (alvoX - bordaX);
                const sy = chaoY - 7 + Math.sin(t / 200 - k * 2.2) * 4;
                /* Sprite PixelLab da sombra inimiga; fallback procedural. */
                if (spritePronto(SPRITE_SOMBRA_CUTSCENE)) {
                    g.save();
                    g.globalAlpha = alfa;
                    g.translate(sx, sy);
                    if (dir === -1) g.scale(-1, 1);
                    g.drawImage(SPRITE_SOMBRA_CUTSCENE, -22, -15, 44, 30);
                    g.restore();
                    continue;
                }
                g.fillStyle = `rgba(38, 8, 18, ${alfa})`;
                for (let s = 0; s < 3; s++) {
                    g.beginPath();
                    g.arc(sx + dir * s * 11, sy + Math.sin(t / 200 - s * 0.8 - k) * 3, 6 - s, 0, Math.PI * 2);
                    g.fill();
                }
                g.fillStyle = `rgba(255, 60, 80, ${alfa})`;
                g.beginPath(); g.arc(sx - dir * 2, sy - 2, 1.4, 0, Math.PI * 2); g.fill();
                g.beginPath(); g.arc(sx - dir * 2, sy + 2, 1.4, 0, Math.PI * 2); g.fill();
            }
        }

        /* --- A cobrinha: corpo ondulado, olhos na maçã, língua --- */
        const corpo = g.createLinearGradient(cabecaX - dir * 80 * escala, cabecaY - 8, cabecaX, cabecaY + 6);
        corpo.addColorStop(0, col(cores[2]));
        corpo.addColorStop(1, col(cores[3]));
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath(); g.ellipse(cabecaX - dir * 26, chaoY + 5, 30 * escala, 3, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = corpo;
        g.lineWidth = 10.5 * escala;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        for (let i = 8; i >= 0; i--) {
            const bx = cabecaX - dir * i * 8.5 * escala;
            const by = cabecaY + Math.sin(t / 240 - i * 0.55) * 4.2 * (1 - i * 0.06);
            if (i === 8) g.moveTo(bx, by); else g.lineTo(bx, by);
        }
        g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.22)';
        g.lineWidth = 3;
        g.beginPath();
        for (let i = 8; i >= 0; i--) {
            const bx = cabecaX - dir * i * 8.5 * escala;
            const by = cabecaY + Math.sin(t / 240 - i * 0.55) * 4.2 * (1 - i * 0.06) + 2.5;
            if (i === 8) g.moveTo(bx, by); else g.lineTo(bx, by);
        }
        g.stroke();
        /* Cabeça: sprite PixelLab da cobrinha (espelhado quando vai para
           a esquerda); fallback procedural (cabeça + olhos + língua). */
        if (spritePronto(SPRITE_COBRA_CUTSCENE)) {
            const sw = 46 * escala, sh = sw * (64 / 96);
            g.save();
            g.translate(cabecaX, cabecaY);
            if (dir === -1) g.scale(-1, 1);
            g.drawImage(SPRITE_COBRA_CUTSCENE, -sw / 2 + 4, -sh / 2, sw, sh);
            g.restore();
        } else {
            g.fillStyle = corpo;
            g.beginPath(); g.arc(cabecaX, cabecaY, 7.5 * escala, 0, Math.PI * 2); g.fill();
            g.strokeStyle = 'rgba(235,255,255,.8)';
            g.lineWidth = 1.2;
            g.stroke();
            /* Olhos olhando para a maçã. */
            for (const dy of [-2.8, 2.8]) {
                g.fillStyle = '#fff';
                g.beginPath(); g.arc(cabecaX + dir * 3, cabecaY + dy, 2.2, 0, Math.PI * 2); g.fill();
                g.fillStyle = '#07121d';
                g.beginPath(); g.arc(cabecaX + dir * 4.2, cabecaY + dy, 1.1, 0, Math.PI * 2); g.fill();
            }
            /* Língua: um piscar rápido a cada ~2,2 s. */
            if (!reduzido && (t % 2200) < 240) {
                g.strokeStyle = '#ff7d9c';
                g.lineWidth = 1.2;
                g.beginPath(); g.moveTo(cabecaX + dir * 7, cabecaY); g.lineTo(cabecaX + dir * 13, cabecaY - 2.5); g.stroke();
                g.beginPath(); g.moveTo(cabecaX + dir * 7, cabecaY); g.lineTo(cabecaX + dir * 13, cabecaY + 2.5); g.stroke();
            }
        }

        /* --- Explosão dourada ao comer a maçã --- */
        if (!reduzido && cicloAnterior < COMER && ciclo >= COMER) {
            for (let i = 0; i < 16; i++) {
                const ang = aleat() * Math.PI * 2;
                const vel = 18 + aleat() * 42;
                particulas.push({ x: maca.x, y: maca.y, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 12, vida: 1 });
            }
        }
        if (particulas.length) {
            for (const p of particulas) {
                p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 1.4; p.vida -= 0.035;
                if (p.vida <= 0) continue;
                g.fillStyle = `rgba(255, 215, 90, ${p.vida})`;
                g.beginPath(); g.arc(p.x, p.y, 2.2, 0, Math.PI * 2); g.fill();
            }
            particulas = particulas.filter(p => p.vida > 0);
            const anelComer = Math.min(Math.max((ciclo - COMER) / 0.12, 0), 1);
            if (anelComer < 1) {
                g.strokeStyle = `rgba(255, 215, 90, ${(1 - anelComer) * 0.7})`;
                g.lineWidth = 2;
                g.beginPath(); g.arc(maca.x, maca.y, 10 + anelComer * 26, 0, Math.PI * 2); g.stroke();
            }
        }

        /* --- Chuva e relâmpago (só no tema Tempestade, por cima de tudo) --- */
        if (familia === 'tempestade') {
            g.strokeStyle = 'rgba(180,210,255,.5)';
            g.lineWidth = 1;
            for (const c of chuva) {
                const ry = (c.y + (reduzido ? 0 : t / 16) * c.v) % chaoY;
                g.beginPath(); g.moveTo(c.x, ry); g.lineTo(c.x - 4, ry + 9); g.stroke();
            }
            if (!reduzido && (t % 6000) < 130) {
                g.fillStyle = 'rgba(255,255,255,.10)';
                g.fillRect(0, 0, w, h);
            }
        }
        cicloAnterior = ciclo;
    }

    function frame() {
        if ($('historiaCutscene').classList.contains('hide')) { historiaCutsceneRaf = null; return; }
        desenhar(Date.now());
        historiaCutsceneRaf = requestAnimationFrame(frame);
    }
    window.__cutscene = {
        ciclo: () => ((Date.now() - inicio) / LOOP) % 1,
        sprites: () => ({
            cobra: spritePronto(SPRITE_COBRA_CUTSCENE),
            maca: spritePronto(SPRITE_MACA_CUTSCENE),
            orbe: spritePronto(SPRITE_ORBE_CUTSCENE),
            sombra: spritePronto(SPRITE_SOMBRA_CUTSCENE)
        })
    };
    if (historiaCutsceneRaf) cancelAnimationFrame(historiaCutsceneRaf);
    if (reduzido) { desenhar(inicio + 6500); historiaCutsceneRaf = null; return; }
    historiaCutsceneRaf = requestAnimationFrame(frame);
}

function renderDificuldadeHistoria() {
    const cont = $('historiaCutsceneDificuldade');
    if (!cont) return;
    cont.innerHTML = Object.keys(D).map(d => {
        const ativo = (d === historiaDificuldadeEscolhida) ? 'ativo' : '';
        return `<button class="opcaoLista ${ativo}" data-diffh="${d}">${d}</button>`;
    }).join('');
    cont.querySelectorAll('[data-diffh]').forEach(btn => {
        btn.onclick = () => {
            historiaDificuldadeEscolhida = btn.dataset.diffh;
            renderDificuldadeHistoria();
        };
    });
}

function iniciarNivelHistoria() {
    const nivel = HISTORIA_NIVEIS[historiaNivelAtual - 1];
    if (!nivel) return;
    historiaAtiva = true;
    historiaObjetivo = nivel.objetivo;
    historiaMacasComidas = 0;
    historiaVelocidadeMult = nivel.velocidade || 1;
    historiaMapaInicial = nivel.mapa || MAPA_INICIAL;
    theme = nivel.tema;
    diff = historiaDificuldadeEscolhida || nivel.dificuldade;
    mapMode = nivel.modo;
    apply();
    startRound();
    criarInimigosHistoria(nivel.inimigos || 0);
    mostrarPainelHistoria(nivel);
}

/* ONDA 3 — texto do epílogo num só lugar: a tela de encerramento e a
   "página 31" do Livro da Jornada mostram o mesmo texto. */
function textoEpilogoHistoria() {
    const dragao = ownedSkins.has('DragaoLendario');
    return dragao
        ? 'Trinta terras. Dez brasas. Um ninho reacendido entre as estrelas — e, no centro dele, um Dragão que sempre esteve dentro da cobrinha. A tempestade cósmica levou o ninho, mas devolveu uma lenda: você.'
        : 'Trinta terras atravessadas e o ninho brilhando de novo entre as estrelas. A tempestade cósmica ficou para trás — obrigado por jogar até aqui!';
}
function mostrarEpilogoHistoria() {
    concederDragaoHistoria();
    const dragao = ownedSkins.has('DragaoLendario');
    const elDragao = $('historiaEpilogoDragao');
    if (elDragao) elDragao.classList.toggle('hide', !dragao);
    const elTexto = $('historiaEpilogoTexto');
    if (elTexto) elTexto.textContent = textoEpilogoHistoria();
    showScreen('historiaEpilogo');
}

/* =========================================================
   ONDA 3 — LIVRO DA JORNADA
   Capítulos concluídos podem ser relidos (anterior/próximo),
   e o epílogo vira a "página 31", aberta para sempre depois de
   zerar — sem precisar vencer a fase 30 de novo. A leitura é
   separada do botão de jogar: o livro nunca abre uma fase.
   Nomes de fases não concluídas continuam "???" (sem spoiler).
   O progresso de leitura (só a última página lida) fica numa
   chave SEPARADA (snakeHistoriaLivro) e nunca toca no save de
   progresso (snakeHistoriaProgresso): a leitura não sobrescreve
   saves, e o formato tem schemaVersion para migrar no futuro.
   ========================================================= */
const HISTORIA_LIVRO_CHAVE = 'snakeHistoriaLivro';
const HISTORIA_LIVRO_TOTAL_PAGINAS = 31; /* 30 capítulos + epílogo */
let historiaLivroPagina = 1;
function lerLivroHistoria() {
    try {
        const salvo = JSON.parse(localStorage.getItem(HISTORIA_LIVRO_CHAVE) || 'null');
        if (salvo && salvo.schemaVersion === 1 && Number.isInteger(salvo.ultimaPagina)) {
            return { schemaVersion: 1, ultimaPagina: Math.min(HISTORIA_LIVRO_TOTAL_PAGINAS, Math.max(1, salvo.ultimaPagina)) };
        }
        /* Formato antigo ou corrompido: migração = recomeça do capítulo 1,
           sem tocar em nenhum outro save. */
        return { schemaVersion: 1, ultimaPagina: 1 };
    } catch { return { schemaVersion: 1, ultimaPagina: 1 }; }
}
function salvarLivroHistoria(estado) {
    try { localStorage.setItem(HISTORIA_LIVRO_CHAVE, JSON.stringify({ schemaVersion: 1, ultimaPagina: estado.ultimaPagina })); } catch { /* leitura é opcional: sem save, sem livro salvo */ }
}
function historiaLivroPaginas() {
    const paginas = HISTORIA_NIVEIS.map(nivel => {
        const legivel = historiaProgresso.completos.includes(nivel.id);
        return { n: nivel.id, id: nivel.id, epilogo: false, legivel, titulo: legivel ? nivel.nome : '???', jornada: nivel.id <= 20 ? 'JORNADA I · O CAMINHO DE VOLTA' : 'JORNADA II · A LUZ QUE FALTAVA', tema: nivel.tema, texto: legivel ? nivel.historia : '' };
    });
    paginas.push({ n: 31, id: 31, epilogo: true, legivel: historiaZerada(), titulo: 'O Ninho Reacendeu', jornada: 'EPÍLOGO', tema: null, texto: '' });
    return paginas;
}
function renderLivroHistoria() {
    const paginas = historiaLivroPaginas();
    const pagina = paginas[historiaLivroPagina - 1];
    const elCap = $('historiaLivroCapitulo'), elTit = $('historiaLivroTitulo'), elTxt = $('historiaLivroTexto'), elPag = $('historiaLivroPagina');
    if (elCap) elCap.textContent = pagina.epilogo ? 'EPÍLOGO' : `${pagina.jornada} · CAPÍTULO ${pagina.n}`;
    if (elTit) elTit.textContent = pagina.epilogo ? `Epílogo — ${pagina.titulo}` : `Capítulo ${pagina.n} — ${pagina.titulo}`;
    if (elTxt) elTxt.textContent = pagina.legivel
        ? (pagina.epilogo ? textoEpilogoHistoria() : pagina.texto)
        : (pagina.epilogo
            ? 'O final ainda não foi vivido. Conclua as 30 fases para ler o epílogo aqui — sem precisar vencer a fase 30 de novo depois de zerar.'
            : `Este capítulo ainda não foi vivido. Conclua a fase ${pagina.n} para lê-lo aqui.`);
    if (elPag) elPag.textContent = `Página ${pagina.n} de ${HISTORIA_LIVRO_TOTAL_PAGINAS}`;
    const btnAnt = $('historiaLivroAnterior'), btnProx = $('historiaLivroProximo');
    if (btnAnt) btnAnt.disabled = historiaLivroPagina <= 1;
    if (btnProx) btnProx.disabled = historiaLivroPagina >= HISTORIA_LIVRO_TOTAL_PAGINAS;
    const indice = $('historiaLivroIndice');
    if (indice) {
        indice.innerHTML = paginas.map(p => {
            const rotulo = p.epilogo ? '31 · Epílogo' : `${p.n} · ${p.legivel ? p.titulo : '???'}`;
            return `<button type="button" class="livroIndiceBtn${p.n === historiaLivroPagina ? ' atual' : ''}" data-livro-pagina="${p.n}" ${p.legivel ? '' : 'disabled'}>${rotulo}</button>`;
        }).join('');
        indice.querySelectorAll('[data-livro-pagina]').forEach(btn => {
            btn.onclick = () => irParaPaginaLivro(parseInt(btn.dataset.livroPagina, 10));
        });
    }
}
function irParaPaginaLivro(n) {
    historiaLivroPagina = Math.min(HISTORIA_LIVRO_TOTAL_PAGINAS, Math.max(1, n));
    salvarLivroHistoria({ ultimaPagina: historiaLivroPagina });
    renderLivroHistoria();
}
function abrirLivroHistoria(pagina) {
    const salvo = lerLivroHistoria();
    historiaLivroPagina = Number.isInteger(pagina)
        ? Math.min(HISTORIA_LIVRO_TOTAL_PAGINAS, Math.max(1, pagina))
        : salvo.ultimaPagina;
    renderLivroHistoria();
    showScreen('historiaLivro');
}

function abrirSelecaoHistoria() {
    renderHistoriaNiveis();
    showScreen('historiaNiveis');
}

function sairHistoriaParaHome() {
    historiaAtiva = false;
    historiaInimigos = [];
    theme = localStorage.snakeTheme || 'Grama';
    if (!T[theme]) theme = 'Grama';
    diff = localStorage.snakeDiff || 'Normal';
    mapMode = localStorage.snakeMapMode || 'Classico';
    if (!MAPMODES_2D.includes(mapMode)) mapMode = 'Classico';
    apply();
    renderTemas();
    renderDificuldades();
    renderModos();
    home();
}

ligarBotaoHistoriaInicial();
function ligarBotaoHistoriaInicial() {
    const btnAbrir = document.getElementById('openHistoria');
    if (btnAbrir) btnAbrir.onclick = abrirSelecaoHistoria;
    const btnVoltarHome = document.getElementById('historiaVoltarHome');
    if (btnVoltarHome) btnVoltarHome.onclick = sairHistoriaParaHome;
    const btnResetar = document.getElementById('historiaResetar');
    if (btnResetar) btnResetar.onclick = resetarHistoria;
    const btnVoltarFases = document.getElementById('historiaCutsceneVoltar');
    if (btnVoltarFases) btnVoltarFases.onclick = () => { renderHistoriaNiveis(); showScreen('historiaNiveis'); };
    const btnComecarFase = document.getElementById('historiaCutsceneComecar');
    if (btnComecarFase) btnComecarFase.onclick = iniciarNivelHistoria;
    const btnVoltarEpilogo = document.getElementById('historiaEpilogoVoltar');
    if (btnVoltarEpilogo) btnVoltarEpilogo.onclick = () => { renderHistoriaNiveis(); showScreen('historiaNiveis'); };
    const btnUsarDragao = document.getElementById('historiaEpilogoDragaoUsar');
    if (btnUsarDragao) btnUsarDragao.onclick = () => {
        if (!ownedSkins.has('DragaoLendario')) return;
        skin = 'DragaoLendario'; localStorage.snakeSkin = skin; apply(); renderSkins(); salvarProgresso();
        showScreen('menuSkins');
    };
    /* ONDA 3 — Livro da Jornada e Trilha. */
    const btnLivroAbrir = document.getElementById('historiaLivroAbrir');
    if (btnLivroAbrir) btnLivroAbrir.onclick = () => abrirLivroHistoria();
    const btnEpilogoLivro = document.getElementById('historiaEpilogoLivro');
    if (btnEpilogoLivro) btnEpilogoLivro.onclick = () => abrirLivroHistoria(31);
    const btnLivroVoltar = document.getElementById('historiaLivroVoltar');
    if (btnLivroVoltar) btnLivroVoltar.onclick = () => { renderHistoriaNiveis(); showScreen('historiaNiveis'); };
    const btnLivroAnt = document.getElementById('historiaLivroAnterior');
    if (btnLivroAnt) btnLivroAnt.onclick = () => irParaPaginaLivro(historiaLivroPagina - 1);
    const btnLivroProx = document.getElementById('historiaLivroProximo');
    if (btnLivroProx) btnLivroProx.onclick = () => irParaPaginaLivro(historiaLivroPagina + 1);
    const btnVistaLista = document.getElementById('historiaVistaLista');
    if (btnVistaLista) btnVistaLista.onclick = () => alternarVistaHistoria('lista');
    const btnVistaTrilha = document.getElementById('historiaVistaTrilha');
    if (btnVistaTrilha) btnVistaTrilha.onclick = () => alternarVistaHistoria('trilha');
}

/* =========================================================
   MODO DESENVOLVEDOR — REMOVIDO

   O clique em "Feito por Diego" agora abre o perfil do GitHub
   (https://github.com/pesquisasreais08). Não há mais painel dev,
   modal de senha nem hash de senha no código.

   Stub inerte, mantido de propósito: devAtivo()/devVal() são
   chamados em vários pontos da lógica principal (ranking,
   moedas/XP, mapa, velocidade, História). Com devAtivo() sempre
   false e devVal() sempre null, o jogo segue sempre o caminho
   oficial, sem quebrar nada.
========================================================= */
const devConfig = { ativo: false, valores: {}, semEncolher: false, desbloquearFases: false };
function devAtivo() { return false; }
function devVal(id) { return null; }

$('play').onclick = () => {
    /* INICIAR PARTIDA é o jogo 2D principal: se o modo em memória for a
       Arena Snake (o jogador acabou de jogar nela), volta para o modo 2D
       salvo — ou Clássico, se o salvo também for a Arena. A Arena Snake
       NUNCA começa por aqui: só pelo botão da própria aba. */
    if (mapMode === 'Slither') {
        mapMode = localStorage.snakeMapMode || 'Classico';
        if (!MAPMODES_2D.includes(mapMode)) mapMode = 'Classico';
        localStorage.snakeMapMode = mapMode;
        atualizarStatusJogador();
    }
    begin();
};
$('rank').onclick = showRank;
$('back').onclick = home;
$('menu').onclick = () => { if (run) togglePause(); else home(); };
$('pause').onclick = togglePause;
$('cont').onclick = () => {
    if (!run) {
        $('overlay').classList.add('hide');
        if (overlayModoHistoria) {
            const infoOH = overlayModoHistoria;
            overlayModoHistoria = null;
            resetOverlayParaPausa();
            if (infoOH.sucesso) {
                const proximoId = infoOH.nivelId + 1;
                if (proximoId <= HISTORIA_NIVEIS.length) abrirCutsceneHistoria(proximoId);
                else { historiaAtiva = false; mostrarEpilogoHistoria(); }
            } else {
                abrirCutsceneHistoria(infoOH.nivelId);
            }
        } else {
            resetOverlayParaPausa();
            startRound();
        }
    } else {
        togglePause();
    }
};
$('reset').onclick = () => {
    if (presaAtivo) {
        presaReset();
        paused = false;
        $('overlay').classList.add('hide');
        presaUltimoTick = performance.now();
        return;
    }
    /* NEXUS ARENA SNAKE: o reset do overlay de pausa reinicia o munda Arena Snake. */
    if (slitherAtivo) {
        slitherReset();
        paused = false;
        $('overlay').classList.add('hide');
        return;
    }
    if (run) abandonarSequencia();
    reset();
    paused = false;
    $('overlay').classList.add('hide');
    lastMove = performance.now();
    if (historiaAtiva) {
        const nivelAtual = HISTORIA_NIVEIS[historiaNivelAtual - 1];
        criarInimigosHistoria(nivelAtual ? (nivelAtual.inimigos || 0) : 0);
    }
};
$('tomenu').onclick = () => {
    overlayModoHistoria = null;
    if (historiaAtiva) {
        historiaAtiva = false;
        const appEl = document.querySelector('.app');
        if (appEl) appEl.classList.remove('semHeader');
        $('overlay').classList.add('hide');
        resetOverlayParaPausa();
        renderHistoriaNiveis();
        showScreen('historiaNiveis');
    } else {
        home();
    }
};
document.querySelectorAll('.voltarMenu').forEach(btn => { btn.onclick = home; });

const elAbrirNotas = $('abrirNotas');
if (elAbrirNotas) elAbrirNotas.onclick = () => { notasOrigem = 'home'; showScreen('notasAtualizacao'); };
const elFecharNotas = $('fecharNotas');
if (elFecharNotas) elFecharNotas.onclick = () => showScreen(notasOrigem === 'geral' ? 'areaGeralPage' : 'home');
const elAlternarPrevia = $('alternarPrevia');
if (elAlternarPrevia) elAlternarPrevia.onclick = () => {
    const ligada = document.body.classList.toggle('previaLigada');
    $('alternarPrevia').textContent = ligada ? '🙈 Esconder prévia' : '👁 Mostrar prévia';
    if (!ligada) previaGrandeSkin = null;
};

function ligarBotao(id, acao) { const el = document.getElementById(id); if (el) el.onclick = acao; }
ligarBotao('openLogin', () => $('modalLogin').classList.remove('hide'));
ligarBotao('openProfile', () => showScreen('playerProfile'));
ligarBotao('profileConta', () => showScreen('contaPage'));
ligarBotao('openSettings', () => showScreen('settingsPage'));
ligarBotao('openMissions', () => showScreen('missionPage'));
ligarBotao('openAchievements', () => showScreen('achievementsPage'));
ligarBotao('openAreaGeral', () => showScreen('areaGeralPage'));
ligarBotao('areaJogo', () => showScreen('home'));
slitherLigarPagina(); /* v4: botões da aba própria da Arena Snake */
ligarBotao('openConta', () => showScreen('contaPage'));
ligarBotao('abrirNotasGeral', () => { notasOrigem = 'geral'; showScreen('notasAtualizacao'); });
ligarBotao('comunidadeVoltar', voltarDaComunidade);
ligarBotao('openCommunity', () => showScreen('communityPage'));
ligarComunidade(); /* Etapa 5: liga o botão de envio (uma única vez). */
ligarBotao('profileAchievements', () => showScreen('achievementsPage'));
ligarBotao('goThemes', () => showScreen('themesPage'));
ligarBotao('goDifficulty', () => showScreen('difficultyPage'));
ligarBotao('goModes', () => showScreen('modesPage'));
ligarBotao('settingsGoThemes', () => showScreen('themesPage'));
ligarBotao('settingsGoDifficulty', () => showScreen('difficultyPage'));
ligarBotao('settingsGoModes', () => showScreen('modesPage'));
ligarBotao('settingsToggleEfeitos', () => {
    nexusEfeitosAtivos = !nexusEfeitosAtivos;
    localStorage.nexus_efeitos = nexusEfeitosAtivos ? 'on' : 'off';
    atualizarStatusJogador();
});
ligarBotao('settingsToggleSom', () => { nexusSomAlternarMudo(); atualizarStatusJogador(); }); /* ITEM 1 — som: mudo nas Configurações */
ligarBotao('settingsVolumeEfeitos', () => { nexusSomCiclarNivel(); atualizarStatusJogador(); }); /* ONDA 5 — ITEM 3 · degrau de volume dos efeitos */
ligarBotao('settingsVolumeMusica', () => { nexusMusicaCiclarNivel(); atualizarStatusJogador(); }); /* ONDA 5 — ITEM 3 · degrau de volume da música (desacoplado) */
ligarBotao('nexusBtnSom', () => { nexusSomAlternarMudo(); }); /* ITEM 1 — som: mudo discreto no HUD */
ligarBotao('pomarPlantarBtn', () => { pomarPlantar(); }); /* ONDA 4 — Pomar: botão PLANTAR no HUD (celular e PC) */
ligarBotao('profileSkins', () => showScreen('menuSkins'));
ligarBotao('profileRank', showRank);
document.querySelectorAll('[data-home]').forEach(btn => btn.addEventListener('click', home));
document.querySelectorAll('[data-area-geral]').forEach(btn => btn.addEventListener('click', () => showScreen('areaGeralPage')));
document.querySelectorAll('[data-settings]').forEach(btn => btn.addEventListener('click', () => showScreen('settingsPage')));
ligarBotao('themeConfirm', confirmarTema); ligarBotao('difficultyConfirm', confirmarDificuldade); ligarBotao('modeConfirm', confirmarModo);
ligarBotao('themeCancel', () => showScreen('settingsPage'));
ligarBotao('difficultyCancel', () => showScreen('settingsPage'));
ligarBotao('modeCancel', () => showScreen('settingsPage'));
ligarBotao('fecharLogin', () => { $('modalLogin').classList.add('hide'); const msg = $('loginMensagem'); if (msg) msg.classList.add('hide'); });
ligarBotao('btnGoogle', () => entrarComProvider('google'));
/* DAR FEEDBACK (resultado da História): o painel "AVALIAÇÃO E AJUDA"
   começa escondido e só aparece quando o jogador clica — clicando de
   novo, esconde. O botão "VER REVISÃO" saiu daqui: o painel de
   avaliação é o feedback, direto e sem tela extra. */
ligarBotao('btnRevisaoOverlay', () => {
    const painel = $('overlayAvaliacao');
    const botao = $('btnRevisaoOverlay');
    if (!painel || !botao) return;
    const abrir = painel.classList.contains('hide');
    painel.classList.toggle('hide', !abrir);
    botao.classList.toggle('is-aberto', abrir);
});
ligarBotao('revisaoVoltar', voltarDaRevisao);
ligarBotao('revisaoBtnAcertos', () => { if (revisaoAtual) { revisaoAtual.modo = 'acertos'; renderRevisaoResultado(); } });
ligarBotao('revisaoBtnCorrecao', () => { if (revisaoAtual) { revisaoAtual.modo = 'correcao'; renderRevisaoResultado(); } });
ligarBotao('btnFacebook', () => entrarComProvider('facebook'));
ligarBotao('btnEmail', entrarComEmail);
ligarBotao('btnLogout', sair);
ligarBotao('btnConfirmarNick', confirmarNick);
ligarBotao('pularNick', esconderEscolhaNick);
const inputNickEscolha = document.getElementById('nickEscolha');
if (inputNickEscolha) inputNickEscolha.addEventListener('keydown', e => { if (e.key === 'Enter') confirmarNick(); });

$('name').oninput = e => { localStorage.snakeName = e.target.value; nickAlterado(); atualizarUIAuth(); };

let draftTheme = theme, draftDiff = diff, draftMode = mapMode;
const MODE_DESCRIPTIONS = {
    Classico: 'Arena tradicional: colete maçãs e evite as paredes e o próprio corpo.',
    SemParede: 'Atravesse as bordas e reapareça do lado oposto; o corpo continua sendo perigo.',
    Infinito: 'A arena não encolhe. Sobreviva, colete maçãs e acumule pontos.',
    Velocidade: 'Cada maçã aumenta o ritmo. Reaja rápido conforme a arena acelera.',
    Tempo: 'Faça o máximo de pontos antes que o cronômetro termine.',
    Obstaculos: 'Desvie dos blocos distribuídos pelo mapa além das paredes e do corpo.',
    Caos: 'Eventos temporários mudam as condições durante a rodada.',
    Espelho: 'Os comandos são invertidos; planeje cada curva com cuidado.',
    Gigante: 'A cobra ocupa o dobro da largura. Espaço e curvas exigem mais atenção.',
    Mitose: 'A maçã dourada divide a cobra em duas: um comando, duas bocas. Funda no portal ou com outra dourada.',
    Slither: 'Movimento contínuo estilo arena: siga o mouse ou o dedo, coma pelotas de vários tamanhos, use o turbo e desvie dos corpos. Arena gigante, offline, contra 8 bots — com aba própria, skins e temas.',
    Presa: 'Você é a maçã: fuja de 3 cobras caçadoras, pegue energia para ganhar impulso e sobreviva 60 segundos.',
    Pomar: 'Cultive em vez de só colher: plante uma semente (tecla E ou botão PLANTAR) — custa 2 segmentos da cauda. Em 20 s nasce uma árvore com 3 maçãs, que fica até o fim da partida. A árvore não bloqueia a cobra.',
    Metamorfose: 'A cada 15 maçãs a cobra muda de estágio: Filhote (rápida) → Adulta → Ancestral (lenta, cresce +1 segmento extra por maçã). Cada metamorfose troca a pele e custa 3 segmentos — o aviso chega 3 maçãs antes.',
    RelogioVivo: 'A arena segue a hora real do seu relógio: de manhã clara, à tarde quente, à noite escura — e à noite as maçãs valem o dobro. Às 03:33 nasce uma maçã lendária; a cada 33 maçãs comidas também nasce uma, com o mesmo bônus.'
};
function atualizarPreviaTema() {
    const t = draftTheme, cores = T[t];
    const preview = $('themePreview');
    if (!preview || !cores) return;
    preview.innerHTML = `<div class="nexus-theme-board" style="--preview-bg:${col(cores[0])};--preview-cell:${col(cores[1])};--preview-accent:${col(cores[3])}"><i></i><i></i><i></i><b></b></div><div><small>PRÉVIA DO AMBIENTE</small><strong>${THEME_LABEL[t] || t}</strong><span>Corpo, arena e destaque adaptados ao tema selecionado.</span></div>`;
}
function renderTemas() {
    const el = $('listaTemas'); if (!el) return;
    el.innerHTML = Object.keys(T).map(t => {
        const c = T[t], ativo = t === draftTheme;
        return `<button class="nexus-theme-card ${ativo ? 'selected' : ''}" data-tema="${t}" aria-pressed="${ativo}"><span class="nexus-theme-swatches" style="--s1:${col(c[0])};--s2:${col(c[1])};--s3:${col(c[2])};--s4:${col(c[3])}"><i></i><i></i><i></i><i></i></span><b>${THEME_LABEL[t] || t}</b><small>${ativo ? 'PRÉVIA SELECIONADA' : 'VISUALIZAR'}</small></button>`;
    }).join('');
    el.querySelectorAll('[data-tema]').forEach(btn => btn.addEventListener('click', () => { draftTheme = btn.dataset.tema; renderTemas(); atualizarPreviaTema(); }));
    atualizarPreviaTema();
}
function renderDificuldades() {
    const el = $('listaDificuldades'); if (!el) return;
    const copy = { Normal: 'Ritmo equilibrado para aprender o mapa e construir pontuação.', Insano: 'Ritmo acelerado e maior pontuação por maçã. Requer reflexos mais rápidos.' };
    el.innerHTML = Object.keys(D).map(d => `<button class="nexus-difficulty-card ${d === draftDiff ? 'selected' : ''}" data-diff="${d}" aria-pressed="${d === draftDiff}"><span>${d === 'Normal' ? '01' : '02'}</span><b>${d}</b><p>${copy[d]}</p><small>BASE ${D[d][0]} · ${D[d][1]} PONTO${D[d][1] === 1 ? '' : 'S'} POR MAÇÃ</small></button>`).join('');
    el.querySelectorAll('[data-diff]').forEach(btn => btn.addEventListener('click', () => { draftDiff = btn.dataset.diff; renderDificuldades(); }));
}
function renderModos() {
    const el = $('listaModos'); if (!el) return;
    /* A lista de Mapa só tem os modos 2D: a Arena Snake tem aba própria. */
    if (!MAPMODES_2D.includes(draftMode)) draftMode = 'Classico';
    el.innerHTML = MAPMODES_2D.map((m, i) => { const ass = assinaturaModo(m); return `<button class="nexus-mode-card ${m === draftMode ? 'selected' : ''}" data-modo="${m}" aria-pressed="${m === draftMode}" style="--cor-assinatura:${ass.cor}"><span class="nexus-mode-index">0${i + 1}</span><span class="nexus-mode-mini" data-mode-preview="${m}" aria-hidden="true"><i></i><i></i><i></i><b></b></span><b><span class="nexus-mode-assinatura" aria-hidden="true">${ass.icone}</span> ${MAPMODE_LABEL[m]}</b><p>${MODE_DESCRIPTIONS[m]}</p><small>${m === 'SemParede' ? 'BORDA CONECTADA' : m === 'Tempo' ? `${LIMITE_TEMPO_MODO} SEGUNDOS` : m === 'Gigante' ? 'COBRA 2×' : m === 'Mitose' ? 'DUAS COBRAS · RANKING PRÓPRIO' : m === 'Presa' ? 'FUJA · SOBREVIVA 60 S' : m === 'Pomar' ? 'PLANTAR CUSTA 2 SEGMENTOS · RANKING PRÓPRIO' : m === 'Metamorfose' ? '3 ESTÁGIOS · TROCA DE PELE −3' : m === 'RelogioVivo' ? 'HORA REAL · LENDÁRIA ÀS 03:33' : 'REGRAS DO MODO'}</small></button>`; }).join('');
    el.querySelectorAll('[data-modo]').forEach(btn => btn.addEventListener('click', () => { draftMode = btn.dataset.modo; renderModos(); }));
}
function confirmarTema() { theme = draftTheme; localStorage.snakeTheme = theme; apply(); atualizarStatusJogador(); renderTemas(); salvarProgresso(); registrarTemaUsado(theme); showScreen('home'); }
function confirmarDificuldade() { diff = draftDiff; localStorage.snakeDiff = diff; atualizarStatusJogador(); renderDificuldades(); salvarProgresso(); showScreen('home'); }
function confirmarModo() { mapMode = draftMode; localStorage.snakeMapMode = mapMode; atualizarStatusJogador(); renderModos(); salvarProgresso(); showScreen('home'); }

let previaAnimRaf = null;
let previaGrandeSkin = null;
let simPrev = null;
function simPrevReset() {
    const cols = 10, rows = 15;
    const cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
    simPrev = { cols, rows, snake: [[cx, cy], [cx - 1, cy], [cx - 2, cy]], dir: [1, 0], maca: [Math.min(cols - 1, cx + 3), Math.max(0, cy - 4)], ultimo: 0 };
}
function simPrevPasso() {
    const s = simPrev;
    const hx = s.snake[0][0], hy = s.snake[0][1];
    const dx = s.maca[0] - hx, dy = s.maca[1] - hy;
    const prefs = [];
    if (Math.abs(dx) >= Math.abs(dy)) { if (dx) prefs.push([Math.sign(dx), 0]); if (dy) prefs.push([0, Math.sign(dy)]); }
    else { if (dy) prefs.push([0, Math.sign(dy)]); if (dx) prefs.push([Math.sign(dx), 0]); }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { if (!prefs.some(p => p[0] === d[0] && p[1] === d[1])) prefs.push(d); });
    const oposta = [-s.dir[0], -s.dir[1]];
    let achou = false;
    for (const d of prefs) {
        if (d[0] === oposta[0] && d[1] === oposta[1]) continue;
        const nx = hx + d[0], ny = hy + d[1];
        if (nx < 0 || ny < 0 || nx >= s.cols || ny >= s.rows) continue;
        if (s.snake.some((c, idx) => idx < s.snake.length - 1 && c[0] === nx && c[1] === ny)) continue;
        s.dir = d;
        achou = true;
        break;
    }
    const nx = hx + s.dir[0], ny = hy + s.dir[1];
    if (!achou || nx < 0 || ny < 0 || nx >= s.cols || ny >= s.rows || s.snake.some(c => c[0] === nx && c[1] === ny)) { simPrevReset(); return; }
    s.snake.unshift([nx, ny]);
    if (nx === s.maca[0] && ny === s.maca[1]) {
        let t = 0;
        do {
            s.maca = [Math.floor(Math.random() * s.cols), Math.floor(Math.random() * s.rows)];
            t++;
        } while (t < 300 && s.snake.some(c => c[0] === s.maca[0] && c[1] === s.maca[1]));
        if (s.snake.length > 12) s.snake.pop();
    } else {
        s.snake.pop();
    }
}
/* DRAGÃO ORIENTAL — prévia da loja (28/12/2026, correção): a prévia
   desenhava a cobrinha elo a elo com desenharSegmento, e o ramo
   DragaoLendario de lá desenha UM CÍRCULO por elo (raio 0,55 célula,
   centros a 1 célula — a cintura entre elos afina para ~45% do
   diâmetro e cada elo ainda ganha arco dourado no topo + 2 fileiras
   de escamas). No tamanho real da prévia (cellP 40 px, canvas
   400×600) isso lia como um monte de discos marrons com arco
   dourado — "moedas/biscoitos", não um dragão — e a cabeça ganhava
   dois quadradinhos brancos de olho por cima. A correção desenha na
   prévia O MESMO dragão do jogo (desenharCorpoDragaoOriental +
   desenharCaudaDragao + desenharCabecaDragao, com o contexto da
   prévia): um tubo contínuo, sem forma por segmento, com cabeça de
   dragão de verdade (chifres, olhos âmbar, bigodes). Os olhos
   brancos quadrados das prévias passam a ser pulados para o dragão.
   Custo igual ao do jogo (5 traços + arcos, sem gradiente por
   quadro, sem brilho difuso); tSkin 0 = estático (mini), agora =
   animado (prévia grande e mini animada). */
function desenharDragaoOrientalPrevia(g, centrosPx, cell, tSkin, dirV) {
    if (!centrosPx || centrosPx.length < 2 || !cell) return;
    const seg = centrosPx.map(([x, y]) => ({ x: x / cell - 0.5, y: y / cell - 0.5 }));
    const prev = seg.map(p => ({ ...p }));
    const area = { x: 0, y: 0 };
    desenharCorpoDragaoOriental(seg, prev, area, cell, 1, tSkin, false, g, cell);
    desenharCaudaDragao(seg, prev, area, cell, 1, g, cell, dirV);
    const hc = centrosPx[0];
    desenharCabecaDragao(hc[0] - cell / 2, hc[1] - cell / 2, cell, tSkin, g, dirV);
    nexusDragaoCorpoAtivo = false;
}
function desenharMiniEstatica(cnv) {
    const g = cnv.getContext('2d');
    const w = cnv.width, h = cnv.height;
    g.clearRect(0, 0, w, h);
    const skinOrig = skin, corOrig = color;
    skin = cnv.dataset.skin;
    const n = 5;
    const cell = h * 0.30;
    let hx = 0, hy = 0;
    const centrosPx = [];
    for (let i = n - 1; i >= 0; i--) {
        const t = i * 0.75;
        const x = w * 0.16 + i * (w * 0.68 / (n - 1));
        const y = h / 2 + Math.sin(t) * h * 0.14;
        centrosPx[n - 1 - i] = [x, y];
        if (skin !== 'DragaoLendario') desenharSegmento(x - cell / 2, y - cell / 2, cell, i, n, g);
        if (i === 0) { hx = x - cell / 2; hy = y - cell / 2; }
    }
    if (skin === 'DragaoLendario') desenharDragaoOrientalPrevia(g, centrosPx.slice().reverse(), cell, 0, 'LEFT');
    const olho = Math.max(1.5, cell * 0.13);
    if (skin !== 'DragaoLendario') {
    g.fillStyle = '#fff';
    g.fillRect(hx + cell * 0.25, hy + cell * 0.25, olho, olho);
    g.fillRect(hx + cell * 0.65, hy + cell * 0.25, olho, olho);
    }
    skin = skinOrig;
    color = corOrig;
}
let ultimoFramePrevias = 0;
function animarPreviasSkins() {
    const aberta = !$('menuSkins').classList.contains('hide');
    document.body.classList.toggle('mostrandoSkins', aberta && (window.innerWidth >= 900 || document.body.classList.contains('previaLigada')));
    if (!aberta) { previaAnimRaf = null; return; }
    const agora = Date.now();
    if (agora - ultimoFramePrevias < 80) { previaAnimRaf = requestAnimationFrame(animarPreviasSkins); return; }
    ultimoFramePrevias = agora;

    if (!ehMobile) document.querySelectorAll('#listaSkins .previaCanvas').forEach(cnv => {
        const g = cnv.getContext('2d');
        const w = cnv.width, h = cnv.height;
        g.clearRect(0, 0, w, h);
        const skinOrig = skin, corOrig = color;
        skin = cnv.dataset.skin;
        const n = 5;
        const cell = h * 0.30;
        let hx = 0, hy = 0;
        const centrosPx = [];
        for (let i = n - 1; i >= 0; i--) {
            const t = agora / 320 + i * 0.75;
            const x = w * 0.16 + i * (w * 0.68 / (n - 1));
            const y = h / 2 + Math.sin(t) * h * 0.14;
            centrosPx[n - 1 - i] = [x, y];
            if (skin !== 'DragaoLendario') desenharSegmento(x - cell / 2, y - cell / 2, cell, i, n, g);
            if (i === 0) { hx = x - cell / 2; hy = y - cell / 2; }
        }
        if (skin === 'DragaoLendario') desenharDragaoOrientalPrevia(g, centrosPx.slice().reverse(), cell, nexusEfeitosLigados() ? agora : 0, 'LEFT');
        const olho = Math.max(1.5, cell * 0.13);
        if (skin !== 'DragaoLendario') {
        g.fillStyle = '#fff';
        g.fillRect(hx + cell * 0.25, hy + cell * 0.25, olho, olho);
        g.fillRect(hx + cell * 0.65, hy + cell * 0.25, olho, olho);
        }
        /* DRAGÃO ORIENTAL — explosão curta de brasas na prévia ao
           selecionar o dragão na loja (1,2 s, só com EFEITOS ligado). */
        if (cnv.dataset.skin === 'DragaoLendario' && agora < nexusSelecaoDragaoAte) {
            const pSel = 1 - (nexusSelecaoDragaoAte - agora) / 1200;
            g.save(); g.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 8; k++) {
                const ang = k * Math.PI / 4 + pSel * 0.6;
                const dist = w * 0.1 + pSel * w * 0.42;
                g.globalAlpha = (1 - pSel) * 0.9;
                g.fillStyle = k % 2 ? '#ff9a2a' : '#ffd75a';
                g.beginPath(); g.arc(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, Math.max(1.5, 3.5 * (1 - pSel * 0.5)), 0, Math.PI * 2); g.fill();
            }
            g.restore();
        }
        skin = skinOrig;
        color = corOrig;
    });

    const pgCnv = $('previaGrandeCanvas');
    if (pgCnv) {
        if (!simPrev) simPrevReset();
        let passos = 0;
        while (agora - simPrev.ultimo >= 140 && passos < 5) { simPrev.ultimo += 140; simPrevPasso(); passos++; }
        if (agora - simPrev.ultimo >= 700) simPrev.ultimo = agora;
        const nomePg = previaGrandeSkin || skin;
        const gP = pgCnv.getContext('2d');
        const w = pgCnv.width, h = pgCnv.height;
        const tP = T[theme];
        const cellP = w / simPrev.cols;
        gP.fillStyle = col(tP[0]);
        gP.fillRect(0, 0, w, h);
        for (let y = 0; y < simPrev.rows; y++) {
            for (let x = 0; x < simPrev.cols; x++) {
                if ((x + y) % 2 === 0) continue;
                gP.fillStyle = col(tP[1]);
                gP.fillRect(x * cellP, y * cellP, cellP + 1, cellP + 1);
            }
        }
        gP.strokeStyle = col(tP[3]);
        gP.lineWidth = 3;
        gP.strokeRect(1.5, 1.5, w - 3, h - 3);
        desenharMaca(gP, simPrev.maca[0] * cellP, simPrev.maca[1] * cellP, cellP, agora);
        const skinOrig2 = skin, corOrig2 = color;
        skin = nomePg;
        const nG = simPrev.snake.length;
        if (nomePg === 'DragaoLendario') {
            /* CORREÇÃO 28/12 — a prévia grande desenhava o dragão elo a
               elo (círculos de raio 0,55 célula): no tamanho real lia
               como discos separados com arco dourado, e a cabeça ganhava
               dois quadradinhos brancos. Aqui vai o mesmo dragão do
               jogo: tubo contínuo + cauda + cabeça de dragão. */
            const dirPrev = simPrev.dir[0] === 1 ? 'RIGHT' : simPrev.dir[0] === -1 ? 'LEFT' : simPrev.dir[1] === 1 ? 'DOWN' : 'UP';
            desenharDragaoOrientalPrevia(gP, simPrev.snake.map(c => [(c[0] + 0.5) * cellP, (c[1] + 0.5) * cellP]), cellP, nexusEfeitosLigados() ? agora : 0, dirPrev);
        } else {
        for (let i = nG - 1; i >= 0; i--) { const c = simPrev.snake[i]; desenharSegmento(c[0] * cellP, c[1] * cellP, cellP, i, nG, gP); }
        const hc = simPrev.snake[0];
        const olhoG = Math.max(2, cellP * 0.13);
        gP.fillStyle = '#fff';
        gP.fillRect(hc[0] * cellP + cellP * 0.25, hc[1] * cellP + cellP * 0.25, olhoG, olhoG);
        gP.fillRect(hc[0] * cellP + cellP * 0.65, hc[1] * cellP + cellP * 0.25, olhoG, olhoG);
        }
        skin = skinOrig2;
        color = corOrig2;
        const infoPg = SKIN_INFO[nomePg] || { nome: nomePg };
        let situacao;
        if (nomePg === skin) situacao = '✔ SELECIONADA';
        else if (skinDesbloqueada(nomePg)) situacao = 'Toque em Selecionar';
        else situacao = `🔒 Nível ${infoPg.nivel} · ou 🪙 ${infoPg.custo}`;
        const elNomePg = $('previaGrandeNome');
        const elStatusPg = $('previaGrandeStatus');
        if (elNomePg) elNomePg.textContent = infoPg.nome;
        if (elStatusPg) elStatusPg.textContent = situacao;
    }
    previaAnimRaf = requestAnimationFrame(animarPreviasSkins);
}
function renderSkins() {
    $('skinsCoins').textContent = coins;
    $('skinsLevel').textContent = playerLevel();
    /* ONDA 5 — ITEM 1 · filtro por faixa: 'todas' ou o id da faixa.
       A contagem por faixa vive nos botões do filtro (index.html). */
    const skinsVisiveis = SKINS.filter(nomeSkin => filtroRaridadeLoja === 'todas' || (faixaRaridadeSkin(nomeSkin) || {}).id === filtroRaridadeLoja);
    document.querySelectorAll('[data-faixa-loja]').forEach(btn => {
        btn.classList.toggle('is-ativo', btn.dataset.faixaLoja === filtroRaridadeLoja);
        btn.setAttribute('aria-pressed', btn.dataset.faixaLoja === filtroRaridadeLoja ? 'true' : 'false');
        /* Contagem da faixa no botão (Todas = 51 skins). */
        const contagem = btn.querySelector('b');
        if (contagem) contagem.textContent = btn.dataset.faixaLoja === 'todas'
            ? SKINS.length
            : SKINS.filter(nSk => (faixaRaridadeSkin(nSk) || {}).id === btn.dataset.faixaLoja).length;
    });
    $('listaSkins').innerHTML = skinsVisiveis.map(nomeSkin => {
        const info = SKIN_INFO[nomeSkin];
        const desbloqueada = skinDesbloqueada(nomeSkin);
        const ativa = (nomeSkin === skin);
        const faixa = faixaRaridadeSkin(nomeSkin) || { id: 'comum', rotulo: 'Comum' };
        let acaoHtml;
        if (ativa) acaoHtml = `<span class="tagSelecionada">SELECIONADA</span>`;
        else if (desbloqueada) acaoHtml = `<button class="botaoSelecionar" data-selecionar="${nomeSkin}">Selecionar</button>`;
        else if (info.exclusivaHistoria) acaoHtml = `<span class="infoBloqueio">🐉 Zere a História (30 fases)</span>`;
        else {
            const podeComprar = coins >= info.custo;
            acaoHtml = `<span class="infoBloqueio">Nível ${info.nivel} ou</span><button class="botaoComprar" data-comprar="${nomeSkin}" ${podeComprar ? '' : 'disabled'}>🪙 ${info.custo}</button>`;
        }
        const selo = info.lendaria ? `<span class="tagLendaria">LENDÁRIA · HISTÓRIA</span>` : '';
        /* ONDA 5 — ITEM 1 · faixa de raridade de cada skin, visível no card. */
        const tagFaixa = `<span class="tagFaixa tagFaixa-${faixa.id}">${faixa.rotulo.toUpperCase()}</span>`;
        /* DRAGÃO ORIENTAL — pulsação dourada no card ao selecionar o dragão. */
        const pulsoDragao = (ativa && nomeSkin === 'DragaoLendario' && Date.now() < nexusSelecaoDragaoAte) ? ' pulso-dourado' : '';
        return `<div class="linhaSkin ${ativa ? 'ativa' : ''} ${info.lendaria ? 'lendaria' : ''}${pulsoDragao}" data-faixa="${faixa.id}"><div class="previaSkin previa-${nomeSkin}"><canvas class="previaCanvas" data-skin="${nomeSkin}" width="84" height="84"></canvas>${ehMobile ? `<button class="btnOlhoPrev" data-olho="${nomeSkin}" aria-label="Ver prévia de ${info.nome}">👁</button>` : ''}</div><div class="infoSkin"><b>${info.nome}</b>${selo}${tagFaixa}</div><div class="acaoSkin">${acaoHtml}</div></div>`;
    }).join('');
    if (!$('listaSkins').children.length) $('listaSkins').innerHTML = `<p class="lojaVazia">Nenhuma skin nesta faixa ainda.</p>`;
    if (ehMobile) $('listaSkins').querySelectorAll('.previaCanvas').forEach(desenharMiniEstatica);
    if (!previaAnimRaf) previaAnimRaf = requestAnimationFrame(animarPreviasSkins);
    previaGrandeSkin = null;
    $('listaSkins').querySelectorAll('.linhaSkin').forEach(linha => {
        linha.addEventListener('mouseenter', () => { const cnvL = linha.querySelector('.previaCanvas'); if (cnvL) previaGrandeSkin = cnvL.dataset.skin; });
    });
    $('listaSkins').querySelectorAll('[data-olho]').forEach(btn => {
        btn.onclick = () => {
            const nSk = btn.dataset.olho;
            if (document.body.classList.contains('previaLigada') && previaGrandeSkin === nSk) { document.body.classList.remove('previaLigada'); previaGrandeSkin = null; }
            else { previaGrandeSkin = nSk; document.body.classList.add('previaLigada'); }
            $('listaSkins').querySelectorAll('.btnOlhoPrev').forEach(b => b.classList.toggle('olhoAtivo', b.dataset.olho === previaGrandeSkin));
        };
    });
    $('listaSkins').querySelectorAll('[data-selecionar]').forEach(btn => {
        btn.onclick = () => {
            /* DRAGÃO ORIENTAL — ao selecionar o dragão: explosão de
               brasas na prévia + pulsação dourada no card (só com EFEITOS). */
            if (btn.dataset.selecionar === 'DragaoLendario' && nexusEfeitosLigados()) nexusSelecaoDragaoAte = Date.now() + 1200;
            skin = btn.dataset.selecionar; localStorage.snakeSkin = skin; apply(); renderSkins(); salvarProgresso();
        };
    });
    $('listaSkins').querySelectorAll('[data-comprar]').forEach(btn => {
        btn.onclick = () => {
            const nomeSkin = btn.dataset.comprar;
            const info = SKIN_INFO[nomeSkin];
            if (info.exclusivaHistoria) return; /* a lendária não está à venda */
            if (coins < info.custo) return;
            coins -= info.custo;
            ownedSkins.add(nomeSkin);
            localStorage.snakeCoins = coins;
            localStorage.snakeOwnedSkins = JSON.stringify([...ownedSkins]);
            skin = nomeSkin;
            localStorage.snakeSkin = skin;
            apply();
            renderSkins();
            salvarProgresso();
            verificarNovasConquistas(true);
        };
    });
}
$('openSkins').onclick = () => { renderSkins(); showScreen('menuSkins'); };
/* ONDA 5 — ITEM 1 · botões do filtro por faixa da loja. */
document.querySelectorAll('[data-faixa-loja]').forEach(btn => {
    btn.addEventListener('click', () => { filtroRaridadeLoja = btn.dataset.faixaLoja; renderSkins(); });
});
const nexusEnter = $('nexusEnter');
if (nexusEnter) nexusEnter.onclick = () => {
    const intro = $('nexusIntro');
    if (!intro) return;
    intro.classList.add('nexus-intro-out');
    const entrarNaCentral = () => {
        intro.remove();
        showScreen('home');
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) entrarNaCentral();
    else window.setTimeout(entrarNaCentral, 420);
};



resize();
reset();
draw();
recuperarRecompensaMissaoPendente();
recuperarRecompensaConquistaPendente();
/* Relógio da intro: horário (HH:MM) dentro do orbe, atualizado a cada minuto.
   Só mexe na tela de entrada — nada de mecânica, economia, XP ou ranking. */
function atualizarRelogioIntro() {
    const el = $('nexusRelogio');
    if (!el) { if (nexusRelogioTimer) clearInterval(nexusRelogioTimer); return; }
    const agora = new Date();
    const texto = String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
    if (el.textContent !== texto) el.textContent = texto;
}
let nexusRelogioTimer = null;
atualizarRelogioIntro();
nexusRelogioTimer = setInterval(atualizarRelogioIntro, 10000); /* confere a cada 10s; o texto só muda quando o minuto vira */
registrarAcesso();
atualizarStatusJogador();
if (!$('nexusIntro') && !$('home').classList.contains('hide')) nexusLogoRaf = requestAnimationFrame(desenharLogoNexus);
renderTemas();
renderDificuldades();
renderModos();
atualizarResumoMissoes();
if (sb) {
    sb.auth.getSession().then(({ data }) => {
        usuarioLogado = (data && data.session && data.session.user) || null;
        atualizarUIAuth();
        if (usuarioLogado) sincronizarProgresso();
    }).catch(() => atualizarUIAuth());
    sb.auth.onAuthStateChange((evento, sessao) => {
        usuarioLogado = (sessao && sessao.user) || null;
        atualizarUIAuth();
        if (usuarioLogado && evento === 'SIGNED_IN') sincronizarProgresso();
    });
} else {
    atualizarUIAuth();
}

/* =========================================================
   NEXUS ARENA SNAKE — FASE 1 (OFFLINE COM BOTS)

   Movimento contínuo estilo slither.io, numa arena circular
   maior que a tela, com câmera seguindo a cabeça do jogador.

   ARQUITETURA (preparada para a Fase 2 — online):
   - Uma cobra é só dados + simulação (posição, ângulo, rastro,
     comprimento, pontos, turbo). Ela NÃO sabe quem a controla.
   - Quem decide para onde a cobra vai é o CONTROLADOR:
       · "jogador" → mouse/toque/teclado (SlitherPlayerController)
       · "bot"     → IA simples (SlitherBotController)
       · "remoto"  → Fase 2: um jogador real via rede. O controlador
                      remoto só precisa escrever `anguloAlvo` e
                      `turbo` na cobra, como o bot faz — a simulação,
                      a colisão, a morte e o desenho não mudam.
   - O mundo (pelotas, arena, colisões, ranking) é o mesmo para
     todo mundo: na Fase 2 o servidor passa a ser a autoridade
     do mundo e os clientes só enviam ângulo/turbo e recebem o
     estado — ver "O QUE FALTA PARA A FASE 2" no relatório.

   REGRAS (iguais ao slither.io, salvo onde indicado):
   - A cobra segue o mouse (PC) ou o dedo (celular). Setas/WASD
     miram a direção como alternativa; Shift/Espaço = turbo.
   - Bolinhas de energia são o alimento principal (v2: +1, +3 ou +5
     pontos, conforme o valor; violeta vale 3, rosa vale 5). Uma maçã
     dourada rara vale +10.
   - Turbo acelera e solta massa pelo caminho (1 pelota a cada
     0,14 s) — e encolhe a cobra enquanto ligado.
   - Cabeça no corpo de OUTRA cobra = morte, e o corpo vira um
     monte de pelotas. Cabeça com cabeça = as duas morrem.
   - Bater no PRÓPRIO corpo NÃO mata (como no slither.io).
   - Bater na BORDA NÃO mata: a borda é um círculo que empurra
     a cobra de volta para dentro.
   - O jogador morto encerra a partida (Game Over). Bots mortos
     renascem após 3 s com outro nome/cor, para a arena não
     esvaziar.
   - A Arena Snake NÃO mexe em conquistas, missões, streak, XP de
     estudo ou modos clássicos: só soma moedas/XP da
     partida e entra no ranking próprio do modo "Arena Snake".

   DESEMPENHO: IA dos bots decide no máximo 1 vez a cada
   ~150 ms por bot; colisão com rejeição barata por caixa;
   desenho por traço único (Path2D) por cobra; sem
   backdrop-filter, sem blur, sem aura/efeitos Nexus.
========================================================= */

/* ---------- constantes ---------- */
const SLITHER_ARENA_R = 2300;          /* raio da arena circular (mundo) — v2: era 1500 */
const SLITHER_PELLET_ALVO = 400;       /* quantas pelotas manter na arena — v4: era 280 (v3) */
const SLITHER_PELLET_TETO = 900;       /* teto de pelotas no mundo (mortes + turbo) — v4: era 700 (v3) */
const SLITHER_BOT_QTD = 8;             /* bots por partida — v3: era 5 */
const SLITHER_VEL_JOGADOR = 150;       /* px/s */
const SLITHER_VEL_TURBO = 260;         /* px/s com turbo — v2: era 245 (mais responsivo) */
const SLITHER_TAXA_GIRO = 4.6;         /* rad/s — quão rápido a cobra vira */
const SLITHER_TURBO_DRENO = 3.0;       /* comprimento perdido por segundo de turbo — v2: era 3.2 */
const SLITHER_TURBO_INTERVALO_SOLTA = 0.14; /* s entre pelotas soltadas no turbo */
const SLITHER_COMPRIMENTO_MIN_TURBO = 60;   /* sem turbo se a cobra está curta — v2: era 70 */
const SLITHER_PROTECAO_INICIAL_MS = 3000; /* v2: escudo no início da partida (não morre) */
const SLITHER_RESPAWN_MS = 3000;       /* v3: bot morto volta após 3 s */
const SLITHER_RESPAWN_PROTECAO_MS = 1500; /* v3: bot renascido nasce com escudo curto */
const SLITHER_ABATE_BONUS = [25, 35, 50, 75]; /* v3: sequência de abates em até 10 s: 1º +25, 2º +35, 3º +50, 4º+ +75 */
/* v2 — zonas da arena: áreas com tom próprio e nome, para o mapa ter
   identidade (só visual; não mudam regras). Posições fixas no mundo. */
const SLITHER_ZONAS = [
    { x: 0, y: 0, r: 720, cor: 'rgba(124,255,178,.045)', nome: 'CLAREIRA' },
    { x: 1450, y: -950, r: 620, cor: 'rgba(76,201,240,.05)', nome: 'LAGOA' },
    { x: -1350, y: 1050, r: 660, cor: 'rgba(255,209,102,.05)', nome: 'DUNAS' },
    { x: -950, y: -1350, r: 560, cor: 'rgba(199,125,255,.05)', nome: 'NEBLINA' }
];
/* v2 — personalidades dos bots: cada bot tem um jeito de jogar. */
const SLITHER_PERSONALIDADES = ['agressivo', 'cauteloso', 'cacador'];
const SLITHER_BOT_NOMES = ['Víbora', 'Sombra', 'Turbo', 'Nebulosa', 'Relâmpago', 'Fumaça', 'Cometa', 'Zigue', 'Luna', 'Pixel', 'Vortex', 'Mamba', 'Íon', 'Zara', 'Naja', 'Onyx'];
const SLITHER_COR_JOGADOR = '#7cffb2'; /* cor reserva do jogador (a skin escolhida manda) */
/* ---------- v4 — skins da Arena Snake ----------
   Só para a Arena Snake (não tocam nas skins do modo clássico, que vivem
   em SKIN_INFO). `padrao`: 'gradiente' (cabeça viva, rabo escuro),
   'solida' (cor única — tomEscuro igual à cor), 'listras' (faixas com
   cor2, desenhadas por cima do corpo) ou 'neon' (halo e brilho fortes).
   Salva em localStorage próprio: nexus_slither_skin. */
const SLITHER_SKINS = [
    { id: 'verde',   nome: 'Verde Clássico', cor: '#7cffb2', tomEscuro: '#1f7a4d', padrao: 'gradiente', desc: 'A cor original da Arena Snake' },
    { id: 'fogo',    nome: 'Fogo',           cor: '#ff6b35', tomEscuro: '#c9184a', padrao: 'gradiente', desc: 'Laranja vivo até vermelho' },
    { id: 'oceano',  nome: 'Oceano',         cor: '#4cc9f0', tomEscuro: '#3a0ca3', padrao: 'gradiente', desc: 'Azul claro até roxo fundo' },
    { id: 'uva',     nome: 'Uva',            cor: '#c77dff', tomEscuro: '#5a189a', padrao: 'gradiente', desc: 'Violeta doce' },
    { id: 'limao',   nome: 'Limão Neon',     cor: '#ccff00', tomEscuro: '#588157', padrao: 'neon',      desc: 'Verde-limão que brilha no escuro' },
    { id: 'rosa',    nome: 'Rosa Choque',    cor: '#ff5ce1', tomEscuro: '#9d4edd', padrao: 'neon',      desc: 'Rosa elétrico com halo forte' },
    { id: 'abelha',  nome: 'Abelha',         cor: '#ffd60a', tomEscuro: '#8a6d00', padrao: 'listras',   cor2: '#22223b', desc: 'Listras amarelas e pretas' },
    { id: 'menta',   nome: 'Menta',          cor: '#80ed99', tomEscuro: '#1d7a6e', padrao: 'listras',   cor2: '#2ec4b6', desc: 'Listras verdes e azul-piscina' },
    { id: 'sangue',  nome: 'Sangue',         cor: '#ff5e7a', tomEscuro: '#ff5e7a', padrao: 'solida',    desc: 'Vermelho sólido, sem gradiente' },
    { id: 'dourada', nome: 'Dourada',        cor: '#ffd166', tomEscuro: '#9c6644', padrao: 'gradiente', desc: 'Ouro da maçã dourada' }
];
const SLITHER_SKIN_PADRAO = 'verde';
function slitherSkinPorId(id) { return SLITHER_SKINS.find(s => s.id === id) || SLITHER_SKINS[0]; }
function slitherSkinAtual() {
    let id = null;
    try { id = localStorage.getItem('nexus_slither_skin'); } catch (e) { /* sem storage: usa a padrão */ }
    return slitherSkinPorId(id);
}
function slitherSalvarSkin(id) {
    const sk = slitherSkinPorId(id);
    try { localStorage.setItem('nexus_slither_skin', sk.id); } catch (e) { /* sem storage: vale só na sessão */ }
    return sk;
}
/* ---------- v4 — temas da arena ----------
   Só para a arena (não tocam no tema do modo clássico).
   Cada tema muda o fundo, a grade de pontos, a borda e as 4 zonas
   (Clareira, Lagoa, Dunas, Neblina, nessa ordem) e o brilho das
   pelotas (halo: multiplicador do alfa do halo). Salvo em
   localStorage próprio: nexus_slither_tema. */
const SLITHER_TEMAS = [
    { id: 'clareira', nome: 'Clareira', desc: 'O verde clássico da arena', fundo: '#041404', grade: 'rgba(255,255,255,.06)', borda: '#7cffb2', zonas: ['rgba(124,255,178,.045)', 'rgba(76,201,240,.05)', 'rgba(255,209,102,.05)', 'rgba(199,125,255,.05)'], halo: 1 },
    { id: 'neon',     nome: 'Neon',     desc: 'Noite escura, tudo brilha', fundo: '#070714', grade: 'rgba(120,220,255,.08)', borda: '#00f5d4', zonas: ['rgba(0,245,212,.05)', 'rgba(255,92,225,.05)', 'rgba(255,209,102,.05)', 'rgba(76,201,240,.06)'], halo: 1.4 },
    { id: 'oceano',   nome: 'Oceano',   desc: 'Azul profundo do mar',      fundo: '#03182b', grade: 'rgba(160,220,255,.07)', borda: '#4cc9f0', zonas: ['rgba(76,201,240,.06)', 'rgba(124,255,178,.05)', 'rgba(255,255,255,.04)', 'rgba(199,125,255,.05)'], halo: 1.1 },
    { id: 'pordosol', nome: 'Pôr do sol', desc: 'Laranja e roxo de fim de tarde', fundo: '#1d0b26', grade: 'rgba(255,200,150,.07)', borda: '#ff9e6d', zonas: ['rgba(255,158,109,.06)', 'rgba(255,209,102,.05)', 'rgba(199,125,255,.06)', 'rgba(255,92,122,.05)'], halo: 1.1 }
];
const SLITHER_TEMA_PADRAO = 'clareira';
function slitherTemaPorId(id) { return SLITHER_TEMAS.find(t => t.id === id) || SLITHER_TEMAS[0]; }
function slitherTemaAtual() {
    let id = null;
    try { id = localStorage.getItem('nexus_slither_tema'); } catch (e) { /* sem storage: usa o padrão */ }
    return slitherTemaPorId(id);
}
function slitherSalvarTema(id) {
    const tema = slitherTemaPorId(id);
    try { localStorage.setItem('nexus_slither_tema', tema.id); } catch (e) { /* sem storage: vale só na sessão */ }
    return tema;
}

/* ---------- estado ---------- */
let slitherAtivo = false;              /* true do início ao fim da partida Arena Snake */
let slitherCobras = [];                /* jogador + bots (vivos e mortos p/ respawn) */
let slitherJogador = null;
let slitherPelotas = [];               /* {x, y, r, valor, cor, semente} */
let slitherCam = { x: 0, y: 0 };       /* câmera (mundo) — segue a cabeça do jogador */
let slitherView = { w: 0, h: 0 };      /* tamanho do canvas em px (cache) */
let slitherUltimoTick = 0;
let slitherUltimaHud = 0;
let slitherUltimoRank = 0;
let slitherProximaDouradaEm = 0;
let slitherPonteiro = { x: 0, y: 0, ativo: false, pressionado: false };
let slitherTurboBotao = false;         /* botão ⚡ TURBO na tela */
let slitherTurboTecla = false;         /* Shift / Espaço */
let slitherTurboDebug = false;         /* só para os testes automatizados */
let slitherTeclaAte = 0;               /* até quando o teclado manda (antes do mouse voltar) */
let slitherBotSeq = 0;
let slitherRespawns = 0;           /* quantos bots já renasceram (só para os testes) */
let slitherUltimaMorte = null;     /* como o jogador morreu (diagnóstico p/ testes) */
let slitherFaiscas = [];           /* v2: faíscas ao comer pelota grande/dourada {x,y,cor,ate} */
let slitherFlutuantes = [];        /* v2: textos "+N" flutuantes {x,y,txt,ate} */
let slitherFlashes = [];           /* v3: anéis de flash ao comer pelota de valor {x,y,cor,ate} */
let slitherToastAte = 0;           /* v2: até quando o toast (abate/dourada) fica visível */
let slitherUltimaMortePos = null;  /* v3: onde a última cobra morreu {x,y,ate} — os bots vão comer a massa */

function slitherNormAng(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
}

/* ---------- fábrica de cobras ----------
   `controlador`: 'jogador' | 'bot' | 'remoto' (Fase 2).
   A cobra não sabe como é controlada — só guarda o estado. */
/* v3 — escurece uma cor hex por um fator (para o gradiente do corpo). */
function slitherTomHex(hex, fator) {
    const n = parseInt(String(hex).slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * fator);
    const g = Math.round(((n >> 8) & 255) * fator);
    const b = Math.round((n & 255) * fator);
    return `rgb(${r},${g},${b})`;
}
function slitherCriarCobra(cfg) {
    const c = {
        id: 'sl_' + (++slitherBotSeq) + '_' + Math.floor(Math.random() * 1e6),
        nome: cfg.nome || 'Cobra',
        cor: cfg.cor || '#ffffff',
        controlador: cfg.controlador || 'bot',
        ehJogador: !!cfg.ehJogador,
        x: cfg.x || 0, y: cfg.y || 0,
        angulo: cfg.angulo || 0,
        anguloAlvo: cfg.angulo || 0,
        velocidade: cfg.velocidade || 140,
        pontos: [],              /* rastro: cabeça em [0], só o corpo */
        caminho: 0,              /* comprimento atual do rastro, em px */
        comprimento: cfg.comprimento || 110,
        raio: 10,
        score: 0,
        pelotas: 0,
        abates: 0,
        turbo: false,
        viva: true,
        personalidade: cfg.personalidade || null, /* v2: 'agressivo' | 'cauteloso' | 'cacador' (só bots) */
        protecaoAte: 0,            /* v2: enquanto agora < protecaoAte a cobra não morre */
        fugaEm: 0,                 /* v2: bot em fuga (turbo) até quando */
        decisaoEm: 0,            /* bot: quando decidir de novo */
        giroDir: 0,              /* v3: direção do desvio travada (anti-giro) */
        giroAte: 0,              /* v3: até quando a direção do desvio fica travada */
        ladoCerco: 0,            /* v3: lado do cerco do agressivo (1 ou -1) */
        alvoPelota: null,        /* v3: pelota que o bot está caçando (histerese) */
        alvoAte: 0,              /* v3: até quando o alvo da caça vale */
        sequenciaAbates: 0,      /* v3: abates seguidos em até 10 s */
        sequenciaAte: 0,         /* v3: até quando a sequência vale */
        bonusSobrevivencia: 0,   /* v3: pontos por sobreviver (+1 a cada 5 s) */
        ultimoBonusSobrevivenciaEm: 0, /* v3: quando o último bônus de sobrevivência foi dado */
        tomEscuro: '',           /* v3: tom escuro da cor (gradiente do corpo) */
        skinId: cfg.skinId || null, /* v4: skin da Arena Snake aplicada a esta cobra */
        padrao: cfg.padrao || 'gradiente', /* v4: 'gradiente' | 'solida' | 'listras' | 'neon' */
        cor2: cfg.cor2 || null, /* v4: segunda cor das listras */
        desenroscarAte: 0,        /* v3: até quando o bot anda reto para sair de um círculo */
        posCheckX: 0, posCheckY: 0, posCheckAte: 0, /* v3: onde o bot estava há 2 s (detector de círculo) */
        soltoEm: 0,              /* turbo: tempo desde a última pelota solta */
        respawnEm: 0
    };
    /* rastro inicial: um segmento reto atrás da cabeça */
    for (let i = 1; i <= 24; i++) {
        c.pontos.push({ x: c.x - Math.cos(c.angulo) * i * 4, y: c.y - Math.sin(c.angulo) * i * 4 });
    }
    c.caminho = 24 * 4;
    c.raio = slitherRaioDe(c);
    /* v4: a skin pode trazer o tom escuro pronto; sem ele, escurece a
       cor principal (como antes). Skin 'solida' já traz tomEscuro igual
       à cor, então o gradiente some e o corpo fica de uma cor só. */
    c.tomEscuro = cfg.tomEscuro || slitherTomHex(c.cor, 0.5);
    return c;
}
function slitherRaioDe(c) { return 9 + Math.min(9, c.comprimento / 180); }

function slitherCriarBot() {
    const nomesUsados = new Set(slitherCobras.filter(c => !c.ehJogador && c.viva).map(c => c.nome));
    const nome = SLITHER_BOT_NOMES.find(n => !nomesUsados.has(n)) || ('Bot ' + (++slitherBotSeq));
    /* v4 — cada bot nasce com uma skin sorteada da Arena Snake (cores,
       gradiente, listras ou neon): a arena fica mais variada e o
       jogador vê as skins em ação antes de escolher a dele. */
    const skinBot = SLITHER_SKINS[Math.floor(Math.random() * SLITHER_SKINS.length)];
    /* v2 — personalidade: garante variedade na arena — primeiro usa uma
       personalidade ainda sem bot vivo, depois sorteia. */
    const persUsadas = new Set(slitherCobras.filter(c => !c.ehJogador && c.viva && c.personalidade).map(c => c.personalidade));
    const persLivres = SLITHER_PERSONALIDADES.filter(p => !persUsadas.has(p));
    const personalidade = persLivres.length ? persLivres[Math.floor(Math.random() * persLivres.length)] : SLITHER_PERSONALIDADES[Math.floor(Math.random() * SLITHER_PERSONALIDADES.length)];
    /* nasce longe do jogador (tenta até 8 vezes achar um lugar afastado) */
    let x = 0, y = 0, achou = false;
    for (let t = 0; t < 8; t++) {
        const a = Math.random() * Math.PI * 2;
        const d = 500 + Math.random() * 900; /* v2: era 350–1100; arena maior, spawn mais afastado */
        x = Math.cos(a) * d; y = Math.sin(a) * d;
        const longeDoJogador = !slitherJogador || !slitherJogador.viva || Math.hypot(x - slitherJogador.x, y - slitherJogador.y) > 500; /* v2: era 350 */
        /* e longe dos outros bots vivos: sem isso, dois bots nasciam
           grudados e um morria no primeiro segundo da partida. */
        const longeDosBots = slitherCobras.every(c => c.ehJogador || !c.viva || Math.hypot(x - c.x, y - c.y) > 350); /* v2: era 250 */
        if (longeDoJogador && longeDosBots) { achou = true; break; }
    }
    if (!achou) {
        /* v3 — último recurso: lado oposto ao jogador, longe do centro
           (antes o bot ficava com a última tentativa, que podia ser
           grudada num corpo — e morria na chegada). */
        const aJog = slitherJogador ? Math.atan2(slitherJogador.y, slitherJogador.x) : 0;
        const a = aJog + Math.PI + (Math.random() - 0.5) * 0.8;
        x = Math.cos(a) * 1300; y = Math.sin(a) * 1300;
    }
    const c = slitherCriarCobra({
        nome, cor: skinBot.cor, tomEscuro: skinBot.tomEscuro,
        padrao: skinBot.padrao, cor2: skinBot.cor2 || null, skinId: skinBot.id,
        controlador: 'bot', x, y,
        angulo: Math.random() * Math.PI * 2,
        comprimento: 90 + Math.random() * 120,
        personalidade
    });
    c.velocidade = 125 + Math.random() * 25;
    return c;
}

/* ---------- pelotas ---------- */
function slitherPontoNaArena(margem) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (SLITHER_ARENA_R - (margem || 40));
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}
/* v4 — cor da pelota pelo valor: 1 = tons variados, 3 = violeta,
   5 = rosa, 10 = gigante (rosa-choque) — a dourada (#ffd166) continua
   sendo o evento temporizado e passa a cor por fora. O jogador aprende
   a enxergar o que vale mais. */
function slitherCorPelota(valor) {
    if (valor >= 10) return '#ff5c8a';
    if (valor >= 5) return '#ff8fa3';
    if (valor >= 3) return '#b388ff';
    const tons = [160, 190, 45, 280, 0, 330, 120, 210];
    return `hsl(${tons[Math.floor(Math.random() * tons.length)]}, 90%, 62%)`;
}
/* v4 — tamanhos de verdade, com valor proporcional: pequena +1 (r 2,5–4),
   média +3 (r 5,5–7), grande +5 (r 8–9,5) e gigante rara +10 (r 11–13,
   com núcleo branco no desenho). A dourada do evento temporizado
   continua com r 9 e cor #ffd166. */
function slitherSpawnPelotaEm(x, y, valor, cor) {
    /* teto de pelotas no mundo: mortes seguidas soltavam massa sem
       limite (numa partida longa o total passou de 320) e cada pelota
       custa desenho + checagem de colisão. Acima do teto, a pelota
       nova nem nasce — o top-up repõe até o alvo quando o total cai. */
    if (slitherPelotas.length >= SLITHER_PELLET_TETO) return;
    valor = valor || 1;
    const ehDourada = cor === '#ffd166';
    const tamanho = ehDourada ? 'dourada' : valor >= 10 ? 'gigante' : valor >= 5 ? 'grande' : valor >= 3 ? 'media' : 'pequena';
    const raio = tamanho === 'dourada' ? 9 : tamanho === 'gigante' ? 11 + Math.random() * 2 : tamanho === 'grande' ? 8 + Math.random() * 1.5 : tamanho === 'media' ? 5.5 + Math.random() * 1.5 : 2.5 + Math.random() * 1.5;
    slitherPelotas.push({
        x, y,
        r: raio,
        valor,
        tamanho,
        cor: cor || slitherCorPelota(valor),
        semente: Math.random() * 10
    });
}
function slitherCompletarPelotas() {
    let guard = 0;
    while (slitherPelotas.length < SLITHER_PELLET_ALVO && guard++ < 600) {
        const p = slitherPontoNaArena();
        /* v4 — distribuição por tamanho: 76% pequena +1, 15% média +3,
           8% grande +5, 1% gigante +10 (rara, vale caçar). Com 400
           pelotas: ~304 pequenas, ~60 médias, ~32 grandes, ~4 gigantes. */
        const sorte = Math.random();
        const valor = sorte < 0.76 ? 1 : sorte < 0.91 ? 3 : sorte < 0.99 ? 5 : 10;
        slitherSpawnPelotaEm(p.x, p.y, valor);
    }
}
/* v4 — quantas pelotas estão visíveis na tela agora (para os testes de
   densidade medirem se alguma região da arena fica vazia). */
function slitherContarPelotasVisiveis() {
    let n = 0;
    for (const p of slitherPelotas) {
        const [sx, sy] = slitherParaTela(p.x, p.y);
        if (sx >= 0 && sx <= slitherView.w && sy >= 0 && sy <= slitherView.h) n++;
    }
    return n;
}
function slitherSpawnDourada() {
    const p = slitherPontoNaArena(120);
    slitherSpawnPelotaEm(p.x, p.y, 10, '#ffd166');
    slitherProximaDouradaEm = performance.now() + (12000 + Math.random() * 8000); /* v3: era 18–30 s — a dourada aparece mais */
    if (slitherAtivo && run) slitherMostrarToast('🍎 MAÇÃ DOURADA NA ARENA! +10 pontos', 2000);
}

/* v3 — toast único da Arena Snake (abate, sequência, dourada): um texto por
   vez, some sozinho. Antes o abate escrevia direto no toast e a
   dourada não avisava nada. */
function slitherMostrarToast(texto, ms) {
    const toastEl = $('toastEvento');
    if (toastEl) { toastEl.textContent = texto; toastEl.classList.remove('hide'); }
    slitherToastAte = performance.now() + (ms || 2000);
}

/* ---------- início / fim da partida ---------- */
function slitherReset() {
    slitherPelotas = [];
    slitherCobras = [];
    slitherJogador = null;
    slitherFaiscas = [];          /* v2: efeitos da partida anterior não vazam */
    slitherFlutuantes = [];
    slitherFlashes = [];           /* v3: idem */
    slitherToastAte = 0;
    slitherUltimaMortePos = null;  /* v3: idem */
    slitherCam = { x: 0, y: 0 };
    slitherUltimoTick = performance.now();
    slitherUltimaHud = 0;
    slitherUltimoRank = 0;
    slitherUltimaMorte = null;
    slitherProximaDouradaEm = performance.now() + 12000;
    slitherPonteiro.pressionado = false;
    slitherTurboBotao = false;
    slitherTurboTecla = false;
    slitherTeclaAte = 0;
    score = 0;
    coinsThisRun = 0;
    gameTime = 0;
    level = 1;
    start = performance.now();
    totalPaused = 0;
    pausedAt = 0;
    const skJog = slitherSkinAtual(); /* v4: a cobra do jogador usa a skin escolhida na aba da Arena Snake */
    const jog = slitherCriarCobra({
        nome: (name || 'Jogador'), cor: skJog.cor, tomEscuro: skJog.tomEscuro,
        padrao: skJog.padrao, cor2: skJog.cor2 || null, skinId: skJog.id,
        controlador: 'jogador', ehJogador: true,
        x: 0, y: 0, angulo: 0, comprimento: 110
    });
    jog.velocidade = SLITHER_VEL_JOGADOR;
    jog.ultimoBonusSobrevivenciaEm = performance.now(); /* v3: o bônus de sobrevivência começa a contar agora */
    slitherJogador = jog;
    slitherCobras.push(jog);
    for (let i = 0; i < SLITHER_BOT_QTD; i++) slitherCobras.push(slitherCriarBot());
    slitherCompletarPelotas();
    slitherCam.x = jog.x;
    slitherCam.y = jog.y;
}

function slitherStartRound() {
    slitherAtivo = true;
    slitherReset();
    fimPorTempo = false;
    run = false;
    paused = false;
    nexusFpsFrames = 0;
    nexusFpsStartedAt = 0;
    const appEl = document.querySelector('.app');
    if (appEl) appEl.classList.add('semHeader');
    const secao = document.getElementById('game');
    if (secao) secao.classList.add('slither-ativo');
    const rk = $('slitherRanking'); if (rk) rk.classList.remove('hide');
    const tb = $('slitherTurbo'); if (tb) tb.classList.remove('hide');
    showScreen('game');
    resize();
    slitherRedimensionar();
    slitherDraw();
    iniciarContagemRegressiva();
}

function slitherIniciarLoop() {
    paused = false;
    slitherUltimoTick = performance.now();
    /* v2 — proteção inicial: o jogador não morre nos primeiros 3 s da
       partida (nasce com um anel de escudo visível). Vale a partir daqui
       — a contagem regressiva já acabou — para os 3 s contarem em jogo. */
    if (slitherJogador) slitherJogador.protecaoAte = performance.now() + SLITHER_PROTECAO_INICIAL_MS;
    requestAnimationFrame(slitherLoop);
}

function slitherEncerrar() {
    slitherAtivo = false;
    const secao = document.getElementById('game');
    if (secao) secao.classList.remove('slither-ativo');
    const rk = $('slitherRanking'); if (rk) rk.classList.add('hide');
    const tb = $('slitherTurbo'); if (tb) tb.classList.add('hide');
    slitherCobras = [];
    slitherJogador = null;
    slitherPelotas = [];
}

/* ---------- fim de partida da Arena Snake: colocação e recorde ----------
   A colocação é a posição do jogador entre ele e os 8 bots (vivos e
   mortos), ordenados por pontos no instante do fim da partida — um
   bot que renasceu vale pelos pontos da vida atual dele. O recorde é
   o melhor resultado do jogador na Arena, que já vive no ranking
   local (modo 'Slither', localStorage.snakeRank): reuse de
   slitherDadosLocais(), sem chave nova. */
function slitherCalcularColocacao() {
    if (!slitherJogador || !Array.isArray(slitherCobras) || !slitherCobras.length) return null;
    const ordenadas = slitherCobras.slice().sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0));
    const pos = ordenadas.indexOf(slitherJogador) + 1;
    return pos ? { pos, total: ordenadas.length } : null;
}
function slitherMedalhaColocacao(pos) {
    return pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : '🐍';
}

function slitherFimDeJogo(causa) {
    if (!run) return;
    /* ITEM 4 — o jogo estava rodando: a morte pode mostrar o glitch. */
    const jogoRodando = run;
    run = false;
    /* Colocação e recorde: calculados ANTES de empurrar o resultado
       desta partida para o ranking — senão o recorde "anterior" já
       incluiria esta partida e o NOVO RECORDE nunca apareceria. */
    const colocacao = slitherCalcularColocacao();
    const recordeAnterior = slitherDadosLocais().melhor;
    nexusNovoRecorde = !devAtivo() && score > 0 && score > recordeAnterior;
    const dicaEl = $('toastDica');
    if (dicaEl) dicaEl.classList.add('hide');
    vibrar([120, 60, 140]);
    /* Partida oficial (sem dev): moedas e XP como no clássico, ranking
       próprio do moda Arena Snake. NÃO chama registrarEstatisticaPartida:
       a Arena Snake não conta para conquistas nem missões. */
    const oficial = !devAtivo();
    if (oficial) {
        coins += coinsThisRun;
        somarXP(score);
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        rank.push({ name, score, time: Math.floor(gameTime), modo: 'Slither', diff, criado_em: new Date().toISOString() });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), 'Slither');
        salvarProgresso();
    }
    /* ITEM 4 — fim da Arena: o corpo já virou pelotas, então só o
       glitch de 1 quadro antes da tela de resultado (colocação e
       recorde reescritos juntos com o overlay, como antes). */
    const mostrarFimArena = () => {
    showGameOverOverlay();
    /* Tela de fim de partida da Arena: a colocação vira o título, e a
       linha de resumo traz pontos e recorde — o mesmo overlay e os
       mesmos estilos do fim de jogo clássico, sem visual novo. Em
       modo dev o recorde mostrado é o guardado (a partida não conta). */
    const jog = slitherJogador;
    const recordeFinal = !devAtivo() ? Math.max(recordeAnterior, score) : recordeAnterior;
    const h2Fim = document.querySelector('#overlay h2');
    if (h2Fim && colocacao) {
        h2Fim.textContent = `${slitherMedalhaColocacao(colocacao.pos)} ${colocacao.pos}º DE ${colocacao.total}`;
    }
    const info = document.getElementById('overlayInfo');
    if (info && jog) {
        info.textContent = `${name}: ${score} pts · recorde ${recordeFinal} pts · ${formatarTempo(gameTime)} · +${coinsThisRun} 🪙 · 🐍 Arena Snake offline · ${jog.pelotas} pelotas · ${jog.abates} abate(s)` + (jog.bonusSobrevivencia ? ` · +${jog.bonusSobrevivencia} sobrevivência` : '') + (nexusNovoRecorde ? ' · 🏆 NOVO RECORDE!' : '');
    }
    const rk = $('slitherRanking'); if (rk) rk.classList.add('hide');
    const tb = $('slitherTurbo'); if (tb) tb.classList.add('hide');
    };
    if (!nexusFimDisparar(mostrarFimArena, 'arena', jogoRodando)) mostrarFimArena();
}

/* ---------- controles do jogador ----------
   SlitherPlayerController: o mouse/toque manda no ângulo; o
   teclado (setas/WASD) mira uma direção e vale até o mouse
   se mover de novo; o turbo é mouse pressionado, botão ⚡,
   Shift/Espaço ou o flag de debug. */
function slitherMirarTeclado(angulo) {
    if (!slitherJogador) return;
    slitherJogador.anguloAlvo = angulo;
    /* o teclado manda até o mouse se mover de novo (sem prazo: antes
       expirava em 1,5 s e a cobra virava sozinha para o mouse parado). */
    slitherTeclaAte = Infinity;
}
function slitherControlarJogador(agora) {
    const jog = slitherJogador;
    if (!jog || !jog.viva) return;
    if (agora >= slitherTeclaAte && slitherPonteiro.ativo) {
        const wx = slitherCam.x + (slitherPonteiro.x - slitherView.w / 2);
        const wy = slitherCam.y + (slitherPonteiro.y - slitherView.h / 2);
        const dx = wx - jog.x, dy = wy - jog.y;
        if (Math.hypot(dx, dy) > 12) jog.anguloAlvo = Math.atan2(dy, dx);
    }
    const querTurbo = slitherPonteiro.pressionado || slitherTurboBotao || slitherTurboTecla || slitherTurboDebug;
    jog.turbo = querTurbo && jog.comprimento > SLITHER_COMPRIMENTO_MIN_TURBO;
}

/* ---------- IA dos bots (v2 — personalidades) ----------
   SlitherBotController: decide no máximo 1 vez a cada ~150 ms.
   · agressivo: tenta cercar o jogador quando é maior, usa turbo para atacar.
   · cauteloso: desvia mais cedo, foge de cobra maior com turbo, nunca cerca.
   · caçador: ignora o jogador e persegue as pelotas de maior valor.
   Ordem: (1) desvia de corpo à frente, (2) foge de cobra maior por perto,
   (3) agressivo cerca o jogador se for maior, (4) caça pelota (o caçador
   prefere as de valor), (5) vagueia com curvas suaves. */
/* v2 — alcance do olhar por personalidade: o cauteloso enxerga mais
   longe (230 px) e o agressivo/caçador enxerga 180 px. */
function slitherAmeacaAFrente(bot) {
    const alcance = bot.personalidade === 'cauteloso' ? 230 : 180;
    const hx = Math.cos(bot.angulo), hy = Math.sin(bot.angulo);
    let melhor = null, melhorD = alcance;
    for (const outra of slitherCobras) {
        if (outra === bot || !outra.viva) continue;
        /* cabeça da outra cobra */
        const dxh = outra.x - bot.x, dyh = outra.y - bot.y;
        const dh = Math.hypot(dxh, dyh);
        if (dh < melhorD && dh > 1 && (dxh * hx + dyh * hy) / dh > 0.55) { melhor = { x: outra.x, y: outra.y }; melhorD = dh; }
        /* corpo: amostra 1 ponto a cada 3 para custar pouco */
        for (let i = 3; i < outra.pontos.length; i += 3) {
            const p = outra.pontos[i];
            const dx = p.x - bot.x, dy = p.y - bot.y;
            if (dx > alcance || dx < -alcance || dy > alcance || dy < -alcance) continue;
            const d = Math.hypot(dx, dy);
            if (d < melhorD && d > 1 && (dx * hx + dy * hy) / d > 0.55) { melhor = p; melhorD = d; }
        }
    }
    /* v2 — corpo MUITO perto em qualquer direção (fora do cone de visão):
       o bot virava e morria de lado numa curva. Sem isso, o desvio só
       enxergava o que estava à frente. */
    if (!melhor) {
        for (const outra of slitherCobras) {
            if (outra === bot || !outra.viva) continue;
            for (let i = 3; i < outra.pontos.length; i += 3) {
                const p = outra.pontos[i];
                const dx = p.x - bot.x, dy = p.y - bot.y;
                if (dx > 110 || dx < -110 || dy > 110 || dy < -110) continue;
                if (Math.hypot(dx, dy) < 100) { melhor = p; melhorD = Math.hypot(dx, dy); break; }
            }
            if (melhor) break;
        }
    }
    return melhor;
}
/* v2 — pelota de maior valor por perto (o caçador prefere as grandes). */
function slitherPelotaDeValor(x, y, alcance) {
    let melhor = null, melhorD = alcance;
    for (const p of slitherPelotas) {
        if (p.valor < 3) continue;
        const dx = p.x - x, dy = p.y - y;
        if (dx > alcance || dx < -alcance || dy > alcance || dy < -alcance) continue;
        const d = Math.hypot(dx, dy) - p.valor * 30; /* valor pesa na escolha */
        if (d < melhorD) { melhor = p; melhorD = d; }
    }
    return melhor;
}
function slitherPelotaMaisProxima(x, y, alcance) {
    let melhor = null, melhorD = alcance;
    for (const p of slitherPelotas) {
        const dx = p.x - x, dy = p.y - y;
        if (dx > alcance || dx < -alcance || dy > alcance || dy < -alcance) continue;
        const d = dx * dx + dy * dy;
        if (d < melhorD * melhorD) { melhor = p; melhorD = Math.sqrt(d); }
    }
    return melhor;
}
/* v3 — cobra maior por perto (cabeça a menos de 260 px ou corpo a
   menos de 130 px): o bot menor foge dela. Antes só a cabeça contava
   e o bot entrava no corpo de uma cobra maior vindo de lado. */
function slitherMaiorPerto(bot) {
    let melhor = null, melhorD = 260;
    for (const outra of slitherCobras) {
        if (outra === bot || !outra.viva || outra.comprimento <= bot.comprimento * 1.2) continue;
        const dh = Math.hypot(outra.x - bot.x, outra.y - bot.y);
        if (dh < melhorD) { melhor = { x: outra.x, y: outra.y, d: dh }; melhorD = dh; }
        for (let i = 3; i < outra.pontos.length; i += 3) {
            const p = outra.pontos[i];
            const dx = p.x - bot.x, dy = p.y - bot.y;
            if (dx > 130 || dx < -130 || dy > 130 || dy < -130) continue;
            const d = Math.hypot(dx, dy);
            if (d < 130 && d < melhorD) { melhor = { x: p.x, y: p.y, d }; melhorD = d; }
        }
    }
    return melhor;
}
function slitherDecidirBot(bot, agora) {
    if (agora < bot.decisaoEm) return;
    bot.decisaoEm = agora + 140 + Math.random() * 60;
    const pers = bot.personalidade || 'cacador';
    /* v3 — DESENROSCO: se o bot andou menos de 50 px em 2 s, ele está
       preso num círculo (orbitando uma pelota ou um corpo) — anda reto
       por 1 s para sair dele. Rede de segurança geral: cobre qualquer
       círculo que os passos abaixo não impeçam. */
    if (agora >= (bot.posCheckAte || 0)) {
        const dPos = bot.posCheckAte ? Math.hypot(bot.x - bot.posCheckX, bot.y - bot.posCheckY) : 999;
        if (dPos < 50) bot.desenroscarAte = agora + 1000;
        bot.posCheckX = bot.x; bot.posCheckY = bot.y; bot.posCheckAte = agora + 2000;
    }
    if (agora < bot.desenroscarAte) {
        bot.anguloAlvo = bot.angulo;
        bot.turbo = false;
        return;
    }
    /* (1) DESVIO — com a direção travada por 500 ms. CAUSA DO GIRO:
       antes cada decisão (~150 ms) recalculava o lado do desvio; como
       virar 2,4 rad leva ~0,5 s, a decisão seguinte invertia o lado
       antes da virada terminar — e o bot girava no lugar, sem sair
       do lugar. Agora o lado fica travado até a virada completar, e
       ameaça atrás vira curva larga (1,1 rad), não giro fechado. */
    const ameaca = slitherAmeacaAFrente(bot);
    if (ameaca) {
        const hx = Math.cos(bot.angulo), hy = Math.sin(bot.angulo);
        const dx = ameaca.x - bot.x, dy = ameaca.y - bot.y;
        const dAm = Math.hypot(dx, dy) || 1;
        const aFrente = (dx * hx + dy * hy) / dAm; /* 1 = à frente, -1 = atrás */
        if (agora >= bot.giroAte) {
            bot.giroDir = ((dx * hy - dy * hx) > 0 ? -1 : 1);
            bot.giroAte = agora + 500;
        }
        const virada = aFrente < 0.2 ? 1.1 : (dAm < 90 ? 2.0 : 1.6);
        bot.anguloAlvo = bot.angulo + bot.giroDir * virada;
        /* v2 — cauteloso foge com turbo quando a ameaça está colada. */
        bot.turbo = pers === 'cauteloso' && dAm < 90 && bot.comprimento > SLITHER_COMPRIMENTO_MIN_TURBO;
        if (bot.turbo) bot.fugaEm = agora + 700;
        return;
    }
    /* (2) FUGA — cobra maior por perto (cabeça ou corpo) e o bot é
       menor → foge para o lado oposto, com turbo se for cauteloso.
       O agressivo não foge: ele é quem caça. */
    const maior = slitherMaiorPerto(bot);
    if (maior && pers !== 'agressivo') {
        bot.anguloAlvo = Math.atan2(bot.y - maior.y, bot.x - maior.x);
        bot.turbo = pers === 'cauteloso' && maior.d < 170 && bot.comprimento > SLITHER_COMPRIMENTO_MIN_TURBO;
        if (bot.turbo) bot.fugaEm = agora + 700;
        return;
    }
    /* (3) BORDA — perto do limite da arena, volta para o centro em vez
       de ficar raspando a borda em círculo. */
    const dCentro = Math.hypot(bot.x, bot.y);
    if (dCentro > SLITHER_ARENA_R - 320) {
        bot.anguloAlvo = Math.atan2(-bot.y, -bot.x);
        bot.turbo = false;
        return;
    }
    /* (4) CAÇA DO AGRESSIVO — persegue a cobra menor mais próxima
       (jogador OU outro bot), mirando à frente dela com um desvio
       lateral para cortar o caminho (cerco). Antes só o jogador era
       alvo, e só com 50% de chance por decisão. */
    if (pers === 'agressivo') {
        let presa = null, presaD = 480;
        for (const outra of slitherCobras) {
            if (outra === bot || !outra.viva || outra.comprimento * 1.15 >= bot.comprimento) continue;
            const d = Math.hypot(outra.x - bot.x, outra.y - bot.y);
            if (d < presaD) { presa = outra; presaD = d; }
        }
        if (presa) {
            if (!bot.ladoCerco) bot.ladoCerco = Math.random() < 0.5 ? -1 : 1;
            const px = presa.x + Math.cos(presa.angulo) * 110 + (-Math.sin(presa.angulo)) * bot.ladoCerco * 70;
            const py = presa.y + Math.sin(presa.angulo) * 110 + (Math.cos(presa.angulo)) * bot.ladoCerco * 70;
            bot.anguloAlvo = Math.atan2(py - bot.y, px - bot.x);
            bot.turbo = presaD > 200 && bot.comprimento > SLITHER_COMPRIMENTO_MIN_TURBO && Math.random() < 0.6;
            return;
        }
    }
    /* (5) MASSA DE MORTE — uma cobra morreu por perto (últimos 4 s):
       os bots vão comer as pelotas de valor que ela deixou. Antes
       ninguém reagia a uma morte — a massa ficava lá, parada. */
    if (slitherUltimaMortePos && agora < slitherUltimaMortePos.ate) {
        const dM = Math.hypot(slitherUltimaMortePos.x - bot.x, slitherUltimaMortePos.y - bot.y);
        if (dM < 800 && dM > 40) {
            bot.anguloAlvo = Math.atan2(slitherUltimaMortePos.y - bot.y, slitherUltimaMortePos.x - bot.x);
            bot.turbo = dM > 400 && bot.comprimento > 150;
            return;
        }
    }
    /* (6) CAÇA DE PELOTAS — com alvo fixo por até 1,5 s (histerese).
       Antes o bot retargetava a cada decisão; com a pelota quase
       embaixo da cabeça, o ângulo alvo invertia 180° e ele girava
       em cima dela. Agora o alvo só muda quando é comido, some ou
       expira — e pelota embaixo da cabeça não vira o bot: ele segue
       reto por cima dela. O caçador prefere as de valor; os outros
       pegam valor por perto e a mais próxima no resto. */
    let p = bot.alvoPelota;
    if (!p || !slitherPelotas.includes(p) || agora >= bot.alvoAte) {
        const pValor = slitherPelotaDeValor(bot.x, bot.y, pers === 'cacador' ? 800 : 420);
        p = pValor || slitherPelotaMaisProxima(bot.x, bot.y, 600);
        bot.alvoPelota = p;
        bot.alvoAte = agora + 1500;
    }
    if (p) {
        const d = Math.hypot(p.x - bot.x, p.y - bot.y);
        const angDesejado = Math.atan2(p.y - bot.y, p.x - bot.x);
        const dif = Math.abs(slitherNormAng(angDesejado - bot.angulo));
        if (d < 90 && dif > 1.1) {
            /* v3 — a pelota está dentro do raio mínimo de curva do bot
               (~33 px a 150 px/s virando a 4,6 rad/s): mirar nela faria
               o bot orbitar sem nunca alcançar. Abandona o alvo e segue
               reto — na próxima decisão ele caça outra pelota. */
            bot.alvoPelota = null;
            bot.alvoAte = 0;
            bot.anguloAlvo = bot.angulo;
            bot.turbo = false;
        } else if (d > 30) {
            bot.anguloAlvo = angDesejado;
            bot.turbo = d > 380 && bot.comprimento > 150 && Math.random() < 0.5;
        } else {
            /* pelota embaixo da cabeça: segue reto por cima dela. */
            bot.turbo = false;
        }
    } else {
        /* vagueio com curvas suaves (antes era ±0.6 rad de solavanco). */
        bot.anguloAlvo = bot.angulo + (Math.random() - 0.5) * 0.6;
        bot.turbo = false;
    }
}

/* ---------- simulação (igual para jogador, bot e — Fase 2 — remoto) ---------- */
function slitherMoverCobra(c, dt) {
    const giro = slitherNormAng(c.anguloAlvo - c.angulo);
    const maxGiro = SLITHER_TAXA_GIRO * dt;
    c.angulo += Math.max(-maxGiro, Math.min(maxGiro, giro));
    const vel = c.turbo ? SLITHER_VEL_TURBO : c.velocidade;
    let nx = c.x + Math.cos(c.angulo) * vel * dt;
    let ny = c.y + Math.sin(c.angulo) * vel * dt;
    /* borda circular: empurra de volta, NÃO mata */
    const d = Math.hypot(nx, ny);
    const limite = SLITHER_ARENA_R - c.raio;
    if (d > limite) {
        const s = limite / d;
        nx *= s; ny *= s;
        c.anguloAlvo = Math.atan2(-ny, -nx); /* mira para o centro */
    }
    c.x = nx; c.y = ny;
    /* registra o rastro */
    const ultimo = c.pontos[0] || { x: c.x, y: c.y };
    const dx = c.x - ultimo.x, dy = c.y - ultimo.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= 2) {
        c.pontos.unshift({ x: c.x, y: c.y });
        c.caminho += dist;
        while (c.caminho > c.comprimento && c.pontos.length > 2) {
            const a = c.pontos[c.pontos.length - 2], b = c.pontos[c.pontos.length - 1];
            c.caminho -= Math.hypot(a.x - b.x, a.y - b.y);
            c.pontos.pop();
        }
    }
    c.raio = slitherRaioDe(c);
}
function slitherTurboDreno(c, dt) {
    if (!c.turbo || c.comprimento <= SLITHER_COMPRIMENTO_MIN_TURBO) return;
    c.comprimento -= SLITHER_TURBO_DRENO * dt;
    c.soltoEm += dt;
    if (c.soltoEm >= SLITHER_TURBO_INTERVALO_SOLTA) {
        c.soltoEm = 0;
        const idx = Math.min(14, c.pontos.length - 1);
        const p = c.pontos[idx] || { x: c.x, y: c.y };
        slitherSpawnPelotaEm(p.x, p.y, 1, c.cor);
    }
}
function slitherComerPelotas(cobra) {
    const rr = cobra.raio + 10;
    for (let i = slitherPelotas.length - 1; i >= 0; i--) {
        const p = slitherPelotas[i];
        const dx = cobra.x - p.x, dy = cobra.y - p.y;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const soma = cobra.raio + p.r;
        if (dx * dx + dy * dy > soma * soma) continue;
        slitherPelotas.splice(i, 1);
        cobra.score += p.valor;
        /* v2 — crescimento pelo valor: 1 → +7, 3 → +21, 5 → +35, dourada → +45. */
        cobra.comprimento += p.valor >= 10 ? 45 : p.valor * 7;
        cobra.pelotas++;
        if (cobra.ehJogador) {
            score = cobra.score;
            if (cobra.pelotas % 8 === 0) coinsThisRun += 1;
            if (p.valor >= 10) coinsThisRun += 4;
            /* v2 — "+N" flutuante onde a pelota foi comida (máx. 6 na tela). */
            if (nexusEfeitosLigados() && slitherFlutuantes.length < 6) slitherFlutuantes.push({ x: p.x, y: p.y, txt: '+' + p.valor, ate: performance.now() + 850 });
        }
        /* v2 — faíscas ao comer pelota de valor ou dourada (efeito leve). */
        if (nexusEfeitosLigados() && p.valor >= 3 && slitherFaiscas.length < 60) {
            for (let k = 0; k < 5; k++) {
                slitherFaiscas.push({ x: p.x, y: p.y, cor: p.cor, ate: performance.now() + 300 + Math.random() * 150, dx: (Math.random() - 0.5) * 90, dy: (Math.random() - 0.5) * 90 });
            }
        }
        /* v3 — flash ao comer pelota de valor: anel que se expande e some. */
        if (nexusEfeitosLigados() && p.valor >= 3 && slitherFlashes.length < 12) {
            slitherFlashes.push({ x: p.x, y: p.y, cor: p.cor, ate: performance.now() + 220 });
        }
    }
}
function slitherMatarCobra(cobra, causa) {
    if (!cobra.viva) return;
    /* v2 — proteção inicial: a cobra protegida não morre (o anel de
       escudo some quando o tempo acaba; a colisão volta a valer). */
    if (performance.now() < cobra.protecaoAte) return;
    cobra.viva = false;
    cobra.turbo = false;
    /* v3 — a posição da morte fica marcada por 4 s: os bots vão comer
       a massa que ela deixou (antes ninguém reagia a uma morte). */
    slitherUltimaMortePos = { x: cobra.x, y: cobra.y, ate: performance.now() + 4000 };
    /* o corpo vira um monte de pelotas para comer — v2: pelotas de
       valor pelo tamanho da cobra morta (cobra grande deixa massa
       que vale mais: a cada 12 pontos uma pelota 3, e a cabeça vira
       uma pelota 5). */
    let soltas = 0;
    for (let i = 0; i < cobra.pontos.length && soltas < 110; i += 3) {
        slitherSpawnPelotaEm(cobra.pontos[i].x, cobra.pontos[i].y, (i % 12 === 0 && cobra.comprimento > 150) ? 3 : 1, cobra.cor);
        soltas++;
    }
    slitherSpawnPelotaEm(cobra.x, cobra.y, cobra.comprimento > 150 ? 5 : 1, cobra.cor);
    if (causa && causa.de && causa.de.viva && causa.de !== cobra) {
        /* v3 — sequência de abates: matar de novo em até 10 s vale mais
           (1º +25, 2º +35, 3º +50, 4º+ +75). Antes todo abate valia +25. */
        const agora = performance.now();
        const k = causa.de;
        k.sequenciaAbates = agora < k.sequenciaAte ? k.sequenciaAbates + 1 : 1;
        k.sequenciaAte = agora + 10000;
        const bonus = SLITHER_ABATE_BONUS[Math.min(k.sequenciaAbates - 1, SLITHER_ABATE_BONUS.length - 1)];
        k.abates++;
        k.score += bonus;
        if (k.ehJogador) {
            score = k.score; coinsThisRun += 5;
            /* v3 — recompensa do abate na tela: o jogador vê o +25 (ou a sequência). */
            slitherMostrarToast(k.sequenciaAbates > 1
                ? `🎯 ABATE EM SEQUÊNCIA ×${k.sequenciaAbates}! +${bonus} pontos — ${cobra.nome} virou bolinhas!`
                : `🎯 ABATE! +${bonus} pontos — ${cobra.nome} virou bolinhas!`, 2200);
        }
    }
    if (cobra.ehJogador) {
        slitherUltimaMorte = { causa: (causa && causa.tipo) || '?', de: (causa && causa.de && causa.de.nome) || null, x: Math.round(cobra.x), y: Math.round(cobra.y), tempo: Math.round(gameTime) };
        slitherFimDeJogo(causa);
    } else {
        cobra.respawnEm = performance.now() + 3000;
    }
}
function slitherVerificarColisoes() {
    const vivas = slitherCobras.filter(c => c.viva);
    for (const a of vivas) {
        if (!a.viva) continue;
        /* cabeça com cabeça: as duas morrem */
        for (const b of vivas) {
            if (b === a || !b.viva) continue;
            const dx = a.x - b.x, dy = a.y - b.y;
            const soma = a.raio + b.raio - 2;
            if (dx * dx + dy * dy < soma * soma) {
                slitherMatarCobra(a, { tipo: 'cabeca', de: b });
                slitherMatarCobra(b, { tipo: 'cabeca', de: a });
            }
        }
        if (!a.viva) continue;
        /* cabeça no corpo de OUTRA cobra (o próprio corpo não mata) */
        for (const b of vivas) {
            if (b === a || !b.viva) continue;
            let distAcum = 0;
            for (let i = 1; i < b.pontos.length; i++) {
                const p = b.pontos[i];
                distAcum += Math.hypot(p.x - b.pontos[i - 1].x, p.y - b.pontos[i - 1].y);
                if (distAcum < 26) continue; /* região da cabeça: o choque de cabeças já cobre */
                const dx = a.x - p.x, dy = a.y - p.y;
                if (dx > 32 || dx < -32 || dy > 32 || dy < -32) continue;
                const soma = a.raio + b.raio * 0.85;
                if (dx * dx + dy * dy < soma * soma) {
                    slitherMatarCobra(a, { tipo: 'corpo', de: b });
                    break;
                }
            }
            if (!a.viva) break;
        }
    }
}
function slitherRespawnBots(agora) {
    for (let i = 0; i < slitherCobras.length; i++) {
        const c = slitherCobras[i];
        if (!c.ehJogador && !c.viva && c.respawnEm && agora >= c.respawnEm) {
            const novo = slitherCriarBot();
            /* v3 — o renascido nasce com escudo curto (1,5 s): sem isso
               ele podia morrer no mesmo segundo em que voltava, e o
               jogador via o bot "sumir" sem voltar. */
            novo.protecaoAte = agora + SLITHER_RESPAWN_PROTECAO_MS;
            slitherCobras[i] = novo;
            slitherRespawns++;
        }
    }
}

function slitherAtualizar(dt, agora) {
    slitherControlarJogador(agora);
    /* ONDA 1 — subpassos de colisão: em turbo (260 px/s) duas cobras
       em rota de choque andam 520 px/s uma contra a outra — num quadro
       de 50 ms isso é 26 px, mais que a menor soma de raios de cabeça
       (16 px), e a colisão podia ser pulada. Divide o passo em n
       subpassos de no máximo 9,6 px de aproximação relativa (60% da
       menor soma) e move + drena o turbo + come pelotas + verifica a
       colisão em cada um (n=1 a 60 fps). Controle, respawn e câmera
       continuam uma vez por quadro, fora do laço. */
    const nSub = Math.min(4, Math.max(1, Math.ceil(520 * dt / 9.6)));
    const dts = dt / nSub;
    for (let s = 0; s < nSub; s++) {
        for (const c of slitherCobras) {
            if (!c.viva) continue;
            if (c.controlador === 'bot') slitherDecidirBot(c, agora);
            slitherMoverCobra(c, dts);
            slitherTurboDreno(c, dts);
            slitherComerPelotas(c);
        }
        slitherVerificarColisoes();
        if (!slitherJogador || !slitherJogador.viva) break; /* jogador morto: a partida acabou */
    }
    slitherRespawnBots(agora);
    /* v3 — rede de segurança do respawn: se por qualquer caminho a
       lista de bots ficar menor que o esperado (morte fora da arena,
       morte durante a proteção, morte com o jogador morto, etc.),
       repõe até completar — nenhum bot some para sempre. */
    let nBots = 0;
    for (const c of slitherCobras) if (!c.ehJogador) nBots++;
    while (nBots < SLITHER_BOT_QTD) { slitherCobras.push(slitherCriarBot()); nBots++; }
    slitherCompletarPelotas();
    if (agora >= slitherProximaDouradaEm) slitherSpawnDourada();
    /* câmera: segue a cabeça do jogador, suave */
    const jog = slitherJogador;
    if (jog && jog.viva) {
        const k = 1 - Math.exp(-4.5 * dt);
        slitherCam.x += (jog.x - slitherCam.x) * k;
        slitherCam.y += (jog.y - slitherCam.y) * k;
    }
    /* v3 — bônus de sobrevivência: +1 ponto a cada 5 s vivo (só o
       jogador; os bots não precisam de placar de sobrevivência). */
    if (jog && jog.viva && agora - jog.ultimoBonusSobrevivenciaEm >= 5000) {
        jog.ultimoBonusSobrevivenciaEm = agora;
        jog.score += 1;
        jog.bonusSobrevivencia++;
        score = jog.score;
        if (slitherFlutuantes.length < 6) slitherFlutuantes.push({ x: jog.x, y: jog.y - jog.raio - 10, txt: '+1', ate: agora + 850 });
    }
    if (jog) score = jog.score;
    /* v2 — efeitos expiram sozinhos (faíscas voam, textos sobem). */
    if (slitherFaiscas.length) {
        slitherFaiscas = slitherFaiscas.filter(f => agora < f.ate);
        for (const f of slitherFaiscas) { f.x += f.dx * dt; f.y += f.dy * dt; }
    }
    if (slitherFlutuantes.length) slitherFlutuantes = slitherFlutuantes.filter(f => agora < f.ate);
    /* v3 — flashes expiram sozinhos (220 ms). */
    if (slitherFlashes.length) slitherFlashes = slitherFlashes.filter(f => agora < f.ate);
}

/* ---------- desenho ---------- */
function slitherRedimensionar() {
    const r = cv.getBoundingClientRect();
    slitherView.w = r.width;
    slitherView.h = r.height;
}
function slitherParaTela(x, y) {
    return [x - slitherCam.x + slitherView.w / 2, y - slitherCam.y + slitherView.h / 2];
}
/* REMODEL GRUPO 5 (28/12/2026) — ramos de desenho por skin da Arena.
   A Arena não tinha ligação com o botão EFEITOS (as pulsações dela —
   pelotas, anel de proteção — usam performance.now() direto e seguem
   assim, sem tocar). Os detalhes NOVOS das skins seguem a convenção
   do jogo: tSkin = nexusEfeitosLigados() ? Date.now() : 0 — com
   EFEITOS desligado tudo congela no quadro determinístico (fase 0),
   o que também deixa as capturas do DEPOIS determinísticas.
   Desempenho: nenhum gradiente novo por quadro (só traços e arcos com
   cor sólida + alpha, sobre o mesmo Path2D do corpo); nenhum blur por
   segmento; as linhas paralelas são 1 Path2D por cobra; os
   pontinhos são amostrados com teto de ~14 por cobra. */
let slitherPathAtual = null; /* Path2D do corpo da cobra sendo desenhada */
/* fase de animação das skins da Arena (0 com EFEITOS desligado) */
function slitherTempoSkin() {
    return (typeof nexusEfeitosLigados === 'function' && nexusEfeitosLigados()) ? Date.now() : 0;
}
/* hash determinístico por índice (0..1): espalha os pontinhos sem sorteio */
function slitherHash(i) {
    const h = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    return h - Math.floor(h);
}
/* Linha paralela ao corpo: Path2D pelos pontos da cobra (cabeça + 1 a
   cada 2 elos do rastro, como o traço do corpo), deslocada na
   perpendicular por desloc(i) px (constante ou seno). A normal é
   sempre o mesmo lado do sentido do movimento, então a linha não
   troca de lado nas curvas. */
function slitherLinhaParalela(c, desloc) {
    const p = new Path2D();
    const pts = c.pontos;
    const n = pts.length;
    const ponto = (k) => (k < 0 ? { x: c.x, y: c.y } : pts[Math.min(k, n - 1)]);
    let primeiro = true;
    for (let i = -1; i < n; i += 2) {
        const a = ponto(i - 1), b = ponto(i + 1);
        let dx = b.x - a.x, dy = b.y - a.y;
        const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
        const off = desloc(i + 1);
        const q = ponto(i);
        const [sx, sy] = slitherParaTela(q.x - dy * off, q.y + dx * off);
        if (primeiro) { p.moveTo(sx, sy); primeiro = false; }
        else p.lineTo(sx, sy);
    }
    return p;
}
/* Pontinhos amostrados ao longo do corpo (cabeça + rastro), no máximo
   ~14 por cobra: {x, y} em tela + índice original (para o hash). */
function slitherAmostraPontos(c, teto) {
    const pts = c.pontos;
    const passo = Math.max(2, Math.floor((pts.length + 1) / (teto || 14)));
    const out = [];
    for (let i = -1; i < pts.length; i += passo) {
        const q = i < 0 ? { x: c.x, y: c.y } : pts[i];
        const [sx, sy] = slitherParaTela(q.x, q.y);
        out.push({ x: sx, y: sy, i: i + 1 });
    }
    return out;
}
/* Detalhes POR BAIXO do corpo (só brilhos largos: o corpo cobre o
   centro e sobra o halo ao redor). Chamado depois do contorno preto
   e antes do gradiente do corpo. */
function slitherDetalheArenaBase(c) {
    const r = c.raio;
    const id = c.skinId;
    if (id === 'limao') {
        ctx.strokeStyle = 'rgba(190,255,0,.20)';
        ctx.lineWidth = r * 3.4;
    } else if (id === 'rosa') {
        ctx.strokeStyle = 'rgba(255,92,225,.20)';
        ctx.lineWidth = r * 3.4;
    } else if (id === 'fogo') {
        ctx.strokeStyle = 'rgba(255,90,20,.16)';
        ctx.lineWidth = r * 2.9;
    } else if (id === 'dourada') {
        ctx.strokeStyle = 'rgba(255,190,60,.14)';
        ctx.lineWidth = r * 2.8;
    } else {
        return;
    }
    ctx.stroke(slitherPathAtual);
}
/* Detalhes POR CIMA do corpo. Chamado depois do brilho central e da
   passada de listras (que só roda sem skinId). */
function slitherDetalheArenaTopo(c, t) {
    const r = c.raio;
    const id = c.skinId;
    if (!id) return;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (id === 'verde') {
        /* escamas: 2 fileiras de pontinhos escuros ao longo do corpo */
        ctx.strokeStyle = 'rgba(8,60,28,.5)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([2.5, 7]);
        ctx.stroke(slitherLinhaParalela(c, () => r * 0.45));
        ctx.stroke(slitherLinhaParalela(c, () => -r * 0.45));
        ctx.setLineDash([]);
        /* nervura central + fio de luz na borda (rim light) */
        ctx.strokeStyle = 'rgba(0,60,25,.6)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherPathAtual);
        ctx.strokeStyle = 'rgba(220,255,230,.5)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherLinhaParalela(c, () => r * 0.62));
    } else if (id === 'fogo') {
        /* núcleo quente no centro do corpo */
        ctx.strokeStyle = 'rgba(255,190,60,.85)';
        ctx.lineWidth = Math.max(2, r * 0.85);
        ctx.stroke(slitherPathAtual);
        /* brasas ao longo do corpo (posições fixas por índice; só o
           alpha pulsa com EFEITOS ligado) */
        const pts = slitherAmostraPontos(c, 14);
        for (const p of pts) {
            const h = slitherHash(p.i);
            const pulso = t ? 0.55 + 0.45 * Math.sin(t / 280 + p.i * 1.7) : 0.8;
            const off = (h - 0.5) * r * 1.1;
            ctx.globalAlpha = pulso;
            ctx.fillStyle = h < 0.33 ? '#ffd166' : h < 0.66 ? '#ff6b35' : '#fff3b0';
            ctx.beginPath();
            ctx.arc(p.x + off * 0.7, p.y - Math.abs(off) * 0.4, 1.2 + h * 1.3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        /* chama na nuca: 1 língua atrás da cabeça, com núcleo amarelo */
        const [hx, hy] = slitherParaTela(c.x, c.y);
        const ex = Math.cos(c.angulo), ey = Math.sin(c.angulo);
        const bx = hx - ex * r * 1.15, by = hy - ey * r * 1.15;
        const nx = -ey, ny = ex;
        ctx.fillStyle = '#ff6b35';
        ctx.beginPath();
        ctx.moveTo(bx - ex * r * 0.85, by - ey * r * 0.85);
        ctx.quadraticCurveTo(bx + nx * r * 0.55, by + ny * r * 0.55, bx, by);
        ctx.quadraticCurveTo(bx - nx * r * 0.55, by - ny * r * 0.55, bx - ex * r * 0.85, by - ey * r * 0.85);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(bx - ex * r * 0.5, by - ey * r * 0.5);
        ctx.quadraticCurveTo(bx + nx * r * 0.3, by + ny * r * 0.3, bx, by);
        ctx.quadraticCurveTo(bx - nx * r * 0.3, by - ny * r * 0.3, bx - ex * r * 0.5, by - ey * r * 0.5);
        ctx.fill();
    } else if (id === 'oceano') {
        /* onda branca serpenteando pelo corpo + 2ª onda funda */
        ctx.strokeStyle = 'rgba(255,255,255,.75)';
        ctx.lineWidth = 2.2;
        ctx.stroke(slitherLinhaParalela(c, (i) => r * 0.45 * Math.sin(i * 0.5 + (t ? t / 900 : 0))));
        ctx.strokeStyle = 'rgba(180,230,255,.35)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherLinhaParalela(c, (i) => r * 0.45 * Math.sin(i * 0.5 + Math.PI + (t ? t / 900 : 0))));
        /* espuma: bolinhas brancas ao longo do corpo */
        const pts = slitherAmostraPontos(c, 12);
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        for (const p of pts) {
            const h = slitherHash(p.i);
            ctx.beginPath();
            ctx.arc(p.x + (h - 0.5) * r, p.y + (slitherHash(p.i + 40) - 0.5) * r, 1 + h, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (id === 'uva') {
        /* textura de uva: pontinhos escuros + orvalho + fio de luz */
        ctx.strokeStyle = 'rgba(60,10,90,.4)';
        ctx.lineWidth = r * 1.2;
        ctx.setLineDash([3, 12]);
        ctx.stroke(slitherPathAtual);
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(240,220,255,.55)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherLinhaParalela(c, () => r * 0.62));
        const pts = slitherAmostraPontos(c, 12);
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        for (const p of pts) {
            const h = slitherHash(p.i);
            ctx.beginPath();
            ctx.arc(p.x + (h - 0.5) * r * 0.8, p.y + (slitherHash(p.i + 90) - 0.5) * r * 0.8, 1.1, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (id === 'limao' || id === 'rosa') {
        /* tubo de neon: núcleo quase branco no centro do corpo */
        ctx.strokeStyle = id === 'limao' ? 'rgba(245,255,200,.95)' : 'rgba(255,220,250,.95)';
        ctx.lineWidth = Math.max(2, r * 0.55);
        ctx.stroke(slitherPathAtual);
    } else if (id === 'abelha') {
        /* fio âmbar no centro, unindo as bandas */
        ctx.strokeStyle = 'rgba(255,200,40,.6)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherPathAtual);
        /* asas translúcidas atrás da cabeça (batem devagar com EFEITOS) */
        const [hx, hy] = slitherParaTela(c.x, c.y);
        const ex = Math.cos(c.angulo), ey = Math.sin(c.angulo);
        const flap = t ? Math.sin(t / 240) * 0.18 : 0;
        ctx.save();
        ctx.translate(hx - ex * r * 0.5, hy - ey * r * 0.5);
        ctx.rotate(c.angulo);
        ctx.fillStyle = 'rgba(255,255,255,.38)';
        for (const s of [-1, 1]) {
            ctx.save();
            ctx.rotate(s * (0.85 + flap * s));
            ctx.beginPath();
            ctx.ellipse(-r * 0.55, 0, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
        /* ferrão na ponta do rabo */
        const pts = c.pontos;
        const rabo = pts[pts.length - 1] || { x: c.x, y: c.y };
        const pen = pts[Math.max(0, pts.length - 3)] || { x: c.x, y: c.y };
        let dx = rabo.x - pen.x, dy = rabo.y - pen.y;
        const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
        const [tx, ty] = slitherParaTela(rabo.x, rabo.y);
        ctx.fillStyle = '#1a1a2e';
        ctx.beginPath();
        ctx.moveTo(tx + dx * r * 1.0, ty + dy * r * 1.0);
        ctx.lineTo(tx - dy * r * 0.35, ty + dx * r * 0.35);
        ctx.lineTo(tx + dy * r * 0.35, ty - dx * r * 0.35);
        ctx.closePath();
        ctx.fill();
    } else if (id === 'menta') {
        /* 2ª listra mais clara por cima das bandas, com outro passo:
           as listras ganham variação ao longo do corpo */
        ctx.strokeStyle = 'rgba(215,245,220,.7)';
        ctx.lineWidth = r * 1.2;
        ctx.setLineDash([4, 28]);
        ctx.lineDashOffset = 14;
        ctx.stroke(slitherPathAtual);
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
        /* folhinhas de menta ao longo do corpo */
        const pts = slitherAmostraPontos(c, 6);
        for (const p of pts) {
            const h = slitherHash(p.i);
            ctx.save();
            ctx.translate(p.x, p.y + (h - 0.5) * r * 0.9);
            ctx.rotate((h - 0.5) * 1.2);
            ctx.fillStyle = 'rgba(216,243,220,.85)';
            ctx.beginPath();
            ctx.ellipse(0, 0, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(20,120,80,.6)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-r * 0.35, 0);
            ctx.lineTo(r * 0.35, 0);
            ctx.stroke();
            ctx.restore();
        }
        /* frescor: fio claro no centro */
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherPathAtual);
    } else if (id === 'sangue') {
        /* brilho molhado: faixa clara larga no centro */
        ctx.strokeStyle = 'rgba(255,255,255,.28)';
        ctx.lineWidth = Math.max(2, r * 0.9);
        ctx.stroke(slitherPathAtual);
        /* veias escuras serpenteando pelo corpo (2, em fases opostas) */
        ctx.strokeStyle = 'rgba(120,0,20,.75)';
        ctx.lineWidth = 1.8;
        ctx.stroke(slitherLinhaParalela(c, (i) => r * 0.35 * Math.sin(i * 0.45 + (t ? t / 1100 : 0))));
        ctx.strokeStyle = 'rgba(120,0,20,.5)';
        ctx.lineWidth = 1.4;
        ctx.stroke(slitherLinhaParalela(c, (i) => r * 0.35 * Math.sin(i * 0.45 + Math.PI + (t ? t / 1100 : 0))));
        /* profundidade: bordas mais escuras nas laterais do corpo */
        ctx.strokeStyle = 'rgba(90,0,15,.5)';
        ctx.lineWidth = 1.5;
        ctx.stroke(slitherLinhaParalela(c, () => r * 0.75));
        ctx.stroke(slitherLinhaParalela(c, () => -r * 0.75));
    } else if (id === 'dourada') {
        /* ouro metálico: faixa especular que desliza pelo corpo
           (parada com EFEITOS desligado) + bordas douradas escuras.
           Período 116 px (~o comprimento da cobra ao nascer): há
           sempre uma faixa visível — com período 286 a faixa passava
           ~60% do tempo fora do corpo e o brilho sumia. */
        ctx.strokeStyle = 'rgba(255,245,200,.55)';
        ctx.lineWidth = Math.max(2, r * 1.1);
        ctx.setLineDash([26, 90]);
        ctx.lineDashOffset = t ? -((t / 12) % 116) : 0;
        ctx.lineCap = 'butt';
        ctx.stroke(slitherPathAtual);
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(120,70,20,.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke(slitherLinhaParalela(c, () => r * 0.72));
        ctx.stroke(slitherLinhaParalela(c, () => -r * 0.72));
        ctx.strokeStyle = 'rgba(255,255,255,.3)';
        ctx.lineWidth = 2;
        ctx.stroke(slitherPathAtual);
    }
}
function slitherDesenharCobra(c) {
    const [hx, hy] = slitherParaTela(c.x, c.y);
    const margem = c.comprimento + 60;
    if (hx < -margem || hx > slitherView.w + margem || hy < -margem || hy > slitherView.h + margem) return;
    const path = new Path2D();
    path.moveTo(hx, hy);
    for (let i = 0; i < c.pontos.length; i += 2) {
        const [px, py] = slitherParaTela(c.pontos[i].x, c.pontos[i].y);
        path.lineTo(px, py);
    }
    slitherPathAtual = path; /* REMODEL GRUPO 5: os detalhes por skin usam este path */
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.lineWidth = c.raio * 2 + 3;
    ctx.stroke(path);
    /* REMODEL GRUPO 5: brilho largo por baixo do corpo (só limao, rosa,
       fogo e dourada; as outras não mudam nada aqui). */
    const tSkinArena = slitherTempoSkin();
    if (c.skinId) slitherDetalheArenaBase(c);
    /* v3 — gradiente ao longo do corpo: cabeça viva, rabo mais escuro
       (1 gradiente por cobra por quadro; os tons são pré-calculados
       na criação da cobra — antes o corpo era uma cor só). */
    const rabo = c.pontos[c.pontos.length - 1] || { x: c.x, y: c.y };
    const [tx2, ty2] = slitherParaTela(rabo.x, rabo.y);
    const grad = ctx.createLinearGradient(hx, hy, tx2, ty2);
    grad.addColorStop(0, c.cor);
    grad.addColorStop(1, c.tomEscuro || c.cor);
    ctx.strokeStyle = grad;
    ctx.lineWidth = c.raio * 2;
    ctx.stroke(path);
    /* v2 — brilho leve no centro do corpo (uma passada fina mais clara
       sobre o mesmo traço: custa 1 stroke por cobra, sem gradiente).
       v4 — skins neon têm o brilho mais forte. */
    ctx.strokeStyle = c.padrao === 'neon' ? 'rgba(255,255,255,.30)' : 'rgba(255,255,255,.16)';
    ctx.lineWidth = Math.max(2, c.raio * 0.7);
    ctx.stroke(path);
    /* v4 — listras: uma passada tracejada com a segunda cor por cima
       do corpo (1 stroke por cobra, só nas skins de listras).
       REMODEL GRUPO 5: sem skinId, o comportamento antigo. Com skinId
       (abelha/menta), as bandas usam butt caps — com cap redondo o vão
       do tracejado some sob a largura do traço e a cobra fica quase
       toda escura (era o visual do ANTES da abelha) — e o resto da
       textura vive em slitherDetalheArenaTopo. */
    if (c.padrao === 'listras' && c.cor2 && !c.skinId) {
        ctx.setLineDash([16, 16]);
        ctx.strokeStyle = c.cor2;
        ctx.lineWidth = c.raio * 2;
        ctx.stroke(path);
        ctx.setLineDash([]);
    } else if (c.skinId === 'abelha' || c.skinId === 'menta') {
        ctx.setLineDash(c.skinId === 'abelha' ? [13, 13] : [10, 14]);
        ctx.strokeStyle = c.cor2;
        ctx.lineWidth = c.raio * 2;
        const capListras = ctx.lineCap;
        ctx.lineCap = 'butt';
        ctx.stroke(path);
        ctx.lineCap = capListras;
        ctx.setLineDash([]);
    }
    /* REMODEL GRUPO 5: detalhes por skin por cima do corpo. */
    if (c.skinId) slitherDetalheArenaTopo(c, tSkinArena);
    /* v3 — rastro de turbo mais bonito: pontos maiores e mais visíveis atrás do rabo. */
    if (c.turbo) {
        const n = Math.min(8, c.pontos.length - 1);
        for (let i = 0; i < n; i++) {
            const idx = c.pontos.length - 1 - i * 2;
            if (idx < 0) break;
            const [tx, ty] = slitherParaTela(c.pontos[idx].x, c.pontos[idx].y);
            ctx.fillStyle = c.cor;
            ctx.globalAlpha = 0.45 * (1 - i / n);
            ctx.beginPath();
            ctx.arc(tx, ty, Math.max(2.5, c.raio * (0.85 - i * 0.07)), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }
    /* v2 — brilho na cabeça: halo radial suave (1 gradiente por cobra).
       v4 — skins neon têm o halo mais forte. */
    const halo = ctx.createRadialGradient(hx, hy, c.raio * 0.4, hx, hy, c.raio * 2.4);
    halo.addColorStop(0, c.cor);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    /* REMODEL GRUPO 5: halo por skin — neon de verdade e fogo/dourada
       mais quentes; o resto mantém o comportamento antigo. */
    const slitherHaloPorSkin = { fogo: 0.45, limao: 0.6, rosa: 0.6, dourada: 0.38, oceano: 0.32 };
    ctx.globalAlpha = slitherHaloPorSkin[c.skinId] || (c.padrao === 'neon' ? 0.5 : 0.28);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(hx, hy, c.raio * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    /* cabeça + olhos */
    ctx.fillStyle = c.cor;
    ctx.beginPath();
    ctx.arc(hx, hy, c.raio, 0, Math.PI * 2);
    ctx.fill();
    const ex = Math.cos(c.angulo), ey = Math.sin(c.angulo);
    const pxn = -ey, pyn = ex;
    for (const s of [-1, 1]) {
        const ox = hx + ex * c.raio * 0.45 + pxn * s * c.raio * 0.45;
        const oy = hy + ey * c.raio * 0.45 + pyn * s * c.raio * 0.45;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(2, c.raio * 0.32), 0, Math.PI * 2); /* v3: olhos maiores e mais visíveis (era 0.26) */
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(ox + ex * c.raio * 0.14, oy + ey * c.raio * 0.14, Math.max(1.1, c.raio * 0.16), 0, Math.PI * 2); /* v3: pupila maior e mais à frente */
        ctx.fill();
        /* v3 — brilho no olho: pontinho branco para o olhar ter vida. */
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.beginPath();
        ctx.arc(ox + ex * c.raio * 0.18 - pxn * s * c.raio * 0.08, oy + ey * c.raio * 0.18 - pyn * s * c.raio * 0.08, Math.max(0.7, c.raio * 0.07), 0, Math.PI * 2);
        ctx.fill();
    }
    /* nome da cobra */
    ctx.font = '700 11px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = c.ehJogador ? '#7cffb2' : 'rgba(255,255,255,.85)';
    ctx.fillText(c.nome, hx, hy - c.raio - 8);
    /* v2 — anel de proteção: a cobra protegida mostra um escudo ciano
       pulsando ao redor da cabeça (só enquanto a proteção vale). */
    if (performance.now() < c.protecaoAte) {
        const pulso = 1 + Math.sin(performance.now() / 180) * 0.08;
        ctx.strokeStyle = 'rgba(76,201,240,.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(hx, hy, (c.raio + 9) * pulso, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(76,201,240,.9)';
        ctx.font = '700 10px "Space Grotesk", sans-serif';
        ctx.fillText('🛡 PROTEGIDO', hx, hy + c.raio + 18);
    }
}
function slitherDraw() {
    if (!slitherView.w) slitherRedimensionar();
    const view = slitherView;
    /* v4 — o tema da Arena Snake manda na arena (fundo, grade, borda,
       zonas e brilho das pelotas); o tema do modo clássico não entra aqui. */
    const temaSl = slitherTemaAtual();
    const agora = performance.now();
    ctx.clearRect(0, 0, view.w, view.h);
    ctx.fillStyle = temaSl.fundo;
    ctx.fillRect(0, 0, view.w, view.h);
    /* v2 — zonas da arena: manchas de cor suave com nome, para o mapa
       ter identidade (só as visíveis na tela; 1 fill por zona).
       v4 — as cores das zonas vêm do tema da Arena Snake. */
    ctx.textAlign = 'center';
    for (let zi = 0; zi < SLITHER_ZONAS.length; zi++) {
        const z = SLITHER_ZONAS[zi];
        const [zx, zy] = slitherParaTela(z.x, z.y);
        if (zx < -z.r || zx > view.w + z.r || zy < -z.r || zy > view.h + z.r) continue;
        ctx.fillStyle = temaSl.zonas[zi] || z.cor;
        ctx.beginPath();
        ctx.arc(zx, zy, z.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.20)';
        ctx.font = '700 13px "Space Grotesk", sans-serif';
        ctx.fillText(z.nome, zx, zy - z.r * 0.55);
    }
    /* grade de pontos do mundo (só a parte visível) */
    const ESP = 130;
    const x0 = Math.floor((slitherCam.x - view.w / 2) / ESP) * ESP;
    const y0 = Math.floor((slitherCam.y - view.h / 2) / ESP) * ESP;
    ctx.fillStyle = temaSl.grade;
    for (let gx = x0; gx < slitherCam.x + view.w / 2 + ESP; gx += ESP) {
        for (let gy = y0; gy < slitherCam.y + view.h / 2 + ESP; gy += ESP) {
            const [sx, sy] = slitherParaTela(gx, gy);
            ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
        }
    }
    /* borda da arena (círculo) — só desenha se estiver na tela.
       v2: anel com glow — halo largo e suave por fora, anel branco
       e linha do tema por dentro. v4: a cor da borda vem do tema
       da Arena Snake. */
    const [bcx, bcy] = slitherParaTela(0, 0);
    const distBorda = Math.hypot(bcx - view.w / 2, bcy - view.h / 2);
    if (distBorda < SLITHER_ARENA_R + Math.hypot(view.w, view.h) / 2) {
        ctx.globalAlpha = 0.10;
        ctx.strokeStyle = temaSl.borda;
        ctx.lineWidth = 30;
        ctx.beginPath();
        ctx.arc(bcx, bcy, SLITHER_ARENA_R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,.22)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(bcx, bcy, SLITHER_ARENA_R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = temaSl.borda;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bcx, bcy, SLITHER_ARENA_R, 0, Math.PI * 2);
        ctx.stroke();
    }
    /* pelotas (só as visíveis) — v2: halo leve em todas e anel pulsante
       na dourada, para as pelotas de valor saltarem aos olhos.
       v4: o halo segue o brilho do tema; pelotas grandes e gigantes
       ganham núcleo branco e anel pulsante (a gigante é rosa-choque,
       a dourada continua amarela). */
    for (const p of slitherPelotas) {
        const [sx, sy] = slitherParaTela(p.x, p.y);
        if (sx < -20 || sx > view.w + 20 || sy < -20 || sy > view.h + 20) continue;
        const pulso = 1 + Math.sin(agora / 280 + p.semente) * 0.12;
        ctx.globalAlpha = Math.min(0.6, (p.valor >= 3 ? 0.35 : 0.18) * temaSl.halo);
        ctx.fillStyle = p.cor;
        ctx.beginPath();
        ctx.arc(sx, sy, p.r * 2.1 * pulso, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.cor;
        ctx.beginPath();
        ctx.arc(sx, sy, p.r * pulso, 0, Math.PI * 2);
        ctx.fill();
        if (p.valor >= 5) {
            ctx.fillStyle = 'rgba(255,255,255,.85)';
            ctx.beginPath();
            ctx.arc(sx, sy, p.r * 0.45 * pulso, 0, Math.PI * 2);
            ctx.fill();
        }
        if (p.valor >= 10) {
            ctx.strokeStyle = p.tamanho === 'dourada' ? 'rgba(255,209,102,.85)' : 'rgba(255,92,138,.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, p.r * 2.4 * pulso, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    /* v2 — faíscas e textos flutuantes (efeitos de comer). */
    for (const f of slitherFaiscas) {
        const [fx, fy] = slitherParaTela(f.x, f.y);
        if (fx < -10 || fx > view.w + 10 || fy < -10 || fy > view.h + 10) continue;
        ctx.globalAlpha = Math.max(0, (f.ate - agora) / 400);
        ctx.fillStyle = f.cor;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* v3 — flashes de comer pelota de valor: anel que se expande e some. */
    for (const f of slitherFlashes) {
        const [fx, fy] = slitherParaTela(f.x, f.y);
        if (fx < -30 || fx > view.w + 30 || fy < -30 || fy > view.h + 30) continue;
        const prog = 1 - (f.ate - agora) / 220;
        ctx.globalAlpha = Math.max(0, 0.8 * (1 - prog));
        ctx.strokeStyle = f.cor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(fx, fy, 6 + prog * 22, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.font = '700 13px "Space Grotesk", sans-serif';
    for (const f of slitherFlutuantes) {
        const [fx, fy] = slitherParaTela(f.x, f.y - (850 - (f.ate - agora)) * 0.05);
        if (fx < -20 || fx > view.w + 20 || fy < -20 || fy > view.h + 20) continue;
        ctx.globalAlpha = Math.max(0, (f.ate - agora) / 850);
        ctx.fillStyle = '#fff';
        ctx.fillText(f.txt, fx, fy);
    }
    ctx.globalAlpha = 1;
    /* cobras */
    for (const c of slitherCobras) {
        if (c.viva) slitherDesenharCobra(c);
    }
}

/* ---------- HUD + ranking ao vivo ---------- */
function slitherRenderRanking() {
    const el = $('slitherRanking');
    if (!el) return;
    const vivos = slitherCobras.filter(c => c.viva)
        .sort((a, b) => b.comprimento - a.comprimento);
    const lista = vivos.slice(0, 6);
    /* v3 — o jogador sempre aparece no ranking, mesmo fora do top 6
       (com 8 bots ele podia sumir da lista: antes eram 6 cobras no
       total e ele sempre cabia). */
    const jog = slitherJogador;
    if (jog && jog.viva && !lista.includes(jog)) lista.push(jog);
    el.innerHTML = '<span class="slither-rank-titulo">RANKING DA PARTIDA · AO VIVO</span>' +
        lista.map((c) => {
            const pos = vivos.indexOf(c) + 1;
            const nomeSeguro = String(c.nome || 'Jogador').replace(/[<>&]/g, '');
            return `<div class="slither-rank-linha${c.ehJogador ? ' eu' : ''}"><span class="slither-rank-nome">${pos}. ${nomeSeguro}</span><b>${Math.round(c.comprimento)}</b></div>`;
        }).join('');
}
function slitherAtualizarHud(agora) {
    const jog = slitherJogador;
    if (!jog) return;
    if (agora - slitherUltimaHud >= 250) {
        slitherUltimaHud = agora;
        $('score').textContent = jog.score;
        $('time').textContent = Math.floor(gameTime) + 's';
        $('lvl').textContent = 'Tam. ' + Math.round(jog.comprimento);
        const label = document.querySelector('#wrap label');
        const botsVivos = slitherCobras.filter(c => !c.ehJogador && c.viva).length;
        /* etiqueta curta de propósito: no celular ela divide o topo com o
           ranking da partida — o texto longo passava por baixo dele. */
        if (label) label.textContent = `ARENA SNAKE · OFFLINE · ${botsVivos} BOTS`;
    }
    if (agora - slitherUltimoRank >= 500) {
        slitherUltimoRank = agora;
        slitherRenderRanking();
    }
    /* v2 — o toast de abate some sozinho depois de ~2,2 s. */
    if (slitherToastAte && agora >= slitherToastAte) {
        slitherToastAte = 0;
        const toastEl = $('toastEvento');
        if (toastEl) toastEl.classList.add('hide');
    }
}

/* ---------- loop próprio ---------- */
function slitherLoop(now) {
    if (!run || !slitherAtivo) return;
    requestAnimationFrame(slitherLoop);
    nexusFpsFrames++;
    if (!nexusFpsStartedAt) nexusFpsStartedAt = now;
    if (now - nexusFpsStartedAt >= 500) {
        const fpsEl = $('nexusFPSValor');
        if (fpsEl) fpsEl.textContent = Math.round(nexusFpsFrames * 1000 / (now - nexusFpsStartedAt));
        nexusFpsFrames = 0;
        nexusFpsStartedAt = now;
    }
    if (paused) { slitherUltimoTick = now; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - slitherUltimoTick) / 1000));
    slitherUltimoTick = now;
    gameTime = Math.max(0, (now - start - totalPaused) / 1000);
    slitherAtualizar(dt, now);
    slitherDraw();
    slitherAtualizarHud(now);
}

/* ---------- controles de ponteiro (mouse/toque) ---------- */
(function slitherLigarControles() {
    cv.addEventListener('pointermove', e => {
        if (!slitherAtivo) return;
        const r = cv.getBoundingClientRect();
        slitherPonteiro.x = e.clientX - r.left;
        slitherPonteiro.y = e.clientY - r.top;
        slitherPonteiro.ativo = true;
        slitherTeclaAte = 0; /* o mouse volta a comandar */
    });
    cv.addEventListener('pointerdown', e => {
        if (!slitherAtivo) return;
        const r = cv.getBoundingClientRect();
        slitherPonteiro.x = e.clientX - r.left;
        slitherPonteiro.y = e.clientY - r.top;
        slitherPonteiro.ativo = true;
        slitherPonteiro.pressionado = true;
        slitherTeclaAte = 0;
    });
    const soltarPonteiro = () => { slitherPonteiro.pressionado = false; };
    cv.addEventListener('pointerup', soltarPonteiro);
    cv.addEventListener('pointercancel', soltarPonteiro);
    cv.addEventListener('pointerleave', soltarPonteiro);
    /* se a janela perder o foco com o turbo segurado (Alt+Tab), nenhum
       pointerup/keyup chega — limpa tudo para o turbo não ficar preso. */
    window.addEventListener('blur', () => {
        slitherPonteiro.pressionado = false;
        slitherTurboBotao = false;
        slitherTurboTecla = false;
        const btn = $('slitherTurbo');
        if (btn) btn.classList.remove('ligado');
    });
    const btn = $('slitherTurbo');
    if (btn) {
        btn.addEventListener('pointerdown', e => { e.preventDefault(); slitherTurboBotao = true; btn.classList.add('ligado'); });
        const soltarBotao = () => { slitherTurboBotao = false; btn.classList.remove('ligado'); };
        btn.addEventListener('pointerup', soltarBotao);
        btn.addEventListener('pointercancel', soltarBotao);
        btn.addEventListener('pointerleave', soltarBotao);
    }
})();

/* =========================================================
   NEXUS ARENA SNAKE — V4: ABA PRÓPRIA DA ARENA SNAKE
   Resumo do modo, recorde e ranking locais (do ranking geral,
   filtrado por modo 'Arena Snake'), botão de jogar, online (só o
   botão — Fase 2), criar sala (só o código — Fase 2), skins e
   temas. Nada aqui toca nos 9 modos clássicos, História,
   conquistas, missões ou Supabase.
   ========================================================= */

/* --- dados locais da Arena Snake (ranking geral, filtrado) --- */
function slitherDadosLocais() {
    const partidas = (Array.isArray(rank) ? rank : []).filter(r => r && r.modo === 'Slither' && Number.isFinite(Number(r.score)));
    partidas.sort((a, b) => (b.score !== a.score) ? b.score - a.score : (b.time || 0) - (a.time || 0));
    return {
        melhor: partidas.length ? Math.max(...partidas.map(r => Number(r.score))) : 0,
        partidas: partidas.length,
        top: partidas.slice(0, 5)
    };
}

/* --- skins: grade + seleção --- */
/* REMODEL GRUPO 5: a miniatura acompanha o novo visual de cada skin
   (núcleo claro no neon, chama no fogo, metal multi-parada na dourada,
   bandas mais legíveis na abelha/menta); o fallback genérico continua
   para qualquer skin sem ramo próprio. */
function slitherMiniSkin(skin) {
    const MINIS = {
        verde: 'linear-gradient(90deg, #a9f5c8, #4ade80 40%, #1f7a4d)',
        fogo: 'linear-gradient(90deg, #ffd166, #ff6b35 45%, #c9184a)',
        oceano: 'linear-gradient(90deg, #a5ecff, #4cc9f0 45%, #3a0ca3)',
        uva: 'linear-gradient(90deg, #e0aaff, #c77dff 45%, #5a189a)',
        limao: 'linear-gradient(90deg, #f4ffd6, #ccff00 45%, #588157)',
        rosa: 'linear-gradient(90deg, #ffd6f5, #ff5ce1 45%, #9d4edd)',
        abelha: 'repeating-linear-gradient(90deg, #ffd60a 0 8px, #22223b 8px 16px)',
        menta: 'repeating-linear-gradient(90deg, #80ed99 0 8px, #2ec4b6 8px 16px)',
        sangue: 'linear-gradient(90deg, #ff8fa3, #ff5e7a 45%, #a4133c)',
        dourada: 'linear-gradient(90deg, #fff3c4, #ffd166 35%, #f4a261 60%, #9c6644)'
    };
    if (MINIS[skin.id]) return MINIS[skin.id];
    if (skin.padrao === 'listras' && skin.cor2) return `repeating-linear-gradient(90deg, ${skin.cor} 0 7px, ${skin.cor2} 7px 14px)`;
    return `linear-gradient(90deg, ${skin.cor}, ${skin.tomEscuro})`;
}
function slitherRenderSkins() {
    const grid = $('slitherSkinsGrid');
    if (!grid) return;
    const atual = slitherSkinAtual().id;
    grid.innerHTML = SLITHER_SKINS.map(s => `<button type="button" class="slither-opcao${s.id === atual ? ' is-selecionada' : ''}" data-skin="${s.id}" aria-pressed="${s.id === atual}"><span class="slither-opcao-mini" style="background:${slitherMiniSkin(s)}"></span><b>${s.nome}</b><small>${s.desc}</small></button>`).join('');
}
function slitherRenderTemas() {
    const grid = $('slitherTemasGrid');
    if (!grid) return;
    const atual = slitherTemaAtual().id;
    grid.innerHTML = SLITHER_TEMAS.map(t => `<button type="button" class="slither-opcao${t.id === atual ? ' is-selecionada' : ''}" data-tema="${t.id}" aria-pressed="${t.id === atual}"><span class="slither-opcao-mini" style="background:linear-gradient(135deg, ${t.fundo} 55%, ${t.borda})"></span><b>${t.nome}</b><small>${t.desc}</small></button>`).join('');
}

/* --- sala (Fase 2): só gera o código e guarda no dispositivo --- */
const SLITHER_SALA_LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; /* sem I e O, para não confundir */
function slitherGerarCodigoSala() {
    let codigo = '';
    for (let i = 0; i < 6; i++) codigo += SLITHER_SALA_LETRAS[Math.floor(Math.random() * SLITHER_SALA_LETRAS.length)];
    return codigo;
}
function slitherLerSala() {
    try {
        const bruto = localStorage.getItem('nexus_slither_sala');
        if (!bruto) return null;
        const sala = JSON.parse(bruto);
        return sala && typeof sala.codigo === 'string' && /^[A-Z]{6}$/.test(sala.codigo) ? sala : null;
    } catch (e) { return null; }
}
function slitherMostrarSala(sala) {
    const area = $('slitherSalaArea');
    if (!area) return;
    area.classList.remove('hide');
    const input = $('slitherSalaCodigo');
    if (input) input.value = sala.codigo;
    const link = $('slitherSalaLink');
    if (link) link.textContent = `https://pesquisasreais08.github.io/cobra-att/?sala=${sala.codigo}`;
    const aviso = $('slitherSalaAviso');
    if (aviso) aviso.textContent = 'As salas entram no ar junto com o online (Fase 2). O código fica guardado neste dispositivo — ele ainda não conecta ninguém.';
    const btn = $('slitherCriarSalaBtn');
    if (btn) btn.textContent = 'GERAR NOVO CÓDIGO';
}
function slitherCriarSala() {
    const sala = { codigo: slitherGerarCodigoSala(), criadoEm: new Date().toISOString() };
    try { localStorage.setItem('nexus_slither_sala', JSON.stringify(sala)); } catch (e) { /* sem storage: o código vale só na tela */ }
    slitherMostrarSala(sala);
}
async function slitherCopiarSala() {
    const sala = slitherLerSala();
    const aviso = $('slitherSalaAviso');
    if (!sala) { if (aviso) aviso.textContent = 'Crie uma sala primeiro.'; return; }
    try {
        await navigator.clipboard.writeText(sala.codigo);
        if (aviso) aviso.textContent = `Código ${sala.codigo} copiado! Envie para seus amigos — a sala entra no ar na Fase 2.`;
    } catch (e) {
        /* sem permissão de área de transferência (ou navegador sem
           suporte): seleciona o código para copiar manualmente. */
        const input = $('slitherSalaCodigo');
        if (input) { input.focus(); input.select(); }
        if (aviso) aviso.textContent = 'Não consegui copiar automaticamente — o código está selecionado, copie com Ctrl+C.';
    }
}

/* --- render da página --- */
function slitherRenderPagina() {
    const dados = slitherDadosLocais();
    if ($('slitherMelhor')) $('slitherMelhor').textContent = dados.melhor;
    if ($('slitherPartidas')) $('slitherPartidas').textContent = dados.partidas;
    const lista = $('slitherRankingLocal');
    if (lista) {
        lista.innerHTML = dados.top.length
            ? dados.top.map((r, i) => `<li><b>${Number(r.score)} pts</b> — ${(String(r.name || 'Jogador')).replace(/[<>&]/g, '')} · ${Math.floor(Number(r.time) || 0)}s</li>`).join('')
            : '<li>Jogue uma partida de Arena Snake para entrar no ranking.</li>';
    }
    slitherRenderSkins();
    slitherRenderTemas();
    const sala = slitherLerSala();
    if (sala) slitherMostrarSala(sala);
    const avisoOnline = $('slitherOnlineAviso');
    if (avisoOnline) avisoOnline.classList.add('hide');
}

/* --- liga os botões da página (chamado uma vez na inicialização) --- */
function slitherLigarPagina() {
    ligarBotao('openSlitherPage', () => showScreen('slitherPage'));
    ligarBotao('slitherJogar', () => {
        /* A Arena Snake não vira o modo salvo: o modo 2D do jogador fica
           guardado no localStorage, e só a memória usa 'Slither' durante
           a partida — voltar à Central restaura o modo 2D (ver home()). */
        mapMode = 'Slither';
        begin();
    });
    ligarBotao('slitherOnlineBtn', () => {
        const aviso = $('slitherOnlineAviso');
        if (!aviso) return;
        aviso.textContent = '🌐 O modo online chega na Fase 2 — por enquanto, jogue offline contra os 8 bots. Nenhum servidor foi chamado e nada foi conectado.';
        aviso.classList.remove('hide');
    });
    ligarBotao('slitherCriarSalaBtn', slitherCriarSala);
    ligarBotao('slitherSalaCopiarBtn', slitherCopiarSala);
    const gridSkins = $('slitherSkinsGrid');
    if (gridSkins) gridSkins.addEventListener('click', e => {
        const btn = e.target.closest('[data-skin]');
        if (!btn) return;
        slitherSalvarSkin(btn.getAttribute('data-skin'));
        slitherRenderSkins();
    });
    const gridTemas = $('slitherTemasGrid');
    if (gridTemas) gridTemas.addEventListener('click', e => {
        const btn = e.target.closest('[data-tema]');
        if (!btn) return;
        slitherSalvarTema(btn.getAttribute('data-tema'));
        slitherRenderTemas();
    });
}

/* ---------- acesso de teste (debug) ----------
   Só para os testes automatizados: ler o estado e forçar
   situações (comer, matar bot, morrer) pelo caminho real
   do jogo. Não aparece na interface. */
window.__slither = {
    get estado() {
        return {
            ativo: slitherAtivo,
            rodando: run,
            pausado: paused,
            jogador: slitherJogador ? {
                x: Math.round(slitherJogador.x), y: Math.round(slitherJogador.y),
                angulo: +slitherJogador.angulo.toFixed(2),
                comprimento: Math.round(slitherJogador.comprimento),
                score: slitherJogador.score, pelotas: slitherJogador.pelotas,
                abates: slitherJogador.abates, turbo: slitherJogador.turbo,
                bonusSobrevivencia: slitherJogador.bonusSobrevivencia, /* v3 */
                viva: slitherJogador.viva, raio: +slitherJogador.raio.toFixed(1),
                cor: slitherJogador.cor, /* v4: cor da skin aplicada */
                skinId: slitherJogador.skinId || null, /* v4 */
                padrao: slitherJogador.padrao || null, /* v4 */
                protegido: performance.now() < slitherJogador.protecaoAte /* v2 */
            } : null,
            bots: slitherCobras.filter(c => !c.ehJogador).map(c => ({
                nome: c.nome, viva: c.viva,
                x: Math.round(c.x), y: Math.round(c.y),
                angulo: +c.angulo.toFixed(2), /* v3: para medir giro */
                comprimento: Math.round(c.comprimento), score: c.score,
                personalidade: c.personalidade || null, /* v2 */
                cor: c.cor, skinId: c.skinId || null, padrao: c.padrao || null /* v4: skin do bot */
            })),
            botsEsperandoRespawn: slitherCobras.filter(c => !c.ehJogador && !c.viva).length, /* v3 */
            pelotas: slitherPelotas.length,
            /* v4: pelotas por tamanho (pequena +1, média +3, grande +5,
               gigante +10, dourada do evento) e quantas estão visíveis
               na tela agora (densidade por região da câmera). */
            pelotasPorTamanho: {
                pequena: slitherPelotas.filter(p => p.tamanho === 'pequena').length,
                media: slitherPelotas.filter(p => p.tamanho === 'media').length,
                grande: slitherPelotas.filter(p => p.tamanho === 'grande').length,
                gigante: slitherPelotas.filter(p => p.tamanho === 'gigante').length,
                dourada: slitherPelotas.filter(p => p.tamanho === 'dourada').length
            },
            pelotasVisiveis: slitherContarPelotasVisiveis(),
            skin: slitherSkinAtual().id,
            tema: slitherTemaAtual().id,
            douradas: slitherPelotas.filter(p => p.valor >= 10).length,
            respawns: slitherRespawns,
            morte: slitherUltimaMorte,
            camera: { x: Math.round(slitherCam.x), y: Math.round(slitherCam.y) },
            arenaR: SLITHER_ARENA_R,
            gameOverVisivel: !$('overlay').classList.contains('hide')
        };
    },
    mirar(angulo) {
        if (slitherJogador) {
            slitherJogador.anguloAlvo = angulo;
            slitherTeclaAte = performance.now() + 5000;
        }
    },
    turbo(ligado) { slitherTurboDebug = !!ligado; },
    mirarPonteiro(x, y) {
        slitherPonteiro.x = x; slitherPonteiro.y = y;
        slitherPonteiro.ativo = true; slitherTeclaAte = 0;
    },
    comerPelotaNaFrente() {
        if (!slitherJogador) return false;
        const j = slitherJogador;
        slitherSpawnPelotaEm(
            j.x + Math.cos(j.angulo) * (j.raio + 6),
            j.y + Math.sin(j.angulo) * (j.raio + 6), 1);
        return true;
    },
    matarBot(i) {
        /* mata o i-ésimo bot VIVO (um bot morto esperando respawn não
           conta: antes o índice pegava o primeiro da lista, vivo ou não,
           e o teste falhava quando ele já tinha morrido sozinho). */
        const vivos = slitherCobras.filter(c => !c.ehJogador && c.viva);
        const b = vivos[i];
        if (b) { slitherMatarCobra(b, { tipo: 'debug' }); return b.nome; }
        return null;
    },
    matarJogador() {
        /* morte forçada de teste: ignora a proteção inicial (o teste
           quer o Game Over, não testar o escudo — a proteção é
           testada à parte, com colisão real). */
        if (slitherJogador && slitherJogador.viva) { slitherJogador.protecaoAte = 0; slitherMatarCobra(slitherJogador, { tipo: 'debug' }); }
    },
    fimComPlacar(pontosJogador, pontosBots) {
        /* fim de partida com placar fixo (só para os testes): fixa os
           pontos do jogador e dos 8 bots e encerra pelo caminho real
           (slitherMatarCobra → slitherFimDeJogo) — a colocação e o
           recorde saem do placar fixado, não do acaso da partida. O
           loop é pausado antes, para nenhum bot comer nem pontuar
           entre fixar o placar e morrer. */
        if (!slitherJogador || !slitherAtivo || !run) return false;
        paused = true;
        slitherJogador.score = pontosJogador;
        score = pontosJogador;
        slitherCobras.filter(c => !c.ehJogador).forEach((c, i) => { c.score = Number(pontosBots[i]) || 0; });
        slitherJogador.protecaoAte = 0;
        slitherMatarCobra(slitherJogador, { tipo: 'debug' });
        return true;
    },
    semProtecao() {
        /* desliga a proteção inicial do jogador (só para os testes de
           colisão: sem isso, um choque montado nos primeiros 3 s da
           partida não mataria — que é exatamente o que a proteção faz). */
        if (slitherJogador) slitherJogador.protecaoAte = 0;
    },
    teleportarJogadorPara(x, y) {
        if (!slitherJogador) return;
        slitherJogador.x = x; slitherJogador.y = y;
        slitherJogador.pontos = [{ x, y }];
        slitherJogador.caminho = 0;
        slitherCam.x = x; slitherCam.y = y;
    },
    /* afasta os bots de um ponto (só para os testes: isola o jogador
       para testar a borda sem um bot atravessando no meio). */
    afastarBotsDe(x, y, dist) {
        for (const c of slitherCobras) {
            if (c.ehJogador || !c.viva) continue;
            if (Math.hypot(c.x - x, c.y - y) < dist) {
                const a = Math.atan2(c.y - y, c.x - x) + Math.PI;
                c.x = Math.cos(a) * 900; c.y = Math.sin(a) * 900;
                c.pontos = [{ x: c.x, y: c.y }];
                c.caminho = 0;
            }
        }
    },
    /* posiciona um bot (só para os testes de colisão): coloca o bot
       num ponto, mirando um ângulo, com o rastro refeito atrás dele. */
    posicionarBot(i, x, y, angulo) {
        const b = slitherCobras.filter(c => !c.ehJogador)[i];
        if (!b) return null;
        /* revive se estiver morto esperando respawn: o helper existe para
           montar uma colisão, e um cadáver não colide nem anda. */
        b.viva = true;
        b.respawnEm = 0;
        b.x = x; b.y = y;
        b.angulo = angulo; b.anguloAlvo = angulo;
        b.decisaoEm = performance.now() + 10000; /* IA quieta por 10 s */
        b.pontos = [];
        b.caminho = 0;
        for (let k = 1; k <= 24; k++) {
            b.pontos.push({ x: x - Math.cos(angulo) * k * 4, y: y - Math.sin(angulo) * k * 4 });
        }
        b.caminho = 24 * 4;
        return b.nome;
    },
    /* v3 — amostra dos bots para os testes medirem giro e interação
       (posição + ângulo de cada bot, vivo ou esperando respawn). */
    amostrarBots() {
        return slitherCobras.filter(c => !c.ehJogador).map(c => ({
            nome: c.nome, viva: c.viva, x: Math.round(c.x), y: Math.round(c.y),
            angulo: +c.angulo.toFixed(2), comprimento: Math.round(c.comprimento),
            personalidade: c.personalidade || null
        }));
    },
    versao: 'slither-v4'
};

/* =========================================================
   ONDA 5 — ITEM 6 · PWA / INSTALÁVEL
   Registra o service worker (sw.js) para o jogo funcionar
   offline depois da primeira visita. Totalmente guardado:
   só em http(s) (file:// não tem service worker), só se o
   navegador tiver o recurso, e qualquer falha é só um aviso
   no console — o carregamento do jogo nunca depende dele.
========================================================= */
(function registrarServiceWorkerOnda5() {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    const registrar = () => {
        navigator.serviceWorker.register('sw.js').catch((erro) => {
            console.warn('PWA: service worker não registrado (o jogo continua normal).', erro);
        });
    };
    if (document.readyState === 'complete') registrar();
    else window.addEventListener('load', registrar);
})();
if (typeof window !== 'undefined' && window.__onda5) {
    window.__onda5.pwa = {
        manifest: 'manifest.json',
        serviceWorker: 'sw.js',
        registrado: () => !!(navigator.serviceWorker && navigator.serviceWorker.controller)
    };
}
