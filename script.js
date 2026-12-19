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
        skin_ativa: skin, tema: theme, dificuldade: diff, modo: mapMode,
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
    if (p.modo && MAPMODES.includes(p.modo)) { mapMode = p.modo; localStorage.snakeMapMode = mapMode; }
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
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_diaria) {
            mesclarDiaria(usuarioLogado.user_metadata.nexus_diaria);
        }
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_cursos) {
            mesclarCursos(usuarioLogado.user_metadata.nexus_cursos);
        }
        if (usuarioLogado && usuarioLogado.user_metadata && usuarioLogado.user_metadata.nexus_curso_snake) {
            mesclarCursoSnake(usuarioLogado.user_metadata.nexus_curso_snake);
        }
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
    AuroraBorealis: [[4, 11, 24], [10, 45, 55], [24, 78, 92], [127, 238, 206]]
};
const THEME_LABEL = { NeonPulse: 'Neon Pulse', CyberVoid: 'Cyber Void', AuroraBorealis: 'Aurora Borealis' };

/* =========================================================
   DIFICULDADE
========================================================= */
const D = { Normal: [13, 1], Insano: [15, 2] };
const MULTIPLICADOR_MACA = 1;
const C = ['#00ff00', '#0096ff', '#ff00ff', '#ffff00', '#ff7800', '#ff0000', '#00ffff'];

/* =========================================================
   MODOS DE MAPA
========================================================= */
const MAPMODES = ['Classico', 'SemParede', 'Infinito', 'Velocidade', 'Tempo', 'Obstaculos', 'Caos', 'Espelho', 'Gigante'];
const MAPMODE_LABEL = {
    Classico: 'Clássico', SemParede: 'Sem Parede', Infinito: 'Infinito', Velocidade: 'Velocidade',
    Tempo: 'Tempo', Obstaculos: 'Obstáculos', Caos: 'Caos', Espelho: 'Espelho', Gigante: 'Gigante 2x'
};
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
let skin = localStorage.snakeSkin || 'Solida';
if (!SKIN_INFO[skin]) { skin = 'Solida'; localStorage.snakeSkin = skin; }

let coins = Math.max(0, parseInt(localStorage.snakeCoins || '0', 10) || 0);
let totalXP = Math.max(0, parseInt(localStorage.snakeXP || '0', 10) || 0);
let ownedSkins = new Set(lerDadoLocal('snakeOwnedSkins', ['Solida', 'Listrada'], Array.isArray));
[...ownedSkins].forEach(nSk => { if (!SKIN_INFO[nSk]) ownedSkins.delete(nSk); });
let coinsThisRun = 0;
let macasThisRun = 0; /* Etapa 3: maçãs comidas nesta partida (lição do dia). */

function playerLevel() { return 1 + Math.floor(totalXP / 100); }
function skinDesbloqueada(nomeSkin) {
    return ownedSkins.has(nomeSkin) || playerLevel() >= SKIN_INFO[nomeSkin].nivel;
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
        return `<article class="nexus-mission-card ${!desbloqueada ? 'is-locked' : completa ? 'is-complete' : ''}"><span class="nexus-mission-group">${m.group}</span><span class="nexus-mission-state">${estado}</span><h3>${m.title}</h3><p>${desbloqueada ? m.text : 'Conclua e resgate as missões anteriores para desbloquear este objetivo.'}</p><div class="nexus-mission-track"><i style="width:${pct}%"></i></div><div class="nexus-mission-foot"><span>${progresso} / ${m.goal}</span><b>+${m.reward} ◈</b></div><button data-claim-mission="${m.id}" ${!desbloqueada || !completa || resgatada ? 'disabled' : ''}>${resgatada ? 'RESGATADA' : completa ? 'RESGATAR RECOMPENSA' : desbloqueada ? 'EM ANDAMENTO' : 'BLOQUEADA'}</button>${resgatada && !avaliacaoRegistrada('missao', m.id) ? `<button class="nexus-mission-avaliar" data-avaliar-missao="${m.id}">✎ AVALIAR MISSÃO</button>` : ''}</article>`;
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
   Armazenamento no mesmo padrão das missões/conquistas:
   localStorage (snakeNexusAjuda) + user_metadata.nexus_ajuda,
   sem tabela nova no Supabase e sem duplicar dados: uma
   avaliação e um feedback por conteúdo (tipo + ref).
   Nenhuma lição ou pergunta de quiz do Curso Snake é criada
   nesta etapa.
========================================================= */
const AJUDA_AVALIACAO_NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
const AJUDA_DEFAULT = { avaliacoes: [], feedbacks: [], dicasVistas: {} };
let ajudaState = lerDadoLocal('snakeNexusAjuda', AJUDA_DEFAULT, v => v && typeof v === 'object') || { ...AJUDA_DEFAULT };
ajudaState = {
    ...AJUDA_DEFAULT,
    ...ajudaState,
    avaliacoes: Array.isArray(ajudaState.avaliacoes) ? ajudaState.avaliacoes.filter(a => a && typeof a === 'object' && AJUDA_AVALIACAO_NIVEIS[a.nivel] && typeof a.tipo === 'string' && typeof a.ref === 'string') : [],
    feedbacks: Array.isArray(ajudaState.feedbacks) ? ajudaState.feedbacks.filter(f => f && typeof f === 'object' && typeof f.tipo === 'string' && typeof f.ref === 'string' && typeof f.texto === 'string') : [],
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
            ajudaState.avaliacoes.push(a); avaliacoesVistas.add(chaveAv(a));
        }
    });
    const feedbacksVistos = new Set(ajudaState.feedbacks.map(f => `${f.tipo}:${f.ref}`));
    (Array.isArray(remoto.feedbacks) ? remoto.feedbacks : []).forEach(f => {
        if (f && typeof f === 'object' && typeof f.tipo === 'string' && typeof f.ref === 'string' && typeof f.texto === 'string' && !feedbacksVistos.has(`${f.tipo}:${f.ref}`)) {
            ajudaState.feedbacks.push(f); feedbacksVistos.add(`${f.tipo}:${f.ref}`);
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
function registrarAvaliacao(tipo, ref, titulo, nivel) {
    if (!AJUDA_AVALIACAO_NIVEIS[nivel] || avaliacaoRegistrada(tipo, ref)) return false;
    ajudaState.avaliacoes.push({ tipo, ref, titulo, nivel, data: new Date().toISOString() });
    if (ajudaState.avaliacoes.length > 100) ajudaState.avaliacoes = ajudaState.avaliacoes.slice(-100);
    salvarAjuda();
    return true;
}
function registrarFeedback(tipo, ref, titulo, texto) {
    const limpo = String(texto || '').trim().slice(0, 140);
    if (!limpo || feedbackRegistrado(tipo, ref)) return false;
    ajudaState.feedbacks.push({ tipo, ref, titulo, texto: limpo, data: new Date().toISOString() });
    if (ajudaState.feedbacks.length > 50) ajudaState.feedbacks = ajudaState.feedbacks.slice(-50);
    salvarAjuda();
    return true;
}

/* Painel reutilizável de avaliação + feedback. O mesmo
   componente serve ao overlay do fim de fase e ao quadro
   de missões; ctx.revisao (opcional) é uma função que abre
   a revisão de resultado daquele conteúdo. */
function htmlPainelAvaliacao(ctx) {
    const av = avaliacaoRegistrada(ctx.tipo, ctx.ref);
    const fb = feedbackRegistrado(ctx.tipo, ctx.ref);
    const botoes = Object.entries(AJUDA_AVALIACAO_NIVEIS).map(([valor, rotulo]) =>
        `<button type="button" class="nexus-avaliacao-opcao${av && av.nivel === valor ? ' is-selecionada' : ''}" data-avaliar-nivel="${valor}" ${av ? 'disabled' : ''}>${rotulo}</button>`).join('');
    const areaFeedback = fb
        ? `<p class="nexus-avaliacao-confirmacao">✓ Feedback enviado — obrigado por ajudar a melhorar o jogo!</p>`
        : `<span class="nexus-avaliacao-rotulo">O que você precisa melhorar aqui?</span>
           <textarea class="nexus-feedback-texto" maxlength="140" rows="2" placeholder="Ex.: preciso treinar curvas fechadas..."></textarea>
           <button type="button" class="nexus-avaliacao-enviar" data-enviar-feedback>ENVIAR FEEDBACK</button>
           <p class="nexus-avaliacao-obs">Curto e direto: até 140 caracteres.</p>`;
    return `<div class="nexus-avaliacao">
        <span class="nexus-avaliacao-overline">AVALIAÇÃO E AJUDA</span>
        <h3>Como foi ${ctx.titulo}?</h3>
        <p class="nexus-avaliacao-pergunta">O conteúdo estava fácil, médio ou difícil para você?</p>
        <div class="nexus-avaliacao-opcoes">${botoes}</div>
        ${av ? `<p class="nexus-avaliacao-confirmacao">✓ Você avaliou como “${AJUDA_AVALIACAO_NIVEIS[av.nivel]}”.</p>` : ''}
        ${areaFeedback}
        ${ctx.revisao ? `<button type="button" class="nexus-avaliacao-revisao" data-ver-revisao>📋 VER REVISÃO</button>` : ''}
    </div>`;
}
function ligarPainelAvaliacao(container, ctx) {
    if (!container) return;
    container.innerHTML = htmlPainelAvaliacao(ctx);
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

/* =========================================================
   DICAS CONTEXTUAIS (Etapa 2)
   Só dicas de como jogar — nada de conteúdo de curso.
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
    historia_macas: [
        'Objetivo da fase: coma as maçãs pedidas antes de bater em algo.'
    ],
    historia_pontos: [
        'Objetivo da fase: some pontos comendo maçãs — cada maçã vale pontos.'
    ],
    historia_tempo: [
        'Objetivo da fase: sobreviva até o tempo acabar — evite riscos desnecessários.'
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
    else if (revisaoAtual.origem === 'cursoSnake') showScreen('cursoSnakePage'); /* Etapa 7: volta para a lição aberta. */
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

/* =========================================================
   ETAPA 3 — LIÇÃO DO DIA E STREAK
   Uma lição diária: um desafio simples do próprio jogo
   (pontos, maçãs, partidas, modo do dia, fase da História
   ou sobrevivência), sorteado de forma determinística a
   partir da data — o mesmo dia sempre gera a mesma lição,
   em qualquer aparelho. NÃO é o Curso Snake: não há lição
   de conteúdo, pergunta de quiz nem progressão de curso.
   Data: o dia usado é validado pelo servidor Supabase
   (cabeçalho `Date` da resposta REST, na tabela/view já
   usada pelo ranking — sem tabela ou função nova). Sem
   conexão, usa a data local e marca a fonte como local.
   Proteções mínimas: uma conclusão por dia, sem duplicar,
   e nenhuma data retroativa é registrada (o dia usado
   nunca pode ser anterior ao último dia já registrado).
   Armazenamento no mesmo padrão das missões/conquistas:
   localStorage (snakeNexusDiaria) + user_metadata.nexus_diaria,
   sem tabela nova e sem duplicar dados: a sequência usa a
   mesma função recomputarStreak() da Etapa 1, aplicada à
   lista de dias com lição concluída.
========================================================= */
const DIARIA_RECOMPENSA_XP = 30;
const DIARIA_RECOMPENSA_MOEDAS = 30;
const DIARIA_MODELOS = [
    { tipo: 'pontos', icone: '🎯', titulo: 'Pontuação certeira', texto: meta => `Faça ${meta} pontos em uma única partida oficial.`, metas: [100, 150, 200, 300] },
    { tipo: 'macas', icone: '🍎', titulo: 'Colheita do dia', texto: meta => `Coma ${meta} maçãs em uma única partida oficial.`, metas: [10, 15, 20, 25] },
    { tipo: 'partidas', icone: '🔁', titulo: 'Ritmo constante', texto: meta => `Finalize ${meta} partidas oficiais hoje.`, metas: [2, 3, 5] },
    { tipo: 'modo', icone: '🗺️', titulo: 'Território novo', texto: meta => `Finalize uma partida oficial no modo ${MAPMODE_LABEL[meta] || meta}.`, metas: ['Caos', 'Tempo', 'SemParede', 'Obstaculos', 'Velocidade', 'Infinito', 'Espelho', 'Gigante'] },
    { tipo: 'historia', icone: '📖', titulo: 'Avanço na jornada', texto: meta => meta === 1 ? 'Conclua 1 fase da História hoje.' : `Conclua ${meta} fases da História hoje.`, metas: [1, 1, 2] },
    { tipo: 'tempo', icone: '⏱️', titulo: 'Sobrevivência', texto: meta => `Sobreviva ${meta} segundos em uma única partida oficial.`, metas: [60, 90, 120] }
];
function hashDataISO(dia) {
    let h = 0;
    for (let i = 0; i < dia.length; i++) h = (h * 31 + dia.charCodeAt(i)) >>> 0;
    return h;
}
function licaoDoDia(dia) {
    const alvo = dia || diaDeHoje();
    const h = hashDataISO(alvo);
    const modelo = DIARIA_MODELOS[h % DIARIA_MODELOS.length];
    const meta = modelo.metas[Math.floor(h / DIARIA_MODELOS.length) % modelo.metas.length];
    return { dia: alvo, tipo: modelo.tipo, icone: modelo.icone, titulo: modelo.titulo, meta, texto: modelo.texto(meta) };
}

/* Data do servidor: o cabeçalho `Date` da resposta do
   Supabase REST (mesmo endpoint já usado pelo ranking).
   O instante do servidor é convertido para o dia no fuso
   do aparelho, igual ao dia local usado nas conquistas.
   Cache de 10 minutos; sem conexão, retorna null e o
   jogo segue com a data local (fonte marcada na tela). */
let dataServidorCache = null;
async function obterDataServidor() {
    if (dataServidorCache && Date.now() - dataServidorCache.obtidaEm < 10 * 60 * 1000) return dataServidorCache.dia;
    try {
        const resposta = await fetch(`${SUPABASE_URL}/rest/v1/ranking_melhores?select=nome&limit=0`, { method: 'GET', headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}` } });
        const cabecalho = resposta.headers.get('date');
        if (!cabecalho) return null;
        const instante = new Date(cabecalho);
        if (Number.isNaN(instante.getTime())) return null;
        const dia = instante.toLocaleDateString('en-CA', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
        dataServidorCache = { dia, obtidaEm: Date.now() };
        return dia;
    } catch (erro) { console.warn('Data do servidor indisponível; usando a data local.', erro); return null; }
}
let diaConfiavelCache = { dia: diaLocalISO(), fonte: 'local' };
function diaDeHoje() { return diaConfiavelCache.dia; }
function fonteDataHoje() { return diaConfiavelCache.fonte; }
async function sincronizarDataServidor() {
    const diaServidor = await obterDataServidor();
    if (!diaServidor) return false;
    if (diaConfiavelCache.dia !== diaServidor || diaConfiavelCache.fonte !== 'servidor') {
        diaConfiavelCache = { dia: diaServidor, fonte: 'servidor' };
        diariaState.fonteData = 'servidor';
        diariaState.ultimaDataServidor = diaServidor;
        salvarDiaria(false);
        renderDiaria();
    }
    return true;
}

function normalizarProgressoDiaria(p) {
    const base = { data: '', melhorPontuacao: 0, melhorMacas: 0, melhorTempo: 0, partidas: 0, modos: [], fasesHistoria: 0 };
    if (!p || typeof p !== 'object') return base;
    return {
        data: typeof p.data === 'string' ? p.data : '',
        melhorPontuacao: Math.max(0, Math.floor(Number(p.melhorPontuacao) || 0)),
        melhorMacas: Math.max(0, Math.floor(Number(p.melhorMacas) || 0)),
        melhorTempo: Math.max(0, Math.floor(Number(p.melhorTempo) || 0)),
        partidas: Math.max(0, Math.floor(Number(p.partidas) || 0)),
        modos: Array.isArray(p.modos) ? [...new Set(p.modos.filter(m => MAPMODES.includes(m)))] : [],
        fasesHistoria: Math.max(0, Math.floor(Number(p.fasesHistoria) || 0))
    };
}
const DIARIA_DEFAULT = { concluidas: [], resgatadas: [], recompensaPendente: null, progressoHoje: { data: '', melhorPontuacao: 0, melhorMacas: 0, melhorTempo: 0, partidas: 0, modos: [], fasesHistoria: 0 }, fonteData: 'local', ultimaDataServidor: '' };
let diariaState = lerDadoLocal('snakeNexusDiaria', DIARIA_DEFAULT, v => v && typeof v === 'object') || { ...DIARIA_DEFAULT };
diariaState = {
    ...DIARIA_DEFAULT,
    ...diariaState,
    concluidas: Array.isArray(diariaState.concluidas) ? [...new Set(diariaState.concluidas.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort() : [],
    resgatadas: Array.isArray(diariaState.resgatadas) ? [...new Set(diariaState.resgatadas.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort() : [],
    progressoHoje: normalizarProgressoDiaria(diariaState.progressoHoje),
    fonteData: diariaState.fonteData === 'servidor' ? 'servidor' : 'local',
    ultimaDataServidor: typeof diariaState.ultimaDataServidor === 'string' ? diariaState.ultimaDataServidor : ''
};
if (!diariaState.recompensaPendente || !diariaState.concluidas.includes(diariaState.recompensaPendente.dia) || !diariaState.resgatadas.includes(diariaState.recompensaPendente.dia) || !Number.isFinite(Number(diariaState.recompensaPendente.coinsAfter)) || !Number.isFinite(Number(diariaState.recompensaPendente.xpAfter))) diariaState.recompensaPendente = null;
let diariaSaveTimer = 0;
function salvarDiaria(syncConta = true) {
    try { localStorage.setItem('snakeNexusDiaria', JSON.stringify(diariaState)); }
    catch (erro) { console.warn('Não foi possível salvar a lição do dia localmente.', erro); }
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(diariaSaveTimer);
        diariaSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_diaria: diariaState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização da lição do dia indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização da lição do dia indisponível.', erro); }
        }, 5000);
    }
}
function mesclarDiaria(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    const datasValidas = lista => (Array.isArray(lista) ? lista.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) : []);
    diariaState.concluidas = [...new Set([...(diariaState.concluidas || []), ...datasValidas(remoto.concluidas)])].sort();
    diariaState.resgatadas = [...new Set([...(diariaState.resgatadas || []), ...datasValidas(remoto.resgatadas)])].sort();
    const progRemoto = remoto.progressoHoje;
    if (progRemoto && typeof progRemoto === 'object' && typeof progRemoto.data === 'string') {
        const atual = diariaState.progressoHoje;
        if (!atual || !atual.data || progRemoto.data > atual.data) diariaState.progressoHoje = normalizarProgressoDiaria(progRemoto);
        else if (progRemoto.data === atual.data) {
            atual.melhorPontuacao = Math.max(atual.melhorPontuacao || 0, progRemoto.melhorPontuacao || 0);
            atual.melhorMacas = Math.max(atual.melhorMacas || 0, progRemoto.melhorMacas || 0);
            atual.melhorTempo = Math.max(atual.melhorTempo || 0, progRemoto.melhorTempo || 0);
            atual.partidas = Math.max(atual.partidas || 0, progRemoto.partidas || 0);
            atual.fasesHistoria = Math.max(atual.fasesHistoria || 0, progRemoto.fasesHistoria || 0);
            atual.modos = [...new Set([...(atual.modos || []), ...(Array.isArray(progRemoto.modos) ? progRemoto.modos.filter(m => MAPMODES.includes(m)) : [])])];
        }
    }
    if (remoto.ultimaDataServidor && typeof remoto.ultimaDataServidor === 'string') diariaState.ultimaDataServidor = remoto.ultimaDataServidor;
    salvarDiaria(false);
}
function progressoHojeDiaria() {
    const hoje = diaDeHoje();
    if (!diariaState.progressoHoje || diariaState.progressoHoje.data !== hoje) {
        diariaState.progressoHoje = { data: hoje, melhorPontuacao: 0, melhorMacas: 0, melhorTempo: 0, partidas: 0, modos: [], fasesHistoria: 0 };
    }
    return diariaState.progressoHoje;
}
function progressoLicaoDoDia(licao) {
    const p = diariaState.progressoHoje && diariaState.progressoHoje.data === licao.dia ? diariaState.progressoHoje : null;
    if (!p) return { atual: 0, meta: licao.tipo === 'modo' ? 1 : licao.meta };
    if (licao.tipo === 'pontos') return { atual: Math.min(licao.meta, p.melhorPontuacao || 0), meta: licao.meta };
    if (licao.tipo === 'macas') return { atual: Math.min(licao.meta, p.melhorMacas || 0), meta: licao.meta };
    if (licao.tipo === 'partidas') return { atual: Math.min(licao.meta, p.partidas || 0), meta: licao.meta };
    if (licao.tipo === 'modo') return { atual: (p.modos || []).includes(licao.meta) ? 1 : 0, meta: 1 };
    if (licao.tipo === 'historia') return { atual: Math.min(licao.meta, p.fasesHistoria || 0), meta: licao.meta };
    if (licao.tipo === 'tempo') return { atual: Math.min(licao.meta, p.melhorTempo || 0), meta: licao.meta };
    return { atual: 0, meta: licao.meta };
}
function streakDiaria() { return recomputarStreak(diariaState.concluidas); }
function licaoConcluidaHoje() { return diariaState.concluidas.includes(diaDeHoje()); }
function licaoResgatadaHoje() { return diariaState.resgatadas.includes(diaDeHoje()); }
function registrarProgressoDiariaPartida() {
    const p = progressoHojeDiaria();
    p.melhorPontuacao = Math.max(p.melhorPontuacao || 0, score);
    p.melhorMacas = Math.max(p.melhorMacas || 0, macasThisRun);
    p.melhorTempo = Math.max(p.melhorTempo || 0, Math.floor(gameTime || 0));
    p.partidas = (p.partidas || 0) + 1;
    if (MAPMODES.includes(mapMode) && !p.modos.includes(mapMode)) p.modos.push(mapMode);
    salvarDiaria();
    avaliarLicaoDoDia();
}
function registrarProgressoDiariaHistoria() {
    const p = progressoHojeDiaria();
    p.fasesHistoria = (p.fasesHistoria || 0) + 1;
    salvarDiaria();
    avaliarLicaoDoDia();
}
function avaliarLicaoDoDia() {
    const licao = licaoDoDia();
    const prog = progressoLicaoDoDia(licao);
    if (prog.atual < prog.meta) { renderDiaria(); return false; }
    return registrarConclusaoDiaria();
}
function registrarConclusaoDiaria() {
    const dia = diaDeHoje();
    if (diariaState.concluidas.includes(dia)) return false;
    const maior = diariaState.concluidas.slice().sort().pop();
    if (maior && dia < maior) { console.warn('Lição do dia ignorada: data retroativa em relação ao último registro.'); return false; }
    diariaState.concluidas.push(dia);
    diariaState.concluidas.sort();
    salvarDiaria();
    mostrarNotificacaoDiaria();
    renderDiaria();
    return true;
}
function resgatarDiaria() {
    const dia = diaDeHoje();
    if (!diariaState.concluidas.includes(dia) || diariaState.resgatadas.includes(dia)) return;
    /* Diário local em duas fases: recuperar uma interrupção sem repetir pagamento. */
    diariaState.resgatadas.push(dia);
    diariaState.recompensaPendente = { dia, coinsAfter: coins + DIARIA_RECOMPENSA_MOEDAS, xpAfter: totalXP + DIARIA_RECOMPENSA_XP };
    try { localStorage.setItem('snakeNexusDiaria', JSON.stringify(diariaState)); }
    catch (erro) { diariaState.resgatadas = diariaState.resgatadas.filter(d => d !== dia); diariaState.recompensaPendente = null; console.error('Não foi possível registrar a recompensa da lição do dia.', erro); return; }
    coins = diariaState.recompensaPendente.coinsAfter;
    totalXP = diariaState.recompensaPendente.xpAfter;
    localStorage.snakeCoins = coins;
    localStorage.snakeXP = totalXP;
    diariaState.recompensaPendente = null;
    salvarDiaria(); atualizarStatusJogador(); renderDiaria(); salvarProgresso();
}
function recuperarRecompensaDiariaPendente() {
    const pendente = diariaState.recompensaPendente;
    if (!pendente) return;
    coins = Math.max(coins, Number(pendente.coinsAfter) || coins);
    totalXP = Math.max(totalXP, Number(pendente.xpAfter) || totalXP);
    localStorage.snakeCoins = coins;
    localStorage.snakeXP = totalXP;
    diariaState.recompensaPendente = null;
    salvarDiaria(false);
}
let diariaToastToken = 0;
function mostrarNotificacaoDiaria() {
    const el = $('nexusAchievementToast');
    if (!el || conquistaToastAtivo || !el.classList.contains('hide')) return; /* não atrapalha o aviso de conquista */
    const token = ++diariaToastToken;
    el.innerHTML = `<b>📅 Lição do dia concluída!</b><span>Volte à Central de Comando para resgatar +${DIARIA_RECOMPENSA_XP} XP · +${DIARIA_RECOMPENSA_MOEDAS} 🪙</span>`;
    el.classList.remove('hide');
    el.onclick = () => { el.classList.add('hide'); showScreen('home'); };
    setTimeout(() => { if (token !== diariaToastToken) return; el.classList.add('hide'); }, 4500);
}
function renderDiaria() {
    const licao = licaoDoDia();
    const prog = progressoLicaoDoDia(licao);
    const concluida = licaoConcluidaHoje(), resgatada = licaoResgatadaHoje();
    const pct = Math.min(100, Math.round(prog.atual / prog.meta * 100));
    const streak = streakDiaria();
    if ($('diariaIcone')) $('diariaIcone').textContent = licao.icone;
    if ($('diariaTitulo')) $('diariaTitulo').textContent = licao.titulo;
    if ($('diariaDescricao')) $('diariaDescricao').textContent = licao.texto;
    if ($('diariaBarra')) $('diariaBarra').style.width = `${pct}%`;
    if ($('diariaProgressoTexto')) $('diariaProgressoTexto').textContent = licao.tipo === 'modo' ? (prog.atual ? 'Modo jogado ✓' : '0 / 1') : `${prog.atual} / ${prog.meta}`;
    if ($('diariaStreak')) $('diariaStreak').textContent = `🔥 ${streak} ${streak === 1 ? 'DIA SEGUIDO' : 'DIAS SEGUIDOS'}`;
    if ($('diariaStatus')) $('diariaStatus').textContent = resgatada ? '✓ CONCLUÍDA E RESGATADA' : concluida ? '✓ CONCLUÍDA · RESGATE DISPONÍVEL' : 'EM ANDAMENTO';
    if ($('diariaFonte')) $('diariaFonte').textContent = fonteDataHoje() === 'servidor' ? '📅 Data validada pelo servidor' : '📅 Data local · sem validação do servidor';
    const botao = $('diariaResgatar');
    if (botao) {
        botao.disabled = !concluida || resgatada;
        botao.textContent = resgatada ? '✓ RECOMPENSA RESGATADA' : concluida ? `RESGATAR +${DIARIA_RECOMPENSA_XP} XP · +${DIARIA_RECOMPENSA_MOEDAS} 🪙` : 'CONCLUA A LIÇÃO PARA RESGATAR';
    }
    const card = $('diariaCard');
    if (card) card.classList.toggle('is-complete', concluida);
    if ($('profileStreakDiaria')) $('profileStreakDiaria').textContent = `🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'}`;
    if ($('profileLicaoHoje')) $('profileLicaoHoje').textContent = resgatada ? 'Concluída ✓' : concluida ? 'Concluída · resgate disponível' : 'Pendente';
}

/* =========================================================
   ETAPA 4 — SELEÇÃO DE CURSOS
   Tela de seleção de cursos dentro do NEXUS, no mesmo
   visual das missões/conquistas. Estrutura pronta para
   receber novos cursos no futuro: basta acrescentar uma
   entrada em CURSOS_CATALOGO.
   Só entram no catálogo cursos reais e verificáveis do
   Diego — nenhum curso fictício foi criado para preencher
   a lista:
   - "meus-cursos": "Meus Cursos" (Python, HTML, CSS,
     JavaScript e Java), guia interativo de 18 capítulos
     do repositório público diegocapacapa/cursos, já
     publicado em https://diegocapacapa.github.io/cursos/
     (verificado em 19/12/2026). Disponível: abre em
     outra aba. O progresso dentro dele é do próprio
     site do curso e não é copiado para o NEXUS.
   - "curso-snake": Curso Snake. ETAPA 7 (19/12/2026):
     implementado dentro do NEXUS — 8 lições originais que
     ensinam programação explicando o código do próprio
     Snake (variáveis, condicionais, laços, listas, funções
     e colisão), com exemplo de código e botão "Executar"
     que revela a saída esperada, quiz de 2 perguntas por
     lição e 3 minigames, no mesmo padrão do curso externo.
     Aprofunda nas lições do "Meus Cursos" (diegocapacapa/
     cursos) por links para o site — NÃO foi copiado para
     dentro do NEXUS (ver bloco ETAPA 7).
   Armazenamento no mesmo padrão das etapas anteriores:
   localStorage (snakeNexusCursos) + user_metadata.
   nexus_cursos, sem tabela nova no Supabase e sem
   duplicar dados: a escolha é um único id (mais a data
   da última alteração, usada só para desempatar na
   mesclagem entre aparelhos). Não há XP, moedas ou
   recompensa por escolher um curso.
   Para a Etapa 7: cursoSelecionadoId() devolve o id
   escolhido ('meus-cursos' | 'curso-snake' | null) e
   cursoSelecionado() devolve a entrada do catálogo.
========================================================= */
const CURSOS_CATALOGO = [
    { id: 'meus-cursos', icone: '📚', titulo: 'Meus Cursos', grupo: 'DISPONÍVEL', linguagens: ['Python', 'HTML', 'CSS', 'JavaScript', 'Java'], capitulos: 18, texto: 'Guia interativo de 18 capítulos — Python, HTML, CSS, JavaScript e Java — com explicação curta, exemplo de código e exercício de múltipla escolha em cada capítulo.', url: 'https://diegocapacapa.github.io/cursos/', repo: 'https://github.com/diegocapacapa/cursos', disponivel: true },
    { id: 'curso-snake', icone: '🐍', titulo: 'Curso Snake', grupo: 'DISPONÍVEL · ETAPA 7', linguagens: ['Python', 'JavaScript'], capitulos: 8, texto: 'O curso do próprio NEXUS: aprenda programação jogando e criando o Snake — 8 lições dentro do jogo, com código, quiz e minigames, e aprofundamento no “Meus Cursos”.', url: '', repo: '', disponivel: true, interno: true }
];
const CURSOS_IDS = CURSOS_CATALOGO.map(c => c.id);
function cursoDoCatalogo(id) { return CURSOS_CATALOGO.find(c => c.id === id) || null; }
const CURSOS_DEFAULT = { selecionado: null, atualizadoEm: '' };
let cursosState = lerDadoLocal('snakeNexusCursos', CURSOS_DEFAULT, v => v && typeof v === 'object') || { ...CURSOS_DEFAULT };
cursosState = {
    ...CURSOS_DEFAULT,
    ...cursosState,
    selecionado: CURSOS_IDS.includes(cursosState.selecionado) ? cursosState.selecionado : null,
    atualizadoEm: typeof cursosState.atualizadoEm === 'string' ? cursosState.atualizadoEm : ''
};
let cursosSaveTimer = 0;
function salvarCursos(syncConta = true) {
    try { localStorage.setItem('snakeNexusCursos', JSON.stringify(cursosState)); }
    catch (erro) { console.warn('Não foi possível salvar a seleção de cursos localmente.', erro); }
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(cursosSaveTimer);
        cursosSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_cursos: cursosState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização da seleção de cursos indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização da seleção de cursos indisponível.', erro); }
        }, 5000);
    }
}
function mesclarCursos(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    if (!CURSOS_IDS.includes(remoto.selecionado)) return;
    /* A escolha é um único id: fica a mais recente (pela data
       da alteração); sem data nos dois lados, vale a local. */
    const remotoEm = typeof remoto.atualizadoEm === 'string' ? remoto.atualizadoEm : '';
    const localEm = typeof cursosState.atualizadoEm === 'string' ? cursosState.atualizadoEm : '';
    if (!cursosState.selecionado || (remotoEm && (!localEm || remotoEm > localEm))) {
        cursosState = { selecionado: remoto.selecionado, atualizadoEm: remotoEm };
        salvarCursos(false);
    }
    atualizarResumoCursos();
}
function cursoSelecionadoId() { return cursosState.selecionado; }
function cursoSelecionado() { return cursoDoCatalogo(cursosState.selecionado); }
function selecionarCurso(id) {
    const curso = cursoDoCatalogo(id);
    if (!curso) return;
    if (cursosState.selecionado === id) return; /* sem duplicar: mesma escolha não regrava */
    cursosState = { selecionado: id, atualizadoEm: new Date().toISOString() };
    salvarCursos();
    atualizarResumoCursos();
    renderCursos();
}
function atualizarResumoCursos() {
    const selecionado = cursoSelecionado();
    if ($('homeCursoSelecionado')) $('homeCursoSelecionado').textContent = selecionado ? selecionado.titulo.toUpperCase() : 'NENHUM SELECIONADO';
    if ($('coursesSummary')) $('coursesSummary').textContent = selecionado ? `Curso selecionado: ${selecionado.titulo}${selecionado.disponivel ? '' : ' (em breve)'}` : '2 cursos disponíveis';
}
function renderCursos() {
    const list = $('coursesList');
    if (!list) return;
    list.innerHTML = CURSOS_CATALOGO.map(c => {
        const selecionado = cursosState.selecionado === c.id;
        const estado = selecionado ? '✓ CURSO SELECIONADO' : c.disponivel ? 'DISPONÍVEL' : 'EM BREVE';
        const tags = c.linguagens.map(l => `<span class="nexus-curso-tag">${l}</span>`).join('');
        const rodape = c.disponivel ? (c.interno ? `${c.capitulos} lições · dentro do NEXUS` : `${c.capitulos} capítulos · guia interativo`) : 'Conteúdo na Etapa 7';
        const abrir = c.interno
            ? `<button type="button" class="nexus-curso-abrir nexus-curso-abrir--btn" data-abrir-curso-snake>ABRIR CURSO SNAKE 🐍</button>`
            : c.disponivel
            ? `<a class="nexus-curso-abrir" href="${c.url}" target="_blank" rel="noopener noreferrer">ABRIR CURSO ↗</a>`
            : `<span class="nexus-curso-abrir nexus-curso-abrir--off">ABRIR · EM BREVE</span>`;
        return `<article class="nexus-mission-card ${selecionado ? 'is-curso-selected' : ''} ${c.disponivel ? '' : 'is-locked'}"><span class="nexus-mission-group">${c.grupo}</span><span class="nexus-mission-state">${estado}</span><span class="nexus-achievement-icon" aria-hidden="true">${c.icone}</span><h3>${c.titulo}</h3><p>${c.texto}</p><div class="nexus-curso-tags">${tags}</div><div class="nexus-mission-foot"><span>${rodape}</span><b>${c.interno ? 'DENTRO DO NEXUS' : c.disponivel ? 'SITE EXTERNO' : 'ETAPA 7'}</b></div>${abrir}<button data-selecionar-curso="${c.id}" ${selecionado ? 'disabled' : ''}>${selecionado ? '✓ SELECIONADO' : 'SELECIONAR CURSO'}</button></article>`;
    }).join('');
    list.querySelectorAll('[data-selecionar-curso]').forEach(button => button.addEventListener('click', () => selecionarCurso(button.dataset.selecionarCurso)));
    list.querySelectorAll('[data-abrir-curso-snake]').forEach(button => button.addEventListener('click', () => showScreen('cursoSnakePage')));
    atualizarResumoCursos();
}

/* =========================================================
   ETAPA 7 — CURSO SNAKE (última etapa)
   O curso do próprio NEXUS, dentro do jogo.

   ANÁLISE DO CURSO JÁ EXISTENTE (feita antes de escrever
   qualquer lição — 19/12/2026, repositório público
   diegocapacapa/cursos, arquivo único index.html de
   713 KB, site ao vivo em https://diegocapacapa.github.io/cursos/):
   - 5 linguagens (Python, HTML, CSS, JavaScript e Java),
     18 capítulos cada = 90 capítulos no total. Cada
     capítulo tem explicação curta, exemplo de código com
     botão "Executar" que revela a saída esperada, 2
     perguntas de múltipla escolha (com dica) e um desafio
     prático, além de "marcar capítulo como concluído".
   - O conteúdo é GERAL (aprender a linguagem), não fala
     do Snake: nenhum capítulo explica como o jogo
     funciona, e o curso tem a sua própria aplicação
     (temas, busca, conquistas próprias, progresso em
     localStorage dele).
   - Os ids de capítulo se REPETEM entre as linguagens
     (#variaveis existe em Python, JavaScript e Java;
     #intro existe nas 5): um link profundo com # não
     abre com segurança o capítulo da linguagem certa.
     Por isso os links de aprofundamento apontam para a
     página inicial do curso e NOMEIAM a linguagem e o
     capítulo exato a procurar — nunca um # ambíguo.
   DECISÃO (nada copiado): copiar o index.html inteiro
   (713 KB) para dentro do NEXUS duplicaria o curso, o
   peso e a manutenção, e não ensinaria o Snake. Em vez
   disso:
   - 8 lições ORIGINAIS do NEXUS, escritas aqui, que
     ensinam programação explicando o código do próprio
     Snake (variáveis, condicionais, laços, listas,
     funções, colisão e o projeto final), no MESMO
     padrão do curso externo: explicação curta, exemplo
     de código com "▶ Executar" revelando a saída
     esperada, quiz de 2 perguntas por lição (com dica e
     explicação) e desafio prático.
   - 3 minigames educativos dentro das lições: decidir a
     direção da cobra (condicionais), escolher a linha de
     código certa para crescer a cobra (listas) e montar
     o jogo na ordem certa (projeto final).
   - Cada lição indica o aprofundamento no "Meus Cursos"
     (linguagem + capítulo exato), com link para o site.
   REUTILIZAÇÃO (nada reinventado):
   - Avaliação/ajuda da Etapa 2: ao concluir a lição, o
     painel "Como foi a lição?" (fácil/médio/difícil +
     feedback, tipo 'licao') e a revisão do quiz usam o
     componente genérico abrirRevisaoResultado() com
     "Mostrar correção" / "Apenas ver acertos".
   - Seleção de cursos da Etapa 4: o cartão "Curso
     Snake" agora é DISPONÍVEL e abre esta tela; a
     escolha continua em snakeNexusCursos.
   - Streak/lição do dia da Etapa 3 NÃO é alterada: a
     lição do dia continua sendo o desafio do jogo; as
     lições do curso são outra trilha.
   - Conquistas da Etapa 1: nenhuma conquista nova foi
     criada (as 43 continuam as mesmas); concluir lição
     chama verificarNovasConquistas(true) porque o XP
     ganho pode desbloquear conquistas de nível.
   RECOMPENSAS: +20 XP e +20 moedas por lição concluída,
   uma única vez por lição (sem duplicar); +10 XP extra
   quando o quiz da lição é 100% de acertos. Concluir
   exige responder as 2 perguntas do quiz e, quando a
   lição tem minigame, completá-lo — errar não bloqueia:
   dá para tentar de novo até acertar.
   ARMAZENAMENTO (mesmo padrão das etapas anteriores):
   localStorage (snakeNexusCursoSnake) + user_metadata.
   nexus_curso_snake, sem tabela nova no Supabase e sem
   duplicar dados: concluidas guarda uma entrada por
   lição (data, acertos, total, bônus) e respostas guarda
   as respostas do quiz (para a revisão funcionar depois).
   O progresso do "Meus Cursos" continua sendo do site
   dele e não é copiado para o NEXUS.
========================================================= */
const CURSO_SNAKE_URL = 'https://diegocapacapa.github.io/cursos/';
const CURSO_SNAKE_RECOMPENSA_XP = 20;
const CURSO_SNAKE_RECOMPENSA_MOEDAS = 20;
const CURSO_SNAKE_BONUS_XP = 10;
const CURSO_SNAKE_LICOES = [
    {
        id: 'licao-1', numero: 1, icone: '🐍', titulo: 'O que é programar?',
        descricao: 'O Snake é um programa: entenda o que isso significa.',
        explicacao: `<p>Um <b>programa</b> é uma sequência de instruções que o computador segue, uma por uma. O NEXUS é um programa: ele desenha a cobra, espera você apertar uma tecla, move a cobra, verifica se ela comeu a maçã e repete tudo de novo — centenas de vezes por minuto.</p><p>Este jogo foi escrito em <b>JavaScript</b>, a linguagem que dá vida às páginas da internet, e nasceu em <b>Python</b>, a linguagem que o Diego usou na primeira versão. Nas próximas lições, você vai abrir o "capô" do Snake e ver cada peça funcionando.</p>`,
        codigo: { linguagem: 'JavaScript', texto: 'console.log("Olá, Snake!");\nconsole.log("Vamos programar jogando.");', saida: 'Olá, Snake!\nVamos programar jogando.' },
        desafio: 'Abra o console do navegador (F12) e digite console.log("eu vou criar um jogo"); — o que aparece na tela?',
        quiz: [
            { pergunta: 'O que é um programa?', opcoes: ['Uma sequência de instruções que o computador segue', 'Um tipo de vírus de computador', 'Só o desenho de um jogo na tela'], correta: 0, dica: 'Pense no que o computador faz quando você aperta uma tecla no jogo.', explicacao: 'Um programa é uma sequência de instruções: desenhar, esperar a tecla, mover, verificar, repetir.' },
            { pergunta: 'Em qual linguagem o NEXUS roda no navegador?', opcoes: ['Só em Python', 'Em JavaScript (com HTML e CSS)', 'Em Java'], correta: 1, dica: 'O jogo que você está jogando agora roda dentro de uma página da internet.', explicacao: 'O NEXUS usa JavaScript, HTML e CSS no navegador. Ele nasceu em Python, mas a versão atual é JavaScript.' }
        ],
        minigame: null,
        aprofundar: [{ linguagem: 'Python', capitulo: 'O que é Python' }, { linguagem: 'JavaScript', capitulo: 'Introdução ao JavaScript' }]
    },
    {
        id: 'licao-2', numero: 2, icone: '🔢', titulo: 'Variáveis: o placar e a cobra',
        descricao: 'Guarde valores com nomes: pontos, vidas e a posição da cobra.',
        explicacao: `<p>Uma <b>variável</b> é uma caixinha com nome onde o programa guarda um valor — e o valor pode mudar durante o jogo. O placar é uma variável: começa em 0 e aumenta toda vez que a cobra come uma maçã.</p><p>A cobra também é guardada numa variável, e a posição dela é outro valor que muda o tempo todo. Sem variáveis, o jogo não lembraria de nada: nem quantos pontos você fez, nem onde a cobra está.</p>`,
        codigo: { linguagem: 'JavaScript', texto: 'let pontos = 0;\nlet cobra = [{ x: 5, y: 5 }];\n\npontos = pontos + 10;\nconsole.log("Pontos: " + pontos);', saida: 'Pontos: 10' },
        desafio: 'Se cada maçã vale 10 pontos, quantos pontos você tem depois de comer 3 maçãs? Escreva a conta como o programa faria: pontos = 0 + 10 + 10 + 10.',
        quiz: [
            { pergunta: 'O que uma variável guarda?', opcoes: ['Um valor com um nome, que pode mudar', 'Só o desenho da tela', 'O nome do jogador, para sempre'], correta: 0, dica: 'O placar muda durante a partida — e mesmo assim continua sendo "pontos".', explicacao: 'Variável = nome + valor que pode mudar. "pontos" começa em 0 e cresce a cada maçã.' },
            { pergunta: 'No exemplo, quanto vale "pontos" depois de comer 1 maçã?', opcoes: ['0', '1', '10'], correta: 2, dica: 'Olhe a linha pontos = pontos + 10 e a saída do exemplo.', explicacao: 'pontos começa em 0; 0 + 10 = 10. Cada maçã soma 10 ao placar.' }
        ],
        minigame: null,
        aprofundar: [{ linguagem: 'Python', capitulo: 'Variáveis e tipos' }, { linguagem: 'JavaScript', capitulo: 'Variáveis e tipos de dados' }]
    },
    {
        id: 'licao-3', numero: 3, icone: '↩️', titulo: 'Condicionais: decidir a direção',
        descricao: 'O jogo decide o tempo todo: "se apertar para cima, vire para cima".',
        explicacao: `<p>Uma <b>condicional</b> é uma decisão: <b>se</b> uma condição for verdadeira, faça uma coisa; <b>senão</b>, faça outra. Toda vez que você aperta uma tecla, o Snake decide para onde virar — e ele também decide o que NÃO fazer: a cobra nunca pode virar 180° e morder o próprio pescoço.</p><p>Experimente no minigame abaixo: a maçã está acima da cobra e o corpo dela está logo abaixo. Para onde ela deve ir?</p>`,
        codigo: { linguagem: 'JavaScript', texto: 'if (tecla === "ArrowUp") {\n    direcao = "cima";\n} else if (tecla === "ArrowDown") {\n    direcao = "baixo";\n} else {\n    // outra tecla: a cobra segue reto\n}', saida: 'Tecla "ArrowUp" → direcao = "cima"' },
        desafio: 'Pense: por que o jogo impede a cobra de virar 180° de uma vez? O que aconteceria no primeiro passo depois da virada?',
        quiz: [
            { pergunta: 'O que o "if" faz no código do jogo?', opcoes: ['Decide o que fazer quando uma condição é verdadeira', 'Repete o jogo para sempre', 'Desenha a cobra na tela'], correta: 0, dica: 'Ele testa uma condição — como a tecla apertada — e escolhe o que executar.', explicacao: 'O if testa a condição e só executa o bloco quando ela é verdadeira.' },
            { pergunta: 'Por que a cobra não pode virar 180° de uma vez?', opcoes: ['Porque ela bateria no próprio corpo no passo seguinte', 'Porque o jogo não tem a tecla de ré', 'Porque a maçã some da tela'], correta: 0, dica: 'Imagine a cabeça virando para trás, direto para onde está o pescoço.', explicacao: 'Virar 180° colocaria a cabeça sobre o próprio corpo — colisão imediata. Por isso o jogo bloqueia.' }
        ],
        minigame: {
            tipo: 'direcao', titulo: 'MINIGAME · DECIDA A DIREÇÃO',
            texto: 'A maçã está acima da cabeça da cobra e o corpo dela está logo abaixo. Toque na direção certa para comer a maçã sem bater em nada.',
            correta: 'cima',
            feedbacks: {
                cima: 'Isso! A cobra subiu, comeu a maçã e cresceu — é exatamente o que o "if" decide no jogo.',
                baixo: 'Ops! Abaixo está o próprio corpo da cobra — ela bateria nele. Tente outra direção.',
                esquerda: 'A cobra foi para a esquerda e passou longe da maçã. A maçã está acima — tente de novo.',
                direita: 'A cobra foi para a direita e passou longe da maçã. A maçã está acima — tente de novo.'
            }
        },
        aprofundar: [{ linguagem: 'Python', capitulo: 'Condicionais' }, { linguagem: 'JavaScript', capitulo: 'Condicionais' }]
    },
    {
        id: 'licao-4', numero: 4, icone: '🔁', titulo: 'Laços: o jogo nunca para',
        descricao: 'Um laço repete a mesma rotina: mover, verificar, desenhar.',
        explicacao: `<p>Um <b>laço</b> (loop) repete um bloco de código várias vezes sem você precisar escrevê-lo de novo. O coração do Snake é um laço: a cada fração de segundo, o jogo <b>move</b> a cobra, <b>verifica</b> se ela comeu a maçã ou bateu em algo e <b>desenha</b> tudo de novo.</p><p>É esse laço que faz o jogo parecer vivo. Sem ele, a cobra andaria um passo só e pararia para sempre.</p>`,
        codigo: { linguagem: 'JavaScript', texto: '// a cada 120 milissegundos, o jogo repete:\nsetInterval(function () {\n    moverCobra();\n    verificarColisao();\n    desenhar();\n}, 120);', saida: 'Passo 1: a cobra andou\nPasso 2: a cobra andou\nPasso 3: a cobra andou\n... (repete até o fim da partida)' },
        desafio: 'Se o intervalo fosse 500 milissegundos em vez de 120, a cobra ficaria mais rápida ou mais lenta? Por quê?',
        quiz: [
            { pergunta: 'Para que serve o laço principal do Snake?', opcoes: ['Repetir mover → verificar → desenhar, várias vezes por segundo', 'Sortear a posição da maçã uma única vez', 'Salvar o recorde no ranking'], correta: 0, dica: 'É ele que faz a cobra andar sem parar.', explicacao: 'O laço repete a rotina do jogo (mover, verificar, desenhar) até a partida terminar.' },
            { pergunta: 'O que o número 120 faz no exemplo?', opcoes: ['Diz quantos milissegundos esperar entre cada repetição', 'Diz quantas maçãs aparecem no mapa', 'Diz o tamanho da cobra'], correta: 0, dica: 'setInterval recebe uma função e um tempo em milissegundos.', explicacao: '120 é o intervalo em milissegundos: quanto menor, mais rápido o jogo; quanto maior, mais devagar.' }
        ],
        minigame: null,
        aprofundar: [{ linguagem: 'Python', capitulo: 'Laços de repetição' }, { linguagem: 'JavaScript', capitulo: 'Laços de repetição' }]
    },
    {
        id: 'licao-5', numero: 5, icone: '📋', titulo: 'Listas: o corpo da cobra',
        descricao: 'A cobra é uma lista de posições: a cabeça entra na frente, o rabo sai atrás.',
        explicacao: `<p>Uma <b>lista</b> guarda vários valores em ordem, um atrás do outro. O corpo da cobra É uma lista: cada item é a posição de um pedaço dela, e o primeiro item é sempre a cabeça.</p><p>Para andar, o jogo coloca uma <b>nova cabeça</b> na frente da lista e tira o <b>último pedaço</b> de trás — a cobra parece deslizar. E quando ela come uma maçã, o jogo simplesmente NÃO tira o rabo: a lista fica maior, e a cobra cresce.</p>`,
        codigo: { linguagem: 'JavaScript', texto: '// cobra = lista de posições, cabeça primeiro\ncobra.unshift(novaCabeca); // entra na frente\ncobra.pop();               // sai o último de trás\n// comeu maçã? não tira o rabo: a cobra cresce!', saida: 'Antes: 3 pedaços\nDepois de andar: 3 pedaços\nDepois de comer: 4 pedaços' },
        desafio: 'Uma cobra tem 5 pedaços e come 2 maçãs seguidas sem andar entre elas. Quantos pedaços ela passa a ter? (Dica: cada maçã impede o rabo de sair uma vez.)',
        quiz: [
            { pergunta: 'O que é a cobra dentro do código do jogo?', opcoes: ['Uma lista de posições, com a cabeça no primeiro lugar', 'Um número que conta as maçãs', 'Uma imagem fixa que não muda'], correta: 0, dica: 'Cada pedaço da cobra é uma posição (x, y) guardada em ordem.', explicacao: 'A cobra é uma lista: [cabeça, pedaço, pedaço, rabo]. A ordem da lista é a ordem do corpo.' },
            { pergunta: 'Como a cobra cresce quando come uma maçã?', opcoes: ['O jogo não tira o último pedaço naquele passo', 'O jogo desenha uma cobra nova maior', 'O jogo soma +1 ao placar e só'], correta: 0, dica: 'Andar é "entra cabeça, sai rabo". Comer é "entra cabeça, rabo fica".', explicacao: 'Normalmente o rabo sai a cada passo. Ao comer, o rabo não sai — a lista ganha um item e a cobra cresce.' }
        ],
        minigame: {
            tipo: 'codigo', titulo: 'MINIGAME · A LINHA CERTA',
            texto: 'A cobra acabou de comer uma maçã e precisa CRESCER. Qual linha de código faz isso acontecer?',
            opcoes: ['cobra.pop();', 'cobra.shift();', 'cobra.unshift(novaCabeca); // sem tirar o rabo', 'cobra = [];'],
            correta: 2,
            feedbacks: [
                'pop() tira o ÚLTIMO pedaço — isso faria a cobra encolher, não crescer.',
                'shift() tira o PRIMEIRO pedaço, ou seja, a cabeça — a cobra perderia a cabeça!',
                'Exato! Entrar a nova cabeça na frente SEM tirar o rabo é o truque que faz a cobra crescer.',
                'Isso apagaria a cobra inteira! A lista ficaria vazia e o jogo acabaria.'
            ]
        },
        aprofundar: [{ linguagem: 'Python', capitulo: 'Listas' }, { linguagem: 'JavaScript', capitulo: 'Arrays (listas)' }]
    },
    {
        id: 'licao-6', numero: 6, icone: '🍎', titulo: 'Funções: comer a maçã',
        descricao: 'Uma função é um bloco com nome que o jogo chama quando precisa.',
        explicacao: `<p>Uma <b>função</b> é um bloco de código com nome, que você escreve uma vez e chama quantas vezes quiser. Em vez de repetir "somar pontos, crescer a cobra, sortear uma maçã nova" em todo lugar, o jogo guarda isso numa função chamada <b>comerMaca</b> — e toda vez que a cabeça encosta na maçã, ele só diz: <b>comerMaca()</b>.</p><p>Funções deixam o código organizado: cada uma resolve um pedacinho do jogo, com um nome que explica o que ela faz.</p>`,
        codigo: { linguagem: 'JavaScript', texto: 'function comerMaca() {\n    pontos = pontos + 10;\n    crescerCobra();\n    sortearNovaMaca();\n}\n\n// quando a cabeça encosta na maçã:\ncomerMaca();', saida: 'Pontos: 10\nA cobra cresceu!\nNova maçã sorteada.' },
        desafio: 'Invente o nome de uma função que faria a cobra virar para a esquerda. O nome precisa dizer o que ela faz (ex.: virarEsquerda).',
        quiz: [
            { pergunta: 'O que é uma função?', opcoes: ['Um bloco de código com nome, que pode ser chamado várias vezes', 'Um erro que aparece quando o jogo trava', 'O botão de pausar a partida'], correta: 0, dica: 'Você escreve uma vez e usa sempre que precisar, só chamando pelo nome.', explicacao: 'Função = bloco nomeado e reutilizável. comerMaca() é chamada toda vez que a cobra come.' },
            { pergunta: 'No exemplo, o que "pontos = pontos + 10" faz dentro da função?', opcoes: ['Soma 10 ao placar toda vez que a função é chamada', 'Zera o placar quando o jogo começa', 'Conta quantas maçãs existem no mapa'], correta: 0, dica: 'A função roda uma vez por maçã comida.', explicacao: 'Cada chamada de comerMaca() soma 10 ao placar — por isso o placar cresce maçã por maçã.' }
        ],
        minigame: null,
        aprofundar: [{ linguagem: 'Python', capitulo: 'Funções' }, { linguagem: 'JavaScript', capitulo: 'Funções' }]
    },
    {
        id: 'licao-7', numero: 7, icone: '💥', titulo: 'Colisão: quando o jogo acaba',
        descricao: 'Bater na parede ou no próprio corpo: o jogo verifica tudo, a cada passo.',
        explicacao: `<p>A cada passo do laço, o jogo verifica duas coisas: a cabeça saiu do mapa (bateu na parede)? A cabeça encostou em algum pedaço do próprio corpo? Se qualquer uma for verdadeira, é <b>fim de jogo</b>.</p><p>Isso é uma condicional com o operador <b>OU</b> (||): basta UMA das duas ser verdadeira para o jogo acabar. É o mesmo "ou" que você usa no dia a dia: "se chover OU eu estiver cansado, fico em casa".</p>`,
        codigo: { linguagem: 'JavaScript', texto: 'if (bateuNaParede || bateuNoCorpo) {\n    fimDeJogo();\n} else {\n    continuarJogando();\n}', saida: 'Bateu na parede? não\nBateu no corpo? não\n→ continuarJogando()' },
        desafio: 'No modo Sem Parede, atravessar a borda leva a cobra para o outro lado. O que muda na verificação de colisão desse modo?',
        quiz: [
            { pergunta: 'Quando o jogo termina por colisão?', opcoes: ['Quando a cabeça bate na parede OU no próprio corpo', 'Só quando a cobra come 100 maçãs', 'Quando o tempo da partida acaba sozinho'], correta: 0, dica: 'São duas verificações, e basta uma delas ser verdadeira.', explicacao: 'Parede ou corpo: qualquer uma das duas encerra a partida. Por isso as duas são verificadas a cada passo.' },
            { pergunta: 'O que o operador || (OU) significa na verificação?', opcoes: ['Basta uma das condições ser verdadeira para o bloco rodar', 'As duas condições precisam ser verdadeiras ao mesmo tempo', 'Ele soma os dois valores'], correta: 0, dica: 'Com OU, uma só já basta — diferente do E (&&), que exige as duas.', explicacao: 'Com ||, o fim de jogo acontece se bater na parede, se bater no corpo, ou nos dois.' }
        ],
        minigame: null,
        aprofundar: [{ linguagem: 'Python', capitulo: 'Operadores' }, { linguagem: 'JavaScript', capitulo: 'Operadores' }]
    },
    {
        id: 'licao-8', numero: 8, icone: '🏁', titulo: 'Monte seu Snake',
        descricao: 'Projeto final: junte todas as peças na ordem certa e crie o jogo.',
        explicacao: `<p>Você já viu todas as peças do Snake: <b>variáveis</b> guardam o placar e a cobra, <b>condicionais</b> decidem a direção e o fim do jogo, o <b>laço</b> repete tudo, a <b>lista</b> é o corpo da cobra e as <b>funções</b> organizam cada ação.</p><p>Agora monte o jogo: toque nos passos abaixo <b>na ordem em que o programa precisa deles</b>. Se errar a ordem, o jogo não funciona — igual na programação de verdade.</p>`,
        codigo: { linguagem: 'JavaScript', texto: '// o jogo completo, em 4 passos:\ncriarCobra();\n// (laço) mover → comer → verificar\n// fim de jogo quando bater', saida: 'Cobra criada!\nLaço rodando: mover, comer, verificar...\nJogo pronto para jogar. 🐍' },
        desafio: 'Depois de montar o jogo aqui, abra o "Meus Cursos" e faça o projeto final de JavaScript (lista de tarefas interativa) — é o mesmo raciocínio, com outro programa.',
        quiz: [
            { pergunta: 'Qual é o primeiro passo para montar o jogo?', opcoes: ['Criar a cobra e o placar (variáveis iniciais)', 'Verificar se a cobra bateu em algo', 'Sortear a décima maçã'], correta: 0, dica: 'Antes de mover qualquer coisa, o jogo precisa existir: cobra, placar e maçã.', explicacao: 'Primeiro o jogo cria a cobra e zera o placar — sem isso não há nada para mover ou verificar.' },
            { pergunta: 'O que acontece se o jogo nunca verificar colisão?', opcoes: ['A cobra atravessaria paredes e o próprio corpo sem o jogo acabar', 'A cobra ficaria mais rápida', 'As maçãs parariam de aparecer'], correta: 0, dica: 'Sem a verificação, nada detecta a batida — o jogo não saberia quando terminar.', explicacao: 'A verificação de colisão é o que encerra a partida. Sem ela, a cobra atravessaria tudo para sempre.' }
        ],
        minigame: {
            tipo: 'ordem', titulo: 'MINIGAME · MONTE O JOGO',
            texto: 'Toque nos passos na ordem certa em que o programa precisa deles. Se errar, a sequência recomeça.',
            passos: [
                { texto: 'Verificar se a cobra bateu', ordem: 4 },
                { texto: 'Criar a cobra e zerar o placar', ordem: 1 },
                { texto: 'Comer a maçã e crescer', ordem: 3 },
                { texto: 'Mover a cobra na direção certa', ordem: 2 }
            ]
        },
        aprofundar: [{ linguagem: 'Python', capitulo: 'Projeto final' }, { linguagem: 'JavaScript', capitulo: 'Projeto final: lista de tarefas interativa' }]
    }
];
const CURSO_SNAKE_DEFAULT = { concluidas: {}, respostas: {}, atualizadoEm: '' };
let cursoSnakeState = lerDadoLocal('snakeNexusCursoSnake', CURSO_SNAKE_DEFAULT, v => v && typeof v === 'object') || { ...CURSO_SNAKE_DEFAULT };
cursoSnakeState = {
    ...CURSO_SNAKE_DEFAULT,
    ...cursoSnakeState,
    concluidas: (cursoSnakeState.concluidas && typeof cursoSnakeState.concluidas === 'object' && !Array.isArray(cursoSnakeState.concluidas)) ? cursoSnakeState.concluidas : {},
    respostas: (cursoSnakeState.respostas && typeof cursoSnakeState.respostas === 'object' && !Array.isArray(cursoSnakeState.respostas)) ? cursoSnakeState.respostas : {},
    atualizadoEm: typeof cursoSnakeState.atualizadoEm === 'string' ? cursoSnakeState.atualizadoEm : ''
};
/* Normaliza: só lições que existem, respostas só com índices válidos. */
Object.keys(cursoSnakeState.concluidas).forEach(id => {
    const licao = CURSO_SNAKE_LICOES.find(l => l.id === id);
    const c = cursoSnakeState.concluidas[id];
    if (!licao || !c || typeof c !== 'object') { delete cursoSnakeState.concluidas[id]; return; }
    cursoSnakeState.concluidas[id] = {
        data: typeof c.data === 'string' ? c.data : '',
        acertos: Math.max(0, Math.min(licao.quiz.length, Math.floor(Number(c.acertos) || 0))),
        total: licao.quiz.length,
        bonus: c.bonus === true
    };
});
Object.keys(cursoSnakeState.respostas).forEach(id => {
    const licao = CURSO_SNAKE_LICOES.find(l => l.id === id);
    const r = cursoSnakeState.respostas[id];
    if (!licao || !Array.isArray(r)) { delete cursoSnakeState.respostas[id]; return; }
    cursoSnakeState.respostas[id] = licao.quiz.map((q, i) => {
        const v = r[i];
        return (typeof v === 'number' && v >= 0 && v < q.opcoes.length) ? v : null;
    });
});
let cursoSnakeSaveTimer = 0;
let cursoSnakeLicaoAtual = null;
let cursoSnakeSaidaVisivel = {};
let cursoSnakeMinigameEstado = {};
function salvarCursoSnake(syncConta = true) {
    try { localStorage.setItem('snakeNexusCursoSnake', JSON.stringify(cursoSnakeState)); }
    catch (erro) { console.warn('Não foi possível salvar o progresso do Curso Snake localmente.', erro); }
    if (syncConta && usuarioLogado && sb) {
        clearTimeout(cursoSnakeSaveTimer);
        cursoSnakeSaveTimer = setTimeout(async () => {
            try {
                const metadata = { ...(usuarioLogado.user_metadata || {}), nexus_curso_snake: cursoSnakeState };
                const { data, error } = await sb.auth.updateUser({ data: metadata });
                if (error) console.warn('Sincronização do Curso Snake indisponível:', error.message);
                else if (data && data.user) usuarioLogado = data.user;
            } catch (erro) { console.warn('Sincronização do Curso Snake indisponível.', erro); }
        }, 5000);
    }
}
function mesclarCursoSnake(remoto) {
    if (!remoto || typeof remoto !== 'object') return;
    let mudou = false;
    if (remoto.concluidas && typeof remoto.concluidas === 'object') {
        Object.entries(remoto.concluidas).forEach(([id, c]) => {
            const licao = CURSO_SNAKE_LICOES.find(l => l.id === id);
            if (!licao || !c || typeof c !== 'object') return;
            if (!cursoSnakeState.concluidas[id]) {
                cursoSnakeState.concluidas[id] = {
                    data: typeof c.data === 'string' ? c.data : '',
                    acertos: Math.max(0, Math.min(licao.quiz.length, Math.floor(Number(c.acertos) || 0))),
                    total: licao.quiz.length,
                    bonus: c.bonus === true
                };
                mudou = true;
            }
        });
    }
    if (remoto.respostas && typeof remoto.respostas === 'object') {
        Object.entries(remoto.respostas).forEach(([id, r]) => {
            const licao = CURSO_SNAKE_LICOES.find(l => l.id === id);
            if (!licao || !Array.isArray(r)) return;
            const local = cursoSnakeState.respostas[id];
            const remotoValido = licao.quiz.map((q, i) => {
                const v = r[i];
                return (typeof v === 'number' && v >= 0 && v < q.opcoes.length) ? v : null;
            });
            const qtdRemoto = remotoValido.filter(v => v !== null).length;
            const qtdLocal = local ? local.filter(v => v !== null).length : 0;
            if (qtdRemoto > qtdLocal) { cursoSnakeState.respostas[id] = remotoValido; mudou = true; }
        });
    }
    if (mudou) salvarCursoSnake(false);
}
function cursoSnakeLicao(id) { return CURSO_SNAKE_LICOES.find(l => l.id === id) || null; }
function cursoSnakeConcluida(id) { return !!cursoSnakeState.concluidas[id]; }
function cursoSnakeRespostas(id) {
    const licao = cursoSnakeLicao(id);
    if (!licao) return [];
    const salvo = cursoSnakeState.respostas[id];
    return Array.isArray(salvo) ? licao.quiz.map((q, i) => (typeof salvo[i] === 'number' ? salvo[i] : null)) : licao.quiz.map(() => null);
}
function cursoSnakeAcertos(id) {
    const licao = cursoSnakeLicao(id);
    if (!licao) return 0;
    return cursoSnakeRespostas(id).filter((r, i) => r !== null && r === licao.quiz[i].correta).length;
}
function cursoSnakeMinigameFeito(id) {
    const licao = cursoSnakeLicao(id);
    if (!licao || !licao.minigame) return true;
    return !!(cursoSnakeMinigameEstado[id] && cursoSnakeMinigameEstado[id].feito);
}
function cursoSnakePodeConcluir(id) {
    const licao = cursoSnakeLicao(id);
    if (!licao) return false;
    const respostas = cursoSnakeRespostas(id);
    return respostas.every(r => r !== null) && cursoSnakeMinigameFeito(id);
}
function renderCursoSnake() {
    const lista = $('cursoSnakeLista');
    const licaoEl = $('cursoSnakeLicao');
    if (!lista) return;
    const feitas = CURSO_SNAKE_LICOES.filter(l => cursoSnakeConcluida(l.id)).length;
    if ($('cursoSnakeSummary')) $('cursoSnakeSummary').textContent = `${feitas} / ${CURSO_SNAKE_LICOES.length} lições concluídas · +${CURSO_SNAKE_RECOMPENSA_XP} XP e +${CURSO_SNAKE_RECOMPENSA_MOEDAS} 🪙 por lição`;
    if (cursoSnakeLicaoAtual && cursoSnakeLicao(cursoSnakeLicaoAtual)) {
        lista.classList.add('hide');
        if (licaoEl) { licaoEl.classList.remove('hide'); renderCursoSnakeLicao(cursoSnakeLicaoAtual); }
        return;
    }
    if (licaoEl) licaoEl.classList.add('hide');
    lista.classList.remove('hide');
    lista.innerHTML = CURSO_SNAKE_LICOES.map(l => {
        const feita = cursoSnakeConcluida(l.id);
        const c = cursoSnakeState.concluidas[l.id];
        const estado = feita ? `✓ CONCLUÍDA · ${c.acertos}/${c.total} NO QUIZ` : 'DISPONÍVEL';
        const tags = `<span class="nexus-curso-tag">JavaScript</span><span class="nexus-curso-tag">Python</span>${l.minigame ? '<span class="nexus-curso-tag">🎮 MINIGAME</span>' : ''}`;
        return `<article class="nexus-mission-card ${feita ? 'is-curso-selected' : ''}"><span class="nexus-mission-group">LIÇÃO ${String(l.numero).padStart(2, '0')} / 08</span><span class="nexus-mission-state">${estado}</span><span class="nexus-achievement-icon" aria-hidden="true">${l.icone}</span><h3>${l.titulo}</h3><p>${l.descricao}</p><div class="nexus-curso-tags">${tags}</div><div class="nexus-mission-foot"><span>Quiz · ${l.quiz.length} perguntas</span><b>${feita ? 'REVISAR LIÇÃO' : 'COMEÇAR'}</b></div><button data-abrir-licao="${l.id}">${feita ? 'REVISAR LIÇÃO' : 'COMEÇAR LIÇÃO →'}</button></article>`;
    }).join('');
    lista.querySelectorAll('[data-abrir-licao]').forEach(button => button.addEventListener('click', () => abrirLicaoCursoSnake(button.dataset.abrirLicao)));
}
function abrirLicaoCursoSnake(id) {
    const licao = cursoSnakeLicao(id);
    if (!licao) return;
    cursoSnakeLicaoAtual = id;
    if (!cursoSnakeMinigameEstado[id]) cursoSnakeMinigameEstado[id] = { feito: !!cursoSnakeState.concluidas[id], sequencia: [], ultimoFeedback: '' };
    renderCursoSnake();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
function voltarListaCursoSnake() {
    cursoSnakeLicaoAtual = null;
    renderCursoSnake();
}
function htmlMinigameCursoSnake(licao) {
    const mg = licao.minigame;
    if (!mg) return '';
    const estado = cursoSnakeMinigameEstado[licao.id] || { feito: false, sequencia: [], ultimoFeedback: '' };
    if (mg.tipo === 'direcao') {
        const botoes = [['cima', '⬆ CIMA'], ['baixo', '⬇ BAIXO'], ['esquerda', '⬅ ESQUERDA'], ['direita', '➡ DIREITA']].map(([dir, rotulo]) =>
            `<button type="button" class="nexus-curso-snake-direcao" data-direcao="${dir}" ${estado.feito ? 'disabled' : ''}>${rotulo}</button>`).join('');
        return `<div class="nexus-curso-snake-minigame"><span class="nexus-avaliacao-overline">${mg.titulo}</span><p>${mg.texto}</p>
            <div class="nexus-curso-snake-grade" aria-label="Mini mapa: maçã acima da cobra, corpo abaixo">
                <span></span><span class="is-maca">🍎</span><span></span>
                <span></span><span></span><span></span>
                <span></span><span class="is-cabeca">🐍</span><span></span>
                <span></span><span class="is-corpo">🟢</span><span></span>
                <span></span><span></span><span></span>
            </div>
            <div class="nexus-curso-snake-direcoes">${botoes}</div>
            ${estado.ultimoFeedback ? `<p class="nexus-curso-snake-feedback ${estado.feito ? 'is-certo' : ''}">${estado.ultimoFeedback}</p>` : ''}
            ${estado.feito ? '<p class="nexus-avaliacao-confirmacao">✓ Minigame concluído!</p>' : ''}</div>`;
    }
    if (mg.tipo === 'codigo') {
        const opcoes = mg.opcoes.map((linha, i) =>
            `<button type="button" class="nexus-curso-snake-opcao ${estado.escolha === i ? (i === mg.correta ? 'is-certa' : 'is-errada') : ''}" data-codigo-opcao="${i}" ${estado.feito ? 'disabled' : ''}><code>${linha}</code></button>`).join('');
        return `<div class="nexus-curso-snake-minigame"><span class="nexus-avaliacao-overline">${mg.titulo}</span><p>${mg.texto}</p>
            <div class="nexus-curso-snake-opcoes">${opcoes}</div>
            ${estado.ultimoFeedback ? `<p class="nexus-curso-snake-feedback ${estado.feito ? 'is-certo' : ''}">${estado.ultimoFeedback}</p>` : ''}
            ${estado.feito ? '<p class="nexus-avaliacao-confirmacao">✓ Minigame concluído!</p>' : ''}</div>`;
    }
    if (mg.tipo === 'ordem') {
        const passos = mg.passos.map((p, i) => {
            const pos = estado.sequencia.indexOf(i);
            return `<button type="button" class="nexus-curso-snake-passo ${pos >= 0 ? 'is-escolhido' : ''}" data-ordem-passo="${i}" ${estado.feito ? 'disabled' : ''}>${pos >= 0 ? `<b>${pos + 1}º</b> ` : ''}${p.texto}</button>`;
        }).join('');
        return `<div class="nexus-curso-snake-minigame"><span class="nexus-avaliacao-overline">${mg.titulo}</span><p>${mg.texto}</p>
            <div class="nexus-curso-snake-passos">${passos}</div>
            ${estado.ultimoFeedback ? `<p class="nexus-curso-snake-feedback ${estado.feito ? 'is-certo' : ''}">${estado.ultimoFeedback}</p>` : ''}
            ${estado.feito ? '<p class="nexus-avaliacao-confirmacao">✓ Minigame concluído — você montou o jogo na ordem certa!</p>' : ''}</div>`;
    }
    return '';
}
function renderCursoSnakeLicao(id) {
    const licao = cursoSnakeLicao(id);
    const el = $('cursoSnakeLicao');
    if (!licao || !el) return;
    const feita = cursoSnakeConcluida(id);
    const respostas = cursoSnakeRespostas(id);
    const saidaVisivel = !!cursoSnakeSaidaVisivel[id];
    const podeConcluir = !feita && cursoSnakePodeConcluir(id);
    const quizHtml = licao.quiz.map((q, qi) => {
        const escolha = respostas[qi];
        const opcoes = q.opcoes.map((op, oi) => {
            const classe = escolha === null ? '' : oi === q.correta ? 'is-certa' : oi === escolha ? 'is-errada' : '';
            return `<button type="button" class="nexus-curso-snake-opcao ${classe}" data-quiz="${qi}" data-opcao="${oi}" ${escolha !== null ? 'disabled' : ''}>${op}</button>`;
        }).join('');
        const feedback = escolha === null ? '' : escolha === q.correta
            ? `<p class="nexus-curso-snake-feedback is-certo">✓ Correto! ${q.explicacao}</p>`
            : `<p class="nexus-curso-snake-feedback">✗ Não foi essa. ${q.explicacao}</p><p class="nexus-curso-snake-dica">💡 Dica: ${q.dica}</p>`;
        return `<div class="nexus-curso-snake-pergunta"><b>PERGUNTA ${qi + 1} / ${licao.quiz.length}</b><p>${q.pergunta}</p><div class="nexus-curso-snake-opcoes">${opcoes}</div>${feedback}</div>`;
    }).join('');
    const aprofundarHtml = licao.aprofundar.map(a =>
        `<li><b>${a.linguagem}</b> — capítulo “${a.capitulo}”</li>`).join('');
    el.innerHTML = `
        <button type="button" class="nexus-page-back" data-voltar-lista-curso>← TODAS AS LIÇÕES</button>
        <span class="nexus-overline">CURSO SNAKE · LIÇÃO ${String(licao.numero).padStart(2, '0')} / 08</span>
        <h2>${licao.titulo.toUpperCase()}</h2>
        <p class="nexus-page-intro">${licao.descricao}</p>
        <div class="nexus-curso-snake-texto">${licao.explicacao}</div>
        <div class="nexus-curso-snake-codigo"><span class="nexus-avaliacao-overline">EXEMPLO · ${licao.codigo.linguagem}</span><pre><code>${licao.codigo.texto}</code></pre>
            <button type="button" class="nexus-curso-snake-executar" data-executar-codigo>${saidaVisivel ? '✓ SAÍDA REVELADA' : '▶ EXECUTAR'}</button>
            ${saidaVisivel ? `<pre class="nexus-curso-snake-saida"><code>SAÍDA ESPERADA\n${licao.codigo.saida}</code></pre>` : '<p class="nexus-avaliacao-obs">Tente prever o resultado antes de clicar — igual ao “Meus Cursos”.</p>'}
        </div>
        ${htmlMinigameCursoSnake(licao)}
        <div class="nexus-curso-snake-quiz"><span class="nexus-avaliacao-overline">TESTE RÁPIDO · ${licao.quiz.length} PERGUNTAS</span>${quizHtml}</div>
        <div class="nexus-curso-snake-desafio"><span class="nexus-avaliacao-overline">🧩 DESAFIO PRÁTICO</span><p>${licao.desafio}</p></div>
        <div class="nexus-curso-snake-aprofundar"><span class="nexus-avaliacao-overline">📚 APROFUNDAR NO “MEUS CURSOS”</span><ul>${aprofundarHtml}</ul><a class="nexus-curso-abrir" href="${CURSO_SNAKE_URL}" target="_blank" rel="noopener noreferrer">ABRIR MEUS CURSOS ↗</a><p class="nexus-avaliacao-obs">No site, procure a linguagem e o capítulo pelo nome — os capítulos têm o mesmo nome nas linguagens, então o link abre a página inicial do curso.</p></div>
        <div class="nexus-curso-snake-concluir">
            ${feita
                ? `<p class="nexus-avaliacao-confirmacao">✓ Lição concluída · ${cursoSnakeState.concluidas[id].acertos}/${cursoSnakeState.concluidas[id].total} no quiz${cursoSnakeState.concluidas[id].bonus ? ' · bônus de +10 XP' : ''} · recompensa já resgatada.</p>`
                : `<button type="button" class="nexus-confirm" data-concluir-licao ${podeConcluir ? '' : 'disabled'}>CONCLUIR LIÇÃO · +${CURSO_SNAKE_RECOMPENSA_XP} XP · +${CURSO_SNAKE_RECOMPENSA_MOEDAS} 🪙</button>
                   <p class="nexus-avaliacao-obs">${podeConcluir ? 'Tudo respondido! Conclua para resgatar a recompensa (uma única vez).' : 'Responda as 2 perguntas do quiz' + (licao.minigame ? ' e complete o minigame' : '') + ' para concluir a lição.'}</p>`}
        </div>
        <div id="cursoSnakeAvaliacao"></div>`;
    el.querySelector('[data-voltar-lista-curso]').addEventListener('click', voltarListaCursoSnake);
    el.querySelector('[data-executar-codigo]').addEventListener('click', () => {
        cursoSnakeSaidaVisivel[id] = !cursoSnakeSaidaVisivel[id];
        renderCursoSnakeLicao(id);
    });
    el.querySelectorAll('[data-quiz]').forEach(btn => btn.addEventListener('click', () => responderQuizCursoSnake(id, Number(btn.dataset.quiz), Number(btn.dataset.opcao))));
    el.querySelectorAll('[data-direcao]').forEach(btn => btn.addEventListener('click', () => jogarDirecaoCursoSnake(id, btn.dataset.direcao)));
    el.querySelectorAll('[data-codigo-opcao]').forEach(btn => btn.addEventListener('click', () => escolherCodigoCursoSnake(id, Number(btn.dataset.codigoOpcao))));
    el.querySelectorAll('[data-ordem-passo]').forEach(btn => btn.addEventListener('click', () => clicarPassoCursoSnake(id, Number(btn.dataset.ordemPasso))));
    const btnConcluir = el.querySelector('[data-concluir-licao]');
    if (btnConcluir) btnConcluir.addEventListener('click', () => concluirLicaoCursoSnake(id));
    if (feita) {
        ligarPainelAvaliacao($('cursoSnakeAvaliacao'), {
            tipo: 'licao', ref: id, titulo: `a lição ${licao.numero} (“${licao.titulo}”)`,
            revisao: () => abrirRevisaoResultado({
                titulo: `Revisão — Lição ${licao.numero}: ${licao.titulo}`,
                subtitulo: 'Quiz da lição concluída. Confira o que você acertou.',
                itens: itensRevisaoCursoSnake(licao),
                origem: 'cursoSnake'
            })
        });
    }
}
function responderQuizCursoSnake(licaoId, qi, escolha) {
    const licao = cursoSnakeLicao(licaoId);
    if (!licao || !licao.quiz[qi] || escolha < 0 || escolha >= licao.quiz[qi].opcoes.length) return;
    const respostas = cursoSnakeRespostas(licaoId);
    if (respostas[qi] !== null) return; /* uma resposta por pergunta: sem duplicar */
    respostas[qi] = escolha;
    cursoSnakeState.respostas[licaoId] = respostas;
    cursoSnakeState.atualizadoEm = new Date().toISOString();
    salvarCursoSnake();
    renderCursoSnakeLicao(licaoId);
}
function jogarDirecaoCursoSnake(licaoId, direcao) {
    const licao = cursoSnakeLicao(licaoId);
    if (!licao || !licao.minigame || licao.minigame.tipo !== 'direcao') return;
    const estado = cursoSnakeMinigameEstado[licaoId] || (cursoSnakeMinigameEstado[licaoId] = { feito: false, sequencia: [], ultimoFeedback: '' });
    if (estado.feito) return;
    estado.ultimoFeedback = licao.minigame.feedbacks[direcao] || '';
    if (direcao === licao.minigame.correta) estado.feito = true;
    renderCursoSnakeLicao(licaoId);
}
function escolherCodigoCursoSnake(licaoId, indice) {
    const licao = cursoSnakeLicao(licaoId);
    if (!licao || !licao.minigame || licao.minigame.tipo !== 'codigo') return;
    const estado = cursoSnakeMinigameEstado[licaoId] || (cursoSnakeMinigameEstado[licaoId] = { feito: false, sequencia: [], ultimoFeedback: '' });
    if (estado.feito) return;
    estado.escolha = indice;
    estado.ultimoFeedback = licao.minigame.feedbacks[indice] || '';
    if (indice === licao.minigame.correta) estado.feito = true;
    renderCursoSnakeLicao(licaoId);
}
function clicarPassoCursoSnake(licaoId, indicePasso) {
    const licao = cursoSnakeLicao(licaoId);
    if (!licao || !licao.minigame || licao.minigame.tipo !== 'ordem') return;
    const estado = cursoSnakeMinigameEstado[licaoId] || (cursoSnakeMinigameEstado[licaoId] = { feito: false, sequencia: [], ultimoFeedback: '' });
    if (estado.feito || estado.sequencia.includes(indicePasso)) return;
    const passo = licao.minigame.passos[indicePasso];
    const proximaOrdem = estado.sequencia.length + 1;
    if (passo.ordem !== proximaOrdem) {
        estado.sequencia = [];
        estado.ultimoFeedback = `Ordem errada: “${passo.texto}” é o passo ${passo.ordem}º, não o ${proximaOrdem}º. A sequência recomeçou — tente de novo.`;
        renderCursoSnakeLicao(licaoId);
        return;
    }
    estado.sequencia.push(indicePasso);
    if (estado.sequencia.length === licao.minigame.passos.length) {
        estado.feito = true;
        estado.ultimoFeedback = 'Ordem perfeita: criar → mover → comer → verificar. É assim que o jogo funciona!';
    } else {
        estado.ultimoFeedback = `Certo! “${passo.texto}” é o passo ${passo.ordem}º. Continue na ordem.`;
    }
    renderCursoSnakeLicao(licaoId);
}
function concluirLicaoCursoSnake(licaoId) {
    const licao = cursoSnakeLicao(licaoId);
    if (!licao || cursoSnakeConcluida(licaoId) || !cursoSnakePodeConcluir(licaoId)) return;
    const acertos = cursoSnakeAcertos(licaoId);
    const bonus = acertos === licao.quiz.length;
    cursoSnakeState.concluidas[licaoId] = { data: new Date().toISOString(), acertos, total: licao.quiz.length, bonus };
    cursoSnakeState.atualizadoEm = new Date().toISOString();
    /* Recompensa em duas fases, no mesmo padrão da lição do dia: registra antes de pagar. */
    try { localStorage.setItem('snakeNexusCursoSnake', JSON.stringify(cursoSnakeState)); }
    catch (erro) { delete cursoSnakeState.concluidas[licaoId]; console.error('Não foi possível registrar a conclusão da lição.', erro); return; }
    coins += CURSO_SNAKE_RECOMPENSA_MOEDAS;
    totalXP += CURSO_SNAKE_RECOMPENSA_XP + (bonus ? CURSO_SNAKE_BONUS_XP : 0);
    localStorage.snakeCoins = coins;
    localStorage.snakeXP = totalXP;
    salvarCursoSnake();
    atualizarStatusJogador();
    salvarProgresso();
    verificarNovasConquistas(true);
    renderCursoSnakeLicao(licaoId);
    renderCursoSnake();
}
function itensRevisaoCursoSnake(licao) {
    const respostas = cursoSnakeRespostas(licao.id);
    const itens = licao.quiz.map((q, i) => ({
        texto: q.pergunta,
        correto: respostas[i] !== null && respostas[i] === q.correta,
        detalhe: respostas[i] === null
            ? `Não respondida. Resposta certa: “${q.opcoes[q.correta]}”. ${q.explicacao}`
            : respostas[i] === q.correta
                ? `Sua resposta: “${q.opcoes[respostas[i]]}”. ${q.explicacao}`
                : `Sua resposta: “${q.opcoes[respostas[i]]}”. Resposta certa: “${q.opcoes[q.correta]}”. ${q.explicacao}`
    }));
    if (licao.minigame) itens.push({ texto: 'Minigame concluído', correto: true, detalhe: 'Você completou o desafio interativo da lição.' });
    const c = cursoSnakeState.concluidas[licao.id];
    if (c) itens.push({ texto: `Recompensa: +${CURSO_SNAKE_RECOMPENSA_XP} XP · +${CURSO_SNAKE_RECOMPENSA_MOEDAS} 🪙${c.bonus ? ` · bônus de +${CURSO_SNAKE_BONUS_XP} XP (quiz 100%)` : ''}`, correto: null });
    return itens;
}

/* =========================================================
   COMUNIDADE (Etapa 5)
   Sugestões anônimas + perguntas e respostas (Q&A).
   Sem nome e sem e-mail obrigatórios: o jogador envia
   sem se identificar. Nenhuma lição ou pergunta de quiz
   do Curso Snake é criada aqui (isso é a Etapa 7).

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
    { pergunta: 'Como meu progresso fica salvo?', resposta: 'O progresso (nível, XP, moedas, skins, missões, conquistas e lição do dia) fica salvo neste dispositivo e, quando você vincula uma conta, sincroniza nos dados da conta. O ranking é salvo no servidor e aparece para todos os jogadores.' },
    { pergunta: 'Como ganho XP e moedas?', resposta: 'Jogando partidas oficiais, completando missões, desbloqueando conquistas e fazendo a lição do dia. Não há XP ou moedas por enviar sugestões ou dúvidas.' },
    { pergunta: 'O que é a lição do dia e o streak?', resposta: 'Todo dia aparece um desafio novo na Central de Comando. Completar a lição dá +30 XP e +30 moedas, e jogar em dias seguidos aumenta a sua sequência (streak), que aparece no Perfil.' },
    { pergunta: 'Como desbloqueio skins?', resposta: 'Na loja de skins, com as moedas ganhas no jogo. Cada skin tem um custo e um nível mínimo; a skin ativa aparece no seu Perfil.' },
    { pergunta: 'O que são os cursos?', resposta: 'Na tela de Cursos você escolhe um curso para acompanhar. “Meus Cursos” (Python, HTML, CSS, JavaScript e Java, 18 capítulos por linguagem) já existe e abre em outra aba. O Curso Snake, o curso do próprio NEXUS com 8 lições dentro do jogo, já está disponível na Etapa 7.' },
    { pergunta: 'Como funciona o ranking?', resposta: 'Ao terminar uma partida oficial, sua pontuação pode entrar no ranking daquele modo. O ranking mostra as melhores pontuações de todos os jogadores.' },
    { pergunta: 'O jogo travou ou ficou lento. O que faço?', resposta: 'Recarregue a página com Ctrl+Shift+R (ou Cmd+Shift+R no Mac) para limpar o cache. Se estiver com o jogo aberto no editor (VS Code) ao mesmo tempo, feche essa janela do editor e teste só no navegador.' },
    { pergunta: 'Minha sugestão vai aparecer para outros jogadores?', resposta: 'Não diretamente. Sugestões e dúvidas enviadas aqui ficam registradas para moderação e só entram na lista pública de perguntas e respostas depois de aprovadas. Você pode acompanhar os seus envios na lista “Meus envios” abaixo.' }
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
            comunidadeState.envios.push({ id: e.id, tipo: e.tipo, texto: String(e.texto).slice(0, COMUNIDADE_MAX_TEXTO), criadoEm: typeof e.criadoEm === 'string' ? e.criadoEm : new Date().toISOString() });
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
function enviarComunidade(tipo, texto) {
    const textoLimpo = String(texto || '').trim().slice(0, COMUNIDADE_MAX_TEXTO);
    if (!COMUNIDADE_TIPOS[tipo]) return { ok: false, erro: 'Escolha o tipo do envio (sugestão, dúvida ou problema).' };
    if (textoLimpo.length < COMUNIDADE_MIN_TEXTO) return { ok: false, erro: `Escreva pelo menos ${COMUNIDADE_MIN_TEXTO} caracteres.` };
    const espera = comunidadeSegundosParaProximoEnvio();
    if (espera > 0) return { ok: false, erro: `Aguarde ${espera}s antes de enviar novamente (anti-spam).` };
    const agora = new Date();
    comunidadeState.envios.push({
        id: `c-${agora.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        tipo, texto: textoLimpo, criadoEm: agora.toISOString()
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
        listaQa.innerHTML = COMUNIDADE_QA.map(item =>
            `<details class="nexus-qa-item"><summary>${item.pergunta}</summary><p>${item.resposta}</p></details>`).join('');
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
                topo.append(tipo, data, selo);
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
        const resultado = enviarComunidade(seletor.value, campo.value);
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

/* =========================================================
   RECOMENDAÇÕES EXTERNAS (Etapa 6)
   Links de aprendizado fora do NEXUS, organizados por
   tema (os mesmos do curso do Diego: Python, HTML, CSS,
   JavaScript e Java), com filtro por linguagem. A tela
   abre a partir da Central de Comando e da tela de
   cursos. Não há lição, quiz ou conteúdo do Curso Snake
   aqui (isso é a Etapa 7).

   SÓ ENTRAM LINKS VERIFICADOS EM 19/12/2026 — nenhum
   curso ou vídeo inventado para preencher a lista:
   - "meus-cursos": o próprio curso do Diego
     (diegocapacapa.github.io/cursos, já verificado na
     Etapa 4). "Comece por aqui": gratuito, em PT-BR.
   - YouTube @CursoemVideo: canal do professor Gustavo
     Guanabara, com cursos gratuitos em PT-BR de Python,
     HTML5/CSS3, JavaScript e Java (página do canal
     verificada: lista cursos de Python, HTML5, CSS3,
     JavaScript e Java).
   - YouTube @freecodecamp: canal freeCodeCamp.org,
     com cursos completos gratuitos em inglês de Python,
     JavaScript, HTML e CSS (página do canal verificada:
     lista os cursos completos de cada tema).
   - YouTube @Rocketseat: canal em PT-BR focado em
     JavaScript/front-end (página do canal verificada).
   - Udemy: links de BUSCA por tema
     (udemy.com/courses/search/?q=<tema>), não de
     cursos específicos — o endereço de um curso muda e
     o preço também. A página inicial da Udemy foi
     verificada e o padrão da URL de busca foi
     confirmado por resultado da própria Udemy; a busca
     direta retornou HTTP 200 (página renderizada por
     JavaScript, sem texto extraível no crawler). O
     jogador escolhe o curso na própria Udemy.
   NÃO HÁ SPOTIFY: a anotação antiga sobre "conseguir
   algo no Spotify, se possível, ou no YouTube" tem
   significado desconhecido e nada foi adivinhado.
   Todos os links abrem em nova aba (target=_blank,
   rel=noopener noreferrer). Nenhum conteúdo externo é
   incorporado ao jogo: nada de iframe ou embed, para
   não quebrar a partida. Sem XP, moedas ou recompensa
   por abrir um link, e sem salvar nada: o filtro por
   tema vive só na memória da página.
========================================================= */
const RECOMENDACOES_TEMAS = ['Todos', 'Python', 'HTML', 'CSS', 'JavaScript', 'Java'];
const RECOMENDACOES_CATALOGO = [
    { id: 'reco-meus-cursos', icone: '📚', titulo: 'Meus Cursos', plataforma: 'CURSO DO DIEGO', temas: ['Python', 'HTML', 'CSS', 'JavaScript', 'Java'], texto: 'Comece por aqui: guia interativo de 18 capítulos — Python, HTML, CSS, JavaScript e Java — com explicação curta, exemplo de código e exercício em cada capítulo.', url: 'https://diegocapacapa.github.io/cursos/', custo: 'GRÁTIS', idioma: 'PT-BR' },
    { id: 'reco-curso-em-video', icone: '▶️', titulo: 'Curso em Vídeo', plataforma: 'YOUTUBE', temas: ['Python', 'HTML', 'CSS', 'JavaScript', 'Java'], texto: 'Canal do professor Gustavo Guanabara: cursos completos e gratuitos de Python, HTML5 e CSS3, JavaScript e Java, com aulas em vídeo e exercícios.', url: 'https://www.youtube.com/@CursoemVideo', custo: 'GRÁTIS', idioma: 'PT-BR' },
    { id: 'reco-freecodecamp', icone: '▶️', titulo: 'freeCodeCamp.org', plataforma: 'YOUTUBE', temas: ['Python', 'HTML', 'CSS', 'JavaScript'], texto: 'Cursos completos gratuitos em vídeo: Python do zero, JavaScript, HTML e CSS — incluindo o curso de Python com 49 milhões de visualizações.', url: 'https://www.youtube.com/@freecodecamp', custo: 'GRÁTIS', idioma: 'INGLÊS' },
    { id: 'reco-rocketseat', icone: '▶️', titulo: 'Rocketseat', plataforma: 'YOUTUBE', temas: ['JavaScript'], texto: 'Canal em português focado em JavaScript e desenvolvimento web: trilhas, guias práticos e vídeos sobre carreira dev.', url: 'https://www.youtube.com/@Rocketseat', custo: 'GRÁTIS', idioma: 'PT-BR' },
    { id: 'reco-udemy-python', icone: '🎓', titulo: 'Udemy — Python', plataforma: 'UDEMY', temas: ['Python'], texto: 'Busca de cursos de Python na Udemy, do básico ao avançado. Pagos, com promoções frequentes — confira o preço e o conteúdo na página do curso.', url: 'https://www.udemy.com/courses/search/?q=python', custo: 'PAGO', idioma: 'PT-BR / INGLÊS' },
    { id: 'reco-udemy-html', icone: '🎓', titulo: 'Udemy — HTML', plataforma: 'UDEMY', temas: ['HTML'], texto: 'Busca de cursos de HTML na Udemy. Pagos, com promoções frequentes — confira o preço e o conteúdo na página do curso.', url: 'https://www.udemy.com/courses/search/?q=html', custo: 'PAGO', idioma: 'PT-BR / INGLÊS' },
    { id: 'reco-udemy-css', icone: '🎓', titulo: 'Udemy — CSS', plataforma: 'UDEMY', temas: ['CSS'], texto: 'Busca de cursos de CSS na Udemy. Pagos, com promoções frequentes — confira o preço e o conteúdo na página do curso.', url: 'https://www.udemy.com/courses/search/?q=css', custo: 'PAGO', idioma: 'PT-BR / INGLÊS' },
    { id: 'reco-udemy-javascript', icone: '🎓', titulo: 'Udemy — JavaScript', plataforma: 'UDEMY', temas: ['JavaScript'], texto: 'Busca de cursos de JavaScript na Udemy, do básico ao avançado. Pagos, com promoções frequentes — confira o preço e o conteúdo na página do curso.', url: 'https://www.udemy.com/courses/search/?q=javascript', custo: 'PAGO', idioma: 'PT-BR / INGLÊS' },
    { id: 'reco-udemy-java', icone: '🎓', titulo: 'Udemy — Java', plataforma: 'UDEMY', temas: ['Java'], texto: 'Busca de cursos de Java na Udemy. Pagos, com promoções frequentes — confira o preço e o conteúdo na página do curso.', url: 'https://www.udemy.com/courses/search/?q=java', custo: 'PAGO', idioma: 'PT-BR / INGLÊS' }
];
let recomendacoesFiltro = 'Todos';
function renderRecomendacoes() {
    const filtros = $('recommendationsFilters');
    if (filtros) {
        filtros.innerHTML = RECOMENDACOES_TEMAS.map(t =>
            `<button type="button" class="nexus-reco-filtro${recomendacoesFiltro === t ? ' is-ativo' : ''}" data-reco-filtro="${t}">${t.toUpperCase()}</button>`).join('');
        filtros.querySelectorAll('[data-reco-filtro]').forEach(btn => btn.addEventListener('click', () => {
            recomendacoesFiltro = btn.dataset.reco-filtro;
            renderRecomendacoes();
        }));
    }
    const lista = $('recommendationsList');
    if (!lista) return;
    const visiveis = RECOMENDACOES_CATALOGO.filter(r => recomendacoesFiltro === 'Todos' || r.temas.includes(recomendacoesFiltro));
    lista.innerHTML = visiveis.map(r => {
        const tags = r.temas.map(t => `<span class="nexus-curso-tag">${t}</span>`).join('');
        return `<article class="nexus-mission-card"><span class="nexus-mission-group">${r.plataforma}</span><span class="nexus-mission-state">${r.custo}</span><span class="nexus-achievement-icon" aria-hidden="true">${r.icone}</span><h3>${r.titulo}</h3><p>${r.texto}</p><div class="nexus-curso-tags">${tags}</div><div class="nexus-mission-foot"><span>${r.idioma}</span><b>SITE EXTERNO</b></div><a class="nexus-curso-abrir" href="${r.url}" target="_blank" rel="noopener noreferrer">ABRIR ↗</a></article>`;
    }).join('');
    if ($('recommendationsSummary')) $('recommendationsSummary').textContent = recomendacoesFiltro === 'Todos'
        ? `${RECOMENDACOES_CATALOGO.length} recomendações verificadas`
        : `${visiveis.length} de ${RECOMENDACOES_CATALOGO.length} recomendações · ${recomendacoesFiltro}`;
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
    { id: 'story-half', icon: '🗺️', title: 'Metade da jornada', group: 'INTERMEDIÁRIA', text: 'Conclua 10 fases do Modo História.', metric: 'historia', goal: 10, rewardXP: 80, rewardCoins: 80 },
    { id: 'story-complete', icon: '👑', title: 'Lenda NEXUS', group: 'LENDÁRIA', text: 'Conclua as 20 fases do Modo História.', metric: 'historia', goal: 20, rewardXP: 150, rewardCoins: 150 },
    { id: 'collector-5', icon: '💎', title: 'Colecionador', group: 'INTERMEDIÁRIA', text: 'Tenha 5 skins na sua coleção.', metric: 'skins', goal: 5, rewardXP: 40, rewardCoins: 40 },
    { id: 'mission-hunter', icon: '🎖️', title: 'Caçador de missões', group: 'INTERMEDIÁRIA', text: 'Resgate a recompensa de 3 missões.', metric: 'missoes', goal: 3, rewardXP: 40, rewardCoins: 40 },
    { id: 'mission-master', icon: '🏅', title: 'Mestre das missões', group: 'LENDÁRIA', text: 'Resgate a recompensa das 6 missões.', metric: 'missoes', goal: 6, rewardXP: 100, rewardCoins: 100 },
    /* --- Expansão: Primeiros passos --- */
    { id: 'first-start', icon: '🎮', title: 'Primeiro contato', group: 'PRIMEIROS PASSOS', text: 'Inicie sua primeira partida.', metric: 'starts', goal: 1, rewardXP: 10, rewardCoins: 10 },
    { id: 'runs-50', icon: '🏅', title: 'Experiente', group: 'PRIMEIROS PASSOS', text: 'Finalize 50 partidas oficiais.', metric: 'runs', goal: 50, rewardXP: 60, rewardCoins: 60 },
    { id: 'runs-100', icon: '👑', title: 'Lenda viva', group: 'PRIMEIROS PASSOS', text: 'Finalize 100 partidas oficiais.', metric: 'runs', goal: 100, rewardXP: 120, rewardCoins: 120 },
    /* --- Expansão: Dedicação (dias de acesso, data local) --- */
    { id: 'streak-3', icon: '📅', title: 'Constância', group: 'DEDICAÇÃO', text: 'Acesse o jogo por 3 dias consecutivos.', metric: 'streak', goal: 3, rewardXP: 30, rewardCoins: 30 },
    { id: 'streak-7', icon: '🔥', title: 'Determinação', group: 'DEDICAÇÃO', text: 'Acesse o jogo por 7 dias consecutivos.', metric: 'streak', goal: 7, rewardXP: 50, rewardCoins: 50 },
    { id: 'streak-30', icon: '🚀', title: 'Imparável', group: 'DEDICAÇÃO', text: 'Acesse o jogo por 30 dias consecutivos.', metric: 'streak', goal: 30, rewardXP: 100, rewardCoins: 100 },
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
    { id: 'modes-all', icon: '🗺️', title: 'Explorador', group: 'EXPLORAÇÃO', text: 'Jogue em todos os 9 modos de jogo.', metric: 'modes', goal: 9, rewardXP: 80, rewardCoins: 80 },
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
    { id: 'caos-180', icon: '🌪️', title: 'Sobrevivente do caos', group: 'SECRETAS', text: 'Sobreviva por 3 minutos em uma partida oficial no modo Caos.', metric: 'maxTimeCaos', goal: 180, rewardXP: 80, rewardCoins: 80, secret: true }
];
const ACHIEVEMENT_STATS_DEFAULT = { starts: 0, consecRuns: 0, maxTime: 0, maxTimeCaos: 0, runsCaos: 0, runsInsano: 0, bestInsano: 0, runsTempoSemColisao: 0, modesPlayed: [], diffsPlayed: [], themesUsed: [], days: [], lastDay: '', streak: 0, runsToday: { date: '', count: 0 } };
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
    ['starts', 'consecRuns', 'maxTime', 'maxTimeCaos', 'runsCaos', 'runsInsano', 'bestInsano', 'runsTempoSemColisao', 'streak'].forEach(k => { base[k] = Math.max(0, Math.floor(Number(v[k]) || 0)); });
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
    ['starts', 'consecRuns', 'maxTime', 'maxTimeCaos', 'runsCaos', 'runsInsano', 'bestInsano', 'runsTempoSemColisao'].forEach(k => { st[k] = Math.max(Number(st[k]) || 0, Number(r[k]) || 0); });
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
    totalXP = conquistaState.pendingReward.xpAfter;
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
    /* Defesa contra lag: a verificação varre as 43 conquistas e é chamada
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
   DESENHAR SEGMENTO DA COBRA (por skin)

   [OTIMIZAÇÃO] Segmentos "simples=true" (cauda longe da
   cabeça) usam um preenchimento liso e barato — sem
   gradientes/shadowBlur recalculados a cada frame.
========================================================= */
function desenharSegmento(px, py, cell, i, tamanho, g, simples) {
    g = g || ctx;
    const m = cell * 0.05;
    const tam = cell * 0.90;

    if (simples) {
        g.fillStyle = (i % 2 === 0) ? color : corEscura(color);
        g.fillRect(px + m, py + m, tam, tam);
        return;
    }

    if (skin === 'Listrada') {
        g.fillStyle = (i % 2 === 0) ? color : corEscura(color);
        g.fillRect(px + m, py + m, tam, tam);

    } else if (skin === 'Gradiente') {
        const t2 = tamanho > 1 ? i / (tamanho - 1) : 0;
        g.fillStyle = misturarComPreto(color, t2 * 0.65);
        g.fillRect(px + m, py + m, tam, tam);

    } else if (skin === 'Neon') {
        g.shadowBlur = cell * 0.6;
        g.shadowColor = color;
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);

    } else if (skin === 'Retro') {
        /* Retrô: pixel de fliperama com brilho de tela CRT,
           cantos queimados e linha de varredura passando. */
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = 'rgba(255, 255, 255, 0.22)';
        g.fillRect(px + cell * 0.14, py + cell * 0.14, cell * 0.22, cell * 0.22);
        g.fillStyle = 'rgba(0, 0, 0, 0.25)';
        g.fillRect(px + cell * 0.60, py + cell * 0.60, cell * 0.26, cell * 0.26);
        const linhaCrt = (Date.now() / 6 + i * 13) % cell;
        g.fillStyle = 'rgba(0, 0, 0, 0.14)';
        g.fillRect(px + m, py + m + linhaCrt, tam, Math.max(1, cell * 0.06));
        g.strokeStyle = '#000';
        g.lineWidth = Math.max(1, cell * 0.09);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Gelo') {
        /* Gelo: cristal translúcido congelado, com rachaduras
           internas, aura fria pulsando e uma faísca de sol
           na neve de vez em quando. */
        const frio = Math.sin(Date.now() / 350 + i * 0.55) * 0.5 + 0.5;
        const gelo = g.createLinearGradient(px, py, px + cell, py + cell);
        gelo.addColorStop(0, `rgba(190, 235, 255, ${0.72 + frio * 0.18})`);
        gelo.addColorStop(0.5, `rgba(120, 195, 240, ${0.6 + frio * 0.2})`);
        gelo.addColorStop(1, `rgba(70, 140, 200, ${0.7 + frio * 0.15})`);
        g.shadowBlur = cell * (0.1 + frio * 0.3);
        g.shadowColor = '#9fdcff';
        g.fillStyle = gelo;
        g.fillRect(px + m, py + m, tam, tam);
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.035);
        const semeG = (i * 7919) % 5;
        g.beginPath();
        g.moveTo(px + cell * (0.15 + semeG * 0.05), py + cell * 0.2);
        g.lineTo(px + cell * (0.42 + semeG * 0.04), py + cell * 0.5);
        g.lineTo(px + cell * (0.25 + semeG * 0.06), py + cell * 0.8);
        g.stroke();
        g.strokeStyle = `rgba(235, 252, 255, ${0.65 + frio * 0.35})`;
        g.lineWidth = Math.max(1, cell * 0.055);
        g.strokeRect(px + m, py + m, tam, tam);
        if (frio > 0.92) {
            g.fillStyle = '#ffffff';
            g.fillRect(px + cell * 0.42, py + cell * 0.05, cell * 0.16, cell * 0.05);
            g.fillRect(px + cell * 0.475, py, cell * 0.05, cell * 0.16);
        }

    /* ESPINHADA — redesenhada: pele escamada escura com um
       espinho ósseo saindo do topo, alternando de tamanho. */
    } else if (skin === 'Espinhada') {
        const escamas = g.createLinearGradient(px, py, px + cell, py + cell);
        escamas.addColorStop(0, '#3a1f1f');
        escamas.addColorStop(0.5, '#5c2b28');
        escamas.addColorStop(1, '#2a1414');
        g.fillStyle = escamas;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
        g.lineWidth = Math.max(1, cell * 0.03);
        g.strokeRect(px + m, py + m, tam, tam);
        const grandeE = i % 2 === 0;
        const compE = cell * (grandeE ? 0.34 : 0.22);
        g.fillStyle = '#d8cbb0';
        g.beginPath();
        g.moveTo(px + cell * 0.32, py + m);
        g.lineTo(px + cell * 0.5, py + m - compE);
        g.lineTo(px + cell * 0.68, py + m);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(20, 15, 10, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.025);
        g.stroke();

    /* CAMUFLADA — redesenhada: padrão de manchas militares
       fixo (mesmo desenho toda vez), 3 tons de verde. */
    } else if (skin === 'Camuflada') {
        g.fillStyle = '#3d4d2c';
        g.fillRect(px + m, py + m, tam, tam);
        const manchasC = [
            [0.22, 0.28, 0.30, '#26311a'],
            [0.68, 0.24, 0.24, '#5a6b3a'],
            [0.30, 0.68, 0.26, '#5a6b3a'],
            [0.72, 0.66, 0.22, '#26311a']
        ];
        manchasC.forEach(mc => {
            g.fillStyle = mc[3];
            g.beginPath();
            g.ellipse(px + cell * mc[0], py + cell * mc[1], cell * mc[2], cell * mc[2] * 0.62, 0.6, 0, Math.PI * 2);
            g.fill();
        });
        g.strokeStyle = 'rgba(15, 20, 10, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Fantasma') {
        g.globalAlpha = 0.45;
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);
        g.globalAlpha = 0.9;
        g.strokeStyle = color;
        g.lineWidth = Math.max(1, cell * 0.06);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'ArcoIris') {
        const matiz = (i * 18 + Date.now() / 15) % 360;
        g.fillStyle = `hsl(${matiz}, 80%, 55%)`;
        g.fillRect(px + m, py + m, tam, tam);

    } else if (skin === 'Metalica') {
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, '#e8e8ee');
        grad.addColorStop(0.35, misturarComPreto('#e8e8ee', 0.35));
        grad.addColorStop(0.6, '#ffffff');
        grad.addColorStop(1, misturarComPreto('#e8e8ee', 0.55));
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);

    /* FOGO — redesenhada: núcleo em brasa com UMA língua de
       chama simples subindo, sem shadowBlur nem fagulhas. */
    } else if (skin === 'Fogo') {
        const corpoF = g.createLinearGradient(px, py + cell, px, py);
        corpoF.addColorStop(0, '#7a1400');
        corpoF.addColorStop(0.45, '#e8480a');
        corpoF.addColorStop(1, '#ffb020');
        g.fillStyle = corpoF;
        g.fillRect(px + m, py + m, tam, tam);
        const faseCh = (i * 37 % 5) / 5;
        const lx = px + cell * (0.32 + faseCh * 0.36);
        g.fillStyle = 'rgba(255, 210, 110, 0.85)';
        g.beginPath();
        g.moveTo(lx - cell * 0.1, py + cell * 0.6);
        g.quadraticCurveTo(lx, py + cell * 0.15, lx + cell * 0.1, py + cell * 0.6);
        g.closePath();
        g.fill();

    } else if (skin === 'Dourada') {
        /* Dourada Real: lingote de ouro polido com reflexo
           especular varrendo o corpo e diamante de brilho
           no centro de cada peça. */
        const fase = Math.sin(Date.now() / 450 + i * 0.5) * 0.5 + 0.5;
        const ouro = g.createLinearGradient(px, py, px + cell, py + cell);
        ouro.addColorStop(0, '#8a6410');
        ouro.addColorStop(0.35, '#ffd75a');
        ouro.addColorStop(0.5, '#fff3c4');
        ouro.addColorStop(0.65, '#e8b23a');
        ouro.addColorStop(1, '#6e4e0a');
        g.shadowBlur = cell * (0.12 + fase * 0.28);
        g.shadowColor = '#ffcf40';
        g.fillStyle = ouro;
        g.fillRect(px + m, py + m, tam, tam);
        g.shadowBlur = 0;
        const xL = (((Date.now() / 800 + i * 0.3) % 1.5) - 0.25) * cell;
        const brilhoL = g.createLinearGradient(xL - cell * 0.2, py, xL + cell * 0.2, py + cell);
        brilhoL.addColorStop(0, 'rgba(255, 255, 255, 0)');
        brilhoL.addColorStop(0.5, 'rgba(255, 250, 220, 0.5)');
        brilhoL.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = brilhoL;
        g.fillRect(px + m, py + m, tam, tam);
        const cxD = px + cell / 2, cyD = py + cell / 2, dD = cell * 0.1;
        g.fillStyle = `rgba(255, 255, 240, ${0.55 + fase * 0.45})`;
        g.beginPath();
        g.moveTo(cxD, cyD - dD); g.lineTo(cxD + dD, cyD);
        g.lineTo(cxD, cyD + dD); g.lineTo(cxD - dD, cyD);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255, 240, 180, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Toxica') {
        /* Tóxica: gosma radioativa borbulhando com bolhas que
           sobem, aura venenosa pulsante e placa de perigo
           aparecendo a cada 4 pedaços. */
        const pulso = Math.sin(Date.now() / 150 + i * 0.8) * 0.5 + 0.5;
        const gosma = g.createLinearGradient(px, py, px, py + cell);
        gosma.addColorStop(0, `rgba(150, 255, 50, ${0.85 + pulso * 0.15})`);
        gosma.addColorStop(0.5, '#5ec414');
        gosma.addColorStop(1, '#2e6e08');
        g.shadowBlur = cell * (0.3 + pulso * 0.4);
        g.shadowColor = '#7cff2b';
        g.fillStyle = gosma;
        g.fillRect(px + m, py + m, tam, tam);
        g.shadowBlur = 0;
        for (let b = 0; b < 2; b++) {
            const fase = (Date.now() / 900 + i * 0.5 + b * 0.5) % 1;
            const bx = px + cell * (0.3 + ((i * 13 + b * 29) % 40) / 100);
            const by = py + cell * (0.85 - fase * 0.65);
            g.fillStyle = `rgba(225, 255, 160, ${0.7 * (1 - fase)})`;
            g.beginPath();
            g.arc(bx, by, Math.max(1, cell * 0.06 * (1 - fase * 0.4)), 0, Math.PI * 2);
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
        /* Estelar: céu profundo de noite estrelada com
           estrelas titilando e uma estrela cadente cruzando
           de vez em quando. */
        g.fillStyle = '#0c0a24';
        g.fillRect(px + m, py + m, tam, tam);
        const semente = (i * 9301 + 49297) % 233280;
        for (let e = 0; e < 4; e++) {
            const s1 = (semente * (e + 1) * 9301) % 233280;
            const s2 = (semente * (e + 3) * 49297) % 233280;
            const ex = px + m + (s1 / 233280) * tam;
            const ey = py + m + (s2 / 233280) * tam;
            const titilaE = Math.sin(Date.now() / 300 + semente + e * 2.1) * 0.5 + 0.5;
            g.fillStyle = `rgba(255, 255, 255, ${0.35 + titilaE * 0.65})`;
            const tE = Math.max(1, cell * (e === 0 ? 0.11 : 0.07));
            g.fillRect(ex, ey, tE, tE);
        }
        const cad = (Date.now() / 1400 + i * 0.53) % 3;
        if (cad < 0.3) {
            const prog = cad / 0.3;
            const cxS = px + m + prog * tam;
            const cyS = py + m + prog * tam * 0.7;
            g.strokeStyle = `rgba(210, 235, 255, ${(1 - prog) * 0.9})`;
            g.lineWidth = Math.max(1, cell * 0.035);
            g.beginPath();
            g.moveTo(cxS, cyS);
            g.lineTo(cxS - cell * 0.22, cyS - cell * 0.16);
            g.stroke();
            g.fillStyle = '#ffffff';
            g.fillRect(cxS - cell * 0.03, cyS - cell * 0.03, Math.max(1.5, cell * 0.07), Math.max(1.5, cell * 0.07));
        }

    } else if (skin === 'Cristal') {
        /* Cristal: gema lapidada translúcida com facetas,
           luz interna pulsando e um lapso de luz cruzando
           a pedra de vez em quando. */
        const luzC = Math.sin(Date.now() / 280 + i * 0.5) * 0.5 + 0.5;
        const gem = g.createLinearGradient(px, py, px + cell, py + cell);
        gem.addColorStop(0, `rgba(196, 170, 255, ${0.55 + luzC * 0.2})`);
        gem.addColorStop(0.5, `rgba(242, 236, 255, ${0.5 + luzC * 0.25})`);
        gem.addColorStop(1, `rgba(130, 100, 220, ${0.6 + luzC * 0.2})`);
        g.shadowBlur = cell * (0.15 + luzC * 0.35);
        g.shadowColor = '#c9b2ff';
        g.fillStyle = gem;
        g.beginPath();
        g.moveTo(px + cell * 0.5, py + m);
        g.lineTo(px + tam + m, py + cell * 0.5);
        g.lineTo(px + cell * 0.5, py + tam + m);
        g.lineTo(px + m, py + cell * 0.5);
        g.closePath();
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = `rgba(255, 255, 255, ${0.5 + luzC * 0.45})`;
        g.lineWidth = Math.max(1, cell * 0.045);
        g.stroke();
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
        /* Sombria: escuridão viva com fumaça roxa sussurrando
           e olhos espectrais que se abrem de vez em quando. */
        const respirarS = Math.sin(Date.now() / 700 + i * 0.5) * 0.5 + 0.5;
        const nevoa = g.createRadialGradient(px + cell / 2, py + cell / 2, cell * 0.05, px + cell / 2, py + cell / 2, cell * 0.55);
        nevoa.addColorStop(0, `rgba(70, 50, 120, ${0.5 + respirarS * 0.3})`);
        nevoa.addColorStop(0.6, 'rgba(25, 20, 45, 0.85)');
        nevoa.addColorStop(1, '#07050c');
        g.fillStyle = nevoa;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(140, 110, 220, ${0.2 + respirarS * 0.25})`;
        g.lineWidth = Math.max(1, cell * 0.04);
        g.lineCap = 'round';
        for (let fs = 0; fs < 2; fs++) {
            const yF = py + cell * (0.3 + fs * 0.35);
            g.beginPath();
            g.moveTo(px + m, yF);
            g.quadraticCurveTo(px + cell * 0.35, yF + Math.sin(Date.now() / 500 + i + fs * 2) * cell * 0.08, px + cell * 0.55, yF);
            g.quadraticCurveTo(px + cell * 0.75, yF - Math.cos(Date.now() / 500 + i + fs * 2) * cell * 0.08, px + tam + m, yF);
            g.stroke();
        }
        g.lineCap = 'butt';
        if (respirarS > 0.72) {
            g.fillStyle = `rgba(220, 190, 255, ${(respirarS - 0.72) * 2.8})`;
            g.fillRect(px + cell * 0.32, py + cell * 0.42, cell * 0.08, cell * 0.14);
            g.fillRect(px + cell * 0.58, py + cell * 0.42, cell * 0.08, cell * 0.14);
        }

    } else if (skin === 'Aurora') {
        /* Aurora Boreal: cortinas de luz verde-violeta
           ondulando no céu noturno, com pó de estrelas. */
        g.fillStyle = '#050816';
        g.fillRect(px + m, py + m, tam, tam);
        for (let cort = 0; cort < 3; cort++) {
            const faseA = Date.now() / 1100 + cort * 2 + i * 0.12;
            const matizA = 130 + cort * 55 + Math.sin(faseA) * 30;
            const xA = px + cell * (0.16 + cort * 0.26) + Math.sin(faseA * 1.4) * cell * 0.1;
            const cortina = g.createLinearGradient(xA, py + tam + m, xA + cell * 0.2, py);
            cortina.addColorStop(0, `hsla(${matizA}, 95%, 60%, 0)`);
            cortina.addColorStop(0.5, `hsla(${matizA}, 95%, 62%, 0.55)`);
            cortina.addColorStop(1, `hsla(${matizA + 60}, 95%, 70%, 0)`);
            g.fillStyle = cortina;
            g.fillRect(xA - cell * 0.13, py + m, cell * 0.26, tam);
        }
        const sementeA = (i * 4787 + 911) % 65535;
        for (let e = 0; e < 2; e++) {
            const titilaA = Math.sin(Date.now() / 400 + sementeA + e * 2.4) * 0.5 + 0.5;
            g.fillStyle = `rgba(255, 255, 255, ${0.2 + titilaA * 0.6})`;
            g.fillRect(px + m + (((sementeA * (e + 3)) % 97) / 97) * (tam - 2),
                py + m + (((sementeA * (e + 7)) % 89) / 89) * (tam - 2),
                Math.max(1, cell * 0.07), Math.max(1, cell * 0.07));
        }

    } else if (skin === 'Vulcanica') {
        /* Vulcão: rocha vulcânica escura com rachaduras de
           lava incandescente pulsando e brasas subindo. */
        const calor = Math.sin(Date.now() / 320 + i * 0.6) * 0.5 + 0.5;
        const rocha = g.createLinearGradient(px, py, px, py + cell);
        rocha.addColorStop(0, '#2a1210');
        rocha.addColorStop(1, '#140808');
        g.fillStyle = rocha;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(255, ${(90 + calor * 110) | 0}, 10, ${0.55 + calor * 0.45})`;
        g.shadowBlur = cell * (0.2 + calor * 0.35);
        g.shadowColor = '#ff5a00';
        g.lineWidth = Math.max(1, cell * 0.055);
        g.lineCap = 'round';
        const chaveV = (i * 37) % 3;
        g.beginPath();
        g.moveTo(px + m, py + cell * (0.3 + chaveV * 0.12));
        g.lineTo(px + cell * 0.38, py + cell * 0.52);
        g.lineTo(px + cell * 0.3, py + cell * 0.78);
        g.moveTo(px + cell * 0.38, py + cell * 0.52);
        g.lineTo(px + tam + m, py + cell * (0.62 - chaveV * 0.1));
        g.stroke();
        g.lineCap = 'butt';
        g.shadowBlur = 0;
        for (let br = 0; br < 2; br++) {
            const faseB = (Date.now() / 800 + i * 0.4 + br * 0.5) % 1;
            const bxV = px + cell * (0.25 + ((i * 17 + br * 43) % 50) / 100);
            const byV = py + cell * (0.85 - faseB * 0.75);
            g.fillStyle = `rgba(255, ${120 + br * 60}, 20, ${(1 - faseB) * 0.85})`;
            g.beginPath();
            g.arc(bxV, byV, Math.max(1, cell * 0.05 * (1 - faseB * 0.5)), 0, Math.PI * 2);
            g.fill();
        }
        g.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Eletrica') {
        /* Elétrica: tempestade presa numa gaiola — relâmpagos
           rachando em zigue-zague e faísca estática girando. */
        const pulsoE = Math.sin(Date.now() / 80 + i * 1.1) * 0.5 + 0.5;
        const tempest = g.createLinearGradient(px, py, px, py + cell);
        tempest.addColorStop(0, '#0c2a52');
        tempest.addColorStop(0.5, `rgb(${30 + (pulsoE * 30 | 0)}, ${110 + (pulsoE * 50 | 0)}, 200)`);
        tempest.addColorStop(1, '#081c3a');
        g.shadowBlur = cell * (0.3 + pulsoE * 0.45);
        g.shadowColor = '#7ad0ff';
        g.fillStyle = tempest;
        g.fillRect(px + m, py + m, tam, tam);
        g.shadowBlur = 0;
        const faixaR = (Date.now() / 400 + i * 0.29) % 2;
        if (faixaR < 0.25) {
            const forca = 1 - faixaR / 0.25;
            g.strokeStyle = `rgba(235, 250, 255, ${forca})`;
            g.shadowBlur = cell * 0.5 * forca;
            g.shadowColor = '#bfe9ff';
            g.lineWidth = Math.max(1, cell * 0.05);
            g.beginPath();
            g.moveTo(px + cell * 0.3, py + m);
            g.lineTo(px + cell * 0.62, py + cell * 0.3);
            g.lineTo(px + cell * 0.4, py + cell * 0.34);
            g.lineTo(px + cell * 0.66, py + tam + m);
            g.stroke();
            g.shadowBlur = 0;
        }
        const angF = (Date.now() / 150 + i * 2.4) % (Math.PI * 2);
        g.fillStyle = `rgba(200, 240, 255, ${0.4 + pulsoE * 0.6})`;
        g.fillRect(px + cell / 2 + Math.cos(angF) * cell * 0.32 - cell * 0.03,
            py + cell / 2 + Math.sin(angF) * cell * 0.32 - cell * 0.03,
            Math.max(1.5, cell * 0.06), Math.max(1.5, cell * 0.06));

    } else if (skin === 'Prateada') {
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, '#b8b8c0');
        grad.addColorStop(0.5, '#f4f4f8');
        grad.addColorStop(1, '#8c8c94');
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Sanguinea') {
        /* Sanguínea: sangue vivo com veias escuras
           serpenteando, pulso cardíaco inflando o brilho
           e um coração quente batendo no centro. */
        const batida = Math.pow(Math.sin(Date.now() / 300 + i * 0.6), 4);
        const sangue = g.createRadialGradient(px + cell / 2, py + cell / 2, cell * 0.08, px + cell / 2, py + cell / 2, cell * 0.55);
        sangue.addColorStop(0, `rgba(220, 30, 50, ${0.55 + batida * 0.4})`);
        sangue.addColorStop(0.6, '#7a0413');
        sangue.addColorStop(1, '#3c0208');
        g.shadowBlur = cell * (0.2 + batida * 0.45);
        g.shadowColor = '#c00018';
        g.fillStyle = sangue;
        g.fillRect(px + m, py + m, tam, tam);
        g.shadowBlur = 0;
        g.strokeStyle = `rgba(90, 0, 12, ${0.6 + batida * 0.25})`;
        g.lineWidth = Math.max(1, cell * 0.05);
        const sv = (i * 31) % 7;
        g.beginPath();
        g.moveTo(px + m, py + cell * (0.25 + sv * 0.06));
        g.quadraticCurveTo(px + cell * 0.5, py + cell * (0.45 + sv * 0.04), px + tam + m, py + cell * (0.7 - sv * 0.05));
        g.stroke();
        if (batida > 0.75) {
            g.fillStyle = `rgba(255, 120, 130, ${(batida - 0.75) * 2.4})`;
            g.fillRect(px + cell * 0.42, py + cell * 0.42, cell * 0.16, cell * 0.16);
        }

    } else if (skin === 'Realeza') {
        /* Realeza: veludo púrpura real com reflexo de seda
           deslizando, moldura dourada cintilante e uma joia
           central que brilha como pedra de coroa. */
        const brilho = Math.sin(Date.now() / 300 - i * 0.6) * 0.5 + 0.5;
        const veludo = g.createLinearGradient(px, py, px + cell, py + cell);
        veludo.addColorStop(0, '#2a0845');
        veludo.addColorStop(0.5, '#8a3ff0');
        veludo.addColorStop(1, '#1c0530');
        g.fillStyle = veludo;
        g.fillRect(px + m, py + m, tam, tam);
        const xS = px + (((Date.now() / 900 + i * 0.21) % 1.4) - 0.2) * cell;
        const seda = g.createLinearGradient(xS - cell * 0.22, py, xS + cell * 0.22, py + cell);
        seda.addColorStop(0, 'rgba(255, 255, 255, 0)');
        seda.addColorStop(0.5, `rgba(230, 200, 255, ${0.10 + brilho * 0.22})`);
        seda.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = seda;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(255, 214, 90, ${0.5 + brilho * 0.5})`;
        g.lineWidth = Math.max(1, cell * 0.055);
        g.strokeRect(px + m, py + m, tam, tam);
        const cxR = px + cell / 2, cyR = py + cell / 2;
        g.shadowBlur = cell * (0.12 + brilho * 0.45);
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
        const onda = Math.sin(Date.now() / 150 + i * 0.6) * 0.5 + 0.5;
        const a1 = [0, 40, 90], a2 = [0, 130, 180];
        const r = (a1[0] + (a2[0] - a1[0]) * onda) | 0;
        const gg = (a1[1] + (a2[1] - a1[1]) * onda) | 0;
        const b = (a1[2] + (a2[2] - a1[2]) * onda) | 0;
        g.fillStyle = `rgb(${r}, ${gg}, ${b})`;
        g.fillRect(px + m, py + m, tam, tam);

    } else if (skin === 'Celestial') {
        /* Celestial: céu divino dourado com raios de sol
           girando, lua crescente prateada e planeta com anel
           orbitando. */
        const rotC = Date.now() / 900 + i * 0.5;
        const ceu = g.createLinearGradient(px, py, px, py + cell);
        ceu.addColorStop(0, '#1a1f4e');
        ceu.addColorStop(0.55, '#283a7a');
        ceu.addColorStop(1, '#0c1030');
        g.fillStyle = ceu;
        g.fillRect(px + m, py + m, tam, tam);
        const cxC = px + cell / 2, cyC = py + cell / 2;
        g.save();
        g.translate(cxC, cyC);
        g.rotate(rotC);
        g.fillStyle = `rgba(255, 230, 150, ${0.18 + Math.sin(rotC * 2) * 0.08})`;
        for (let rC = 0; rC < 6; rC++) {
            g.rotate(Math.PI / 3);
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(cell * 0.5, -cell * 0.07);
            g.lineTo(cell * 0.5, cell * 0.07);
            g.closePath();
            g.fill();
        }
        g.restore();
        g.shadowBlur = cell * 0.45;
        g.shadowColor = '#ffe08a';
        g.fillStyle = '#ffdf8a';
        g.beginPath();
        g.arc(cxC, cyC, cell * 0.14, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.fillStyle = 'rgba(220, 230, 255, 0.9)';
        g.beginPath();
        g.arc(px + cell * 0.24, py + cell * 0.26, cell * 0.09, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#283a7a';
        g.beginPath();
        g.arc(px + cell * 0.28, py + cell * 0.23, cell * 0.08, 0, Math.PI * 2);
        g.fill();
        const angP = rotC * 1.6;
        const pxP = cxC + Math.cos(angP) * cell * 0.3;
        const pyP = cyC + Math.sin(angP) * cell * 0.16;
        g.fillStyle = '#7ab8ff';
        g.beginPath();
        g.arc(pxP, pyP, cell * 0.05, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255, 220, 160, 0.7)';
        g.lineWidth = Math.max(1, cell * 0.02);
        g.beginPath();
        g.ellipse(pxP, pyP, cell * 0.1, cell * 0.035, 0.5, 0, Math.PI * 2);
        g.stroke();

    } else if (skin === 'Fenix') {
        const pulso = Math.sin(Date.now() / 100 + i * 0.5) * 0.5 + 0.5;
        const cx = px + cell / 2, cy = py + cell / 2;
        const grad = g.createRadialGradient(cx, cy, cell * 0.05, cx, cy, cell * 0.55);
        grad.addColorStop(0, '#fff6d0');
        grad.addColorStop(0.35, '#ffb020');
        grad.addColorStop(0.7, '#ff5500');
        grad.addColorStop(1, `rgba(160, 20, 0, ${0.35 + pulso * 0.3})`);
        g.shadowBlur = cell * (0.5 + pulso * 0.4);
        g.shadowColor = '#ff6a00';
        g.fillStyle = grad;
        g.beginPath();
        g.arc(cx, cy, cell * 0.44, 0, Math.PI * 2);
        g.fill();
        for (let k = 0; k < 2; k++) {
            const ang = ((i * 47 + k * 180 + Date.now() / 18) % 360) * Math.PI / 180;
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
        const resp = Math.sin(Date.now() / 500 + i * 0.4) * 0.5 + 0.5;
        const escamas = g.createLinearGradient(px, py, px + cell, py + cell);
        escamas.addColorStop(0, '#062413');
        escamas.addColorStop(0.45, `rgb(${28 + (resp * 14 | 0)}, ${110 + (resp * 30 | 0)}, 58)`);
        escamas.addColorStop(1, '#051c0e');
        g.fillStyle = escamas;
        g.fillRect(px + m, py + m, tam, tam);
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
        g.shadowBlur = cell * (0.15 + resp * 0.4);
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
        /* Cavaleiro Medieval: armadura de aço polido com
           reflexo varrendo, rebites nos cantos e um penacho
           vermelho pulsando no peito. */
        const luz = (Date.now() / 700 + i * 0.13) % 1;
        const aco = g.createLinearGradient(px, py, px + cell, py + cell);
        aco.addColorStop(0, '#61656e');
        aco.addColorStop(0.5, '#c9cfda');
        aco.addColorStop(1, '#43464e');
        g.fillStyle = aco;
        g.fillRect(px + m, py + m, tam, tam);
        const xLuz = px + luz * cell * 1.6 - cell * 0.3;
        const fasco = g.createLinearGradient(xLuz - cell * 0.25, py, xLuz + cell * 0.25, py + cell);
        fasco.addColorStop(0, 'rgba(255, 255, 255, 0)');
        fasco.addColorStop(0.5, 'rgba(255, 255, 255, 0.4)');
        fasco.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = fasco;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = 'rgba(18, 20, 24, 0.85)';
        const rb = Math.max(1, cell * 0.05);
        [[0.18, 0.18], [0.82, 0.18], [0.18, 0.82], [0.82, 0.82]].forEach(pt => {
            g.beginPath();
            g.arc(px + cell * pt[0], py + cell * pt[1], rb, 0, Math.PI * 2);
            g.fill();
        });
        if (i % 2 === 0) {
            const pulso = Math.sin(Date.now() / 200 + i * 0.8) * 0.5 + 0.5;
            g.shadowBlur = cell * (0.12 + pulso * 0.35);
            g.shadowColor = '#d4142a';
            g.fillStyle = `rgb(${190 + pulso * 45 | 0}, 20, 40)`;
            g.beginPath();
            g.moveTo(px + cell * 0.5, py + cell * 0.18);
            g.quadraticCurveTo(px + cell * 0.82, py + cell * 0.5, px + cell * 0.5, py + cell * 0.82);
            g.quadraticCurveTo(px + cell * 0.18, py + cell * 0.5, px + cell * 0.5, py + cell * 0.18);
            g.fill();
            g.shadowBlur = 0;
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
        const pulsoP = (Date.now() / 500 + i * 0.35) % 1;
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
        g.shadowBlur = cell * 0.45;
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
        if (led) { g.shadowBlur = cell * 0.5; g.shadowColor = '#00eaff'; }
        g.beginPath();
        g.arc(px + cell * 0.5, py + cell * 0.5, cell * (led ? 0.09 : 0.06), 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(0, 234, 255, 0.3)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Samurai') {
        /* Samurai Carmesim: laca vermelho-sangue com onda
           dourada de estampa oriental, faixa de obi creme
           e um corte de katana reluzindo de vez em quando. */
        const onda = Math.sin(Date.now() / 260 + i * 0.9) * 0.5 + 0.5;
        const laca = g.createLinearGradient(px, py, px + cell, py + cell);
        laca.addColorStop(0, '#5c0a12');
        laca.addColorStop(0.5, '#a8162a');
        laca.addColorStop(1, '#3c060c');
        g.fillStyle = laca;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(255, 200, 80, ${0.35 + onda * 0.5})`;
        g.lineWidth = Math.max(1, cell * 0.05);
        g.lineCap = 'round';
        const yO = py + cell * 0.5 + (onda - 0.5) * cell * 0.24;
        g.beginPath();
        g.moveTo(px + m, yO);
        g.quadraticCurveTo(px + cell * 0.5, yO - cell * 0.22, px + tam + m, yO);
        g.stroke();
        g.lineCap = 'butt';
        if (i % 3 === 0) {
            g.fillStyle = '#efe6d0';
            g.fillRect(px + cell * 0.40, py + m, cell * 0.20, tam);
            g.fillStyle = '#c81e2e';
            g.fillRect(px + cell * 0.40, py + cell * 0.44, cell * 0.20, cell * 0.12);
        }
        const corte = (Date.now() / 900 + i * 0.37) % 4;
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

    } else if (skin === 'Runico') {
        /* Rúnico Ancestral: pedra arcana com círculo de
           magia girando e glifo que se acende em sequência
           pelo corpo, transbordando energia roxa. */
        const carga = (Date.now() / 600 + i * 0.8) % 1;
        g.fillStyle = '#26262e';
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(0, 0, 0, 0.4)';
        g.lineWidth = 1;
        g.strokeRect(px + m, py + m, tam, tam);
        const cxr = px + cell / 2, cyr = py + cell / 2;
        g.strokeStyle = `rgba(200, 120, 255, ${0.3 + Math.sin(carga * Math.PI) * 0.3})`;
        g.lineWidth = Math.max(1, cell * 0.03);
        g.beginPath();
        g.arc(cxr, cyr, cell * 0.3, carga * Math.PI * 2, carga * Math.PI * 2 + Math.PI * 1.2);
        g.stroke();
        const aceso = Math.sin(carga * Math.PI);
        g.shadowBlur = cell * 0.45 * aceso;
        g.shadowColor = '#c878ff';
        g.strokeStyle = `rgba(${210 + (aceso * 45 | 0)}, ${130 + (aceso * 90 | 0)}, 255, ${0.5 + aceso * 0.5})`;
        g.lineWidth = Math.max(1, cell * 0.05);
        const rr = cell * 0.2;
        g.beginPath();
        g.moveTo(cxr, cyr - rr);
        g.lineTo(cxr + rr, cyr);
        g.lineTo(cxr, cyr + rr);
        g.lineTo(cxr - rr, cyr);
        g.closePath();
        g.moveTo(cxr - rr * 0.5, cyr - rr * 0.2);
        g.lineTo(cxr + rr * 0.5, cyr + rr * 0.2);
        g.stroke();
        g.shadowBlur = 0;

    } else if (skin === 'Titanio') {
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, '#3a4048');
        grad.addColorStop(0.5, '#8a95a3');
        grad.addColorStop(1, '#20242a');
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(160, 190, 210, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Plasma') {
        /* Plasma: energia contida girando em vórtice, com
           braços de luz e arco elétrico saltando de vez em
           quando. */
        const giro = Date.now() / 160 + i * 0.8;
        const cxa = px + cell / 2, cya = py + cell / 2;
        const vor = g.createRadialGradient(cxa, cya, cell * 0.04, cxa, cya, cell * 0.5);
        vor.addColorStop(0, '#f8e8ff');
        vor.addColorStop(0.35, '#c060ff');
        vor.addColorStop(0.7, '#7020c0');
        vor.addColorStop(1, 'rgba(30, 0, 70, 0.9)');
        g.shadowBlur = cell * 0.5;
        g.shadowColor = '#b040ff';
        g.fillStyle = vor;
        g.beginPath();
        g.arc(cxa, cya, cell * 0.44, 0, Math.PI * 2);
        g.fill();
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
        const faixaP = (Date.now() / 700 + i * 0.31) % 3;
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
        /* Obsidiana: vidro vulcânico preto com facetas de
           vidro afiadas, brilho espelhado deslizando e
           reflexos verde-violeta nas arestas. */
        const brilhoO = Math.sin(Date.now() / 500 + i * 0.45) * 0.5 + 0.5;
        const vidro = g.createLinearGradient(px, py, px + cell, py + cell);
        vidro.addColorStop(0, '#16121f');
        vidro.addColorStop(0.45, '#060509');
        vidro.addColorStop(0.55, '#0d0a14');
        vidro.addColorStop(1, '#1d1830');
        g.fillStyle = vidro;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = `rgba(120, 200, 170, ${0.14 + brilhoO * 0.2})`;
        g.beginPath();
        g.moveTo(px + m, py + m);
        g.lineTo(px + cell * 0.5, py + m);
        g.lineTo(px + m, py + cell * 0.5);
        g.closePath();
        g.fill();
        g.fillStyle = `rgba(150, 110, 255, ${0.12 + (1 - brilhoO) * 0.2})`;
        g.beginPath();
        g.moveTo(px + tam + m, py + tam + m);
        g.lineTo(px + cell * 0.5, py + tam + m);
        g.lineTo(px + tam + m, py + cell * 0.5);
        g.closePath();
        g.fill();
        const xO = (((Date.now() / 750 + i * 0.26) % 1.5) - 0.25) * cell;
        const esp = g.createLinearGradient(xO - cell * 0.15, py, xO + cell * 0.15, py + cell);
        esp.addColorStop(0, 'rgba(255, 255, 255, 0)');
        esp.addColorStop(0.5, `rgba(230, 220, 255, ${0.2 + brilhoO * 0.35})`);
        esp.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = esp;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(200, 255, 230, ${0.3 + brilhoO * 0.4})`;
        g.lineWidth = Math.max(1, cell * 0.035);
        g.beginPath();
        g.moveTo(px + m, py + cell * 0.5);
        g.lineTo(px + cell * 0.5, py + m);
        g.stroke();
        g.strokeStyle = 'rgba(0, 0, 0, 0.6)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Quimera') {
        const cores = ['#ff5050', '#50ff90', '#5090ff', '#ffe050'];
        g.fillStyle = cores[(i + Math.floor(px + py)) % cores.length];
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(0,0,0,0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Vazio') {
        g.fillStyle = '#000';
        g.fillRect(px + m, py + m, tam, tam);
        const pulso = Math.sin(Date.now() / 130 + i) * 0.5 + 0.5;
        g.strokeStyle = `rgba(120, 60, 200, ${0.4 + pulso * 0.4})`;
        g.lineWidth = Math.max(1, cell * 0.06);
        g.beginPath();
        g.arc(px + cell / 2, py + cell / 2, cell * (0.15 + pulso * 0.15), 0, Math.PI * 2);
        g.stroke();

    } else if (skin === 'Aco') {
        /* Aço polido: gradiente frio de cinza-azulado com
           reflexo diagonal que se move levemente ao longo
           do corpo da cobra. */
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, '#5b6470');
        grad.addColorStop(0.45, '#dfe6ee');
        grad.addColorStop(0.55, '#aab4c0');
        grad.addColorStop(1, '#2e3440');
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(220, 235, 250, 0.55)';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);
        const brilhoX = ((i * 6 + Date.now() / 25) % (cell * 1.4)) - cell * 0.2;
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        g.fillRect(px + brilhoX, py + m, cell * 0.10, tam);

    } else if (skin === 'Nebulosa') {
        /* Nebulosa: nuvem cósmica roxa/azulada com brilho
           pulsante e estrelinhas que titilam pelo corpo. */
        const pulso = Math.sin(Date.now() / 700 + i * 0.35) * 0.5 + 0.5;
        const cxN = px + cell / 2, cyN = py + cell / 2;
        const grad = g.createRadialGradient(
            cxN - cell * 0.14, cyN - cell * 0.14, cell * 0.04,
            cxN, cyN, cell * 0.66
        );
        grad.addColorStop(0, '#e6c2ff');
        grad.addColorStop(0.32, '#9a5ae0');
        grad.addColorStop(0.62, `rgba(64, 28, 140, ${0.8 + pulso * 0.2})`);
        grad.addColorStop(0.85, 'rgba(30, 60, 160, 0.55)');
        grad.addColorStop(1, '#0d0620');
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        const semente = (i * 4787 + 911) % 65535;
        for (let e = 0; e < 3; e++) {
            const titila = Math.sin(Date.now() / 260 + semente + e * 2.4) * 0.5 + 0.5;
            const ex = px + m + (((semente * (e + 3)) % 97) / 97) * (tam - 2);
            const ey = py + m + (((semente * (e + 7)) % 89) / 89) * (tam - 2);
            g.fillStyle = `rgba(255, 255, 255, ${0.25 + titila * 0.75})`;
            g.fillRect(ex, ey, Math.max(1, cell * 0.08), Math.max(1, cell * 0.08));
        }
        g.strokeStyle = `rgba(200, 150, 255, ${0.25 + pulso * 0.3})`;
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Cromada') {
        /* Cromo: contraste extremo entre branco quase puro e
           cinza-escuro, trocando de posição a cada frame. */
        const fase = Math.sin(Date.now() / 200 + i * 0.5) * 0.5 + 0.5;
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, '#1c1f24');
        grad.addColorStop(Math.max(0.02, fase * 0.5), '#ffffff');
        grad.addColorStop(Math.min(0.98, 0.5 + fase * 0.4), '#6b7280');
        grad.addColorStop(1, '#0e1013');
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = 'rgba(255, 255, 255, 0.7)';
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
            const brilhoPainel = 50 + Math.sin(Date.now() / 500 + i + k * 1.3) * 10;
            g.fillStyle = `hsl(${(matizBase + desloc[k]) % 360}, 80%, ${brilhoPainel}%)`;
            g.beginPath();
            if (k === 0) { g.moveTo(px + m, py + m); g.lineTo(px + tam + m, py + m); g.lineTo(cxV, cyV); }
            else if (k === 1) { g.moveTo(px + tam + m, py + m); g.lineTo(px + tam + m, py + tam + m); g.lineTo(cxV, cyV); }
            else if (k === 2) { g.moveTo(px + tam + m, py + tam + m); g.lineTo(px + m, py + tam + m); g.lineTo(cxV, cyV); }
            else { g.moveTo(px + m, py + tam + m); g.lineTo(px + m, py + m); g.lineTo(cxV, cyV); }
            g.closePath();
            g.fill();
        }
        const brilhoV = Math.sin(Date.now() / 900 + i * 0.7) * 0.5 + 0.5;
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
        const matiz = (i * 20 + Date.now() / 10) % 360;
        g.shadowBlur = cell * 0.7;
        g.shadowColor = `hsl(${matiz}, 100%, 60%)`;
        g.fillStyle = `hsl(${matiz}, 100%, 60%)`;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = '#fff8d0';
        g.lineWidth = Math.max(1, cell * 0.05);
        g.strokeRect(px + m, py + m, tam, tam);

    } else if (skin === 'Holografica') {
        const fase = (Date.now() / 8 + i * 14 + px * 0.7) % 360;
        const grad = g.createLinearGradient(px, py, px + cell, py + cell);
        grad.addColorStop(0, `hsla(${fase % 360}, 100%, 70%, 0.85)`);
        grad.addColorStop(0.5, `hsla(${(fase + 60) % 360}, 100%, 80%, 0.6)`);
        grad.addColorStop(1, `hsla(${(fase + 120) % 360}, 100%, 65%, 0.85)`);
        g.fillStyle = grad;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        g.fillRect(px + m, py + m, tam, Math.max(1, cell * 0.12));

    } else if (skin === 'Brasil') {
        g.fillStyle = '#009c3b';
        g.fillRect(px + m, py + m, tam, tam);
        const cxB = px + cell / 2, cyB = py + cell / 2, dB = cell * 0.34;
        g.fillStyle = '#ffdf00';
        g.beginPath();
        g.moveTo(cxB, cyB - dB); g.lineTo(cxB + dB, cyB);
        g.lineTo(cxB, cyB + dB); g.lineTo(cxB - dB, cyB);
        g.closePath(); g.fill();
        g.fillStyle = '#002776';
        g.beginPath();
        g.arc(cxB, cyB, cell * 0.13, 0, Math.PI * 2);
        g.fill();

    } else if (skin === 'BuracoNegro') {
        /* Buraco Negro: núcleo de escuridão absoluta com anel
           de fótons dourado e disco de acreção girando ao
           redor, com faíscas laranja e azuis em órbita. */
        const rot = Date.now() / 220 + i * 0.6;
        const cxB = px + cell / 2, cyB = py + cell / 2;
        for (let a = 0; a < 3; a++) {
            const ang = rot + a * (Math.PI * 2 / 3);
            const raioOrb = cell * 0.33;
            const ax = cxB + Math.cos(ang) * raioOrb;
            const ay = cyB + Math.sin(ang) * raioOrb * 0.5;
            const tamP = Math.max(1.5, cell * 0.09);
            g.fillStyle = a % 2 === 0 ? '#ffb347' : '#5cc8ff';
            g.shadowBlur = cell * 0.3;
            g.shadowColor = g.fillStyle;
            g.fillRect(ax - tamP / 2, ay - tamP / 2, tamP, tamP);
        }
        g.shadowBlur = 0;
        const halo = g.createRadialGradient(cxB, cyB, cell * 0.1, cxB, cyB, cell * 0.44);
        halo.addColorStop(0, 'rgba(255, 180, 80, 0.7)');
        halo.addColorStop(0.5, 'rgba(170, 60, 255, 0.32)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = halo;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = '#000';
        g.beginPath();
        g.arc(cxB, cyB, cell * 0.19, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(255, 232, 170, 0.95)';
        g.lineWidth = Math.max(1, cell * 0.035);
        g.beginPath();
        g.arc(cxB, cyB, cell * 0.215, 0, Math.PI * 2);
        g.stroke();

    } else if (skin === 'Tribal') {
        /* Tribal Flamejante: espinhos tribais em brasa sobre
           preto profundo, alternando de ponta pra cima e pra
           baixo, com brilho de brasa pulsando. */
        const pulso = Math.sin(Date.now() / 380 + i * 0.5) * 0.5 + 0.5;
        g.fillStyle = '#120b08';
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `hsl(${14 + pulso * 16}, 95%, ${44 + pulso * 14}%)`;
        g.lineWidth = Math.max(1.5, cell * 0.09);
        g.lineCap = 'round';
        const paraCima = i % 2 === 0;
        const baseY = paraCima ? py + tam + m : py + m;
        const pontaY = paraCima ? py + cell * 0.2 : py + tam - cell * 0.2 + m;
        g.beginPath();
        g.moveTo(px + m, baseY);
        g.lineTo(px + cell * 0.25, pontaY);
        g.lineTo(px + cell * 0.5, baseY);
        g.lineTo(px + cell * 0.75, pontaY);
        g.lineTo(px + tam + m, baseY);
        g.stroke();
        g.lineCap = 'butt';
        const cxC = px + cell / 2, cyC = py + cell / 2;
        g.fillStyle = `rgba(255, ${150 + pulso * 80}, 40, ${0.45 + pulso * 0.55})`;
        g.shadowBlur = cell * 0.25 * pulso;
        g.shadowColor = '#ff7a1f';
        g.beginPath();
        g.arc(cxC, cyC, cell * 0.09, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;

    } else if (skin === 'Cometa') {
        const cx = px + cell / 2, cy = py + cell / 2;
        const gradCauda = g.createLinearGradient(px, py, px + cell, py + cell);
        gradCauda.addColorStop(0, 'rgba(120, 200, 255, 0)');
        gradCauda.addColorStop(1, 'rgba(160, 220, 255, 0.55)');
        g.fillStyle = gradCauda;
        g.fillRect(px + m, py + m, tam, tam);
        const gradNucleo = g.createRadialGradient(cx, cy, cell * 0.04, cx, cy, cell * 0.45);
        gradNucleo.addColorStop(0, '#ffffff');
        gradNucleo.addColorStop(0.4, '#9fd8ff');
        gradNucleo.addColorStop(1, 'rgba(40, 120, 220, 0.15)');
        g.shadowBlur = cell * 0.55;
        g.shadowColor = '#8ecbff';
        g.fillStyle = gradNucleo;
        g.beginPath();
        g.arc(cx, cy, cell * 0.4, 0, Math.PI * 2);
        g.fill();
        const angC = (Date.now() / 300 + i) % (Math.PI * 2);
        g.fillStyle = 'rgba(255, 255, 255, 0.8)';
        g.fillRect(cx + Math.cos(angC) * cell * 0.3 - cell * 0.04, cy + Math.sin(angC) * cell * 0.3 - cell * 0.04, cell * 0.08, cell * 0.08);

    } else if (skin === 'Pixel') {
        /* Pixel Art: mosaico 4x4 de pixels que muda de
           padrão em passos, como um sprite de 8 bits vivo. */
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);
        const q = cell / 4;
        const quadro = Math.floor(Date.now() / 450 + i * 0.9) % 4;
        const padroesP = [
            [[1, 2], [2, 1], [3, 3]],
            [[0, 1], [2, 2], [3, 0]],
            [[1, 1], [2, 3], [3, 2]],
            [[0, 3], [2, 0], [3, 1]]
        ];
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        padroesP[quadro].forEach(pp => {
            g.fillRect(px + m + pp[0] * q, py + m + pp[1] * q, Math.ceil(q), Math.ceil(q));
        });
        g.fillStyle = 'rgba(0, 0, 0, 0.3)';
        padroesP[(quadro + 2) % 4].forEach(pp => {
            g.fillRect(px + m + pp[0] * q, py + m + pp[1] * q, Math.ceil(q), Math.ceil(q));
        });
        const borda = Math.max(1, q * 0.6);
        g.fillStyle = 'rgba(0, 0, 0, 0.8)';
        g.fillRect(px + m, py + m, tam, borda);
        g.fillRect(px + m, py + tam + m - borda, tam, borda);
        g.fillRect(px + m, py + m, borda, tam);
        g.fillRect(px + tam + m - borda, py + m, borda, tam);

    } else if (skin === 'Coracao') {
        g.fillStyle = '#ff5c8a';
        g.fillRect(px + m, py + m, tam, tam);
        const mapaCoracao = [
            [0, 1, 0, 1, 0],
            [1, 1, 1, 1, 1],
            [1, 1, 1, 1, 1],
            [0, 1, 1, 1, 0],
            [0, 0, 1, 0, 0]
        ];
        const pc = cell / 7;
        const ox = px + cell * 0.5 - pc * 2.5, oy = py + cell * 0.5 - pc * 2.5;
        g.fillStyle = '#ffffff';
        mapaCoracao.forEach((linha, ly) => linha.forEach((v, lx) => {
            if (v) g.fillRect(ox + lx * pc, oy + ly * pc, Math.ceil(pc), Math.ceil(pc));
        }));

    } else if (skin === 'Abobora') {
        /* Abóbora Maldita: rosto entalhado com fogo roxo
           dentro, gomos de abóbora, caule torto e aura
           maldita pulsando. */
        const maldita = Math.sin(Date.now() / 350 + i * 0.6) * 0.5 + 0.5;
        const casca = g.createLinearGradient(px, py, px, py + cell);
        casca.addColorStop(0, `rgb(${255 - (maldita * 30 | 0)}, ${117 + (maldita * 20 | 0)}, 24)`);
        casca.addColorStop(1, '#b34a00');
        g.fillStyle = casca;
        g.fillRect(px + m, py + m, tam, tam);
        g.fillStyle = 'rgba(160, 60, 0, 0.45)';
        g.fillRect(px + cell * 0.3 + m, py + m, Math.max(1, cell * 0.06), tam);
        g.fillRect(px + cell * 0.64 + m, py + m, Math.max(1, cell * 0.06), tam);
        g.fillStyle = '#2c7a1e';
        g.fillRect(px + cell * 0.42, py + cell * 0.04, cell * 0.14, cell * 0.16);
        g.shadowBlur = cell * (0.2 + maldita * 0.45);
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
        /* Natalina: noite de Natal viva — neve caindo,
           pisca-pisca colorido alternando e estrela dourada
           brilhando no topo a cada 6 peças. */
        const noiteN = g.createLinearGradient(px, py, px, py + cell);
        noiteN.addColorStop(0, '#0c6e34');
        noiteN.addColorStop(1, '#084421');
        g.fillStyle = noiteN;
        g.fillRect(px + m, py + m, tam, tam);
        for (let f = 0; f < 2; f++) {
            const faseN = (Date.now() / 1100 + i * 0.4 + f * 0.5) % 1;
            const nx = px + cell * (0.2 + ((i * 13 + f * 37) % 60) / 100);
            const ny = py + cell * (0.1 + faseN * 0.85);
            g.fillStyle = `rgba(255, 255, 255, ${0.85 * (1 - faseN * 0.4)})`;
            g.beginPath();
            g.arc(nx, ny, Math.max(1, cell * 0.045 * (1 - faseN * 0.3)), 0, Math.PI * 2);
            g.fill();
        }
        if (i % 6 === 0) {
            const brilhoN = Math.sin(Date.now() / 250) * 0.5 + 0.5;
            g.shadowBlur = cell * (0.2 + brilhoN * 0.4);
            g.shadowColor = '#ffd75a';
            g.fillStyle = brilhoN > 0.5 ? '#ffe89a' : '#e8b23a';
            const cxN = px + cell * 0.5, cyN = py + cell * 0.42, rN = cell * 0.17;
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
            g.shadowBlur = 0;
        } else {
            const coresLuz = ['#ff3b3b', '#ffe14d', '#4da6ff', '#5aff7a'];
            const acesaN = (Math.floor(Date.now() / 350) + i) % 2;
            for (let l = 0; l < 2; l++) {
                const corL = coresLuz[(i + l * 2) % 4];
                const ligada = acesaN === l;
                g.fillStyle = ligada ? corL : 'rgba(255, 255, 255, 0.18)';
                if (ligada) { g.shadowBlur = cell * 0.4; g.shadowColor = corL; }
                g.fillRect(px + cell * (0.22 + l * 0.4), py + cell * (l % 2 ? 0.3 : 0.62), cell * 0.16, cell * 0.16);
                g.shadowBlur = 0;
            }
        }
        g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        g.lineWidth = Math.max(1, cell * 0.04);
        g.strokeRect(px + m, py + m, tam, tam);

    } else {
        g.fillStyle = color;
        g.fillRect(px + m, py + m, tam, tam);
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

function desenharAuraNexus(px, py, cell, i, agora) {
    if (!nexusMotionEnabled || i > 3) return;
    const raio = cell * (i === 0 ? 1.25 : 0.92) * (1 + Math.sin(agora / 210 + i) * 0.08);
    const cx = px + cell / 2, cy = py + cell / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = i === 0 ? 0.5 : 0.22;
    const gradiente = ctx.createRadialGradient(cx, cy, cell * 0.08, cx, cy, raio);
    gradiente.addColorStop(0, 'rgba(56,234,255,.48)');
    gradiente.addColorStop(0.55, 'rgba(56,234,255,.2)');
    gradiente.addColorStop(1, 'rgba(56,234,255,0)');
    ctx.fillStyle = gradiente;
    ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.fill();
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
    if (nexusMotionEnabled) pulsoComidaNexus = performance.now();
}

function criarExplosaoNexus() {
    if (!nexusMotionEnabled || !s.length) return;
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
window.onresize = () => { resize(); draw(); };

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
        isObstacle(p) ||
        foods.some(f => f.x === p.x && f.y === p.y) ||
        (rgbOn && rgb && rgb.x === p.x && rgb.y === p.y);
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
    macasThisRun = 0;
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
window.onkeydown = e => {
    const k = e.key.toLowerCase();
    if (k === 'escape' && !$('notasAtualizacao').classList.contains('hide')) { showScreen('home'); return; }
    if (k === 'arrowup' || k === 'w') setDir(direcaoAtiva('UP'));
    if (k === 'arrowdown' || k === 's') setDir(direcaoAtiva('DOWN'));
    if (k === 'arrowleft' || k === 'a') setDir(direcaoAtiva('LEFT'));
    if (k === 'arrowright' || k === 'd') setDir(direcaoAtiva('RIGHT'));
    if (k === 'escape') togglePause();
};

let sx = 0, sy = 0;
let swipeAtivo = false;
cv.ontouchstart = e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; swipeAtivo = false; };
cv.ontouchmove = e => {
    e.preventDefault();
    if (swipeAtivo) return;
    const x = e.touches[0].clientX - sx;
    const y = e.touches[0].clientY - sy;
    if (Math.max(Math.abs(x), Math.abs(y)) < 20) return;
    if (Math.abs(x) > Math.abs(y)) setDir(direcaoAtiva(x > 0 ? 'RIGHT' : 'LEFT'));
    else setDir(direcaoAtiva(y > 0 ? 'DOWN' : 'UP'));
    swipeAtivo = true;
};
cv.ontouchend = e => { e.preventDefault(); swipeAtivo = false; };
function configurarDpad() {
    const botoes = [
        { id: 'dpadUp', direcao: 'UP' }, { id: 'dpadDown', direcao: 'DOWN' },
        { id: 'dpadLeft', direcao: 'LEFT' }, { id: 'dpadRight', direcao: 'RIGHT' }
    ];
    botoes.forEach(b => {
        const btn = $(b.id);
        if (!btn) return;
        const acionar = e => { e.preventDefault(); setDir(direcaoAtiva(b.direcao)); };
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
}

function move() {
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
        if (!devAtivo() && !historiaAtiva) { registrarMetricaMissao('apples', (missionState.apples || 0) + 1); macasThisRun++; }
        const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
        score += devVal('valorMaca') ?? ptsBase;
        grow += devVal('crescimento') ?? ptsBase;
        coinsThisRun += devVal('moedasMaca') ?? 2;
        color = C[Math.floor(Math.random() * C.length)];
        if (mapMode === 'Velocidade') velocidadeExtraApple = Math.min(velocidadeExtraApple + 0.3, 10);
        foods.splice(idxComida, 1);
        preencherMacas();
        criarExplosaoNexus();
        ativarPulsoComidaNexus();
        criarOndasNexus();
        if (!rgbOn && score >= nextRgbScore) { rgbOn = true; spawnRgb(); nextRgbScore += 10; }
        if (historiaAtiva) historiaMacasComidas++;
    }

    if (rgbOn && rgb && celulasHead.some(c => c.x === rgb.x && c.y === rgb.y)) {
        const ptsBaseRgb = D[diff][1] * MULTIPLICADOR_MACA;
        const multRgb = devVal('multRgb') ?? 5;
        score += Math.round(multRgb * (devVal('valorMaca') ?? ptsBaseRgb));
        grow += Math.min(500, Math.round(multRgb * (devVal('crescimento') ?? ptsBaseRgb)));
        coinsThisRun += devVal('moedasRgb') ?? 4;
        color = C[Math.floor(Math.random() * C.length)];
        criarExplosaoNexus();
        ativarPulsoComidaNexus();
        rgbOn = false;
        rgb = null;
        if (foods.length) {
            const idxRealoca = Math.floor(Math.random() * foods.length);
            const novaPos = spawnUmaMaca();
            if (novaPos) foods[idxRealoca] = novaPos;
        }
        criarOndasNexus();
    }

    if (grow > 0) grow--; else s.pop();
}

/* =========================================================
   DESENHAR MAÇÃ
========================================================= */
function desenharMaca(gM, mx, my, cellM, tempoM, semGlow, hueM) {
    const pulsoM = Math.sin(tempoM / 320 + (mx + my) * 0.35) * 0.5 + 0.5;
    const cxa = mx + cellM / 2;
    const cya = my + cellM * 0.56;
    const raio = cellM * (0.29 + pulsoM * 0.025);
    const eRgb = typeof hueM === 'number';
    const hue = eRgb ? hueM : 0;
    const brilhoM = gM.createRadialGradient(cxa - raio * 0.3, cya - raio * 0.35, raio * 0.15, cxa, cya, raio * 1.15);
    if (eRgb) {
        brilhoM.addColorStop(0, `hsl(${hue}, 95%, 68%)`);
        brilhoM.addColorStop(0.45, `hsl(${hue}, 85%, 50%)`);
        brilhoM.addColorStop(1, `hsl(${(hue + 40) % 360}, 80%, 28%)`);
    } else {
        brilhoM.addColorStop(0, '#ff6b5e');
        brilhoM.addColorStop(0.45, '#e8262f');
        brilhoM.addColorStop(1, '#9c0f18');
    }
    gM.fillStyle = brilhoM;
    gM.beginPath();
    gM.arc(cxa, cya, raio, 0, Math.PI * 2);
    gM.fill();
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

    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            ctx.fillStyle = (x + y) % 2 ? col(t[2]) : col(t[1]);
            ctx.fillRect(area.x + x * cell, area.y + y * cell, Math.ceil(cell) + 1, Math.ceil(cell) + 1);
        }
    }

    ctx.strokeStyle = col(t[3]);
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);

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

    foods.forEach(f => { desenharMaca(ctx, area.x + f.x * cell, area.y + f.y * cell, cell, agoraDesenho); });

    if (rgbOn && rgb) {
        desenharMaca(ctx, area.x + rgb.x * cell, area.y + rgb.y * cell, cell, agoraDesenho, false, (agoraDesenho / 6) % 360);
    }

    const LIMITE_DETALHE = 20;
    s.forEach((p, i) => {
        const src = (i === 0) ? prevS[0] : prevS[i - 1];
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
        desenharSegmento(px, py, celulaDesenho, i, s.length, ctx, i > LIMITE_DETALHE);
        if (i < 4) {
            desenharAuraNexus(px, py, celulaDesenho, i, agoraDesenho);
            desenharCampoEletricoNexus(px, py, celulaDesenho, i, agoraDesenho);
        }
        if (i === 0) desenharPulsoComidaNexus(px, py, celulaDesenho, agoraDesenho);
        ctx.restore();
        if (i === 0) {
            ctx.fillStyle = '#111';
            const olho = Math.max(2, celulaDesenho * 0.13);
            ctx.fillRect(px + celulaDesenho * 0.25, py + celulaDesenho * 0.25, olho, olho);
            ctx.fillRect(px + celulaDesenho * 0.65, py + celulaDesenho * 0.25, olho, olho);
        }
    });
    desenharEfeitosNexus(area, cell, agoraDesenho);
    if (historiaAtiva) desenharInimigosHistoria(area, cell);
}

function hud() {
    $('score').textContent = score;
    if (mapMode === 'Tempo') $('time').textContent = Math.max(0, Math.ceil(LIMITE_TEMPO_MODO - gameTime)) + 's';
    else $('time').textContent = Math.floor(gameTime) + 's';
    $('lvl').textContent = 'Nível ' + level;
    if (mapMode === 'Caos' && gameTime < mensagemEventoAte) {
        $('toastEvento').textContent = mensagemEvento;
        $('toastEvento').classList.remove('hide');
    } else {
        $('toastEvento').classList.add('hide');
    }
    const label = document.querySelector('#wrap label');
    if (label) label.textContent = `MAPA ${mapSize}×${mapSize} · ${MAPMODE_LABEL[mapMode]}${devAtivo() ? ' · 🛠 DEV' : ''}`;
}

let nexusFpsFrames = 0;
let nexusFpsStartedAt = 0;
function loop(now) {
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

const TELAS = ['home', 'playerProfile', 'settingsPage', 'missionPage', 'achievementsPage', 'coursesPage', 'cursoSnakePage', 'communityPage', 'recomendacoesPage', 'themesPage', 'difficultyPage', 'modesPage', 'notasAtualizacao', 'ranking', 'game', 'menuSkins', 'historiaNiveis', 'historiaCutscene', 'historiaEpilogo', 'revisaoResultado'];
let nexusLogoRaf = null;
let nexusLogoLastFrame = 0;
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
    }
    ctxLogo.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxLogo.clearRect(0, 0, size, size);
    const cx = 80, cy = 78, pulse = 0.5 + Math.sin(tempo / 950) * 0.5;
    const glow = ctxLogo.createRadialGradient(cx, cy, 12, cx, cy, 70);
    glow.addColorStop(0, 'rgba(37,190,255,.15)'); glow.addColorStop(1, 'rgba(37,190,255,0)');
    ctxLogo.fillStyle = glow; ctxLogo.fillRect(0, 0, size, size);
    ctxLogo.save(); ctxLogo.translate(cx, cy); ctxLogo.rotate(tempo / 7000);
    ctxLogo.strokeStyle = `rgba(91,222,255,${0.24 + pulse * 0.16})`; ctxLogo.lineWidth = 1;
    ctxLogo.setLineDash([4, 7]); ctxLogo.beginPath(); ctxLogo.ellipse(0, 0, 60, 23, 0.34, 0, Math.PI * 2); ctxLogo.stroke();
    ctxLogo.restore();
    ctxLogo.strokeStyle = 'rgba(88,219,255,.78)'; ctxLogo.lineWidth = 1.2;
    ctxLogo.beginPath(); ctxLogo.ellipse(cx, cy, 48, 31, -0.55, 0, Math.PI * 2); ctxLogo.stroke();
    ctxLogo.strokeStyle = `rgba(116,239,255,${0.45 + pulse * 0.35})`; ctxLogo.lineWidth = 1.7;
    ctxLogo.beginPath(); ctxLogo.arc(cx, cy, 38, -Math.PI * .72, Math.PI * .83); ctxLogo.stroke();
    ctxLogo.shadowColor = '#61dcff'; ctxLogo.shadowBlur = 15;
    ctxLogo.fillStyle = '#e7fbff'; ctxLogo.font = '700 51px "Space Grotesk", sans-serif';
    ctxLogo.textAlign = 'center'; ctxLogo.textBaseline = 'middle'; ctxLogo.fillText('N', cx, cy + 1);
    ctxLogo.shadowBlur = 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { nexusLogoRaf = null; return; }
    nexusLogoRaf = requestAnimationFrame(desenharLogoNexus);
}
function showScreen(id) {
    TELAS.forEach(s => { const el = $(s); if (el) el.classList.add('hide'); });
    const alvo = $(id);
    if (!alvo) { console.error(`Tela não encontrada: ${id}`); return; }
    alvo.classList.remove('hide');
    if (id === 'home') {
        if (nexusLogoRaf !== null) cancelAnimationFrame(nexusLogoRaf);
        nexusLogoRaf = requestAnimationFrame(desenharLogoNexus);
        atualizarStatusJogador();
        sincronizarDataServidor(); /* Etapa 3: revalida a data do dia (cache de 10 min). */
    } else if (id === 'missionPage') {
        renderMissoes();
    } else if (id === 'achievementsPage') {
        renderConquistas();
    } else if (id === 'coursesPage') {
        renderCursos();
    } else if (id === 'cursoSnakePage') {
        renderCursoSnake(); /* Etapa 7: lista de lições (ou a lição aberta, se houver). */
    } else if (id === 'communityPage') {
        renderComunidade();
    } else if (id === 'recomendacoesPage') {
        renderRecomendacoes();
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
    } else if (nexusLogoRaf !== null) {
        cancelAnimationFrame(nexusLogoRaf); nexusLogoRaf = null;
    }
}
const mediaParallaxReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
let parallaxRaf = 0;
document.addEventListener('pointermove', evento => {
    const intro = $('nexusIntro');
    const introVisivel = intro && !intro.classList.contains('nexus-intro-out');
    const centralVisivel = !$('home').classList.contains('hide');
    if (mediaParallaxReduzido.matches || ehMobile || (!centralVisivel && !introVisivel) || parallaxRaf) return;
    const x = ((evento.clientX / innerWidth) - 0.5) * 2;
    const y = ((evento.clientY / innerHeight) - 0.5) * 2;
    parallaxRaf = requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--pointer-x', `${(x * 5).toFixed(2)}%`);
        document.documentElement.style.setProperty('--pointer-y', `${(y * 4).toFixed(2)}%`);
        document.documentElement.style.setProperty('--pointer-tilt-x', `${(x * .25).toFixed(3)}deg`);
        document.documentElement.style.setProperty('--pointer-tilt-y', `${(y * -.22).toFixed(3)}deg`);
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
        progresso.textContent = concluidas ? `${concluidas} / 20 FASES CONCLUÍDAS` : 'JORNADA DISPONÍVEL';
    }
    const apelido = (nickDaConta || name || localStorage.snakeName || 'JOGADOR').trim() || 'JOGADOR';
    const skinNome = SKIN_INFO[skin] && SKIN_INFO[skin].nome || skin;
    const temaNome = THEME_LABEL[theme] || theme;
    [['homeNick', apelido], ['profileNickPage', apelido], ['profileLevel', playerLevel()], ['profileLevelPage', playerLevel()], ['profileXP', totalXP], ['profileXPPage', `${totalXP} XP`], ['profileCoins', coins], ['profileCoinsPage', coins], ['profileSkin', skinNome], ['profileSkinPage', skinNome], ['profileTheme', temaNome], ['profileThemePage', temaNome], ['settingThemeLabel', temaNome], ['settingDifficultyLabel', diff], ['settingModeLabel', MAPMODE_LABEL[mapMode]], ['settingsThemeValue', temaNome], ['settingsDifficultyValue', diff], ['settingsModeValue', MAPMODE_LABEL[mapMode]], ['homeConfigSummary', `${temaNome} · ${diff} · ${MAPMODE_LABEL[mapMode]}`]].forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
    atualizarResumoMissoes();
    atualizarResumoConquistas();
    atualizarResumoCursos();
    renderDiaria(); /* Etapa 3: lição do dia (Central de Comando e Perfil). */
}

function startRound() {
    reset();
    fimPorTempo = false;
    nexusPartidaId++; /* Etapa 2: identifica a partida para a dica de início. */
    conquistaStats().starts++;
    salvarConquistas();
    run = false;
    paused = false;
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
    name = ($('name').value.trim().slice(0, 12)) || 'Jogador';
    $('name').value = name;
    localStorage.snakeName = name;
    startRound();
}

function iniciarContagemRegressiva() {
    let restante = 3;
    const elContagem = $('contagem');
    elContagem.textContent = restante;
    elContagem.classList.remove('hide');
    const intervalo = setInterval(() => {
        restante--;
        if (restante > 0) { elContagem.textContent = restante; return; }
        clearInterval(intervalo);
        elContagem.classList.add('hide');
        start = performance.now();
        totalPaused = 0;
        pausedAt = 0;
        const now = performance.now();
        lastMove = now;
        prevS = s.map(seg => ({ ...seg }));
        run = true;
        agendarDicaInicioPartida(); /* Etapa 2: dica contextual no início da partida. */
        paused = false;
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
function showGameOverOverlay() {
    document.querySelector('#overlay h2').textContent = '💀 GAME OVER';
    ensureOverlayInfo().textContent = devAtivo()
        ? `${name}: ${score} pts · ${formatarTempo(gameTime)} · 🛠 dev: não conta no ranking`
        : `${name}: ${score} pts · ${formatarTempo(gameTime)} · +${coinsThisRun} 🪙`;
    $('cont').textContent = '🔁 JOGAR DE NOVO';
    $('reset').classList.add('hide');
    const btnRevisaoFim = $('btnRevisaoOverlay'); /* Etapa 2: revisão só no resultado da História. */
    if (btnRevisaoFim) btnRevisaoFim.classList.add('hide');
    const painelFim = $('overlayAvaliacao');
    if (painelFim) painelFim.innerHTML = '';
    $('overlay').classList.remove('hide');
}
function resetOverlayParaPausa() {
    document.querySelector('#overlay h2').textContent = 'PAUSADO';
    const info = document.getElementById('overlayInfo');
    if (info) info.remove();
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
    run = false;
    const dicaEl = $('toastDica'); /* Etapa 2: esconde a dica ao fim da partida. */
    if (dicaEl) dicaEl.classList.add('hide');
    vibrar([120, 60, 140]);
    /* modo dev ativo = partida não oficial: sem moedas/XP/ranking */
    const oficial = !devAtivo();
    if (oficial) {
        coins += coinsThisRun;
        totalXP += score;
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        if (!historiaAtiva) {
            registrarMetricaMissao('runs', (missionState.runs || 0) + 1);
            registrarMetricaMissao('best', Math.max(missionState.best || 0, score));
            registrarEstatisticaPartida();
            registrarProgressoDiariaPartida(); /* Etapa 3: progresso da lição do dia. */
        }
    }

    if (historiaAtiva) {
        mostrarResultadoHistoria(false, HISTORIA_NIVEIS[historiaNivelAtual - 1]);
        return;
    }

    if (oficial) {
        rank.push({ name, score, time: Math.floor(gameTime), modo: mapMode, diff });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), mapMode);
        salvarProgresso();
    }
    showGameOverOverlay();
}

function home() {
    if (run) abandonarSequencia();
    run = false;
    paused = false;
    const appEl = document.querySelector('.app');
    if (appEl) appEl.classList.remove('semHeader');
    $('overlay').classList.add('hide');
    resetOverlayParaPausa();
    showScreen('home');
    atualizarStatusJogador();
}

let rankModoSelecionado = null;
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
    const linhas = rank
        .filter(r => !r.modo || r.modo === rankModoSelecionado)
        .sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time)
        .slice(0, 10);
    if (!linhas.length) {
        $('scores').innerHTML = `<div class="row"><span>Nenhuma partida neste modo ainda.</span><b>—</b></div>`;
        return;
    }
    $('scores').innerHTML =
        `<div class="row"><span>📴 Ranking local (sem conexão com o global)</span><b></b></div>` +
        linhas.map((r, i) => {
            const safeName = String(r.name || 'Jogador').replace(/[<>&]/g, '');
            return `<div class="row rankRow"><span>${i + 1}. ${safeName}</span><b>${r.score} pts · ${formatarTempo(r.time)} · ${r.diff || ''}</b></div>`;
        }).join('');
}
async function carregarEExibirRanking() {
    $('scores').innerHTML = `<div class="row"><span>Carregando ranking...</span><b>...</b></div>`;
    const rankingGlobal = await carregarRanking(rankModoSelecionado);
    if (!rankingGlobal || !rankingGlobal.length) { renderRankingLocal(); return; }
    $('scores').innerHTML = rankingGlobal.map((r, i) => {
        const safeName = String(r.nome).replace(/[<>&]/g, '');
        const dificuldade = String(r.dificuldade || 'Normal').replace(/[<>&]/g, '');
        const tempoFormatado = formatarTempo(r.tempo);
        return `<div class="row rankRow"><span>${i + 1}. ${safeName}</span><b>${r.pontuacao} pts · ${tempoFormatado} · ${dificuldade}</b></div>`;
    }).join('');
}
async function showRank() { showScreen('ranking'); popularSeletorModoRanking(); await carregarEExibirRanking(); }
$('rankModoSelect').onchange = () => { rankModoSelecionado = $('rankModoSelect').value; carregarEExibirRanking(); };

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
    { id: 1, nome: 'O Despertar', tema: 'Grama', dificuldade: 'Normal', modo: 'Classico', mapa: 55, velocidade: 0.9, objetivo: { tipo: 'macas', valor: 10 },
        historia: 'A cobrinha acorda sozinha num campo verde. Seu ninho sumiu numa tempestade cósmica na noite passada — só resta um brilho fraco no horizonte, apontando o caminho.' },
    { id: 2, nome: 'Sinais na Floresta', tema: 'Floresta', dificuldade: 'Normal', modo: 'Classico', mapa: 60, velocidade: 0.95, objetivo: { tipo: 'tempo', valor: 20 },
        historia: 'Entre as árvores altas, rastros estranhos cruzam o chão. Algo — ou alguém — passou por ali recentemente, na mesma direção do brilho.' },
    { id: 3, nome: 'Dunas Sem Fim', tema: 'Deserto', dificuldade: 'Normal', modo: 'SemParede', mapa: 85, velocidade: 1.0, objetivo: { tipo: 'tempo', valor: 25 },
        historia: 'O calor do deserto é sufocante e a areia engole os passos rápido demais. Resistir aqui é o primeiro verdadeiro teste da jornada.' },
    { id: 4, nome: 'Ecos do Mar', tema: 'Oceano', dificuldade: 'Normal', modo: 'Classico', mapa: 70, velocidade: 1.0, objetivo: { tipo: 'macasEmTempo', macas: 8, tempo: 20 },
        historia: 'A costa aparece de repente. Nas ondas, ecoa um som familiar — parecido com uma canção que a cobrinha jura já ter ouvido em casa. Precisa se apressar antes da maré subir.' },
    { id: 5, nome: 'Frio Cortante', tema: 'Gelo', dificuldade: 'Insano', modo: 'Obstaculos', mapa: 65, velocidade: 1.05, objetivo: { tipo: 'pontos', valor: 36 },
        historia: 'Um campo gelado se estende até onde a vista alcança. O brilho no horizonte pulsa mais forte aqui — está cada vez mais perto.' },
    { id: 6, nome: 'Sob o Pôr do Sol', tema: 'PorDoSol', dificuldade: 'Normal', modo: 'Classico', mapa: 70, velocidade: 1.0, objetivo: { tipo: 'macas', valor: 16 },
        historia: 'O céu incendeia em laranja e rosa. Por um instante, a cobrinha para só para admirar — e sente falta de casa mais do que nunca.' },
    { id: 7, nome: 'Trilhas de Menta', tema: 'Menta', dificuldade: 'Normal', modo: 'Infinito', mapa: 60, velocidade: 1.05, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Um vale de folhas verde-claras, quieto demais. O silêncio pesa, mas a cobrinha segue em frente — parar agora não é opção.' },
    { id: 8, nome: 'Vinhas Antigas', tema: 'Vinho', dificuldade: 'Insano', modo: 'Classico', mapa: 75, velocidade: 1.1, objetivo: { tipo: 'macasEmTempo', macas: 10, tempo: 18 },
        historia: 'Ruínas cobertas de vinhas escuras escondem passagens antigas. Alguém morou por aqui, há muito tempo — talvez outros viajantes como ela, e nem todos tiveram sorte.' },
    { id: 9, nome: 'Veios de Cobre', tema: 'Cobre', dificuldade: 'Normal', modo: 'Espelho', mapa: 65, velocidade: 1.0, inimigos: 1, objetivo: { tipo: 'macas', valor: 16 },
        historia: 'O chão brilha com veios metálicos avermelhados. E dessa vez a cobrinha não está sozinha — algo rastejando também busca essas terras, e não parece nada amigável.' },
    { id: 10, nome: 'A Sombra da Ametista', tema: 'Ametista', dificuldade: 'Insano', modo: 'Obstaculos', mapa: 55, velocidade: 1.1, inimigos: 1, objetivo: { tipo: 'tempo', valor: 18 },
        historia: 'Cristais roxos gigantes bloqueiam a passagem, e uma cobra sombria surge das rachaduras, caçando. Sobreviver aqui é sobre fugir, não lutar — está na metade do caminho.' },
    { id: 11, nome: 'Campos de Esmeralda', tema: 'Esmeralda', dificuldade: 'Normal', modo: 'Classico', mapa: 85, velocidade: 1.0, objetivo: { tipo: 'pontos', valor: 85 },
        historia: 'Depois do perigo, um respiro: campos verdes brilhantes e calmos. A cobrinha recupera o fôlego antes do próximo desafio.' },
    { id: 12, nome: 'Circuitos Quebrados', tema: 'Cyberpunk', dificuldade: 'Insano', modo: 'Obstaculos', mapa: 65, velocidade: 1.1, objetivo: { tipo: 'macasEmTempo', macas: 12, tempo: 22 },
        historia: 'Estruturas neon abandonadas formam um labirinto de obstáculos. Algo aqui parece ter sido construído — e destruído — por outra criatura em fuga, igual a ela.' },
    { id: 13, nome: 'Silêncio Monocromo', tema: 'Monocromo', dificuldade: 'Insano', modo: 'Classico', mapa: 75, velocidade: 1.1, inimigos: 1, objetivo: { tipo: 'tempo', valor: 20 },
        historia: 'Um mundo sem cor, cinza do chão ao céu — e uma sombra sem rosto que se move entre os tons de cinza, quase invisível até estar perto demais.' },
    { id: 14, nome: 'O Rio de Lava', tema: 'Lava', dificuldade: 'Insano', modo: 'Classico', mapa: 60, velocidade: 1.25, objetivo: { tipo: 'pontos', valor: 100 },
        historia: 'O calor aqui é o mais intenso da jornada inteira. Um único deslize seria fatal — mas o brilho está tão próximo que já dá pra sentir seu calor diferente.' },
    { id: 15, nome: 'Fronteira Sem Fim', tema: 'Galaxia', dificuldade: 'Insano', modo: 'SemParede', mapa: 90, velocidade: 1.1, inimigos: 1, objetivo: { tipo: 'macas', valor: 20 },
        historia: 'O espaço aqui se dobra sobre si mesmo — sair por um lado do mundo faz reaparecer do outro. Pior: a cobrinha não é a única coisa que atravessa essas dobras.' },
    { id: 16, nome: 'Luzes de Neon', tema: 'Neon', dificuldade: 'Insano', modo: 'Espelho', mapa: 65, velocidade: 1.15, inimigos: 2, objetivo: { tipo: 'tempo', valor: 18 },
        historia: 'Uma cidade de luzes vazia, brilhante e rápida demais — e duas sombras rápidas que conhecem cada beco melhor do que ela.' },
    { id: 17, nome: 'A Fúria da Terra Ardente', tema: 'Lava', dificuldade: 'Insano', modo: 'Obstaculos', mapa: 60, velocidade: 1.3, objetivo: { tipo: 'macasEmTempo', macas: 14, tempo: 22 },
        historia: 'Rochas incandescentes bloqueiam quase todo o caminho, e o chão treme sem aviso. É a terra mais hostil até agora — mas também a mais próxima do fim da jornada.' },
    { id: 18, nome: 'Antes da Tempestade', tema: 'Dark', dificuldade: 'Insano', modo: 'Caos', mapa: 75, velocidade: 1.15, inimigos: 2, objetivo: { tipo: 'tempo', valor: 22 },
        historia: 'O céu escurece de repente. É a mesma tempestade de quando tudo começou — só que dessa vez, duas sombras vieram junto, e a cobrinha vai atravessá-la de volta.' },
    { id: 19, nome: 'Ecos do Passado', tema: 'Monocromo', dificuldade: 'Insano', modo: 'Gigante', mapa: 85, velocidade: 1.15, objetivo: { tipo: 'macasEmTempo', macas: 15, tempo: 10 },
        historia: 'Um horizonte sem cor, como uma lembrança antiga e quase esquecida — e por algum motivo, tudo aqui parece maior do que deveria. A cobrinha reconhece esse lugar: foi aqui que a jornada realmente começou, há muito tempo.' },
    { id: 20, nome: 'O Caminho de Volta', tema: 'Cosmos', dificuldade: 'Insano', modo: 'Classico', mapa: 80, velocidade: 1.35, inimigos: 2, objetivo: { tipo: 'pontos', valor: 150 },
        historia: 'O brilho finalmente revela sua origem: um ninho girando devagar entre as estrelas, esperando. Duas últimas sombras tentam impedir a passagem — essa é a última terra antes de casa. Vai com tudo!' }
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
        return {
            desbloqueado,
            completos
        };
    } catch { return { desbloqueado: 1, completos: [] }; }
})();

function descreverObjetivoHistoria(o) {
    if (o.tipo === 'macas') return `🎯 Coma ${o.valor} maçãs`;
    if (o.tipo === 'pontos') return `🎯 Alcance ${o.valor} pontos`;
    if (o.tipo === 'tempo') return `🎯 Sobreviva ${o.valor} segundos`;
    if (o.tipo === 'macasEmTempo') return `🎯 Coma ${o.macas} maçãs em ${o.tempo}s!`;
    return '';
}

function verificarObjetivoHistoria() {
    if (!historiaAtiva || !historiaObjetivo || !run) return;
    let atingiu = false;
    if (historiaObjetivo.tipo === 'macas' && historiaMacasComidas >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'pontos' && score >= historiaObjetivo.valor) atingiu = true;
    if (historiaObjetivo.tipo === 'tempo' && gameTime >= historiaObjetivo.valor) atingiu = true;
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
    run = false;
    if (!devAtivo()) {
        coins += coinsThisRun;
        totalXP += score;
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
    }
    vibrar([180]);
    mostrarResultadoHistoria(false, HISTORIA_NIVEIS[historiaNivelAtual - 1]);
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
    for (const inimigo of historiaInimigos) {
        for (const seg of inimigo.segs) {
            const colidiu = s.some(ps => celulasOcupadasPorSegmento(ps).some(c => c.x === seg.x && c.y === seg.y));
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

function venceuNivelHistoria() {
    if (!run) return;
    run = false;
    const nivel = HISTORIA_NIVEIS[historiaNivelAtual - 1];
    let recompensaMoedas = 0;
    if (!devAtivo()) {
        if (!historiaProgresso.completos.includes(nivel.id)) historiaProgresso.completos.push(nivel.id);
        historiaProgresso.desbloqueado = Math.max(historiaProgresso.desbloqueado, nivel.id + 1);
        localStorage.snakeHistoriaProgresso = JSON.stringify(historiaProgresso);
        recompensaMoedas = 20 + nivel.id * 5;
        const recompensaXP = 30 + nivel.id * 8;
        coins += recompensaMoedas;
        totalXP += recompensaXP;
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        atualizarConquistasSeVisivel();
        verificarNovasConquistas(true);
        registrarProgressoDiariaHistoria(); /* Etapa 3: fase da História conta na lição do dia. */
    }
    vibrar([40, 30, 40, 30, 80]);
    mostrarResultadoHistoria(true, nivel, recompensaMoedas);
}

function mostrarResultadoHistoria(sucesso, nivel, recompensaMoedas) {
    document.querySelector('#overlay h2').textContent = sucesso ? '⭐ FASE CONCLUÍDA!' : '💀 FASE NÃO CONCLUÍDA';
    const info = ensureOverlayInfo();
    info.textContent = sucesso
        ? `"${nivel.nome}" concluída! +${recompensaMoedas} 🪙`
        : `Você não completou "${nivel.nome}" a tempo. Tente de novo!`;
    if (devAtivo()) info.textContent += ' · 🛠 dev: nada foi salvo';
    const ultimaFase = nivel.id >= HISTORIA_NIVEIS.length;
    $('cont').textContent = sucesso ? (ultimaFase ? '🏁 FIM DA HISTÓRIA' : '➡ PRÓXIMA FASE') : '🔁 TENTAR DE NOVO';
    $('reset').classList.add('hide');
    $('overlay').classList.remove('hide');
    overlayModoHistoria = { sucesso, nivelId: nivel.id };
    revisaoFaseAtual = { nivel, sucesso, recompensaMoedas }; /* Etapa 2: dados da revisão de resultado. */
    renderAvaliacaoOverlay(nivel);
    const btnRevisaoHistoria = $('btnRevisaoOverlay');
    if (btnRevisaoHistoria) btnRevisaoHistoria.classList.remove('hide');
}

function renderHistoriaNiveis() {
    $('historiaNiveisLista').innerHTML = HISTORIA_NIVEIS.map(nivel => {
        const desbloqueado = nivel.id <= historiaProgresso.desbloqueado || (devAtivo() && devConfig.desbloquearFases);
        const completo = historiaProgresso.completos.includes(nivel.id);
        const classes = ['botaoFaseHistoria'];
        if (completo) classes.push('completa');
        if (!desbloqueado) classes.push('bloqueada');
        const icone = completo ? '⭐' : (desbloqueado ? '▶' : '🔒');
        return `
            <button class="${classes.join(' ')}" ${desbloqueado ? `data-fase="${nivel.id}"` : 'disabled'}>
                <span class="faseNumero">${icone} Fase ${nivel.id}</span>
                <span class="faseNome">${desbloqueado ? nivel.nome : '???'}</span>
            </button>`;
    }).join('');
    $('historiaNiveisLista').querySelectorAll('[data-fase]').forEach(btn => {
        btn.onclick = () => abrirCutsceneHistoria(parseInt(btn.dataset.fase, 10));
    });
    const total = HISTORIA_NIVEIS.length;
    $('historiaProgressoTexto').textContent = `${historiaProgresso.completos.length} / ${total} fases concluídas`;
}

function resetarHistoria() {
    const confirmou = window.confirm(
        'Quer mesmo recomeçar o Modo História?\n\n' +
        'As fases concluídas e desbloqueadas voltarão ao início. Moedas, XP e skins serão mantidos.'
    );
    if (!confirmou) return;
    historiaProgresso = { desbloqueado: 1, completos: [] };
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
    iniciarTypewriterCutscene(nivel.historia);
    const avisoInimigos = nivel.inimigos
        ? ` ⚠️ Fuja de ${nivel.inimigos} cobra${nivel.inimigos > 1 ? 's' : ''} inimiga${nivel.inimigos > 1 ? 's' : ''}!`
        : '';
    $('historiaCutsceneObjetivo').textContent = descreverObjetivoHistoria(nivel.objetivo) + avisoInimigos;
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

/* Mini animação da cutscene: um "vídeo" curto e barato em
   canvas — fundo com as cores do tema da fase, o brilho-guia
   pulsando, a cobrinha andando em loop e, se a fase tiver
   cobras inimigas, sombras vermelhas perseguindo por trás. */
function animarCutsceneHistoria(nivel) {
    const cnv = $('historiaCutsceneCanvas');
    if (!cnv) return;
    const g = cnv.getContext('2d');
    const w = cnv.width, h = cnv.height;
    const cores = T[nivel.tema] || T.Grama;
    function frame() {
        if ($('historiaCutscene').classList.contains('hide')) { historiaCutsceneRaf = null; return; }
        const t = Date.now();
        const fundo = g.createLinearGradient(0, 0, w, h);
        fundo.addColorStop(0, col(cores[0]));
        fundo.addColorStop(1, col(cores[1]));
        g.fillStyle = fundo;
        g.fillRect(0, 0, w, h);
        for (let e = 0; e < 10; e++) {
            const ex = (e * 53) % w;
            const ey = (e * 29) % h;
            const tit = Math.sin(t / 400 + e * 2) * 0.5 + 0.5;
            g.fillStyle = `rgba(255,255,255,${0.08 + tit * 0.1})`;
            g.fillRect(ex, ey, 2, 2);
        }
        const pulso = Math.sin(t / 400) * 0.5 + 0.5;
        g.fillStyle = `rgba(255, 230, 150, ${0.35 + pulso * 0.4})`;
        g.beginPath();
        g.arc(w - 26, 24, 12 + pulso * 4, 0, Math.PI * 2);
        g.fill();
        const progresso = (t / 3200) % 1;
        const cx = 24 + progresso * (w - 70);
        const cy = h - 28 + Math.sin(t / 220) * 4;
        if (nivel.inimigos) {
            for (let k = 0; k < nivel.inimigos; k++) {
                const ex = cx - 22 - k * 16;
                g.fillStyle = 'rgba(255,90,126,.72)';
                g.beginPath(); g.arc(ex, cy + 3 + Math.sin(t / 220 - k) * 2, 5, 0, Math.PI * 2); g.fill();
            }
        }
        /* Cobra vetorial segmentada da cutscene, desenhada no próprio canvas. */
        const corpo = g.createLinearGradient(cx - 58, cy - 8, cx + 5, cy + 6);
        corpo.addColorStop(0, col(cores[2])); corpo.addColorStop(1, col(cores[3]));
        g.save(); g.shadowColor = col(cores[3]); g.shadowBlur = 8;
        for (let i = 5; i >= 1; i--) {
            const sx = cx - i * 10, sy = cy + Math.sin(t / 220 - i * .48) * 4;
            const raio = 5.5 - i * .28;
            g.fillStyle = corpo; g.beginPath(); g.arc(sx, sy, raio, 0, Math.PI * 2); g.fill();
            g.strokeStyle = 'rgba(226,255,255,.45)'; g.lineWidth = 1; g.stroke();
        }
        const headY = cy + Math.sin(t / 220) * 4;
        g.fillStyle = corpo; g.beginPath(); g.arc(cx + 1, headY, 7, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(235,255,255,.8)'; g.lineWidth = 1.2; g.stroke();
        g.shadowBlur = 0; g.fillStyle = '#07121d';
        g.beginPath(); g.arc(cx + 4, headY - 2.5, 1.1, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(cx + 4, headY + 2, 1.1, 0, Math.PI * 2); g.fill();
        g.restore();
        historiaCutsceneRaf = requestAnimationFrame(frame);
    }
    if (historiaCutsceneRaf) cancelAnimationFrame(historiaCutsceneRaf);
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
}

function mostrarEpilogoHistoria() {
    showScreen('historiaEpilogo');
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

$('play').onclick = begin;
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
if (elAbrirNotas) elAbrirNotas.onclick = () => showScreen('notasAtualizacao');
const elFecharNotas = $('fecharNotas');
if (elFecharNotas) elFecharNotas.onclick = () => showScreen('home');
const elAlternarPrevia = $('alternarPrevia');
if (elAlternarPrevia) elAlternarPrevia.onclick = () => {
    const ligada = document.body.classList.toggle('previaLigada');
    $('alternarPrevia').textContent = ligada ? '🙈 Esconder prévia' : '👁 Mostrar prévia';
    if (!ligada) previaGrandeSkin = null;
};

function ligarBotao(id, acao) { const el = document.getElementById(id); if (el) el.onclick = acao; }
ligarBotao('openLogin', () => $('modalLogin').classList.remove('hide'));
ligarBotao('openProfile', () => showScreen('playerProfile'));
ligarBotao('openSettings', () => showScreen('settingsPage'));
ligarBotao('openMissions', () => showScreen('missionPage'));
ligarBotao('openAchievements', () => showScreen('achievementsPage'));
ligarBotao('openCourses', () => showScreen('coursesPage'));
ligarBotao('cursoSnakeVoltarCursos', () => { cursoSnakeLicaoAtual = null; showScreen('coursesPage'); });
ligarBotao('openCommunity', () => showScreen('communityPage'));
ligarBotao('openRecommendations', () => showScreen('recomendacoesPage'));
ligarBotao('coursesGoRecommendations', () => showScreen('recomendacoesPage'));
ligarComunidade(); /* Etapa 5: liga o botão de envio (uma única vez). */
ligarBotao('profileAchievements', () => showScreen('achievementsPage'));
ligarBotao('goThemes', () => showScreen('themesPage'));
ligarBotao('goDifficulty', () => showScreen('difficultyPage'));
ligarBotao('goModes', () => showScreen('modesPage'));
ligarBotao('settingsGoThemes', () => showScreen('themesPage'));
ligarBotao('settingsGoDifficulty', () => showScreen('difficultyPage'));
ligarBotao('settingsGoModes', () => showScreen('modesPage'));
ligarBotao('profileSkins', () => showScreen('menuSkins'));
ligarBotao('profileRank', showRank);
document.querySelectorAll('[data-home]').forEach(btn => btn.addEventListener('click', home));
document.querySelectorAll('[data-settings]').forEach(btn => btn.addEventListener('click', () => showScreen('settingsPage')));
ligarBotao('themeConfirm', confirmarTema); ligarBotao('difficultyConfirm', confirmarDificuldade); ligarBotao('modeConfirm', confirmarModo);
ligarBotao('themeCancel', () => showScreen('settingsPage'));
ligarBotao('difficultyCancel', () => showScreen('settingsPage'));
ligarBotao('modeCancel', () => showScreen('settingsPage'));
ligarBotao('fecharLogin', () => { $('modalLogin').classList.add('hide'); const msg = $('loginMensagem'); if (msg) msg.classList.add('hide'); });
ligarBotao('btnGoogle', () => entrarComProvider('google'));
/* Etapa 2 — Revisão de resultado: abrir a partir do overlay
   da História e alternar entre "Apenas ver acertos" e
   "Mostrar correção". O voltar é ligado por id, pois o botão
   usa classe .nexus-page-back e não data-home. */
ligarBotao('btnRevisaoOverlay', () => {
    if (!revisaoFaseAtual) return;
    const { nivel, sucesso, recompensaMoedas } = revisaoFaseAtual;
    abrirRevisaoResultado({
        titulo: `Revisão — Fase ${nivel.id}: ${nivel.nome}`,
        subtitulo: sucesso ? 'Fase concluída. Confira o que foi cumprido.' : 'Fase não concluída. Veja o que faltou para passar.',
        itens: itensRevisaoFase(nivel, sucesso, recompensaMoedas),
        origem: 'overlay'
    });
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
    Gigante: 'A cobra ocupa o dobro da largura. Espaço e curvas exigem mais atenção.'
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
    el.innerHTML = MAPMODES.map((m, i) => `<button class="nexus-mode-card ${m === draftMode ? 'selected' : ''}" data-modo="${m}" aria-pressed="${m === draftMode}"><span class="nexus-mode-index">0${i + 1}</span><span class="nexus-mode-mini" data-mode-preview="${m}" aria-hidden="true"><i></i><i></i><i></i><b></b></span><b>${MAPMODE_LABEL[m]}</b><p>${MODE_DESCRIPTIONS[m]}</p><small>${m === 'SemParede' ? 'BORDA CONECTADA' : m === 'Tempo' ? `${LIMITE_TEMPO_MODO} SEGUNDOS` : m === 'Gigante' ? 'COBRA 2×' : 'REGRAS DO MODO'}</small></button>`).join('');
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
function desenharMiniEstatica(cnv) {
    const g = cnv.getContext('2d');
    const w = cnv.width, h = cnv.height;
    g.clearRect(0, 0, w, h);
    const skinOrig = skin, corOrig = color;
    skin = cnv.dataset.skin;
    const n = 5;
    const cell = h * 0.30;
    let hx = 0, hy = 0;
    for (let i = n - 1; i >= 0; i--) {
        const t = i * 0.75;
        const x = w * 0.16 + i * (w * 0.68 / (n - 1));
        const y = h / 2 + Math.sin(t) * h * 0.14;
        desenharSegmento(x - cell / 2, y - cell / 2, cell, i, n, g);
        if (i === 0) { hx = x - cell / 2; hy = y - cell / 2; }
    }
    const olho = Math.max(1.5, cell * 0.13);
    g.fillStyle = '#fff';
    g.fillRect(hx + cell * 0.25, hy + cell * 0.25, olho, olho);
    g.fillRect(hx + cell * 0.65, hy + cell * 0.25, olho, olho);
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
        for (let i = n - 1; i >= 0; i--) {
            const t = agora / 320 + i * 0.75;
            const x = w * 0.16 + i * (w * 0.68 / (n - 1));
            const y = h / 2 + Math.sin(t) * h * 0.14;
            desenharSegmento(x - cell / 2, y - cell / 2, cell, i, n, g);
            if (i === 0) { hx = x - cell / 2; hy = y - cell / 2; }
        }
        const olho = Math.max(1.5, cell * 0.13);
        g.fillStyle = '#fff';
        g.fillRect(hx + cell * 0.25, hy + cell * 0.25, olho, olho);
        g.fillRect(hx + cell * 0.65, hy + cell * 0.25, olho, olho);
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
        for (let i = nG - 1; i >= 0; i--) { const c = simPrev.snake[i]; desenharSegmento(c[0] * cellP, c[1] * cellP, cellP, i, nG, gP); }
        const hc = simPrev.snake[0];
        const olhoG = Math.max(2, cellP * 0.13);
        gP.fillStyle = '#fff';
        gP.fillRect(hc[0] * cellP + cellP * 0.25, hc[1] * cellP + cellP * 0.25, olhoG, olhoG);
        gP.fillRect(hc[0] * cellP + cellP * 0.65, hc[1] * cellP + cellP * 0.25, olhoG, olhoG);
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
    $('listaSkins').innerHTML = SKINS.map(nomeSkin => {
        const info = SKIN_INFO[nomeSkin];
        const desbloqueada = skinDesbloqueada(nomeSkin);
        const ativa = (nomeSkin === skin);
        let acaoHtml;
        if (ativa) acaoHtml = `<span class="tagSelecionada">SELECIONADA</span>`;
        else if (desbloqueada) acaoHtml = `<button class="botaoSelecionar" data-selecionar="${nomeSkin}">Selecionar</button>`;
        else {
            const podeComprar = coins >= info.custo;
            acaoHtml = `<span class="infoBloqueio">Nível ${info.nivel} ou</span><button class="botaoComprar" data-comprar="${nomeSkin}" ${podeComprar ? '' : 'disabled'}>🪙 ${info.custo}</button>`;
        }
        return `<div class="linhaSkin ${ativa ? 'ativa' : ''}"><div class="previaSkin previa-${nomeSkin}"><canvas class="previaCanvas" data-skin="${nomeSkin}" width="84" height="84"></canvas>${ehMobile ? `<button class="btnOlhoPrev" data-olho="${nomeSkin}" aria-label="Ver prévia de ${info.nome}">👁</button>` : ''}</div><div class="infoSkin"><b>${info.nome}</b></div><div class="acaoSkin">${acaoHtml}</div></div>`;
    }).join('');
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
        btn.onclick = () => { skin = btn.dataset.selecionar; localStorage.snakeSkin = skin; apply(); renderSkins(); salvarProgresso(); };
    });
    $('listaSkins').querySelectorAll('[data-comprar]').forEach(btn => {
        btn.onclick = () => {
            const nomeSkin = btn.dataset.comprar;
            const info = SKIN_INFO[nomeSkin];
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
const btnDiariaResgatar = $('diariaResgatar');
if (btnDiariaResgatar) btnDiariaResgatar.onclick = resgatarDiaria; /* Etapa 3: resgate da lição do dia. */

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
recuperarRecompensaDiariaPendente(); /* Etapa 3: lição do dia. */
registrarAcesso();
atualizarStatusJogador();
sincronizarDataServidor(); /* Etapa 3: valida a data do dia com o servidor. */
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
