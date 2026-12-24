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
const MAPMODES = ['Classico', 'SemParede', 'Infinito', 'Velocidade', 'Tempo', 'Obstaculos', 'Caos', 'Espelho', 'Gigante', 'Mitose', 'Slither', 'Presa'];
const MAPMODE_LABEL = {
    Classico: 'Clássico', SemParede: 'Sem Parede', Infinito: 'Infinito', Velocidade: 'Velocidade',
    Tempo: 'Tempo', Obstaculos: 'Obstáculos', Caos: 'Caos', Espelho: 'Espelho', Gigante: 'Gigante 2x', Mitose: 'Mitose',
    Slither: 'Arena Snake', Presa: 'Presa'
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
let skin = localStorage.snakeSkin || 'Solida';
if (!SKIN_INFO[skin]) { skin = 'Solida'; localStorage.snakeSkin = skin; }

let coins = Math.max(0, parseInt(localStorage.snakeCoins || '0', 10) || 0);
let totalXP = Math.max(0, parseInt(localStorage.snakeXP || '0', 10) || 0);
let ownedSkins = new Set(lerDadoLocal('snakeOwnedSkins', ['Solida', 'Listrada'], Array.isArray));
[...ownedSkins].forEach(nSk => { if (!SKIN_INFO[nSk]) ownedSkins.delete(nSk); });
let coinsThisRun = 0;

function playerLevel() { return 1 + Math.floor(totalXP / 100); }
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
   Nenhum conteúdo de ensino é criado nesta etapa.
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
    /* Defesa contra lag: a verificação varre as 44 conquistas e é chamada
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
let portalFusao = null;     /* {x, y} ou null */
let proximoPortalEm = 0;
let portalExpiraEm = 0;
let mitoseDivisoes = 0;
let mitoseFusoes = 0;
let mitoseMensagem = '';
let mitoseMensagemAte = 0;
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

    } else if (skin === 'DragaoLendario') {
        /* Dragão (lendário, só da História): escamas carmesim com brilho
           dourado, espinho dorsal e brasa no peito. Barato: gradiente +
           arcos por segmento, sem shadowBlur por segmento (só a cabeça
           usa glow, em draw()). As asinhas saem do segmento 2 e o rastro
           de brasas é desenhado em desenharRastroDragao(). */
        const brasa = Math.sin(Date.now() / 420 + i * 0.45) * 0.5 + 0.5;
        const esc = g.createLinearGradient(px, py, px + cell, py + cell);
        esc.addColorStop(0, '#4a0608');
        esc.addColorStop(0.45, `rgb(${150 + (brasa * 40 | 0)}, ${18 + (brasa * 14 | 0)}, 22)`);
        esc.addColorStop(1, '#2a0305');
        g.fillStyle = esc;
        g.fillRect(px + m, py + m, tam, tam);
        g.strokeStyle = `rgba(255, 200, 90, ${0.35 + brasa * 0.35})`;
        g.lineWidth = Math.max(1, cell * 0.035);
        for (let ln = 0; ln < 2; ln++) {
            const yy = py + cell * (0.3 + ln * 0.32);
            g.beginPath();
            g.moveTo(px + m, yy);
            for (let k = 0; k < 3; k++) g.arc(px + cell * (0.24 + k * 0.28), yy, cell * 0.13, Math.PI, 0, false);
            g.stroke();
        }
        if (i % 2 === 0) {
            g.fillStyle = '#ffd75a';
            g.beginPath();
            g.moveTo(px + cell * 0.38, py + m);
            g.lineTo(px + cell * 0.5, py + m - cell * (0.12 + brasa * 0.14));
            g.lineTo(px + cell * 0.62, py + m);
            g.closePath();
            g.fill();
        }
        if (i === 2) {
            /* Asinhas do dragão, batendo devagar (só no segmento 2). */
            const bater = Math.sin(Date.now() / 300) * cell * 0.16;
            g.fillStyle = 'rgba(255, 170, 60, 0.9)';
            g.beginPath();
            g.moveTo(px + cell * 0.5, py + cell * 0.3);
            g.lineTo(px + cell * 0.02, py - cell * 0.18 - bater);
            g.lineTo(px + cell * 0.3, py + cell * 0.55);
            g.closePath();
            g.fill();
            g.beginPath();
            g.moveTo(px + cell * 0.5, py + cell * 0.7);
            g.lineTo(px + cell * 0.02, py + cell * 1.18 + bater);
            g.lineTo(px + cell * 0.3, py + cell * 0.45);
            g.closePath();
            g.fill();
        }
        g.fillStyle = `rgba(255, ${140 + (brasa * 80 | 0)}, 40, ${0.45 + brasa * 0.45})`;
        g.beginPath();
        g.arc(px + cell * 0.5, py + cell * 0.64, cell * (0.06 + brasa * 0.05), 0, Math.PI * 2);
        g.fill();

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
    /* Textos "+N" flutuantes ao comer (sobem e somem em 850 ms). */
    if (nexusEfeitosLigados()) {
        for (let f = nexusFlutuantes.length - 1; f >= 0; f--) {
            const fl = nexusFlutuantes[f];
            const idade = agora - fl.tempo;
            if (idade >= 850) { nexusFlutuantes.splice(f, 1); continue; }
            const fx = area.x + (fl.x + 0.5) * cell;
            const fy = area.y + (fl.y + 0.5) * cell - (idade / 850) * cell * 1.6;
            ctx.globalAlpha = 1 - idade / 850;
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.max(11, cell * 0.9)}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
function nexusEfeitosLigados() { return nexusMotionEnabled && nexusEfeitosAtivos; }
/* Chamado ao comer uma maçã (normal ou RGB): onda no corpo,
   texto "+N" flutuante e contagem de combo (maçãs com menos
   de 4 s entre elas). */
function nexusAoComer(pts) {
    if (!s.length) return;
    nexusOndaCorpoInicio = performance.now();
    const agora = performance.now();
    if (nexusCombo.ultimo && agora - nexusCombo.ultimo < 4000) nexusCombo.n++;
    else nexusCombo.n = 1;
    nexusCombo.ultimo = agora;
    if (nexusEfeitosLigados()) {
        nexusFlutuantes.push({ x: s[0].x, y: s[0].y, tempo: agora, texto: '+' + pts });
        if (nexusFlutuantes.length > 6) nexusFlutuantes.shift();
    }
}
/* Centros interpolados dos segmentos (mesma matemática do
   loop de desenho): usados pela espinha dorsal contínua e
   pelos indicadores diegéticos na cabeça. */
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
        (portalFusao && portalFusao.x === p.x && portalFusao.y === p.y);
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
    douradaExpiraEm = 0; proximoPortalEm = 0; portalExpiraEm = 0;
    mitoseDivisoes = 0; mitoseFusoes = 0;
    mitoseMensagem = ''; mitoseMensagemAte = 0;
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
    if (presaAtivo) {
        if (k === 'arrowup' || k === 'w') presaMirarTeclado(-Math.PI / 2);
        if (k === 'arrowdown' || k === 's') presaMirarTeclado(Math.PI / 2);
        if (k === 'arrowleft' || k === 'a') presaMirarTeclado(Math.PI);
        if (k === 'arrowright' || k === 'd') presaMirarTeclado(0);
        if (k === 'escape') togglePause();
        return;
    }
    /* NEXUS ARENA SNAKE (Fase 1): setas/WASD miram a direção (8 direções) e
       Shift ou Espaço segura o turbo. O mouse continua sendo o controle
       principal — a tecla só vale até o mouse se mover de novo. */
    if (slitherAtivo) {
        if (k === 'escape') { togglePause(); return; }
        if (k === 'shift' || k === ' ') { slitherTurboTecla = true; e.preventDefault(); return; }
        const angulosTecla = { arrowup: -Math.PI / 2, w: -Math.PI / 2, arrowdown: Math.PI / 2, s: Math.PI / 2, arrowleft: Math.PI, a: Math.PI, arrowright: 0, d: 0 };
        if (k in angulosTecla) { slitherMirarTeclado(angulosTecla[k]); e.preventDefault(); }
        return;
    }
    if (k === 'arrowup' || k === 'w') setDir(direcaoAtiva('UP'));
    if (k === 'arrowdown' || k === 's') setDir(direcaoAtiva('DOWN'));
    if (k === 'arrowleft' || k === 'a') setDir(direcaoAtiva('LEFT'));
    if (k === 'arrowright' || k === 'd') setDir(direcaoAtiva('RIGHT'));
    if (k === 'escape') togglePause();
};

window.onkeyup = e => {
    const k = e.key.toLowerCase();
    if (slitherAtivo && (k === 'shift' || k === ' ')) slitherTurboTecla = false;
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
    score, divisoes: mitoseDivisoes, fusoes: mitoseFusoes, run
});
function agendarDourada() { proximaDouradaEm = gameTime + 30 + Math.random() * 15; }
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
            if (p) { portalFusao = p; portalExpiraEm = gameTime + 15; mitoseAvisar('🌀 Portal de fusão aberto!', 3); }
            else proximoPortalEm = gameTime + 5;
        } else if (portalFusao && gameTime > portalExpiraEm) {
            portalFusao = null; proximoPortalEm = gameTime + 10;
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
    const ptsBase = D[diff][1] * MULTIPLICADOR_MACA;
    score += 10 * ptsBase;
    coinsThisRun += 4;
    macaDourada = null;
    agendarDourada();
    criarExplosaoNexus(); ativarPulsoComidaNexus(); criarOndasNexus();
    if (s2) fundirCobras(qual);
    else dividirCobra();
}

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
            foods.splice(idxComida, 1);
            preencherMacas();
            criarExplosaoNexus();
            ativarPulsoComidaNexus();
            criarOndasNexus();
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
        grow += devVal('crescimento') ?? ptsBase;
        coinsThisRun += devVal('moedasMaca') ?? 2;
        color = C[Math.floor(Math.random() * C.length)];
        if (mapMode === 'Velocidade') velocidadeExtraApple = Math.min(velocidadeExtraApple + 0.3, 10);
        foods.splice(idxComida, 1);
        preencherMacas();
        criarExplosaoNexus();
        ativarPulsoComidaNexus();
        criarOndasNexus();
        nexusAoComer(devVal('valorMaca') ?? ptsBase);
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
        nexusAoComer(Math.round(multRgb * (devVal('valorMaca') ?? ptsBaseRgb)));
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

    /* Borda reativa: dourada em combo (3+ maçãs seguidas); pulso
       vermelho nos 3 s antes do mapa encolher. */
    ctx.strokeStyle = nexusCombo.n >= 3 ? '#ffd34d' : col(t[3]);
    ctx.lineWidth = Math.max(2, cell * 0.08);
    ctx.strokeRect(area.x + 1, area.y + 1, area.size - 2, area.size - 2);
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
    foods.forEach(f => { desenharMaca(ctx, area.x + f.x * cell, area.y + f.y * cell, cell, agoraDesenho, false, undefined, f === macaProxima); });

    /* Mitose: maçã dourada (tom 45 = dourado, anel pulsante próprio) e portal de fusão. */
    if (macaDourada) {
        desenharMaca(ctx, area.x + macaDourada.x * cell, area.y + macaDourada.y * cell, cell, agoraDesenho, false, 45);
        const pulsoD = 0.5 + Math.sin(agoraDesenho / 240) * 0.5;
        ctx.strokeStyle = `rgba(255, 215, 0, ${0.55 + pulsoD * 0.45})`;
        ctx.lineWidth = Math.max(2, cell * 0.12);
        ctx.beginPath();
        ctx.arc(area.x + (macaDourada.x + 0.5) * cell, area.y + (macaDourada.y + 0.5) * cell, cell * (0.62 + pulsoD * 0.12), 0, Math.PI * 2);
        ctx.stroke();
    }
    if (portalFusao) {
        const cxp = area.x + (portalFusao.x + 0.5) * cell, cyp = area.y + (portalFusao.y + 0.5) * cell;
        const pulsoP = 0.5 + Math.sin(agoraDesenho / 300) * 0.5;
        ctx.strokeStyle = `rgba(126, 249, 255, ${0.6 + pulsoP * 0.4})`;
        ctx.lineWidth = Math.max(2, cell * 0.1);
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * (0.55 + pulsoP * 0.1), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.9)';
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * 0.3, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 215, 0, 0.9)';
        ctx.beginPath(); ctx.arc(cxp, cyp, cell * 0.12, 0, Math.PI * 2); ctx.fill();
    }

    if (rgbOn && rgb) {
        desenharMaca(ctx, area.x + rgb.x * cell, area.y + rgb.y * cell, cell, agoraDesenho, false, (agoraDesenho / 6) % 360);
    }

    /* Corpo contínuo: espinha dorsal lisa sob os segmentos — uma
       única linha grossa com junções arredondadas preenche os
       vãos nas curvas, sem redesenhar segmento por segmento. */
    if (s.length > 1) {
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
            /* Brilho dourado sutil nos 3 primeiros segmentos em combo. */
            if (nexusEfeitosLigados() && nexusCombo.n >= 3 && i < 3) {
                ctx.globalAlpha = 0.15 + 0.08 * Math.sin(agoraDesenho / 200 + i);
                ctx.fillStyle = '#ffd34d';
                ctx.beginPath(); ctx.arc(px + celulaDesenho / 2, py + celulaDesenho / 2, celulaDesenho * 0.45, 0, Math.PI * 2); ctx.fill();
                ctx.globalAlpha = 1;
            }
            if (i < 4) {
                desenharAuraNexus(px, py, celulaDesenho, i, agoraDesenho);
                desenharCampoEletricoNexus(px, py, celulaDesenho, i, agoraDesenho);
            }
            if (i === 0) desenharPulsoComidaNexus(px, py, celulaDesenho, agoraDesenho);
            ctx.restore();
            if (i === 0) {
                if (!maisClara && skin === 'DragaoLendario') {
                    desenharCabecaDragao(px, py, celulaDesenho);
                } else {
                    desenharCabecaNexus(px, py, celulaDesenho, seg[0]);
                }
            }
        });
        color = corOriginal;
    };
    desenharUmaCobra(s, prevS, false);
    if (s2) desenharUmaCobra(s2, prevS2, true);
    if (skin === 'DragaoLendario' && s.length > 2) desenharRastroDragao(area, cell, agoraDesenho);
    /* HUD diegético na cabeça: seta para a maçã mais próxima
       (só quando não está à frente), anel dourado perto do
       recorde e anel vermelho com inimigo perto (História). */
    if (run && !paused && s.length) {
        const centros = nexusCentrosCorpo(area, cell, tLerp);
        const cab = centros[0];
        if (cab) {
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

function desenharCabecaDragao(px, py, cell) {
    /* Cabeça de dragão de verdade: chifres dourados para trás (lado
       oposto à direção), olhos âmbar com pupila em fenda e focinho. */
    const tras = { UP: [0, 1], DOWN: [0, -1], LEFT: [1, 0], RIGHT: [-1, 0] }[dir] || [-1, 0];
    const lado = { UP: [1, 0], DOWN: [1, 0], LEFT: [0, 1], RIGHT: [0, 1] }[dir] || [0, 1];
    ctx.fillStyle = '#ffd75a';
    [-1, 1].forEach(sinal => {
        const bx = px + cell * 0.5 + lado[0] * sinal * cell * 0.22;
        const by = py + cell * 0.5 + lado[1] * sinal * cell * 0.22;
        ctx.beginPath();
        ctx.moveTo(bx - lado[0] * sinal * cell * 0.1, by - lado[1] * sinal * cell * 0.1);
        ctx.lineTo(bx + tras[0] * cell * 0.42, by + tras[1] * cell * 0.42);
        ctx.lineTo(bx + lado[0] * sinal * cell * 0.14, by + lado[1] * sinal * cell * 0.14);
        ctx.closePath();
        ctx.fill();
    });
    ctx.fillStyle = '#ffb020';
    const olho = Math.max(2, cell * 0.14);
    ctx.fillRect(px + cell * 0.25, py + cell * 0.25, olho, olho);
    ctx.fillRect(px + cell * 0.65, py + cell * 0.25, olho, olho);
    ctx.fillStyle = '#1a0505';
    ctx.fillRect(px + cell * 0.25 + olho * 0.35, py + cell * 0.25, Math.max(1, olho * 0.3), olho);
    ctx.fillRect(px + cell * 0.65 + olho * 0.35, py + cell * 0.25, Math.max(1, olho * 0.3), olho);
}
function desenharRastroDragao(area, cell, agora) {
    /* Rastro de brasas atrás do rabo: 3 brasas baratas, sem partículas
       por quadro — só círculos com alfa variando no tempo. */
    const rabo = s[s.length - 1];
    if (!rabo) return;
    for (let k = 0; k < 3; k++) {
        const fase = (agora / 500 + k * 0.7) % 1;
        const alfa = (1 - fase) * 0.55;
        ctx.fillStyle = `rgba(255, ${120 + k * 30}, 40, ${alfa})`;
        ctx.beginPath();
        ctx.arc(area.x + (rabo.x + 0.5) * cell - (k + 1) * cell * 0.35 * fase, area.y + (rabo.y + 0.5) * cell + Math.sin(agora / 300 + k) * cell * 0.12, cell * (0.1 + fase * 0.06), 0, Math.PI * 2);
        ctx.fill();
    }
}
function hud() {
    $('score').textContent = score;
    const badgeCombo = $('nexusComboBadge');
    if (badgeCombo) {
        if (nexusCombo.n >= 2 && run) { badgeCombo.textContent = 'COMBO ×' + nexusCombo.n; badgeCombo.classList.remove('hide'); }
        else badgeCombo.classList.add('hide');
    }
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
    if (mapMode === 'Caos' && gameTime < mensagemEventoAte) {
        $('toastEvento').textContent = mensagemEvento;
        $('toastEvento').classList.remove('hide');
    } else if (mitoseMensagem && gameTime < mitoseMensagemAte) {
        $('toastEvento').textContent = mitoseMensagem;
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
let nexusFpsGlobalFrames = 0;
let nexusFpsGlobalStartedAt = 0;
function nexusFpsGlobalLoop(now) {
    nexusFpsGlobalFrames++;
    if (!nexusFpsGlobalStartedAt) nexusFpsGlobalStartedAt = now;
    if (now - nexusFpsGlobalStartedAt >= 500) {
        const el = document.getElementById('fpsGlobalValor');
        if (el) el.textContent = Math.round(nexusFpsGlobalFrames * 1000 / (now - nexusFpsGlobalStartedAt));
        nexusFpsGlobalFrames = 0;
        nexusFpsGlobalStartedAt = now;
    }
    requestAnimationFrame(nexusFpsGlobalLoop);
}
if (!window.__nexusFpsGlobalIniciado && document.getElementById('fpsGlobal')) {
    window.__nexusFpsGlobalIniciado = true;
    requestAnimationFrame(nexusFpsGlobalLoop);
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

const TELAS = ['home', 'playerProfile', 'settingsPage', 'missionPage', 'achievementsPage', 'communityPage', 'areaGeralPage', 'contaPage', 'themesPage', 'difficultyPage', 'modesPage', 'notasAtualizacao', 'ranking', 'game', 'menuSkins', 'historiaNiveis', 'historiaCutscene', 'historiaEpilogo', 'revisaoResultado', 'slitherPage'];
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
function showScreen(id) {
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
    [['homeNick', apelido], ['profileNickPage', apelido], ['profileLevel', playerLevel()], ['profileLevelPage', playerLevel()], ['profileXP', totalXP], ['profileXPPage', `${totalXP} XP`], ['profileCoins', coins], ['profileCoinsPage', coins], ['profileSkin', skinNome], ['profileSkinPage', skinNome], ['profileTheme', temaNome], ['profileThemePage', temaNome], ['settingThemeLabel', temaNome], ['settingDifficultyLabel', diff], ['settingModeLabel', MAPMODE_LABEL[mapMode]], ['settingsThemeValue', temaNome], ['settingsDifficultyValue', diff], ['settingsModeValue', MAPMODE_LABEL[mapMode]], ['settingsEfeitosValue', nexusEfeitosAtivos ? 'Ligados' : 'Desligados'], ['homeConfigSummary', `${temaNome} · ${diff} · ${MAPMODE_LABEL[mapMode]}`]].forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
    atualizarResumoMissoes();
    atualizarResumoConquistas();
}

function startRound() {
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
function showGameOverOverlay() {
    document.querySelector('#overlay h2').textContent = '💀 GAME OVER';
    ensureOverlayInfo().textContent = devAtivo()
        ? `${name}: ${score} pts · ${formatarTempo(gameTime)} · 🛠 dev: não conta no ranking`
        : `${name}: ${score} pts · ${formatarTempo(gameTime)} · +${coinsThisRun} 🪙`;
    $('cont').textContent = '🔁 JOGAR DE NOVO';
    $('reset').classList.add('hide');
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
    $('overlay').classList.remove('hide');
}
function resetOverlayParaPausa() {
    $('overlay').classList.remove('anim-vitoria', 'anim-falha');
    const h2Pausa = document.querySelector('#overlay h2');
    h2Pausa.textContent = 'PAUSADO';
    h2Pausa.classList.remove('nexus-recorde');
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
    nexusCombo.n = 0;
    /* Recorde da partida: calculado antes de atualizar o melhor. */
    nexusNovoRecorde = !devAtivo() && !historiaAtiva && score > 0 && score > (missionState.best || 0);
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
    /* cancela uma contagem regressiva pendente: sem isso, sair no meio
       da contagem faria a partida começar sozinha depois. */
    if (nexusContagemIntervalo) { clearInterval(nexusContagemIntervalo); nexusContagemIntervalo = null; }
    /* NEXUS ARENA SNAKE: a partida Arena Snake não conta para a sequência de
       conquistas (nem começa, nem abandona) — só o clássico mexe nisso. */
    if (run && !slitherAtivo && !presaAtivo) abandonarSequencia();
    if (slitherAtivo) slitherEncerrar();
    if (presaAtivo) presaEncerrar();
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
    /* JORNADA I — O CAMINHO DE VOLTA (fases 1–20): a cobrinha acorda
       sozinha, o ninho sumiu na tempestade cósmica e ela segue o brilho
       até voltar para casa. Curva: 1–5 fácil, 6–12 moderado,
       13–20 desafiador mas justo. Insano só a partir da 11, e só em
       objetivos de pontos (onde Insano vale 2 pts por maçã). Mapa
       dimensionado pelo objetivo: maçãs 8–10 → ~30, 12–14 → ~35,
       16–20 → ~40; sobreviver → 45–55; pontos → 55–60; SemParede
       continua grande (55–60) porque atravessar a borda é o desafio. */
    { id: 1, nome: 'O Despertar', tema: 'Grama', dificuldade: 'Normal', modo: 'Classico', mapa: 30, velocidade: 0.85, objetivo: { tipo: 'macas', valor: 8 },
        historia: 'A cobrinha acorda sozinha num campo verde e silencioso. O ninho sumiu na tempestade cósmica da noite passada — só resta um brilho fraco no horizonte, chamando por ela.' },
    { id: 2, nome: 'Sinais na Floresta', tema: 'Floresta', dificuldade: 'Normal', modo: 'Classico', mapa: 45, velocidade: 0.9, objetivo: { tipo: 'tempo', valor: 20 },
        historia: 'Entre as árvores altas, rastros frescos cruzam o chão. Algo passou por ali há pouco, na mesma direção do brilho — e deixou pegadas que parecem... familiares.' },
    { id: 3, nome: 'Dunas Sem Fim', tema: 'Deserto', dificuldade: 'Normal', modo: 'SemParede', mapa: 55, velocidade: 0.9, objetivo: { tipo: 'macas', valor: 10 },
        historia: 'O calor do deserto engole os passos e a areia não guarda rastros. Aqui não há paredes para se apoiar: só a cobrinha, o sol e a vontade de continuar.' },
    { id: 4, nome: 'Ecos do Mar', tema: 'Oceano', dificuldade: 'Normal', modo: 'Classico', mapa: 32, velocidade: 0.95, objetivo: { tipo: 'macasEmTempo', macas: 6, tempo: 25 },
        historia: 'A costa surge de repente. Nas ondas ecoa uma canção que a cobrinha jura já ter ouvido em casa, quando era filhote. A maré está subindo — é melhor se apressar.' },
    { id: 5, nome: 'Frio Cortante', tema: 'Gelo', dificuldade: 'Normal', modo: 'Classico', mapa: 34, velocidade: 1.0, objetivo: { tipo: 'macas', valor: 12 },
        historia: 'Um campo gelado se estende até onde a vista alcança, mas o brilho no horizonte pulsa mais forte aqui. Está cada vez mais perto — e o frio já não assusta tanto.' },
    { id: 6, nome: 'Sob o Pôr do Sol', tema: 'PorDoSol', dificuldade: 'Normal', modo: 'Classico', mapa: 36, velocidade: 1.0, objetivo: { tipo: 'macas', valor: 14 },
        historia: 'O céu incendeia em laranja e rosa. Por um instante a cobrinha para só para admirar — e sente uma saudade tão grande de casa que até dói. Mas saudade também é combustível.' },
    { id: 7, nome: 'Trilhas de Menta', tema: 'Menta', dificuldade: 'Normal', modo: 'Infinito', mapa: 50, velocidade: 1.0, objetivo: { tipo: 'tempo', valor: 30 },
        historia: 'Um vale de folhas verde-claras, quieto demais. O silêncio pesa, o caminho não acaba — mas quem atravessou um deserto e um mar gelado não desiste de um vale.' },
    { id: 8, nome: 'Vinhas Antigas', tema: 'Vinho', dificuldade: 'Normal', modo: 'Classico', mapa: 34, velocidade: 1.05, objetivo: { tipo: 'macasEmTempo', macas: 8, tempo: 30 },
        historia: 'Ruínas cobertas de vinhas escuras escondem passagens antigas. Alguém morou aqui há muito tempo — talvez outros viajantes como ela. Se eles conseguiram, ela também consegue.' },
    { id: 9, nome: 'Veios de Cobre', tema: 'Cobre', dificuldade: 'Normal', modo: 'Espelho', mapa: 36, velocidade: 1.0, inimigos: 1, objetivo: { tipo: 'macas', valor: 14 },
        historia: 'O chão brilha com veios metálicos avermelhados — e, pela primeira vez, a cobrinha não está sozinha. Uma sombra rasteja na direção contrária, e tudo aqui parece ao contrário.' },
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
    }
    let dragaoNovo = false;
    if (nivel.id >= HISTORIA_NIVEIS.length && !ownedSkins.has('DragaoLendario')) {
        ownedSkins.add('DragaoLendario');
        localStorage.snakeOwnedSkins = JSON.stringify([...ownedSkins]);
        dragaoNovo = true;
    }
    vibrar([40, 30, 40, 30, 80]);
    mostrarResultadoHistoria(true, nivel, recompensaMoedas, dragaoNovo);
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
function mostrarResultadoHistoria(sucesso, nivel, recompensaMoedas, dragaoNovo) {
    const overlayEl = $('overlay');
    overlayEl.classList.remove('anim-vitoria', 'anim-falha');
    void overlayEl.offsetWidth; /* reinicia a animação a cada resultado */
    overlayEl.classList.add(sucesso ? 'anim-vitoria' : 'anim-falha');
    document.querySelector('#overlay h2').textContent = sucesso ? '⭐ FASE CONCLUÍDA!' : '💀 FASE NÃO CONCLUÍDA';
    const info = ensureOverlayInfo();
    info.textContent = sucesso
        ? `"${nivel.nome}" concluída! +${recompensaMoedas} 🪙`
        : `Você não completou "${nivel.nome}" a tempo. Tente de novo!`;
    if (sucesso && nivel.id === 20) info.textContent += ' · Primeira jornada completa! Mas o ninho voltou apagado — a luz dele precisa de você. A jornada continua…';
    if (sucesso && dragaoNovo) info.textContent += ' · 🐉 SKIN DRAGÃO DESBLOQUEADA!';
    if (devAtivo()) info.textContent += ' · 🛠 dev: nada foi salvo';
    const ultimaFase = nivel.id >= HISTORIA_NIVEIS.length;
    $('cont').textContent = sucesso ? (ultimaFase ? '🏁 FIM DA HISTÓRIA' : '➡ PRÓXIMA FASE') : '🔁 TENTAR DE NOVO';
    $('reset').classList.add('hide');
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
        raio: 0.6, cor, corEscura, ladoCerco: indice % 2 === 0 ? 1 : -1,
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
    presaMoverJogador(dt, agora);
    if (!run) return;
    presaMoverInimigos(dt, agora);
    presaComerEnergia(agora);
    presaPontuarSobrevivencia(dt);
    presaVerificarColisoes(agora);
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
            criarExplosaoNexus();
            ativarPulsoComidaNexus();
            presaSpawnEnergia();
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
    run = false;
    presaFim = { vitoria, motivo };
    const oficial = !devAtivo();
    if (oficial) {
        if (vitoria) coinsThisRun += 10;
        coins += coinsThisRun;
        totalXP += score;
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        rank.push({ name, score, time: Math.floor(gameTime), modo: 'Presa', diff });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), 'Presa');
        salvarProgresso();
    }
    vibrar(vitoria ? [40, 30, 40, 30, 80] : [120, 60, 140]);
    presaMostrarResultado(vitoria, motivo);
}
function presaMostrarResultado(vitoria, motivo) {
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
        badge.textContent = boost ? `⚡ IMPULSO! · 🔋 ${presaBits} bits` : `🍎 PRESA · 🔋 ${presaBits} bits`;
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
    for (let y = 0; y < mapSize; y++) {
        for (let x = 0; x < mapSize; x++) {
            ctx.fillStyle = (x + y) % 2 ? col(t[2]) : col(t[1]);
            ctx.fillRect(area.x + x * cell, area.y + y * cell, Math.ceil(cell) + 1, Math.ceil(cell) + 1);
        }
    }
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
        ctx.fillStyle = '#fff';
        const olho = Math.max(1.5, cell * 0.12);
        const ex = Math.cos(e.angulo), ey = Math.sin(e.angulo);
        const pxn = -ey, pyn = ex;
        ctx.beginPath(); ctx.arc(hx + ex * cell * 0.22 + pxn * cell * 0.24, hy + ey * cell * 0.22 + pyn * cell * 0.24, olho, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + ex * cell * 0.22 - pxn * cell * 0.24, hy + ey * cell * 0.22 - pyn * cell * 0.24, olho, 0, Math.PI * 2); ctx.fill();
    }
    const j = presaJogador;
    if (j) {
        /* Anel pulsante ao redor da maçã — ela é pequena no celular e precisa ser achada num relance. */
        const jx = area.x + j.x * cell, jy = area.y + j.y * cell;
        const halo = 0.5 + Math.sin(agoraDesenho / 350) * 0.5;
        ctx.strokeStyle = `rgba(255, 90, 90, ${0.35 + halo * 0.3})`;
        ctx.lineWidth = Math.max(1.5, cell * 0.06);
        ctx.beginPath(); ctx.arc(jx, jy, cell * (0.95 + halo * 0.12), 0, Math.PI * 2); ctx.stroke();
        desenharMaca(ctx, area.x + (j.x - 0.75) * cell, area.y + (j.y - 0.75) * cell, cell * 1.5, agoraDesenho);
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
    }
    desenharEfeitosNexus(area, cell, agoraDesenho);
}
/* Mirar com teclado/D-pad: ângulo absoluto (a maçã vira rápido para ele). */
function presaMirarTeclado(angulo) {
    if (!presaAtivo || !presaJogador) return;
    presaJogador.anguloAlvo = angulo;
}
/* Arrastar o dedo/mouse na arena mira a maçã para o ponto (como na Arena Snake). */
(function presaLigarControles() {
    const paraAngulo = e => {
        if (!presaAtivo || !run || paused || !presaJogador) return;
        const r = cv.getBoundingClientRect();
        const area = getMapArea();
        const px = area.x + presaJogador.x * area.cell;
        const py = area.y + presaJogador.y * area.cell;
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        if (Math.hypot(mx - px, my - py) < 12) return;
        presaJogador.anguloAlvo = Math.atan2(my - py, mx - px);
    };
    cv.addEventListener('pointermove', paraAngulo);
    cv.addEventListener('pointerdown', paraAngulo);
})();
/* Leitura e ações de estado para testes automatizados (somente testes). */
window.__presa = {
    get estado() {
        return {
            ativo: presaAtivo, rodando: run, pausado: paused, modo: mapMode,
            jogador: presaJogador ? { x: presaJogador.x, y: presaJogador.y, angulo: presaJogador.angulo, anguloAlvo: presaJogador.anguloAlvo } : null,
            inimigos: presaInimigos.map(e => ({ x: e.pontos[0].x, y: e.pontos[0].y, angulo: e.angulo })),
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
            return `
            <button class="${classes.join(' ')}" ${desbloqueado ? `data-fase="${nivel.id}"` : 'disabled'}>
                <span class="faseNumero">${icone} Fase ${nivel.id} <span class="faseDif ${dif}">${nivel.dificuldade}</span></span>
                <span class="faseNome">${desbloqueado ? nivel.nome : '???'}</span>
                <span class="faseObjetivo">${desbloqueado ? descreverObjetivoHistoria(nivel.objetivo).replace('🎯 ', '') : 'Complete a fase anterior'}</span>
            </button>`;
        }).join('');
        return `<h3 class="historiaCapitulo">${cap.titulo}</h3><p class="historiaCapituloSub">${cap.sub}</p><div class="historiaNiveisGrid">${cards}</div>`;
    }).join('');
    $('historiaNiveisLista').querySelectorAll('[data-fase]').forEach(btn => {
        btn.onclick = () => abrirCutsceneHistoria(parseInt(btn.dataset.fase, 10));
    });
    const total = HISTORIA_NIVEIS.length;
    const feitos = historiaProgresso.completos.length;
    $('historiaProgressoTexto').textContent = `${feitos} / ${total} fases concluídas${historiaZerada() ? ' · 🐉 Dragão despertado!' : ''}`;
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
            progresso: { ...historiaProgresso, completos: [...historiaProgresso.completos] },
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
        if (historiaObjetivo.tipo === 'macasEmTempo') historiaMacasComidas = historiaObjetivo.macas;
        if (historiaObjetivo.tipo === 'tempo') { venceuNivelHistoria(); return true; }
        verificarObjetivoHistoria();
        return true;
    }
};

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
    const chipCapitulo = $('historiaCutsceneCapitulo');
    if (chipCapitulo) chipCapitulo.textContent = id <= 20 ? 'JORNADA I · O CAMINHO DE VOLTA' : 'JORNADA II · A LUZ QUE FALTAVA';
    const chipTema = $('historiaCutsceneTema');
    if (chipTema) chipTema.textContent = THEME_LABEL[nivel.tema] || nivel.tema;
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

function mostrarEpilogoHistoria() {
    concederDragaoHistoria();
    const dragao = ownedSkins.has('DragaoLendario');
    const elDragao = $('historiaEpilogoDragao');
    if (elDragao) elDragao.classList.toggle('hide', !dragao);
    const elTexto = $('historiaEpilogoTexto');
    if (elTexto) elTexto.textContent = dragao
        ? 'Trinta terras. Dez brasas. Um ninho reacendido entre as estrelas — e, no centro dele, um Dragão que sempre esteve dentro da cobrinha. A tempestade cósmica levou o ninho, mas devolveu uma lenda: você.'
        : 'Trinta terras atravessadas e o ninho brilhando de novo entre as estrelas. A tempestade cósmica ficou para trás — obrigado por jogar até aqui!';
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
    const btnUsarDragao = document.getElementById('historiaEpilogoDragaoUsar');
    if (btnUsarDragao) btnUsarDragao.onclick = () => {
        if (!ownedSkins.has('DragaoLendario')) return;
        skin = 'DragaoLendario'; localStorage.snakeSkin = skin; apply(); renderSkins(); salvarProgresso();
        showScreen('menuSkins');
    };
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
    Presa: 'Você é a maçã: fuja de 3 cobras caçadoras, pegue energia para ganhar impulso e sobreviva 60 segundos.'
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
    el.innerHTML = MAPMODES.map((m, i) => `<button class="nexus-mode-card ${m === draftMode ? 'selected' : ''}" data-modo="${m}" aria-pressed="${m === draftMode}"><span class="nexus-mode-index">0${i + 1}</span><span class="nexus-mode-mini" data-mode-preview="${m}" aria-hidden="true"><i></i><i></i><i></i><b></b></span><b>${MAPMODE_LABEL[m]}</b><p>${MODE_DESCRIPTIONS[m]}</p><small>${m === 'SemParede' ? 'BORDA CONECTADA' : m === 'Tempo' ? `${LIMITE_TEMPO_MODO} SEGUNDOS` : m === 'Gigante' ? 'COBRA 2×' : m === 'Mitose' ? 'DUAS COBRAS · RANKING PRÓPRIO' : m === 'Slither' ? 'OFFLINE · 8 BOTS' : m === 'Presa' ? 'FUJA · SOBREVIVA 60 S' : 'REGRAS DO MODO'}</small></button>`).join('');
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
        else if (info.exclusivaHistoria) acaoHtml = `<span class="infoBloqueio">🐉 Zere a História (30 fases)</span>`;
        else {
            const podeComprar = coins >= info.custo;
            acaoHtml = `<span class="infoBloqueio">Nível ${info.nivel} ou</span><button class="botaoComprar" data-comprar="${nomeSkin}" ${podeComprar ? '' : 'disabled'}>🪙 ${info.custo}</button>`;
        }
        const selo = info.lendaria ? `<span class="tagLendaria">LENDÁRIA · HISTÓRIA</span>` : '';
        return `<div class="linhaSkin ${ativa ? 'ativa' : ''} ${info.lendaria ? 'lendaria' : ''}"><div class="previaSkin previa-${nomeSkin}"><canvas class="previaCanvas" data-skin="${nomeSkin}" width="84" height="84"></canvas>${ehMobile ? `<button class="btnOlhoPrev" data-olho="${nomeSkin}" aria-label="Ver prévia de ${info.nome}">👁</button>` : ''}</div><div class="infoSkin"><b>${info.nome}</b>${selo}</div><div class="acaoSkin">${acaoHtml}</div></div>`;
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

function slitherFimDeJogo(causa) {
    if (!run) return;
    run = false;
    const dicaEl = $('toastDica');
    if (dicaEl) dicaEl.classList.add('hide');
    vibrar([120, 60, 140]);
    /* Partida oficial (sem dev): moedas e XP como no clássico, ranking
       próprio do moda Arena Snake. NÃO chama registrarEstatisticaPartida:
       a Arena Snake não conta para conquistas nem missões. */
    const oficial = !devAtivo();
    if (oficial) {
        coins += coinsThisRun;
        totalXP += score;
        localStorage.snakeCoins = coins;
        localStorage.snakeXP = totalXP;
        rank.push({ name, score, time: Math.floor(gameTime), modo: 'Slither', diff });
        rank.sort((a, b) => (b.score !== a.score) ? b.score - a.score : b.time - a.time);
        rank = rank.slice(0, 50);
        localStorage.snakeRank = JSON.stringify(rank);
        salvarRanking(name, score, Math.floor(gameTime), 'Slither');
        salvarProgresso();
    }
    showGameOverOverlay();
    const info = document.getElementById('overlayInfo');
    const jog = slitherJogador;
    if (info && jog) {
        info.textContent += ` · 🐍 Arena Snake offline · ${jog.pelotas} pelotas · ${jog.abates} abate(s)` + (jog.bonusSobrevivencia ? ` · +${jog.bonusSobrevivencia} sobrevivência` : '');
    }
    const rk = $('slitherRanking'); if (rk) rk.classList.add('hide');
    const tb = $('slitherTurbo'); if (tb) tb.classList.add('hide');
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
            if (slitherFlutuantes.length < 6) slitherFlutuantes.push({ x: p.x, y: p.y, txt: '+' + p.valor, ate: performance.now() + 850 });
        }
        /* v2 — faíscas ao comer pelota de valor ou dourada (efeito leve). */
        if (p.valor >= 3 && slitherFaiscas.length < 60) {
            for (let k = 0; k < 5; k++) {
                slitherFaiscas.push({ x: p.x, y: p.y, cor: p.cor, ate: performance.now() + 300 + Math.random() * 150, dx: (Math.random() - 0.5) * 90, dy: (Math.random() - 0.5) * 90 });
            }
        }
        /* v3 — flash ao comer pelota de valor: anel que se expande e some. */
        if (p.valor >= 3 && slitherFlashes.length < 12) {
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
    for (const c of slitherCobras) {
        if (!c.viva) continue;
        if (c.controlador === 'bot') slitherDecidirBot(c, agora);
        slitherMoverCobra(c, dt);
        slitherTurboDreno(c, dt);
        slitherComerPelotas(c);
    }
    slitherVerificarColisoes();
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
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,.45)';
    ctx.lineWidth = c.raio * 2 + 3;
    ctx.stroke(path);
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
       do corpo (1 stroke por cobra, só nas skins de listras). */
    if (c.padrao === 'listras' && c.cor2) {
        ctx.setLineDash([16, 16]);
        ctx.strokeStyle = c.cor2;
        ctx.lineWidth = c.raio * 2;
        ctx.stroke(path);
        ctx.setLineDash([]);
    }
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
    ctx.globalAlpha = c.padrao === 'neon' ? 0.5 : 0.28;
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
function slitherMiniSkin(skin) {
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
        mapMode = 'Slither';
        localStorage.snakeMapMode = 'Slither';
        if ($('settingModeLabel')) $('settingModeLabel').textContent = 'Arena Snake';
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
