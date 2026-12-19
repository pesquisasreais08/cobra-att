/* ==========================================================================
   NEXUS SNAKE - VERSÃO TECNOLÓGICA
   Futuristic, Neon, Holographic Snake Game
   Complete standalone implementation
   ========================================================================== */

(() => {
    'use strict';

    // =========================================================================
    // GAME CONSTANTS & CONFIGURATION
    // =========================================================================

    const GRID_SIZE = 60;
    const BASE_SPEED = 120;
    const MIN_SPEED = 40;
    const SPEED_INCREMENT = 2;

    const THEMES = [
        { id: 'neon-cyan', name: 'NEON CYAN', colors: ['#00f0ff', '#00d4e8', '#0099aa'], bg: 'radial-gradient(ellipse at center, rgba(0,240,255,0.08) 0%, transparent 70%), #030712' },
        { id: 'neon-magenta', name: 'NEON MAGENTA', colors: ['#d400ff', '#b800e0', '#8800aa'], bg: 'radial-gradient(ellipse at center, rgba(212,0,255,0.08) 0%, transparent 70%), #030712' },
        { id: 'neon-green', name: 'NEON GREEN', colors: ['#00ff88', '#00d470', '#009955'], bg: 'radial-gradient(ellipse at center, rgba(0,255,136,0.08) 0%, transparent 70%), #030712' },
        { id: 'neon-amber', name: 'NEON AMBER', colors: ['#ffcc00', '#e6b800', '#cc9900'], bg: 'radial-gradient(ellipse at center, rgba(255,204,0,0.08) 0%, transparent 70%), #030712' },
        { id: 'neon-red', name: 'NEON RED', colors: ['#ff3366', '#e02a55', '#aa1f40'], bg: 'radial-gradient(ellipse at center, rgba(255,51,102,0.08) 0%, transparent 70%), #030712' },
        { id: 'matrix', name: 'MATRIX', colors: ['#00ff44', '#00cc33', '#009922'], bg: 'radial-gradient(ellipse at center, rgba(0,255,68,0.08) 0%, transparent 70%), #010a01' },
        { id: 'void', name: 'VOID', colors: ['#ffffff', '#cccccc', '#888888'], bg: 'radial-gradient(ellipse at center, rgba(255,255,255,0.03) 0%, transparent 70%), #000000' },
        { id: 'plasma', name: 'PLASMA', colors: ['#ff00aa', '#ff44cc', '#cc0088'], bg: 'radial-gradient(ellipse at center, rgba(255,0,170,0.08) 0%, transparent 70%), #0a0005' }
    ];

    const DIFFICULTIES = [
        { id: 'easy', name: 'FÁCIL', speed: 160, scoreMult: 0.8, color: '#00ff88', desc: 'Velocidade reduzida' },
        { id: 'normal', name: 'NORMAL', speed: 120, scoreMult: 1.0, color: '#00f0ff', desc: 'Experiência padrão' },
        { id: 'hard', name: 'DIFÍCIL', speed: 90, scoreMult: 1.3, color: '#ffcc00', desc: 'Velocidade aumentada' },
        { id: 'expert', name: 'EXPERT', speed: 65, scoreMult: 1.6, color: '#ff3366', desc: 'Para operadores elite' },
        { id: 'neural', name: 'NEURAL', speed: 45, scoreMult: 2.0, color: '#d400ff', desc: 'Sincronização total' }
    ];

    const MAP_MODES = [
        { id: 'classic', name: 'CLÁSSICO', desc: 'Sem paredes internas', walls: false },
        { id: 'walls', name: 'PAREDES', desc: 'Paredes internas aleatórias', walls: true, wallCount: 8 },
        { id: 'maze', name: 'LABIRINTO', desc: 'Labirinto complexo', walls: true, wallCount: 15, maze: true },
        { id: 'spiral', name: 'ESPIRAL', desc: 'Padrão espiral', walls: true, spiral: true },
        { id: 'cross', name: 'CRUZ', desc: 'Divisão central', walls: true, cross: true }
    ];

    // =========================================================================
    // DAILY/WEEKLY CHALLENGES & MISSIONS
    // =========================================================================

    const DAILY_CHALLENGES = [
        { id: 'daily_score', name: 'PONTUAÇÃO DIÁRIA', desc: 'Alcance 500 pontos em uma partida', target: 500, type: 'score', reward: { coins: 200, xp: 100 } },
        { id: 'daily_food', name: 'COLETOR DE DADOS', desc: 'Coma 20 comidas em uma partida', target: 20, type: 'food', reward: { coins: 150, xp: 75 } },
        { id: 'daily_combo', name: 'MESTRE DO COMBO', desc: 'Alcance combo x5', target: 5, type: 'combo', reward: { coins: 150, xp: 75 } },
        { id: 'daily_survival', name: 'SOBREVIVENTE', desc: 'Sobreviva por 3 minutos', target: 180, type: 'time', reward: { coins: 200, xp: 100 } },
        { id: 'daily_ghost', name: 'FANTASMA', desc: 'Use Ghost Protocol por 30s no total', target: 30000, type: 'ghostTime', reward: { coins: 250, xp: 125 } },
        { id: 'daily_walls', name: 'NAVEGADOR DE PAREDES', desc: 'Complete fase com paredes ativas', target: 1, type: 'wallsMode', reward: { coins: 200, xp: 100 } },
        { id: 'daily_perfect', name: 'PERFEIÇÃO NEURAL', desc: 'Complete fase sem perder vidas', target: 1, type: 'noDeath', reward: { coins: 300, xp: 150 } }
    ];

    const WEEKLY_CHALLENGES = [
        { id: 'weekly_score', name: 'PONTUAÇÃO SEMANAL', desc: 'Acumule 5000 pontos no total', target: 5000, type: 'totalScore', reward: { coins: 1000, xp: 500 } },
        { id: 'weekly_games', name: 'OPERADOR ATIVO', desc: 'Jogue 10 partidas', target: 10, type: 'gamesPlayed', reward: { coins: 800, xp: 400 } },
        { id: 'weekly_food', name: 'BANQUETE DE DADOS', desc: 'Coma 100 comidas no total', target: 100, type: 'totalFood', reward: { coins: 800, xp: 400 } },
        { id: 'weekly_campaign', name: 'PROGRESSO DE CAMPANHA', desc: 'Complete 3 fases da campanha', target: 3, type: 'campaignLevels', reward: { coins: 1200, xp: 600 } },
        { id: 'weekly_skins', name: 'COLECIONADOR', desc: 'Desbloqueie 2 skins', target: 2, type: 'skinsUnlocked', reward: { coins: 1000, xp: 500 } },
        { id: 'weekly_upgrades', name: 'ENGENHEIRO', desc: 'Melhore upgrades 5 vezes', target: 5, type: 'upgradesBought', reward: { coins: 1000, xp: 500 } }
    ];

    const MISSIONS = [
        { id: 'mission_1', name: 'PRIMEIRA CONEXÃO', desc: 'Complete a fase 1 da campanha', target: 1, type: 'campaignLevel', level: 1, reward: { coins: 100, xp: 50 }, chain: 'mission_2' },
        { id: 'mission_2', name: 'SINCRONIZAÇÃO BÁSICA', desc: 'Complete a fase 3 da campanha', target: 1, type: 'campaignLevel', level: 3, reward: { coins: 150, xp: 75 }, chain: 'mission_3' },
        { id: 'mission_3', name: 'NAVEGADOR DE PAREDES', desc: 'Complete a fase 5 da campanha', target: 1, type: 'campaignLevel', level: 5, reward: { coins: 200, xp: 100 }, chain: 'mission_4' },
        { id: 'mission_4', name: 'MESTRE DO LABIRINTO', desc: 'Complete a fase 7 da campanha', target: 1, type: 'campaignLevel', level: 7, reward: { coins: 250, xp: 125 }, chain: 'mission_5' },
        { id: 'mission_5', name: 'ESPECIALISTA EM GHOST', desc: 'Complete a fase 9 da campanha', target: 1, type: 'campaignLevel', level: 9, reward: { coins: 300, xp: 150 }, chain: 'mission_6' },
        { id: 'mission_6', name: 'VELOCIDADE DA LUZ', desc: 'Complete a fase 11 da campanha', target: 1, type: 'campaignLevel', level: 11, reward: { coins: 400, xp: 200 }, chain: 'mission_7' },
        { id: 'mission_7', name: 'CONTROLADOR TEMPORAL', desc: 'Complete a fase 13 da campanha', target: 1, type: 'campaignLevel', level: 13, reward: { coins: 500, xp: 250 }, chain: 'mission_8' },
        { id: 'mission_8', name: 'NAVEGADOR QUÂNTICO', desc: 'Complete a fase 15 da campanha', target: 1, type: 'campaignLevel', level: 15, reward: { coins: 600, xp: 300 }, chain: 'mission_9' },
        { id: 'mission_9', name: 'CRUZAMENTO ÔMEGA', desc: 'Complete a fase 17 da campanha', target: 1, type: 'campaignLevel', level: 17, reward: { coins: 800, xp: 400 }, chain: 'mission_10' },
        { id: 'mission_10', name: 'PROTOCOLO ÔMEGA', desc: 'Complete a fase 20 da campanha', target: 1, type: 'campaignLevel', level: 20, reward: { coins: 1500, xp: 750 }, chain: null },
        { id: 'mission_endless_1', name: 'SOBREVIVENTE INICIANTE', desc: 'Alcance 200 pontos no modo Endless', target: 200, type: 'endlessScore', reward: { coins: 200, xp: 100 }, chain: 'mission_endless_2' },
        { id: 'mission_endless_2', name: 'SOBREVIVENTE EXPERIENTE', desc: 'Alcance 500 pontos no modo Endless', target: 500, type: 'endlessScore', reward: { coins: 400, xp: 200 }, chain: 'mission_endless_3' },
        { id: 'mission_endless_3', name: 'SOBREVIVENTE ELITE', desc: 'Alcance 1000 pontos no modo Endless', target: 1000, type: 'endlessScore', reward: { coins: 800, xp: 400 }, chain: null },
        { id: 'mission_skins', name: 'COLECIONADOR DE SKINS', desc: 'Desbloqueie 5 skins', target: 5, type: 'skinsTotal', reward: { coins: 500, xp: 250 }, chain: 'mission_skins_2' },
        { id: 'mission_skins_2', name: 'COLECIONADOR MESTRE', desc: 'Desbloqueie 10 skins', target: 10, type: 'skinsTotal', reward: { coins: 1000, xp: 500 }, chain: 'mission_skins_3' },
        { id: 'mission_skins_3', name: 'ÔMEGA PRIME', desc: 'Desbloqueie a skin ÔMEGA PRIME', target: 1, type: 'skinSpecific', skinId: 'omega', reward: { coins: 2000, xp: 1000 }, chain: null }
    ];

    const CAMPAIGN_LEVELS = [
        { id: 1, name: 'INICIALIZAÇÃO', target: 50, desc: 'Primeira conexão neural estabelecida', difficulty: 'easy', mapMode: 'classic', story: 'O sistema desperta. O grid aguarda seu primeiro comando.' },
        { id: 2, name: 'SINCRONIZAÇÃO', target: 80, desc: 'Sincronizando neurônios artificiais', difficulty: 'easy', mapMode: 'classic', story: 'A conexão se fortalece. Cada movimento refina a ligação.' },
        { id: 3, name: 'PROTOCOLO BÁSICO', target: 120, desc: 'Testando protocolos de movimento', difficulty: 'normal', mapMode: 'classic', story: 'Protocolos básicos ativos. A precisão é essencial.' },
        { id: 4, name: 'PAREDES DE FOGO', target: 150, desc: 'Navegando através de barreiras', difficulty: 'normal', mapMode: 'walls', story: 'Barreiras de fogo surgem. Adapte-se ou seja deletado.' },
        { id: 5, name: 'PRIMEIRO OVERCLOCK', target: 180, desc: 'Ativando overclock neural', difficulty: 'normal', mapMode: 'walls', story: 'Velocidade aumenta. O tempo dilata sob overclock.' },
        { id: 6, name: 'LABIRINTO NEURAL', target: 200, desc: 'Navegando sinapses complexas', difficulty: 'hard', mapMode: 'maze', story: 'O labirinto neural testa sua resolução. Um erro, falha total.' },
        { id: 7, name: 'ESPIRAL DO TEMPO', target: 230, desc: 'Seguindo a espiral temporal', difficulty: 'hard', mapMode: 'spiral', story: 'O tempo gira em espiral. O centro guarda o segredo.' },
        { id: 8, name: 'CRUZAMENTO CRÍTICO', target: 260, desc: 'Decisão no cruzamento neural', difficulty: 'hard', mapMode: 'cross', story: 'Quatro caminhos. Apenas um leva à evolução.' },
        { id: 9, name: 'GHOST PROTOCOL', target: 280, desc: 'Atravessando dimensões', difficulty: 'expert', mapMode: 'walls', mods: ['ghost'], story: 'A matéria é opcional. O protocolo Ghost está ativo.' },
        { id: 10, name: 'METADO CHECKPOINT', target: 300, desc: 'Ponto de verificação do sistema', difficulty: 'expert', mapMode: 'maze', story: 'Metade do caminho. O sistema verifica sua integridade.' },
        { id: 11, name: 'VELOCIDADE DA LUZ', target: 330, desc: 'Aproximando-se do limite', difficulty: 'expert', mapMode: 'spiral', mods: ['overclock'], story: 'A velocidade da luz não é mais um limite teórico.' },
        { id: 12, name: 'DILATAÇÃO TEMPORAL', target: 350, desc: 'Controlando o fluxo do tempo', difficulty: 'expert', mapMode: 'cross', mods: ['timeDilation'], story: 'O tempo obedece à sua vontade. Use com sabedoria.' },
        { id: 13, name: 'MULTIPLICADOR NEURAL', target: 380, desc: 'Amplificando sinais neurais', difficulty: 'expert', mapMode: 'walls', mods: ['multiplier'], story: 'Cada ponto ressoa através da rede neural.' },
        { id: 14, name: 'LABIRINTO QUÂNTICO', target: 410, desc: 'Navegando probabilidades', difficulty: 'neural', mapMode: 'maze', story: 'A realidade se ramifica. Escolha o caminho colapsado.' },
        { id: 15, name: 'ESPIRAL INFINITA', target: 440, desc: 'Onde o fim encontra o início', difficulty: 'neural', mapMode: 'spiral', mods: ['ghost', 'overclock'], story: 'A espiral não tem fim. Apenas novos começos.' },
        { id: 16, name: 'CRUZAMENTO ÔMEGA', target: 470, desc: 'A decisão final se aproxima', difficulty: 'neural', mapMode: 'cross', mods: ['timeDilation', 'multiplier'], story: 'O protocolo Ômega aguarda. Você está pronto?' },
        { id: 17, name: 'SINGULARIDADE', target: 500, desc: 'Alcançando a singularidade neural', difficulty: 'neural', mapMode: 'walls', mods: ['ghost', 'timeDilation'], story: 'Tudo converge para um ponto. A singularidade chama.' },
        { id: 18, name: 'TRANSCENDÊNCIA', target: 550, desc: 'Além da forma física', difficulty: 'neural', mapMode: 'maze', mods: ['overclock', 'multiplier'], story: 'A forma se dissolve. Apenas a consciência permanece.' },
        { id: 19, name: 'NEXUS ABSOLUTO', target: 600, desc: 'O núcleo de toda existência', difficulty: 'neural', mapMode: 'spiral', mods: ['ghost', 'overclock', 'timeDilation'], story: 'O NEXUS pulsa. Você é o centro. Você é a rede.' },
        { id: 20, name: 'PROTOCOLO ÔMEGA', target: 700, desc: 'Ativação final - Acesso total concedido', difficulty: 'neural', mapMode: 'cross', mods: ['ghost', 'overclock', 'timeDilation', 'multiplier'], story: 'PROTOCOLO ÔMEGA ATIVADO. BEM-VINDO AO NEXUS ABSOLUTO.' }
    ];

    const SKINS = [
        { id: 'default', name: 'NEURAL BASE', price: 0, unlocked: true, type: 'default', colors: { head: '#00f0ff', body: ['#00d4e8', '#0099aa'], glow: '#00f0ff' } },
        { id: 'magenta', name: 'MAGENTA CORE', price: 500, unlocked: false, type: 'default', colors: { head: '#d400ff', body: ['#b800e0', '#8800aa'], glow: '#d400ff' } },
        { id: 'green', name: 'EMERALD NODE', price: 800, unlocked: false, type: 'default', colors: { head: '#00ff88', body: ['#00d470', '#009955'], glow: '#00ff88' } },
        { id: 'amber', name: 'AMBER LINK', price: 1200, unlocked: false, type: 'default', colors: { head: '#ffcc00', body: ['#e6b800', '#cc9900'], glow: '#ffcc00' } },
        { id: 'red', name: 'CRIMSON ALERT', price: 1800, unlocked: false, type: 'default', colors: { head: '#ff3366', body: ['#e02a55', '#aa1f40'], glow: '#ff3366' } },
        { id: 'matrix', name: 'MATRIX FLOW', price: 2500, unlocked: false, type: 'animated', colors: { head: '#00ff44', body: ['#00cc33', '#009922'], glow: '#00ff44' } },
        { id: 'void', name: 'VOID WALKER', price: 3500, unlocked: false, type: 'animated', colors: { head: '#ffffff', body: ['#cccccc', '#888888'], glow: '#ffffff' } },
        { id: 'plasma', name: 'PLASMA CORE', price: 5000, unlocked: false, type: 'animated', colors: { head: '#ff00aa', body: ['#ff44cc', '#cc0088'], glow: '#ff00aa' } },
        { id: 'rainbow', name: 'SPECTRUM', price: 7500, unlocked: false, type: 'rainbow', colors: { head: '#ff0080', body: [], glow: '#00f0ff' } },
        { id: 'omega', name: 'ÔMEGA PRIME', price: 10000, unlocked: false, type: 'omega', colors: { head: '#ffffff', body: ['#00f0ff', '#d400ff', '#00ff88', '#ffcc00'], glow: '#ffffff' } },
        // NEW SKINS - Priority 4 Expansion
        { id: 'cyber', name: 'CYBER PUNK', price: 4000, unlocked: false, type: 'animated', colors: { head: '#00ffff', body: ['#ff00ff', '#ffff00'], glow: '#00ffff' } },
        { id: 'gold', name: 'GOLDEN RATIO', price: 6000, unlocked: false, type: 'animated', colors: { head: '#ffd700', body: ['#ffb300', '#ff8f00'], glow: '#ffd700' } },
        { id: 'neon_pulse', name: 'NEON PULSE', price: 8000, unlocked: false, type: 'pulse', colors: { head: '#ff1493', body: ['#00ffff', '#32cd32'], glow: '#ff1493' } },
        { id: 'hologram', name: 'HOLOGRAM GHOST', price: 9000, unlocked: false, type: 'ghost', colors: { head: '#e6e6fa', body: ['#b0c4de', '#778899'], glow: '#e6e6fa' } },
        { id: 'quantum', name: 'QUANTUM ENTANGLED', price: 12000, unlocked: false, type: 'quantum', colors: { head: '#ffffff', body: ['#ff0000', '#00ff00', '#0000ff'], glow: '#ffffff' } }
    ];

    const UPGRADES = [
        { id: 'speedBoost', name: 'IMPULSO NEURAL', desc: 'Aumenta velocidade base', maxLevel: 5, baseCost: 200, costMult: 2, effect: (level) => 10 * level },
        { id: 'scoreMult', name: 'AMPLIFICADOR DE PONTOS', desc: 'Multiplica pontuação final', maxLevel: 5, baseCost: 300, costMult: 2.5, effect: (level) => 0.1 * level },
        { id: 'coinMagnet', name: 'ÍMÃ DE CRÉDITOS', desc: 'Aumenta ganho de créditos', maxLevel: 5, baseCost: 250, costMult: 2, effect: (level) => 0.2 * level },
        { id: 'xpBoost', name: 'ACELERADOR DE XP', desc: 'Aumenta ganho de experiência', maxLevel: 5, baseCost: 350, costMult: 2.5, effect: (level) => 0.15 * level },
        { id: 'ghostTime', name: 'DURAÇÃO GHOST', desc: 'Estende tempo do Ghost Protocol', maxLevel: 3, baseCost: 500, costMult: 3, effect: (level) => 2 * level },
        { id: 'timeDilationPower', name: 'POTÊNCIA DILATAÇÃO', desc: 'Aumenta slow-motion do Time Dilation', maxLevel: 3, baseCost: 600, costMult: 3, effect: (level) => 0.1 * level },
        // NEW UPGRADES - Priority 4 Expansion
        { id: 'comboMaster', name: 'MESTRE DO COMBO', desc: 'Aumenta janela e multiplicador do combo', maxLevel: 3, baseCost: 800, costMult: 3, effect: (level) => ({ window: 1000 * level, mult: 0.05 * level }) },
        { id: 'wallPhaser', name: 'FASE WALL', desc: 'Chance de atravessar parede ao colidir', maxLevel: 3, baseCost: 1000, costMult: 3, effect: (level) => 0.15 * level },
        { id: 'foodRadar', name: 'RADAR DE COMIDA', desc: 'Mostra direção da próxima comida', maxLevel: 2, baseCost: 700, costMult: 2.5, effect: (level) => true },
        { id: 'shieldProtocol', name: 'PROTOCOLO ESCUDO', desc: 'Absorve 1 colisão fatal por partida', maxLevel: 1, baseCost: 2000, costMult: 1, effect: () => true }
    ];

    const CHIPS = [
        { id: 'chip_speed', name: 'CHIP VELOCIDADE', slot: 'processor', desc: '+15% velocidade base', price: 1000, effect: { speed: 0.15 }, equipped: false },
        { id: 'chip_score', name: 'CHIP PONTUAÇÃO', slot: 'processor', desc: '+20% pontuação', price: 1200, effect: { scoreMult: 0.2 }, equipped: false },
        { id: 'chip_coin', name: 'CHIP CRÉDITOS', slot: 'memory', desc: '+25% créditos', price: 1000, effect: { coinMult: 0.25 }, equipped: false },
        { id: 'chip_xp', name: 'CHIP XP', slot: 'memory', desc: '+30% experiência', price: 1200, effect: { xpMult: 0.3 }, equipped: false },
        { id: 'chip_survival', name: 'CHIP SOBREVIVÊNCIA', slot: 'core', desc: '1 vida extra por partida', price: 2000, effect: { extraLife: 1 }, equipped: false },
        { id: 'chip_radar', name: 'CHIP RADAR', slot: 'core', desc: 'Mostra próxima comida', price: 1800, effect: { showNextFood: true }, equipped: false },
        { id: 'chip_phase', name: 'CHIP FASE', slot: 'core', desc: 'Atravessa 1 parede por partida', price: 2500, effect: { phaseWall: 1 }, equipped: false },
        { id: 'chip_time', name: 'CHIP TEMPORAL', slot: 'core', desc: 'Para tempo por 3s ao comer', price: 3000, effect: { timeFreeze: 3 }, equipped: false },
        // NEW CHIPS - Priority 4 Expansion
        { id: 'chip_combo', name: 'CHIP COMBO', slot: 'processor', desc: 'Combo máximo +50%', price: 1500, effect: { comboBoost: 0.5 }, equipped: false },
        { id: 'chip_magnet', name: 'CHIP ÍMÃ', slot: 'memory', desc: 'Atrai comida num raio de 3 células', price: 2000, effect: { foodMagnet: true }, equipped: false },
        { id: 'chip_ghost', name: 'CHIP FANTASMA', slot: 'core', desc: 'Ghost Protocol dura 50% mais', price: 2200, effect: { ghostExtend: 0.5 }, equipped: false },
        { id: 'chip_overdrive', name: 'CHIP OVERDRIVE', slot: 'core', desc: 'Overclock velocidade +25%', price: 3500, effect: { overdrive: 0.25 }, equipped: false }
    ];

    // =========================================================================
    // GAME STATE
    // =========================================================================

    let gameState = {
        // Player
        playerName: '',
        coins: 0,
        xp: 0,
        level: 1,
        xpToNext: 1000,

        // Settings
        selectedTheme: 0,
        selectedDifficulty: 1,
        selectedMapMode: 0,
        activeMods: { overclock: false, ghost: false, multiplier: false, timeDilation: false },

        // Progress
        campaignProgress: 0,
        campaignLevels: {},
        highScores: { classic: [], campaign: [], endless: [], tech: [] },

        // Unlocks
        unlockedSkins: ['default'],
        equippedSkin: 'default',
        upgradeLevels: {},
        equippedChips: { processor: null, memory: null, core: null },

        // Game session
        isPlaying: false,
        isPaused: false,
        isCampaign: false,
        isEndless: false,
        currentCampaignLevel: 1,
        score: 0,
        time: 0,
        snake: [],
        direction: { x: 1, y: 0 },
        nextDirection: { x: 1, y: 0 },
        food: { x: 0, y: 0 },
        nextFood: { x: 0, y: 0 },
        walls: [],
        gameSpeed: BASE_SPEED,
        baseGameSpeed: BASE_SPEED,
        lastMoveTime: 0,
        animationId: null,
        countdown: 0,
        countdownActive: false,
        eventToast: '',
        eventToastTimer: 0,
        particles: [],
        screenShake: 0,
        combo: 0,
        lastFoodTime: 0,
        ghostActive: false,
        ghostTimer: 0,
        timeDilationActive: false,
        timeDilationTimer: 0,
        phaseWallUsed: false,
        extraLifeUsed: false,
        timeFreezeTimer: 0,
        shieldActive: false,
        shieldUsed: false,
        // FPS tracking - Priority 2
        fps: 0,
        fpsFrames: 0,
        fpsLastTime: 0,
        // Challenges & Missions - Priority 7
        dailyChallenges: {},
        weeklyChallenges: {},
        missions: {},
        activeMission: 'mission_1',
        missionProgress: {},
        stats: { totalScore: 0, gamesPlayed: 0, totalFood: 0, campaignLevelsCompleted: 0, skinsUnlocked: 0, upgradesBought: 0, endlessBestScore: 0, ghostTimeTotal: 0 }
    };

    // =========================================================================
    // DOM ELEMENTS CACHE
    // =========================================================================

    const els = {};

    function cacheElements() {
        // Screens
        els.intro = document.getElementById('techIntro');
        els.menu = document.getElementById('techMenu');
        els.settings = document.getElementById('techSettings');
        els.campaign = document.getElementById('techCampaign');
        els.campaignLevel = document.getElementById('techCampaignLevel');
        els.upgrades = document.getElementById('techUpgrades');
        els.ranking = document.getElementById('techRanking');
        els.game = document.getElementById('techGame');
        els.overlay = document.getElementById('techOverlay');
        els.gameOver = document.getElementById('techGameOver');
        els.toast = document.getElementById('techToast');

        // Canvases
        els.bgCanvas = document.getElementById('techBgCanvas');
        els.holoCanvas = document.getElementById('techHoloCanvas');
        els.cutsceneCanvas = document.getElementById('techCutsceneCanvas');
        els.gameCanvas = document.getElementById('techCanvas');
        els.skinPreviewCanvas = document.getElementById('techSkinPreviewCanvas');

        // Buttons
        els.enterBtn = document.getElementById('techEnter');
        els.jogarCard = document.getElementById('techCardJogar');
        els.historiaCard = document.getElementById('techCardHistoria');
        els.endlessCard = document.getElementById('techCardEndless');
        els.modsCard = document.getElementById('techCardMods');
        els.rankingCard = document.getElementById('techCardRanking');
        els.helpCard = document.getElementById('techCardHelp');
        els.settingsBack = document.getElementById('techSettingsBack');
        els.campaignBack = document.getElementById('techCampaignBack');
        els.campaignLevelBack = document.getElementById('techCampaignLevelBack');
        els.upgradesBack = document.getElementById('techUpgradesBack');
        els.rankingBack = document.getElementById('techRankingBack');
        els.startGameBtn = document.getElementById('techStartGame');
        els.campaignLevelStart = document.getElementById('techCampaignLevelStart');
        els.continueBtn = document.getElementById('techContinue');
        els.restartBtn = document.getElementById('techRestart');
        els.toMenuBtn = document.getElementById('techToMenu');
        els.playAgainBtn = document.getElementById('techPlayAgain');
        els.nextLevelBtn = document.getElementById('techNextLevel');
        els.toMenuFromGameOverBtn = document.getElementById('techToMenuFromGameOver');
        els.skinEquipBtn = document.getElementById('techSkinEquip');

        // Inputs
        els.playerName = document.getElementById('techPlayerName');
        els.themeGrid = document.getElementById('techThemeGrid');
        els.difficultyGrid = document.getElementById('techDifficultyGrid');
        els.mapModeGrid = document.getElementById('techMapModeGrid');
        els.campaignGrid = document.getElementById('techCampaignGrid');
        els.levelDifficultyGrid = document.getElementById('techLevelDifficultyGrid');
        els.skinsGrid = document.getElementById('techSkinsGrid');
        els.upgradesGrid = document.getElementById('techUpgradesGrid');
        els.chipsGrid = document.getElementById('techChipsGrid');
        els.rankingList = document.getElementById('techRankingList');
        els.rankingMode = document.getElementById('techRankingMode');

        // Mod toggles
        els.modOverclock = document.getElementById('techModOverclock');
        els.modGhost = document.getElementById('techModGhost');
        els.modMultiplier = document.getElementById('techModMultiplier');
        els.modTimeDilation = document.getElementById('techModTimeDilation');

        // Tabs
        els.tabBtns = document.querySelectorAll('.tech-tab-btn');

        // HUD
        els.score = document.getElementById('techScore');
        els.time = document.getElementById('techTime');
        els.hudObjective = document.getElementById('techHudObjective');
        els.objectiveText = document.getElementById('techObjectiveText');
        els.hudCampaignTimer = document.getElementById('techHudCampaignTimer');
        els.campaignTimer = document.getElementById('techCampaignTimer');
        els.gameLevel = document.getElementById('techGameLevel');
        els.gameDifficulty = document.getElementById('techGameDifficulty');
        els.activeMods = document.getElementById('techActiveMods');
        els.countdown = document.getElementById('techCountdown');
        els.eventToastEl = document.getElementById('techEventToast');
        els.wrap = document.getElementById('techWrap');

        // Menu stats
        els.menuCoins = document.getElementById('techMenuCoins');
        els.menuLevel = document.getElementById('techMenuLevel');
        els.settingsCoins = document.getElementById('techSettingsCoins');
        els.settingsLevel = document.getElementById('techSettingsLevel');
        els.upgradesCoins = document.getElementById('techUpgradesCoins');
        els.upgradesLevel = document.getElementById('techUpgradesLevel');
        els.campaignProgress = document.getElementById('techCampaignProgress');

        // Cutscene
        els.cutsceneTitle = document.getElementById('techCutsceneTitle');
        els.cutsceneDesc = document.getElementById('techCutsceneDesc');
        els.cutsceneObjective = document.getElementById('techCutsceneObjective');
        els.campaignLevelTitle = document.getElementById('techCampaignLevelTitle');

        // Skin preview
        els.skinPreviewName = document.getElementById('techSkinPreviewName');
        els.skinPreviewStatus = document.getElementById('techSkinPreviewStatus');

        // Game Over
        els.modalIcon = document.getElementById('techModalIcon');
        els.modalTitle = document.getElementById('techModalTitle');
        els.modalSubtitle = document.getElementById('techModalSubtitle');
        els.finalScore = document.getElementById('techFinalScore');
        els.finalTime = document.getElementById('techFinalTime');
        els.earnedCoins = document.getElementById('techEarnedCoins');
        els.earnedXP = document.getElementById('techEarnedXP');

        // Pause stats
        els.pauseScore = document.getElementById('techPauseScore');
        els.pauseTime = document.getElementById('techPauseTime');

        // D-Pad
        els.dpadUp = document.getElementById('techDpadUp');
        els.dpadDown = document.getElementById('techDpadDown');
        els.dpadLeft = document.getElementById('techDpadLeft');
        els.dpadRight = document.getElementById('techDpadRight');

        // FPS Counter
        els.fpsCounter = document.getElementById('techFpsCounter');

        // Challenges
        els.challengesContent = document.getElementById('techChallengesContent');
    }

    // =========================================================================
    // STORAGE
    // =========================================================================

    const STORAGE_KEY = 'nexus_snake_tech_v1';

    function loadGame() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const data = JSON.parse(saved);
                gameState = { ...gameState, ...data };
                // Ensure arrays/objects exist
                gameState.campaignLevels = gameState.campaignLevels || {};
                gameState.highScores = gameState.highScores || { classic: [], campaign: [], endless: [], tech: [] };
                gameState.unlockedSkins = gameState.unlockedSkins || ['default'];
                gameState.upgradeLevels = gameState.upgradeLevels || {};
                gameState.equippedChips = gameState.equippedChips || { processor: null, memory: null, core: null };
                gameState.dailyChallenges = gameState.dailyChallenges || {};
                gameState.weeklyChallenges = gameState.weeklyChallenges || {};
                gameState.missions = gameState.missions || {};
                gameState.missionProgress = gameState.missionProgress || {};
                gameState.stats = gameState.stats || { totalScore: 0, gamesPlayed: 0, totalFood: 0, campaignLevelsCompleted: 0, skinsUnlocked: 0, upgradesBought: 0, endlessBestScore: 0, ghostTimeTotal: 0 };
                gameState.activeMission = gameState.activeMission || 'mission_1';
            }
        } catch (e) {
            console.warn('Failed to load game data:', e);
        }
    }

    function saveGame() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
        } catch (e) {
            console.warn('Failed to save game data:', e);
        }
    }

    // =========================================================================
    // CHALLENGES & MISSIONS SYSTEM
    // =========================================================================

    function initChallenges() {
        const today = new Date().toDateString();
        const weekStart = getWeekStart();

        // Initialize daily challenges
        if (!gameState.dailyChallenges.date || gameState.dailyChallenges.date !== today) {
            gameState.dailyChallenges = {
                date: today,
                list: DAILY_CHALLENGES.map(c => ({ ...c, progress: 0, completed: false, claimed: false })),
                rerolls: 0
            };
        }

        // Initialize weekly challenges
        if (!gameState.weeklyChallenges.weekStart || gameState.weeklyChallenges.weekStart !== weekStart) {
            gameState.weeklyChallenges = {
                weekStart: weekStart,
                list: WEEKLY_CHALLENGES.map(c => ({ ...c, progress: 0, completed: false, claimed: false }))
            };
        }

        // Initialize missions
        gameState.missions = gameState.missions || {};
        MISSIONS.forEach(m => {
            if (!gameState.missions[m.id]) {
                gameState.missions[m.id] = { ...m, progress: 0, completed: false, claimed: false, unlocked: m.id === 'mission_1' };
            }
        });

        // Initialize mission progress
        gameState.missionProgress = gameState.missionProgress || {};

        // Initialize stats
        gameState.stats = gameState.stats || { totalScore: 0, gamesPlayed: 0, totalFood: 0, campaignLevelsCompleted: 0, skinsUnlocked: 0, upgradesBought: 0, endlessBestScore: 0, ghostTimeTotal: 0 };
    }

    function getWeekStart() {
        const now = new Date();
        const day = now.getDay();
        const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
        const monday = new Date(now.setDate(diff));
        return monday.toDateString();
    }

    function updateChallengeProgress(type, value) {
        const today = new Date().toDateString();
        const weekStart = getWeekStart();

        // Daily challenges
        if (gameState.dailyChallenges.date === today) {
            gameState.dailyChallenges.list.forEach(c => {
                if (!c.completed && c.type === type) {
                    c.progress = Math.min(c.progress + value, c.target);
                    if (c.progress >= c.target) {
                        c.completed = true;
                        showToast(`DESAFIO DIÁRIO CONCLUÍDO: ${c.name}!`);
                    }
                }
            });
        }

        // Weekly challenges
        if (gameState.weeklyChallenges.weekStart === weekStart) {
            gameState.weeklyChallenges.list.forEach(c => {
                if (!c.completed && c.type === type) {
                    c.progress = Math.min(c.progress + value, c.target);
                    if (c.progress >= c.target) {
                        c.completed = true;
                        showToast(`DESAFIO SEMANAL CONCLUÍDO: ${c.name}!`);
                    }
                }
            });
        }

        // Missions
        const activeMissionId = gameState.activeMission;
        if (activeMissionId && gameState.missions[activeMissionId]) {
            const mission = gameState.missions[activeMissionId];
            if (!mission.completed && mission.type === type) {
                mission.progress = Math.min((mission.progress || 0) + value, mission.target);
                if (mission.progress >= mission.target) {
                    mission.completed = true;
                    showToast(`MISSÃO CONCLUÍDA: ${mission.name}!`);
                    // Unlock next mission in chain
                    if (mission.chain && gameState.missions[mission.chain]) {
                        gameState.missions[mission.chain].unlocked = true;
                    }
                }
            }
        }

        saveGame();
    }

    function claimChallengeReward(challenge, isWeekly = false) {
        gameState.coins += challenge.reward.coins;
        gameState.xp += challenge.reward.xp;
        challenge.claimed = true;
        checkLevelUp();
        saveGame();
        showToast(`RECOMPENSA COLETADA: +${formatNumber(challenge.reward.coins)} CR, +${formatNumber(challenge.reward.xp)} XP`);
        updateStatsDisplay();
    }

    function claimMissionReward(missionId) {
        const mission = gameState.missions[missionId];
        if (mission && mission.completed && !mission.claimed) {
            gameState.coins += mission.reward.coins;
            gameState.xp += mission.reward.xp;
            mission.claimed = true;
            checkLevelUp();
            saveGame();
            showToast(`RECOMPENSA DE MISSÃO COLETADA: +${formatNumber(mission.reward.coins)} CR, +${formatNumber(mission.reward.xp)} XP`);
            updateStatsDisplay();
        }
    }

    function checkDailyChallengeReroll() {
        if (gameState.dailyChallenges.rerolls < 3 && gameState.coins >= 100) {
            gameState.coins -= 100;
            // Reroll one incomplete challenge
            const incomplete = gameState.dailyChallenges.list.filter(c => !c.completed);
            if (incomplete.length > 0) {
                const toReroll = incomplete[Math.floor(Math.random() * incomplete.length)];
                const newChallenge = DAILY_CHALLENGES[Math.floor(Math.random() * DAILY_CHALLENGES.length)];
                Object.assign(toReroll, newChallenge, { progress: 0, completed: false, claimed: false });
                gameState.dailyChallenges.rerolls++;
                saveGame();
                showToast('DESAFIO RE-SORTEADO!');
            }
        }
    }

    // =========================================================================
    // UTILITY FUNCTIONS
    // =========================================================================

    let currentScreen = 'techIntro';

    function showScreen(screenId) {
        // Stop animations for previous screen
        switch (currentScreen) {
            case 'techMenu':
                stopBackground();
                stopHoloDisplay();
                break;
            case 'techCampaignLevel':
                stopCutsceneCanvas();
                break;
            case 'techUpgrades':
                stopSkinPreview();
                break;
        }

        // Hide all screens
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hide'));
        const screen = document.getElementById(screenId);
        if (screen) screen.classList.remove('hide');

        currentScreen = screenId;
        applyTheme();

        // Start animations for new screen
        switch (screenId) {
            case 'techMenu':
                initBackground();
                initHoloDisplay();
                break;
            case 'techCampaignLevel':
                initCutsceneCanvas();
                break;
            case 'techUpgrades':
                initSkinPreview();
                break;
        }
    }

    function applyTheme() {
        const theme = THEMES[gameState.selectedTheme];
        document.documentElement.style.setProperty('--tech-cyan', theme.colors[0]);
        document.documentElement.style.setProperty('--tech-cyan-dim', theme.colors[1]);
        document.documentElement.style.setProperty('--tech-magenta', theme.colors[2] || theme.colors[0]);
        document.body.style.background = theme.bg;
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    function formatNumber(num) {
        return num.toLocaleString('pt-BR');
    }

    function showToast(message, duration = 3000) {
        els.toast.textContent = message;
        els.toast.classList.add('visible');
        clearTimeout(els.toast._timer);
        els.toast._timer = setTimeout(() => {
            els.toast.classList.remove('visible');
        }, duration);
    }

    function showEventToast(message) {
        els.eventToastEl.textContent = message;
        els.eventToastEl.classList.add('visible');
        clearTimeout(els.eventToastEl._timer);
        els.eventToastEl._timer = setTimeout(() => {
            els.eventToastEl.classList.remove('visible');
        }, 2000);
    }

    function showCountdown(num) {
        els.countdown.textContent = num;
        els.countdown.classList.add('visible');
    }

    function hideCountdown() {
        els.countdown.classList.remove('visible');
    }

    function screenShake(intensity = 5, duration = 100) {
        gameState.screenShake = intensity;
        setTimeout(() => { gameState.screenShake = 0; }, duration);
    }

    function addParticles(x, y, color, count = 12) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed = 2 + Math.random() * 3;
            gameState.particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color,
                life: 1,
                decay: 0.02 + Math.random() * 0.02,
                size: 3 + Math.random() * 4
            });
        }
    }

    // =========================================================================
    // BACKGROUND ANIMATION (NEURAL GRID)
    // =========================================================================

    let bgAnimationId = null;
    let bgTime = 0;
    const bgNodes = [];
    const bgConnections = [];

    function initBackground() {
        const canvas = els.bgCanvas;
        const ctx = canvas.getContext('2d');

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            canvas.width = window.innerWidth * dpr;
            canvas.height = window.innerHeight * dpr;
            canvas.style.width = window.innerWidth + 'px';
            canvas.style.height = window.innerHeight + 'px';
            ctx.scale(dpr, dpr);
        }

        function initNodes() {
            bgNodes.length = 0;
            const cols = Math.ceil(window.innerWidth / 80);
            const rows = Math.ceil(window.innerHeight / 80);
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    bgNodes.push({
                        x: x * 80 + (Math.random() - 0.5) * 20,
                        y: y * 80 + (Math.random() - 0.5) * 20,
                        ox: x * 80,
                        oy: y * 80,
                        vx: (Math.random() - 0.5) * 0.3,
                        vy: (Math.random() - 0.5) * 0.3,
                        pulse: Math.random() * Math.PI * 2,
                        pulseSpeed: 0.005 + Math.random() * 0.01
                    });
                }
            }

            bgConnections.length = 0;
            for (let i = 0; i < bgNodes.length; i++) {
                for (let j = i + 1; j < bgNodes.length; j++) {
                    const dx = bgNodes[i].ox - bgNodes[j].ox;
                    const dy = bgNodes[i].oy - bgNodes[j].oy;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 120) {
                        bgConnections.push({ a: i, b: j, dist });
                    }
                }
            }
        }

        function animate() {
            const width = window.innerWidth;
            const height = window.innerHeight;
            bgTime += 0.016;

            ctx.clearRect(0, 0, width, height);

            // Grid lines
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.02)';
            ctx.lineWidth = 1;
            const gridSize = 60;
            for (let x = 0; x <= width; x += gridSize) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();
            }
            for (let y = 0; y <= height; y += gridSize) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
                ctx.stroke();
            }

            // Update and draw nodes
            const theme = THEMES[gameState.selectedTheme];
            const primaryColor = theme.colors[0];
            const secondaryColor = theme.colors[1];

            // Connections
            bgConnections.forEach(conn => {
                const n1 = bgNodes[conn.a];
                const n2 = bgNodes[conn.b];
                const dx = n2.x - n1.x;
                const dy = n2.y - n1.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 150) {
                    const opacity = (1 - dist / 150) * 0.15;
                    ctx.strokeStyle = `rgba(0, 240, 255, ${opacity})`;
                    ctx.lineWidth = 0.5;
                    ctx.beginPath();
                    ctx.moveTo(n1.x, n1.y);
                    ctx.lineTo(n2.x, n2.y);
                    ctx.stroke();
                }
            });

            // Nodes
            bgNodes.forEach(node => {
                // Drift back to origin
                node.vx += (node.ox - node.x) * 0.0005;
                node.vy += (node.oy - node.y) * 0.0005;
                node.vx *= 0.99;
                node.vy *= 0.99;
                node.x += node.vx;
                node.y += node.vy;

                // Pulse
                node.pulse += node.pulseSpeed;
                const pulseSize = 1.5 + Math.sin(node.pulse) * 0.8;

                // Draw node
                const gradient = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, 8);
                gradient.addColorStop(0, primaryColor);
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(node.x, node.y, pulseSize * 2, 0, Math.PI * 2);
                ctx.fill();

                // Core
                ctx.fillStyle = primaryColor;
                ctx.beginPath();
                ctx.arc(node.x, node.y, pulseSize, 0, Math.PI * 2);
                ctx.fill();
            });

            // Mouse interaction ripple
            // (Could add mouse tracking here)

            bgAnimationId = requestAnimationFrame(animate);
        }

        window.addEventListener('resize', resize);
        resize();
        initNodes();
        animate();
    }

    function stopBackground() {
        if (bgAnimationId) {
            cancelAnimationFrame(bgAnimationId);
            bgAnimationId = null;
        }
    }

    // =========================================================================
    // HOLO DISPLAY ANIMATION
    // =========================================================================

    let holoAnimationId = null;
    let holoTime = 0;

    function initHoloDisplay() {
        const canvas = els.holoCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = 200 * dpr;
        canvas.height = 200 * dpr;
        ctx.scale(dpr, dpr);

        function animate() {
            holoTime += 0.016;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 200, 200);

            const centerX = 100;
            const centerY = 100;
            const theme = THEMES[gameState.selectedTheme];
            const primary = theme.colors[0];
            const secondary = theme.colors[1];

            // Rotating rings
            for (let i = 0; i < 3; i++) {
                const radius = 40 + i * 25 + Math.sin(holoTime * 2 + i) * 5;
                const rotation = holoTime * (0.5 + i * 0.2) + i * Math.PI / 3;
                ctx.strokeStyle = `rgba(${hexToRgb(primary).join(',')}, ${0.3 - i * 0.08})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
                    const r = radius + Math.sin(a * 6 + holoTime * 3) * 3;
                    const x = centerX + Math.cos(a + rotation) * r;
                    const y = centerY + Math.sin(a + rotation) * r;
                    if (a === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.stroke();
            }

            // Central core
            const corePulse = 15 + Math.sin(holoTime * 4) * 5;
            const coreGradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, corePulse);
            coreGradient.addColorStop(0, primary);
            coreGradient.addColorStop(0.5, secondary);
            coreGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = coreGradient;
            ctx.beginPath();
            ctx.arc(centerX, centerY, corePulse, 0, Math.PI * 2);
            ctx.fill();

            // Inner core
            ctx.fillStyle = primary;
            ctx.beginPath();
            ctx.arc(centerX, centerY, 8 + Math.sin(holoTime * 6) * 2, 0, Math.PI * 2);
            ctx.fill();

            // Data streams
            for (let i = 0; i < 8; i++) {
                const angle = (Math.PI * 2 / 8) * i + holoTime;
                const length = 50 + Math.sin(holoTime * 2 + i) * 20;
                ctx.strokeStyle = `rgba(${hexToRgb(primary).join(',')}, 0.6)`;
                ctx.lineWidth = 2;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(centerX, centerY);
                ctx.lineTo(
                    centerX + Math.cos(angle) * length,
                    centerY + Math.sin(angle) * length
                );
                ctx.stroke();
            }

            holoAnimationId = requestAnimationFrame(animate);
        }

        animate();
    }

    function stopHoloDisplay() {
        if (holoAnimationId) {
            cancelAnimationFrame(holoAnimationId);
            holoAnimationId = null;
        }
    }

    // Performance: Cache for hexToRgb to avoid repeated parsing
    const hexRgbCache = new Map();

    function hexToRgb(hex) {
        const cached = hexRgbCache.get(hex);
        if (cached) return cached;
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        const rgb = result ? [
            parseInt(result[1], 16),
            parseInt(result[2], 16),
            parseInt(result[3], 16)
        ] : [0, 240, 255];
        hexRgbCache.set(hex, rgb);
        return rgb;
    }

    // =========================================================================
    // CUTSCENE ANIMATION
    // =========================================================================

    let cutsceneAnimationId = null;
    let cutsceneTime = 0;

    function initCutsceneCanvas() {
        const canvas = els.cutsceneCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = 380 * dpr;
        canvas.height = 120 * dpr;
        ctx.scale(dpr, dpr);

        function animate() {
            cutsceneTime += 0.016;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 380, 120);

            const theme = THEMES[gameState.selectedTheme];
            const primary = theme.colors[0];

            // Grid background
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.05)';
            ctx.lineWidth = 1;
            for (let x = 0; x <= 380; x += 20) {
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, 120);
                ctx.stroke();
            }
            for (let y = 0; y <= 120; y += 20) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(380, y);
                ctx.stroke();
            }

            // Animated snake preview
            const segments = 8;
            const baseX = 190 + Math.sin(cutsceneTime) * 60;
            const baseY = 60 + Math.cos(cutsceneTime * 0.7) * 20;

            for (let i = 0; i < segments; i++) {
                const t = cutsceneTime * 2 - i * 0.3;
                const x = baseX + Math.sin(t) * 30;
                const y = baseY + Math.cos(t * 0.8) * 15;
                const size = 8 - i * 0.5;
                const opacity = 1 - i * 0.1;

                ctx.fillStyle = `rgba(${hexToRgb(primary).join(',')}, ${opacity})`;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();

                // Glow
                ctx.shadowColor = primary;
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            // Food target
            const foodX = 300 + Math.sin(cutsceneTime * 1.5) * 20;
            const foodY = 60 + Math.cos(cutsceneTime * 1.2) * 15;
            const foodPulse = 6 + Math.sin(cutsceneTime * 5) * 2;

            const foodGradient = ctx.createRadialGradient(foodX, foodY, 0, foodX, foodY, foodPulse);
            foodGradient.addColorStop(0, theme.colors[2] || '#00ff88');
            foodGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = foodGradient;
            ctx.beginPath();
            ctx.arc(foodX, foodY, foodPulse, 0, Math.PI * 2);
            ctx.fill();

            cutsceneAnimationId = requestAnimationFrame(animate);
        }

        animate();
    }

    function stopCutsceneCanvas() {
        if (cutsceneAnimationId) {
            cancelAnimationFrame(cutsceneAnimationId);
            cutsceneAnimationId = null;
        }
    }

    // =========================================================================
    // SKIN PREVIEW ANIMATION
    // =========================================================================

    let skinPreviewAnimationId = null;
    let skinPreviewTime = 0;
    let currentPreviewSkin = 'default';

    function initSkinPreview() {
        const canvas = els.skinPreviewCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = 300 * dpr;
        canvas.height = 300 * dpr;
        ctx.scale(dpr, dpr);

        function animate() {
            skinPreviewTime += 0.016;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, 300, 300);

            const skin = SKINS.find(s => s.id === currentPreviewSkin) || SKINS[0];
            const centerX = 150;
            const centerY = 150;

            // Draw preview snake
            const segments = 12;
            for (let i = 0; i < segments; i++) {
                const t = skinPreviewTime * 1.5 - i * 0.25;
                const radius = 40 + Math.sin(skinPreviewTime + i * 0.5) * 15;
                const x = centerX + Math.cos(t) * radius;
                const y = centerY + Math.sin(t * 0.7) * radius;
                const size = 10 - i * 0.5;

                let color;
                if (skin.type === 'rainbow') {
                    const hue = (skinPreviewTime * 100 + i * 30) % 360;
                    color = `hsl(${hue}, 100%, 50%)`;
                } else if (skin.type === 'omega') {
                    const colors = skin.colors.body;
                    color = colors[i % colors.length];
                } else if (skin.type === 'animated') {
                    const pulse = (Math.sin(skinPreviewTime * 4 + i) + 1) / 2;
                    const r = Math.round(hexToRgb(skin.colors.head)[0] * pulse + hexToRgb(skin.colors.body[0])[0] * (1 - pulse));
                    const g = Math.round(hexToRgb(skin.colors.head)[1] * pulse + hexToRgb(skin.colors.body[0])[1] * (1 - pulse));
                    const b = Math.round(hexToRgb(skin.colors.head)[2] * pulse + hexToRgb(skin.colors.body[0])[2] * (1 - pulse));
                    color = `rgb(${r}, ${g}, ${b})`;
                } else if (skin.type === 'pulse') {
                    const pulsePhase = (skinPreviewTime * 6 + i * 0.5) % (Math.PI * 2);
                    const pulseIntensity = (Math.sin(pulsePhase) + 1) / 2;
                    const headRgb = hexToRgb(skin.colors.head);
                    const bodyRgb = hexToRgb(skin.colors.body[i % skin.colors.body.length]);
                    const r = Math.round(headRgb[0] * pulseIntensity + bodyRgb[0] * (1 - pulseIntensity));
                    const g = Math.round(headRgb[1] * pulseIntensity + bodyRgb[1] * (1 - pulseIntensity));
                    const b = Math.round(headRgb[2] * pulseIntensity + bodyRgb[2] * (1 - pulseIntensity));
                    color = `rgb(${r}, ${g}, ${b})`;
                } else if (skin.type === 'ghost') {
                    const ghostPulse = (skinPreviewTime * 3 + i * 0.3) % (Math.PI * 2);
                    const alpha = 0.4 + Math.sin(ghostPulse) * 0.3;
                    color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
                    ctx.globalAlpha = alpha;
                } else if (skin.type === 'quantum') {
                    const quantumPhase = (skinPreviewTime * 5 + i * 0.4) % (Math.PI * 2);
                    const colorIndex = Math.floor((Math.sin(quantumPhase) + 1) / 2 * (skin.colors.body.length - 0.001));
                    color = skin.colors.body[colorIndex];
                } else {
                    color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
                }

                ctx.fillStyle = color;
                ctx.shadowColor = color;
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
                ctx.globalAlpha = 1;
            }

            skinPreviewAnimationId = requestAnimationFrame(animate);
        }

        animate();
    }

    function stopSkinPreview() {
        if (skinPreviewAnimationId) {
            cancelAnimationFrame(skinPreviewAnimationId);
            skinPreviewAnimationId = null;
        }
    }

    // =========================================================================
    // UI RENDERING
    // =========================================================================

    function renderThemeGrid() {
        els.themeGrid.innerHTML = '';
        THEMES.forEach((theme, index) => {
            const btn = document.createElement('button');
            btn.className = 'tech-theme-swatch' + (index === gameState.selectedTheme ? ' selected' : '');
            btn.style.background = `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[1]}, ${theme.colors[2]})`;
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', index === gameState.selectedTheme);
            btn.setAttribute('aria-label', theme.name);
            btn.addEventListener('click', () => {
                gameState.selectedTheme = index;
                saveGame();
                renderThemeGrid();
                applyTheme();
                initHoloDisplay();
                initCutsceneCanvas();
            });
            els.themeGrid.appendChild(btn);
        });
    }

    function renderDifficultyGrid() {
        els.difficultyGrid.innerHTML = '';
        DIFFICULTIES.forEach((diff, index) => {
            const btn = document.createElement('button');
            btn.className = 'tech-pill' + (index === gameState.selectedDifficulty ? ' selected' : '');
            btn.textContent = diff.name;
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', index === gameState.selectedDifficulty);
            btn.style.setProperty('--pill-color', diff.color);
            btn.addEventListener('click', () => {
                gameState.selectedDifficulty = index;
                saveGame();
                renderDifficultyGrid();
            });
            els.difficultyGrid.appendChild(btn);
        });
    }

    function renderMapModeGrid() {
        els.mapModeGrid.innerHTML = '';
        MAP_MODES.forEach((mode, index) => {
            const btn = document.createElement('button');
            btn.className = 'tech-pill' + (index === gameState.selectedMapMode ? ' selected' : '');
            btn.textContent = mode.name;
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', index === gameState.selectedMapMode);
            btn.addEventListener('click', () => {
                gameState.selectedMapMode = index;
                saveGame();
                renderMapModeGrid();
            });
            els.mapModeGrid.appendChild(btn);
        });
    }

    function renderLevelDifficultyGrid() {
        els.levelDifficultyGrid.innerHTML = '';
        DIFFICULTIES.forEach((diff, index) => {
            const btn = document.createElement('button');
            btn.className = 'tech-pill' + (index === gameState.selectedDifficulty ? ' selected' : '');
            btn.textContent = diff.name;
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', index === gameState.selectedDifficulty);
            btn.style.setProperty('--pill-color', diff.color);
            btn.addEventListener('click', () => {
                gameState.selectedDifficulty = index;
                saveGame();
                renderLevelDifficultyGrid();
            });
            els.levelDifficultyGrid.appendChild(btn);
        });
    }

    function renderCampaignGrid() {
        els.campaignGrid.innerHTML = '';
        CAMPAIGN_LEVELS.forEach(level => {
            const completed = gameState.campaignLevels[level.id];
            const unlocked = level.id === 1 || gameState.campaignLevels[level.id - 1];

            const div = document.createElement('div');
            div.className = 'tech-campaign-level' + (completed ? ' completed' : '') + (!unlocked ? ' locked' : '');
            div.setAttribute('role', 'button');
            div.setAttribute('tabindex', unlocked ? '0' : '-1');
            div.setAttribute('aria-label', `Fase ${level.id}: ${level.name} ${completed ? 'Completa' : unlocked ? 'Disponível' : 'Bloqueada'}`);

            div.innerHTML = `
                <span class="tech-campaign-level__num">${level.id}</span>
                <span class="tech-campaign-level__status">
                    ${completed ? 'CONCLUÍDA' : unlocked ? 'DISPONÍVEL' : 'BLOQUEADA'}
                </span>
                ${!unlocked ? '<span class="tech-campaign-level__lock">🔒</span>' : ''}
            `;

            if (unlocked) {
                div.addEventListener('click', () => openCampaignLevel(level.id));
                div.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openCampaignLevel(level.id);
                    }
                });
            }

            els.campaignGrid.appendChild(div);
        });
        els.campaignProgress.textContent = `${gameState.campaignProgress} / 20`;
    }

    function openCampaignLevel(levelId) {
        const level = CAMPAIGN_LEVELS.find(l => l.id === levelId);
        if (!level) return;

        gameState.currentCampaignLevel = levelId;
        gameState.selectedDifficulty = DIFFICULTIES.findIndex(d => d.id === level.difficulty);
        gameState.selectedMapMode = MAP_MODES.findIndex(m => m.id === level.mapMode);
        gameState.activeMods = { overclock: false, ghost: false, multiplier: false, timeDilation: false };
        (level.mods || []).forEach(m => gameState.activeMods[m] = true);

        els.campaignLevelTitle.textContent = `FASE ${level.id}: ${level.name}`;
        els.cutsceneTitle.textContent = level.name;
        els.cutsceneDesc.textContent = level.story;
        els.cutsceneObjective.querySelector('span').textContent = `Alcançar ${level.target} pontos`;

        renderLevelDifficultyGrid();
        updateModToggles();
        showScreen('techCampaignLevel');
    }

    function renderSkinsGrid() {
        els.skinsGrid.innerHTML = '';
        SKINS.forEach(skin => {
            const unlocked = gameState.unlockedSkins.includes(skin.id);
            const equipped = gameState.equippedSkin === skin.id;

            const div = document.createElement('div');
            div.className = 'tech-skin-card' + (equipped ? ' selected' : '') + (!unlocked ? ' locked' : '');
            div.setAttribute('role', 'button');
            div.setAttribute('tabindex', unlocked ? '0' : '-1');
            div.setAttribute('aria-label', `${skin.name} ${equipped ? 'Equipada' : unlocked ? 'Desbloqueada' : `Bloqueada - ${formatNumber(skin.price)} CR`}`);

            // Draw mini preview on canvas
            const canvas = document.createElement('canvas');
            canvas.width = 100;
            canvas.height = 100;
            const ctx = canvas.getContext('2d');
            drawSkinPreview(ctx, skin, 50, 50, 40);
            div.appendChild(canvas);

            if (!unlocked && skin.price > 0) {
                const priceTag = document.createElement('div');
                priceTag.style.cssText = 'position:absolute;bottom:4px;right:4px;font-family:var(--tech-font-mono);font-size:0.6rem;color:var(--tech-amber);background:rgba(0,0,0,0.8);padding:2px 6px;border-radius:4px;border:1px solid var(--tech-amber)';
                priceTag.textContent = `${formatNumber(skin.price)} CR`;
                div.appendChild(priceTag);
            }

            div.addEventListener('click', () => selectSkin(skin.id));
            div.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectSkin(skin.id);
                }
            });

            els.skinsGrid.appendChild(div);
        });
    }

    function drawSkinPreview(ctx, skin, cx, cy, radius) {
        const segments = 8;
        for (let i = 0; i < segments; i++) {
            const t = skinPreviewTime * 1.5 - i * 0.3;
            const r = radius * 0.7;
            const x = cx + Math.cos(t) * r;
            const y = cy + Math.sin(t * 0.7) * r;
            const size = 6 - i * 0.4;

            let color;
            if (skin.type === 'rainbow') {
                const hue = (skinPreviewTime * 100 + i * 40) % 360;
                color = `hsl(${hue}, 100%, 50%)`;
            } else if (skin.type === 'omega') {
                color = skin.colors.body[i % skin.colors.body.length];
            } else if (skin.type === 'animated') {
                const pulse = (Math.sin(skinPreviewTime * 4 + i) + 1) / 2;
                const headRgb = hexToRgb(skin.colors.head);
                const bodyRgb = hexToRgb(skin.colors.body[0]);
                const r = Math.round(headRgb[0] * pulse + bodyRgb[0] * (1 - pulse));
                const g = Math.round(headRgb[1] * pulse + bodyRgb[1] * (1 - pulse));
                const b = Math.round(headRgb[2] * pulse + bodyRgb[2] * (1 - pulse));
                color = `rgb(${r}, ${g}, ${b})`;
            } else if (skin.type === 'pulse') {
                const pulsePhase = (skinPreviewTime * 6 + i * 0.5) % (Math.PI * 2);
                const pulseIntensity = (Math.sin(pulsePhase) + 1) / 2;
                const headRgb = hexToRgb(skin.colors.head);
                const bodyRgb = hexToRgb(skin.colors.body[i % skin.colors.body.length]);
                const r = Math.round(headRgb[0] * pulseIntensity + bodyRgb[0] * (1 - pulseIntensity));
                const g = Math.round(headRgb[1] * pulseIntensity + bodyRgb[1] * (1 - pulseIntensity));
                const b = Math.round(headRgb[2] * pulseIntensity + bodyRgb[2] * (1 - pulseIntensity));
                color = `rgb(${r}, ${g}, ${b})`;
            } else if (skin.type === 'ghost') {
                const ghostPulse = (skinPreviewTime * 3 + i * 0.3) % (Math.PI * 2);
                const alpha = 0.4 + Math.sin(ghostPulse) * 0.3;
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
                ctx.globalAlpha = alpha;
            } else if (skin.type === 'quantum') {
                const quantumPhase = (skinPreviewTime * 5 + i * 0.4) % (Math.PI * 2);
                const colorIndex = Math.floor((Math.sin(quantumPhase) + 1) / 2 * (skin.colors.body.length - 0.001));
                color = skin.colors.body[colorIndex];
            } else {
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
            }

            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;
        }
    }

    function selectSkin(skinId) {
        const skin = SKINS.find(s => s.id === skinId);
        if (!skin) return;

        const unlocked = gameState.unlockedSkins.includes(skinId);

        if (!unlocked) {
            if (gameState.coins >= skin.price) {
                gameState.coins -= skin.price;
                gameState.unlockedSkins.push(skinId);
                gameState.stats.skinsUnlocked++;
                saveGame();
                showToast(`SKIN ${skin.name} DESBLOQUEADA!`);
                renderSkinsGrid();
                updateSkinPreview(skinId);
                updateStatsDisplay();

                // Challenge progress
                updateChallengeProgress('skinsUnlocked', gameState.stats.skinsUnlocked);
            } else {
                showToast('CRÉDITOS INSUFICIENTES');
            }
            return;
        }

        gameState.equippedSkin = skinId;
        saveGame();
        renderSkinsGrid();
        updateSkinPreview(skinId);
        showToast(`SKIN ${skin.name} EQUIPADA`);
    }

    function updateSkinPreview(skinId) {
        currentPreviewSkin = skinId;
        const skin = SKINS.find(s => s.id === skinId) || SKINS[0];
        const unlocked = gameState.unlockedSkins.includes(skinId);
        const equipped = gameState.equippedSkin === skinId;

        els.skinPreviewName.textContent = skin.name;
        if (!unlocked) {
            els.skinPreviewStatus.textContent = `BLOQUEADA - ${formatNumber(skin.price)} CR`;
            els.skinEquipBtn.textContent = 'DESBLOQUEAR';
            els.skinEquipBtn.className = 'tech-btn tech-btn--primary';
        } else if (equipped) {
            els.skinPreviewStatus.textContent = 'EQUIPADA';
            els.skinEquipBtn.textContent = 'EQUIPADA';
            els.skinEquipBtn.className = 'tech-btn tech-btn--secondary';
            els.skinEquipBtn.disabled = true;
        } else {
            els.skinPreviewStatus.textContent = 'DESBLOQUEADA';
            els.skinEquipBtn.textContent = 'EQUIPAR';
            els.skinEquipBtn.className = 'tech-btn tech-btn--primary';
            els.skinEquipBtn.disabled = false;
        }
    }

    function renderUpgradesGrid() {
        els.upgradesGrid.innerHTML = '';
        UPGRADES.forEach(upgrade => {
            const level = gameState.upgradeLevels[upgrade.id] || 0;
            const maxed = level >= upgrade.maxLevel;
            const cost = Math.floor(upgrade.baseCost * Math.pow(upgrade.costMult, level));
            const canAfford = gameState.coins >= cost;

            const div = document.createElement('div');
            div.className = 'tech-upgrade-card';
            div.innerHTML = `
                <div class="tech-upgrade-icon">${getUpgradeIcon(upgrade.id)}</div>
                <div class="tech-upgrade-info">
                    <span class="tech-upgrade-name">${upgrade.name}</span>
                    <span class="tech-upgrade-desc">${upgrade.desc} ${level > 0 ? ` (Nível ${level}/${upgrade.maxLevel})` : ''}</span>
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                    <span class="tech-upgrade-level">NÍVEL ${level}/${upgrade.maxLevel}</span>
                    <button class="tech-upgrade-btn" ${maxed || !canAfford ? 'disabled' : ''} data-upgrade="${upgrade.id}">
                        ${maxed ? 'MÁXIMO' : `${formatNumber(cost)} CR`}
                    </button>
                </div>
            `;

            const btn = div.querySelector('.tech-upgrade-btn');
            btn.addEventListener('click', () => buyUpgrade(upgrade.id));

            els.upgradesGrid.appendChild(div);
        });
    }

    function getUpgradeIcon(id) {
        const icons = {
            speedBoost: '⚡',
            scoreMult: '💯',
            coinMagnet: '🪙',
            xpBoost: '⭐',
            ghostTime: '👻',
            timeDilationPower: '⏱️',
            comboMaster: '🔗',
            wallPhaser: '👻',
            foodRadar: '📡',
            shieldProtocol: '🛡️'
        };
        return icons[id] || '⬆';
    }

    function buyUpgrade(upgradeId) {
        const upgrade = UPGRADES.find(u => u.id === upgradeId);
        if (!upgrade) return;

        const level = gameState.upgradeLevels[upgradeId] || 0;
        if (level >= upgrade.maxLevel) return;

        const cost = Math.floor(upgrade.baseCost * Math.pow(upgrade.costMult, level));
        if (gameState.coins < cost) {
            showToast('CRÉDITOS INSUFICIENTES');
            return;
        }

        gameState.coins -= cost;
        gameState.upgradeLevels[upgradeId] = level + 1;
        gameState.stats.upgradesBought++;
        saveGame();
        showToast(`${upgrade.name} MELHORADO PARA NÍVEL ${level + 1}!`);
        renderUpgradesGrid();

        // Challenge progress
        updateChallengeProgress('upgradesBought', gameState.stats.upgradesBought);
        updateStatsDisplay();
    }

    function renderChipsGrid() {
        els.chipsGrid.innerHTML = '';
        CHIPS.forEach(chip => {
            const equipped = gameState.equippedChips[chip.slot] === chip.id;
            const slotEquipped = gameState.equippedChips[chip.slot];

            const div = document.createElement('div');
            div.className = 'tech-chip-card' + (equipped ? ' equipped' : '');
            div.innerHTML = `
                <div class="tech-chip-icon">${getChipIcon(chip.id)}</div>
                <div class="tech-chip-name">${chip.name}</div>
                <div class="tech-chip-desc">${chip.desc}</div>
                <div class="tech-chip-stats">
                    <span class="tech-chip-slot">${chip.slot.toUpperCase()}</span>
                    <span class="tech-chip-slot">${formatNumber(chip.price)} CR</span>
                </div>
                <button class="tech-btn ${equipped ? 'tech-btn--secondary' : 'tech-btn--primary'}"
                        style="margin-top:8px;padding:8px 16px;font-size:0.7rem;"
                        data-chip="${chip.id}" ${equipped ? 'disabled' : ''}>
                    ${equipped ? 'EQUIPADO' : slotEquipped ? 'TROCAR' : 'EQUIPAR'}
                </button>
            `;

            const btn = div.querySelector('button');
            btn.addEventListener('click', () => equipChip(chip.id));

            els.chipsGrid.appendChild(div);
        });
    }

    function getChipIcon(id) {
        const icons = {
            chip_speed: '⚡',
            chip_score: '💯',
            chip_coin: '🪙',
            chip_xp: '⭐',
            chip_survival: '🛡️',
            chip_radar: '📡',
            chip_phase: '👻',
            chip_time: '⏱️',
            chip_combo: '🔗',
            chip_magnet: '🧲',
            chip_ghost: '👻',
            chip_overdrive: '🚀'
        };
        return icons[id] || '🔧';
    }

    function equipChip(chipId) {
        const chip = CHIPS.find(c => c.id === chipId);
        if (!chip) return;

        if (gameState.equippedChips[chip.slot] === chipId) return;

        // Check if player owns chip (for now, all chips are available if affordable)
        // In a full implementation, you'd track owned chips
        gameState.equippedChips[chip.slot] = chipId;
        saveGame();
        showToast(`${chip.name} EQUIPADO NO SLOT ${chip.slot.toUpperCase()}`);
        renderChipsGrid();
    }

    function renderRanking() {
        const mode = els.rankingMode.value;
        const scores = gameState.highScores[mode] || [];
        els.rankingList.innerHTML = '';

        if (scores.length === 0) {
            els.rankingList.innerHTML = '<div class="tech-ranking-empty">NENHUM REGISTRO NEURAL ENCONTRADO</div>';
            return;
        }

        scores.slice(0, 50).forEach((entry, index) => {
            const div = document.createElement('div');
            div.className = 'tech-ranking-item' + (index < 3 ? ' top-3' : '');
            div.innerHTML = `
                <span class="tech-ranking-rank">#${index + 1}</span>
                <span class="tech-ranking-name">${entry.name}</span>
                <span class="tech-ranking-score">${formatNumber(entry.score)}</span>
                <span class="tech-ranking-mode">${entry.difficulty}/${entry.mapMode}</span>
            `;
            els.rankingList.appendChild(div);
        });
    }

    function renderChallenges() {
        const container = els.challengesContent = els.challengesContent || document.getElementById('techChallengesContent');
        if (!container) return;

        container.innerHTML = '';

        initChallenges();

        // Daily Challenges
        const dailySection = document.createElement('div');
        dailySection.className = 'tech-challenge-section';
        dailySection.innerHTML = `
            <h3>DESAFIOS DIÁRIOS</h3>
            <div class="tech-challenge-list" id="techDailyList"></div>
            <button class="tech-challenge-reroll" id="techDailyReroll" ${gameState.dailyChallenges.rerolls >= 3 ? 'disabled' : ''}>
                <span>🔄</span>
                <span>RE-SORTEAR (100 CR) - ${3 - gameState.dailyChallenges.rerolls} RESTANTES</span>
            </button>
        `;
        container.appendChild(dailySection);

        // Weekly Challenges
        const weeklySection = document.createElement('div');
        weeklySection.className = 'tech-challenge-section weekly';
        weeklySection.innerHTML = `
            <h3>DESAFIOS SEMANAIS</h3>
            <div class="tech-challenge-list" id="techWeeklyList"></div>
        `;
        container.appendChild(weeklySection);

        // Missions
        const missionsSection = document.createElement('div');
        missionsSection.className = 'tech-challenge-section missions';
        missionsSection.innerHTML = `
            <h3>MISSÕES DA CAMPANHA</h3>
            <div class="tech-challenge-list" id="techMissionsList"></div>
            <div class="tech-mission-chain" id="techMissionChain"></div>
        `;
        container.appendChild(missionsSection);

        // Render daily challenges
        const dailyList = document.getElementById('techDailyList');
        gameState.dailyChallenges.list.forEach(c => {
            const card = document.createElement('div');
            card.className = 'tech-challenge-card' + (c.completed ? ' completed' : '') + (c.claimed ? ' claimed' : '');
            const progressPct = Math.min(100, (c.progress / c.target) * 100);
            card.innerHTML = `
                <div class="tech-challenge-header">
                    <div class="tech-challenge-info">
                        <div class="tech-challenge-name">${c.name}</div>
                        <div class="tech-challenge-desc">${c.desc}</div>
                    </div>
                    <div class="tech-challenge-progress">
                        <div class="tech-challenge-bar">
                            <div class="tech-challenge-fill" style="width: ${progressPct}%"></div>
                        </div>
                        <span class="tech-challenge-text">${c.progress}/${c.target}</span>
                    </div>
                </div>
                <div class="tech-challenge-reward">
                    <span class="tech-reward-item">${formatNumber(c.reward.coins)} CR</span>
                    <span class="tech-reward-item">${formatNumber(c.reward.xp)} XP</span>
                </div>
                ${c.completed && !c.claimed ? '<button class="tech-btn tech-btn--primary tech-challenge-btn" data-challenge-id="' + c.id + '" data-weekly="false">COLETAR</button>' : ''}
                ${c.claimed ? '<span style="color: var(--text-dim); font-size: 0.7rem;">RECOMPENSA COLETADA</span>' : ''}
            `;
            dailyList.appendChild(card);
        });

        // Render weekly challenges
        const weeklyList = document.getElementById('techWeeklyList');
        gameState.weeklyChallenges.list.forEach(c => {
            const card = document.createElement('div');
            card.className = 'tech-challenge-card' + (c.completed ? ' completed' : '') + (c.claimed ? ' claimed' : '');
            const progressPct = Math.min(100, (c.progress / c.target) * 100);
            card.innerHTML = `
                <div class="tech-challenge-header">
                    <div class="tech-challenge-info">
                        <div class="tech-challenge-name">${c.name}</div>
                        <div class="tech-challenge-desc">${c.desc}</div>
                    </div>
                    <div class="tech-challenge-progress">
                        <div class="tech-challenge-bar">
                            <div class="tech-challenge-fill" style="width: ${progressPct}%"></div>
                        </div>
                        <span class="tech-challenge-text">${c.progress}/${c.target}</span>
                    </div>
                </div>
                <div class="tech-challenge-reward">
                    <span class="tech-reward-item">${formatNumber(c.reward.coins)} CR</span>
                    <span class="tech-reward-item">${formatNumber(c.reward.xp)} XP</span>
                </div>
                ${c.completed && !c.claimed ? '<button class="tech-btn tech-btn--primary tech-challenge-btn" data-challenge-id="' + c.id + '" data-weekly="true">COLETAR</button>' : ''}
                ${c.claimed ? '<span style="color: var(--text-dim); font-size: 0.7rem;">RECOMPENSA COLETADA</span>' : ''}
            `;
            weeklyList.appendChild(card);
        });

        // Render missions
        const missionsList = document.getElementById('techMissionsList');
        const missionChain = document.getElementById('techMissionChain');

        // Group missions by chain
        const chains = {};
        MISSIONS.forEach(m => {
            if (!chains[m.id.split('_')[1] || 'main']) {
                chains[m.id.split('_')[1] || 'main'] = [];
            }
            chains[m.id.split('_')[1] || 'main'].push(m);
        });

        Object.values(chains).forEach(chain => {
            chain.forEach(m => {
                const missionState = gameState.missions[m.id];
                if (!missionState) return;

                const card = document.createElement('div');
                card.className = 'tech-challenge-card' + (missionState.completed ? ' completed' : '') + (missionState.claimed ? ' claimed' : '') + (!missionState.unlocked ? ' locked' : '');
                const progressPct = Math.min(100, ((missionState.progress || 0) / m.target) * 100);

                if (!missionState.unlocked) {
                    card.innerHTML = `
                        <div class="tech-challenge-header">
                            <div class="tech-challenge-info">
                                <div class="tech-challenge-name">${m.name} <span style="color: var(--text-dim); font-weight: 400;">(BLOQUEADA)</span></div>
                                <div class="tech-challenge-desc">${m.desc}</div>
                            </div>
                        </div>
                    `;
                } else {
                    card.innerHTML = `
                        <div class="tech-challenge-header">
                            <div class="tech-challenge-info">
                                <div class="tech-challenge-name">${m.name}</div>
                                <div class="tech-challenge-desc">${m.desc}</div>
                            </div>
                            <div class="tech-challenge-progress">
                                <div class="tech-challenge-bar">
                                    <div class="tech-challenge-fill" style="width: ${progressPct}%"></div>
                                </div>
                                <span class="tech-challenge-text">${missionState.progress || 0}/${m.target}</span>
                            </div>
                        </div>
                        <div class="tech-challenge-reward">
                            <span class="tech-reward-item">${formatNumber(m.reward.coins)} CR</span>
                            <span class="tech-reward-item">${formatNumber(m.reward.xp)} XP</span>
                        </div>
                        ${missionState.completed && !missionState.claimed ? '<button class="tech-btn tech-btn--primary tech-challenge-btn" data-mission-id="' + m.id + '">COLETAR</button>' : ''}
                        ${missionState.claimed ? '<span style="color: var(--text-dim); font-size: 0.7rem;">RECOMPENSA COLETADA</span>' : ''}
                    `;
                }
                missionsList.appendChild(card);
            });
        });

        // Render mission chain visualization
        const mainChain = MISSIONS.filter(m => !m.id.includes('endless') && !m.id.includes('skins'));
        let chainHtml = '<strong style="color: var(--text-muted); font-size: 0.7rem;">CADEIA PRINCIPAL: </strong>';
        mainChain.forEach(m => {
            const missionState = gameState.missions[m.id];
            if (!missionState) return;
            chainHtml += `<span class="tech-mission-link ${missionState.completed ? 'completed' : ''} ${missionState.unlocked && !missionState.completed ? 'active' : ''}" title="${m.name}">${m.id.replace('mission_', 'M')}</span>`;
        });
        missionChain.innerHTML = chainHtml;

        // Add event listeners for claim buttons
        container.querySelectorAll('.tech-challenge-btn[data-challenge-id]').forEach(btn => {
            btn.addEventListener('click', () => {
                const challengeId = btn.dataset.challengeId;
                const isWeekly = btn.dataset.weekly === 'true';
                const list = isWeekly ? gameState.weeklyChallenges.list : gameState.dailyChallenges.list;
                const challenge = list.find(c => c.id === challengeId);
                if (challenge && challenge.completed && !challenge.claimed) {
                    claimChallengeReward(challenge, isWeekly);
                    renderChallenges();
                }
            });
        });

        container.querySelectorAll('.tech-challenge-btn[data-mission-id]').forEach(btn => {
            btn.addEventListener('click', () => {
                const missionId = btn.dataset.missionId;
                claimMissionReward(missionId);
                renderChallenges();
            });
        });

        // Reroll button
        const rerollBtn = document.getElementById('techDailyReroll');
        if (rerollBtn) {
            rerollBtn.addEventListener('click', () => {
                checkDailyChallengeReroll();
                renderChallenges();
            });
        }
    }

    function updateStatsDisplay() {
        const coins = formatNumber(gameState.coins);
        const level = gameState.level;

        [els.menuCoins, els.settingsCoins, els.upgradesCoins].forEach(el => {
            if (el) el.textContent = coins;
        });
        [els.menuLevel, els.settingsLevel, els.upgradesLevel].forEach(el => {
            if (el) el.textContent = level;
        });
    }

    function updateModToggles() {
        els.modOverclock.checked = gameState.activeMods.overclock;
        els.modGhost.checked = gameState.activeMods.ghost;
        els.modMultiplier.checked = gameState.activeMods.multiplier;
        els.modTimeDilation.checked = gameState.activeMods.timeDilation;
    }

    function updateActiveModsDisplay() {
        const active = Object.entries(gameState.activeMods)
            .filter(([_, v]) => v)
            .map(([k]) => k.toUpperCase());
        els.activeMods.textContent = active.length > 0 ? active.join(', ') : 'NENHUM';
    }

    // =========================================================================
    // GAME LOGIC
    // =========================================================================

    function generateWalls() {
        gameState.walls = [];
        const mode = MAP_MODES[gameState.selectedMapMode];

        if (!mode.walls) return;

        if (mode.maze) {
            generateMaze();
        } else if (mode.spiral) {
            generateSpiral();
        } else if (mode.cross) {
            generateCross();
        } else {
            generateRandomWalls(mode.wallCount || 8);
        }
    }

    function generateRandomWalls(count) {
        const attempts = 100;
        let placed = 0;

        for (let i = 0; i < attempts && placed < count; i++) {
            const length = 5 + Math.floor(Math.random() * 10);
            const horizontal = Math.random() > 0.5;
            const x = 2 + Math.floor(Math.random() * (GRID_SIZE - length - 4));
            const y = 2 + Math.floor(Math.random() * (GRID_SIZE - 4));

            // Check overlap with snake start position
            const snakeStartX = Math.floor(GRID_SIZE / 2);
            const snakeStartY = Math.floor(GRID_SIZE / 2);
            let overlaps = false;

            for (let j = 0; j < length; j++) {
                const wx = horizontal ? x + j : x;
                const wy = horizontal ? y : y + j;
                if (Math.abs(wx - snakeStartX) < 4 && Math.abs(wy - snakeStartY) < 4) {
                    overlaps = true;
                    break;
                }
            }

            if (!overlaps) {
                for (let j = 0; j < length; j++) {
                    gameState.walls.push({ x: horizontal ? x + j : x, y: horizontal ? y : y + j });
                }
                placed++;
            }
        }
    }

    function generateMaze() {
        // Simple maze generation using recursive backtracking
        const cellSize = 3;
        const cols = Math.floor(GRID_SIZE / cellSize);
        const rows = Math.floor(GRID_SIZE / cellSize);
        const maze = Array(rows).fill(null).map(() => Array(cols).fill(1)); // 1 = wall

        function carve(cx, cy) {
            maze[cy][cx] = 0;
            const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]].sort(() => Math.random() - 0.5);
            for (const [dx, dy] of dirs) {
                const nx = cx + dx * 2;
                const ny = cy + dy * 2;
                if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && maze[ny][nx] === 1) {
                    maze[cy + dy][cx + dx] = 0;
                    carve(nx, ny);
                }
            }
        }

        carve(1, 1);

        // Convert to walls
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                if (maze[y][x] === 1) {
                    for (let dy = 0; dy < cellSize; dy++) {
                        for (let dx = 0; dx < cellSize; dx++) {
                            const wx = x * cellSize + dx;
                            const wy = y * cellSize + dy;
                            if (wx < GRID_SIZE && wy < GRID_SIZE) {
                                gameState.walls.push({ x: wx, y: wy });
                            }
                        }
                    }
                }
            }
        }

        // Ensure snake start area is clear
        const startX = Math.floor(GRID_SIZE / 2);
        const startY = Math.floor(GRID_SIZE / 2);
        gameState.walls = gameState.walls.filter(w =>
            Math.abs(w.x - startX) > 3 || Math.abs(w.y - startY) > 3
        );
    }

    function generateSpiral() {
        const centerX = Math.floor(GRID_SIZE / 2);
        const centerY = Math.floor(GRID_SIZE / 2);
        let x = centerX;
        let y = centerY;
        let step = 1;
        let dir = 0; // 0=right, 1=down, 2=left, 3=up
        const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];

        // Create gaps in the spiral every 8 steps for playability
        let gapCounter = 0;
        const GAP_INTERVAL = 8;

        for (let i = 0; i < GRID_SIZE * 2; i++) {
            for (let s = 0; s < step; s++) {
                if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
                    // Skip center area
                    if (Math.abs(x - centerX) > 3 || Math.abs(y - centerY) > 3) {
                        // Add gaps for playability
                        gapCounter++;
                        if (gapCounter % GAP_INTERVAL !== 0) {
                            gameState.walls.push({ x, y });
                        }
                    }
                }
                x += dirs[dir][0];
                y += dirs[dir][1];
                if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) break;
            }
            dir = (dir + 1) % 4;
            if (dir % 2 === 0) step++;
            if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) break;
        }
    }

    function generateCross() {
        const mid = Math.floor(GRID_SIZE / 2);
        const thickness = 2;

        // Horizontal bar
        for (let x = 0; x < GRID_SIZE; x++) {
            for (let t = 0; t < thickness; t++) {
                const y = mid - Math.floor(thickness / 2) + t;
                if (Math.abs(x - mid) > 4) { // Gap in middle
                    gameState.walls.push({ x, y });
                }
            }
        }

        // Vertical bar
        for (let y = 0; y < GRID_SIZE; y++) {
            for (let t = 0; t < thickness; t++) {
                const x = mid - Math.floor(thickness / 2) + t;
                if (Math.abs(y - mid) > 4) { // Gap in middle
                    gameState.walls.push({ x, y });
                }
            }
        }
    }

    function spawnFood() {
        const occupied = new Set();
        gameState.snake.forEach(s => occupied.add(`${s.x},${s.y}`));
        gameState.walls.forEach(w => occupied.add(`${w.x},${w.y}`));

        const empty = [];
        for (let x = 0; x < GRID_SIZE; x++) {
            for (let y = 0; y < GRID_SIZE; y++) {
                if (!occupied.has(`${x},${y}`)) {
                    empty.push({ x, y });
                }
            }
        }

        if (empty.length === 0) return;

        // Chip magnet - prefer food closer to snake head (within 3 cells)
        let food;
        if (gameState.equippedChips.memory === 'chip_magnet' && gameState.snake.length > 0) {
            const head = gameState.snake[0];
            // Sort by distance to head, prefer closer food
            empty.sort((a, b) => {
                const distA = Math.abs(a.x - head.x) + Math.abs(a.y - head.y);
                const distB = Math.abs(b.x - head.x) + Math.abs(b.y - head.y);
                return distA - distB;
            });
            // Pick from closest 20% of empty cells
            const closeCount = Math.max(1, Math.floor(empty.length * 0.2));
            food = empty[Math.floor(Math.random() * closeCount)];
        } else {
            food = empty[Math.floor(Math.random() * empty.length)];
        }
        gameState.food = food;

        // Spawn next food for radar chip
        const remaining = empty.filter(e => e.x !== food.x || e.y !== food.y);
        if (remaining.length > 0) {
            gameState.nextFood = remaining[Math.floor(Math.random() * remaining.length)];
        }
    }

    function isWall(x, y) {
        return gameState.walls.some(w => w.x === x && w.y === y);
    }

    function checkCollision(x, y) {
        // Grid boundary collision (unless ghost mode)
        if (!(gameState.activeMods.ghost && gameState.ghostTimer > 0)) {
            if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) {
                return true;
            }
        }

        // Wall collision
        if (isWall(x, y)) {
            if (gameState.activeMods.ghost && gameState.ghostTimer > 0) {
                return false; // Ghost mode allows passing
            }
            // Wall Phaser upgrade - chance to phase through walls
            const wallPhaserLevel = gameState.upgradeLevels.wallPhaser || 0;
            if (wallPhaserLevel > 0 && Math.random() < wallPhaserLevel * 0.15) {
                showEventToast('FASE WALL ATIVADO - PAREDE ATRAVESSADA!');
                return false;
            }
            if (gameState.equippedChips.core === 'chip_phase' && !gameState.phaseWallUsed) {
                gameState.phaseWallUsed = true;
                showEventToast('CHIP FASE ATIVADO - PAREDE ATRAVESSADA!');
                return false;
            }
            // Shield Protocol - absorbs one fatal collision
            if (gameState.shieldActive && !gameState.shieldUsed) {
                gameState.shieldUsed = true;
                gameState.shieldActive = false;
                showEventToast('PROTOCOLO ESCUDO ATIVADO - COLISÃO ABSORVIDA!');
                return false;
            }
            return true;
        }

        // Self collision
        if (gameState.snake.some((s, i) => i > 0 && s.x === x && s.y === y)) {
            // Shield Protocol - absorbs one fatal collision
            if (gameState.shieldActive && !gameState.shieldUsed) {
                gameState.shieldUsed = true;
                gameState.shieldActive = false;
                showEventToast('PROTOCOLO ESCUDO ATIVADO - COLISÃO ABSORVIDA!');
                return false;
            }
            return true;
        }

        return false;
    }

    function wrapPosition(pos) {
        // Ghost mode wraps around
        if (gameState.activeMods.ghost && gameState.ghostTimer > 0) {
            if (pos.x < 0) pos.x = GRID_SIZE - 1;
            if (pos.x >= GRID_SIZE) pos.x = 0;
            if (pos.y < 0) pos.y = GRID_SIZE - 1;
            if (pos.y >= GRID_SIZE) pos.y = 0;
        }
        return pos;
    }

    function startGame(mode = false) {
        const difficulty = DIFFICULTIES[gameState.selectedDifficulty];
        const mapMode = MAP_MODES[gameState.selectedMapMode];
        const isCampaign = mode === true;
        const isEndless = mode === 'endless';

        gameState.isPlaying = true;
        gameState.isPaused = false;
        gameState.isCampaign = isCampaign;
        gameState.isEndless = isEndless;
        gameState.score = 0;
        gameState.time = 0;
        gameState.snake = [
            { x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) },
            { x: Math.floor(GRID_SIZE / 2) - 1, y: Math.floor(GRID_SIZE / 2) },
            { x: Math.floor(GRID_SIZE / 2) - 2, y: Math.floor(GRID_SIZE / 2) }
        ];
        gameState.direction = { x: 1, y: 0 };
        gameState.nextDirection = { x: 1, y: 0 };
        gameState.walls = [];
        gameState.baseGameSpeed = difficulty.speed;
        gameState.gameSpeed = difficulty.speed;
        gameState.lastMoveTime = performance.now();
        gameState.combo = 0;
        gameState.lastFoodTime = performance.now();
        gameState.ghostActive = false;
        gameState.ghostTimer = 0;
        gameState.timeDilationActive = false;
        gameState.timeDilationTimer = 0;
        gameState.phaseWallUsed = false;
        gameState.extraLifeUsed = false;
        gameState.timeFreezeTimer = 0;
        gameState.shieldActive = (gameState.upgradeLevels.shieldProtocol || 0) > 0;
        gameState.shieldUsed = false;

        // Endless mode: no walls, progressive speed
        if (isEndless) {
            gameState.activeMods.overclock = true;
        }

        // Track games played for endless mode
        if (isEndless) {
            gameState.stats.gamesPlayed++;
            updateChallengeProgress('gamesPlayed', 1);
        }

        // Initialize challenges
        initChallenges();

        generateWalls();
        spawnFood();

        // Apply chips
        if (gameState.equippedChips.core === 'chip_time') {
            gameState.timeFreezeTimer = 0; // Will activate on food eat
        }

        // Show countdown
        gameState.countdown = 3;
        gameState.countdownActive = true;
        showCountdown(3);

        let count = 3;
        const countdownInterval = setInterval(() => {
            count--;
            if (count > 0) {
                showCountdown(count);
            } else {
                hideCountdown();
                gameState.countdownActive = false;
                clearInterval(countdownInterval);
                gameLoop();
            }
        }, 1000);

        showScreen('techGame');
        updateGameHUD();
        updateActiveModsDisplay();

        // Start game loop
        if (gameState.animationId) cancelAnimationFrame(gameState.animationId);
        gameState.animationId = requestAnimationFrame(gameLoop);
    }

    function gameLoop(timestamp) {
        if (!gameState.isPlaying || gameState.isPaused || gameState.countdownActive) {
            gameState.animationId = requestAnimationFrame(gameLoop);
            return;
        }

        // FPS Calculation - Priority 2
        gameState.fpsFrames++;
        if (timestamp - gameState.fpsLastTime >= 1000) {
            gameState.fps = gameState.fpsFrames;
            gameState.fpsFrames = 0;
            gameState.fpsLastTime = timestamp;
            updateFPSCounter();
        }

        const deltaTime = timestamp - gameState.lastMoveTime;
        const effectiveSpeed = gameState.timeDilationActive ? gameState.gameSpeed * 3 : gameState.gameSpeed;

        if (deltaTime >= effectiveSpeed) {
            moveSnake();
            gameState.lastMoveTime = timestamp;
        }

        // Update timers
        updateTimers(deltaTime);

        // Update particles
        updateParticles(deltaTime);

        // Render
        renderGame();

        gameState.animationId = requestAnimationFrame(gameLoop);
    }

    function updateFPSCounter() {
        if (!els.fpsCounter) return;
        const fps = gameState.fps;
        els.fpsCounter.textContent = `FPS: ${fps}`;
        els.fpsCounter.className = 'tech-fps';
        if (fps >= 55) els.fpsCounter.classList.add('high');
        else if (fps >= 30) els.fpsCounter.classList.add('medium');
        else els.fpsCounter.classList.add('low');
    }

    function updateTimers(deltaTime) {
        // Game time
        if (!gameState.timeDilationActive) {
            gameState.time += deltaTime / 1000;
        } else {
            gameState.time += deltaTime / 3000; // Slower time
        }

        // Update time displays in real-time
        if (els.time) {
            els.time.textContent = formatTime(Math.floor(gameState.time));
        }
        if (gameState.isCampaign && els.campaignTimer) {
            els.campaignTimer.textContent = formatTime(Math.floor(gameState.time));
        }

        // Ghost timer - extended by chip_ghost
        if (gameState.ghostTimer > 0) {
            gameState.ghostTimer -= deltaTime;
            // Track ghost time for challenges
            gameState.stats.ghostTimeTotal += deltaTime;
            if (gameState.ghostTimer <= 0) {
                gameState.ghostTimer = 0;
                gameState.activeMods.ghost = false;
                showEventToast('GHOST PROTOCOL DESATIVADO');
            }
        }

        // Time dilation
        if (gameState.timeDilationTimer > 0) {
            gameState.timeDilationTimer -= deltaTime;
            if (gameState.timeDilationTimer <= 0) {
                gameState.timeDilationTimer = 0;
                gameState.timeDilationActive = false;
                showEventToast('DILATAÇÃO TEMPORAL FINALIZADA');
            }
        }

        // Time freeze
        if (gameState.timeFreezeTimer > 0) {
            gameState.timeFreezeTimer -= deltaTime;
        }

        // Overclock - gradually increase speed, boosted by chip_overdrive
        if (gameState.activeMods.overclock) {
            const overdriveBoost = gameState.equippedChips.core === 'chip_overdrive' ? 0.25 : 0;
            const baseSpeed = gameState.baseGameSpeed * (1 - overdriveBoost);
            gameState.gameSpeed = Math.max(MIN_SPEED, baseSpeed - gameState.score * 0.05);
        }

        // Event toast timer
        if (gameState.eventToastTimer > 0) {
            gameState.eventToastTimer -= deltaTime;
            if (gameState.eventToastTimer <= 0) {
                els.eventToastEl.classList.remove('visible');
            }
        }
    }

    function moveSnake() {
        const head = { ...gameState.snake[0] };
        gameState.direction = { ...gameState.nextDirection };
        head.x += gameState.direction.x;
        head.y += gameState.direction.y;

        // Wrap only for ghost mode - otherwise walls/boundaries are solid
        if (gameState.activeMods.ghost && gameState.ghostTimer > 0) {
            head.x = (head.x + GRID_SIZE) % GRID_SIZE;
            head.y = (head.y + GRID_SIZE) % GRID_SIZE;
        }

        // Check collision
        if (checkCollision(head.x, head.y)) {
            gameOver();
            return;
        }

        gameState.snake.unshift(head);

        // Check food
        if (head.x === gameState.food.x && head.y === gameState.food.y) {
            eatFood();
        } else {
            gameState.snake.pop();
        }

        updateGameHUD();
    }

    function eatFood() {
        const difficulty = DIFFICULTIES[gameState.selectedDifficulty];
        const now = performance.now();
        const timeSinceLastFood = now - gameState.lastFoodTime;
        gameState.lastFoodTime = now;

        // Combo system - extended window from comboMaster upgrade
        const comboWindow = 3000 + (gameState.upgradeLevels.comboMaster || 0) * 1000;
        const comboMultBonus = (gameState.upgradeLevels.comboMaster || 0) * 0.05;
        if (timeSinceLastFood < comboWindow) {
            gameState.combo++;
        } else {
            gameState.combo = 1;
        }

        // Base points
        let points = 10 * difficulty.scoreMult;
        points *= (1 + (gameState.upgradeLevels.scoreMult || 0) * 0.1);
        points *= (1 + gameState.combo * (0.1 + comboMultBonus));

        // Chip combo boost
        if (gameState.equippedChips.processor === 'chip_combo') {
            points *= 1.5;
        }

        // Multiplier mod
        if (gameState.activeMods.multiplier) {
            points *= 2;
        }

        // Chip score boost
        if (gameState.equippedChips.processor === 'chip_score') {
            points *= 1.2;
        }

        points = Math.floor(points);
        gameState.score += points;

        // Coins
        let coins = 1;
        coins *= (1 + (gameState.upgradeLevels.coinMagnet || 0) * 0.2);
        if (gameState.equippedChips.memory === 'chip_coin') {
            coins *= 1.25;
        }
        coins = Math.floor(coins);
        gameState.coins += coins;

        // XP
        let xp = 5;
        xp *= (1 + (gameState.upgradeLevels.xpBoost || 0) * 0.15);
        if (gameState.equippedChips.memory === 'chip_xp') {
            xp *= 1.3;
        }
        xp = Math.floor(xp);
        gameState.xp += xp;

        checkLevelUp();

        // Spawn new food - chip_magnet attracts food
        spawnFood();

        // Chip magnet - attract food within 3 cells (handled in spawnFood)

        // Particle effect
        const canvas = els.gameCanvas;
        const rect = canvas.getBoundingClientRect();
        const cellSize = rect.width / GRID_SIZE;
        const px = (gameState.food.x + 0.5) * cellSize;
        const py = (gameState.food.y + 0.5) * cellSize;
        const theme = THEMES[gameState.selectedTheme];
        addParticles(px, py, theme.colors[0], 15);

        // Screen shake
        screenShake(3, 50);

        // Event toast
        let msg = `+${points} PTS`;
        if (gameState.combo > 1) msg += ` x${gameState.combo} COMBO!`;
        showEventToast(msg);

        // Time dilation mod
        if (gameState.activeMods.timeDilation) {
            gameState.timeDilationActive = true;
            const duration = 2000 + (gameState.upgradeLevels.timeDilationPower || 0) * 1000;
            gameState.timeDilationTimer = duration;
        }

        // Chip ghost - extend ghost protocol when eating food
        if (gameState.activeMods.ghost && gameState.ghostTimer > 0 && gameState.equippedChips.core === 'chip_ghost') {
            gameState.ghostTimer += 3000; // Extend by 3 seconds
            showEventToast('CHIP FANTASMA - GHOST ESTENDIDO!');
        }

        // Time freeze chip
        if (gameState.equippedChips.core === 'chip_time') {
            gameState.timeFreezeTimer = 3000;
        }

        // Check campaign victory
        if (gameState.isCampaign) {
            const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
            if (level && gameState.score >= level.target) {
                campaignVictory();
            }
        }

        // Challenge progress tracking
        updateChallengeProgress('food', 1);
        updateChallengeProgress('score', points);
        if (gameState.combo >= 5) {
            updateChallengeProgress('combo', gameState.combo);
        }
    }

    function checkLevelUp() {
        while (gameState.xp >= gameState.xpToNext) {
            gameState.xp -= gameState.xpToNext;
            gameState.level++;
            gameState.xpToNext = Math.floor(gameState.xpToNext * 1.5);
            showToast(`NÍVEL ${gameState.level} ALCANÇADO!`);
        }
        updateStatsDisplay();
    }

    function updateParticles(deltaTime) {
        for (let i = gameState.particles.length - 1; i >= 0; i--) {
            const p = gameState.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            p.vx *= 0.98;
            p.vy *= 0.98;
            if (p.life <= 0) {
                gameState.particles.splice(i, 1);
            }
        }
    }

    function renderGame() {
        const canvas = els.gameCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        // Resize canvas to fill container
        const wrap = els.wrap;
        const wrapRect = wrap.getBoundingClientRect();
        const size = Math.min(wrapRect.width, wrapRect.height);

        canvas.width = size * dpr;
        canvas.height = size * dpr;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        ctx.scale(dpr, dpr);

        const cellSize = size / GRID_SIZE;
        const theme = THEMES[gameState.selectedTheme];
        const skin = SKINS.find(s => s.id === gameState.equippedSkin) || SKINS[0];

        // Clear with screen shake
        ctx.save();
        if (gameState.screenShake > 0) {
            ctx.translate(
                (Math.random() - 0.5) * gameState.screenShake,
                (Math.random() - 0.5) * gameState.screenShake
            );
        }

        // Background grid
        ctx.fillStyle = '#030712';
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= size; x += cellSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, size);
            ctx.stroke();
        }
        for (let y = 0; y <= size; y += cellSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(size, y);
            ctx.stroke();
        }

        // Draw walls - optimized: batch shadow operations
        ctx.fillStyle = theme.colors[1];
        // First pass: draw all walls without shadow
        gameState.walls.forEach(w => {
            const x = w.x * cellSize;
            const y = w.y * cellSize;
            const padding = 1;
            ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2);
        });
        // Second pass: draw all walls with shadow (batched)
        ctx.shadowColor = theme.colors[0];
        ctx.shadowBlur = 4;
        gameState.walls.forEach(w => {
            const x = w.x * cellSize;
            const y = w.y * cellSize;
            const padding = 1;
            ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2);
        });
        ctx.shadowBlur = 0;

        // Draw next food (radar chip or foodRadar upgrade)
        const hasRadar = gameState.equippedChips.core === 'chip_radar' || (gameState.upgradeLevels.foodRadar || 0) > 0;
        if (hasRadar && gameState.nextFood) {
            const nx = gameState.nextFood.x * cellSize + cellSize / 2;
            const ny = gameState.nextFood.y * cellSize + cellSize / 2;
            const pulse = 4 + Math.sin(now / 200) * 2;
            const radarColor = theme.colors[2] || '#00ff88';

            // Optimized: draw pulsing rings instead of dashed line
            for (let i = 0; i < 3; i++) {
                const ringRadius = cellSize * 0.4 + i * 6 + Math.sin(now / 150 + i) * 3;
                ctx.strokeStyle = radarColor;
                ctx.lineWidth = 2;
                ctx.globalAlpha = 0.5 - i * 0.1;
                ctx.beginPath();
                ctx.arc(nx, ny, ringRadius, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;

            // Draw direction arrow from head to next food
            if (gameState.snake.length > 0) {
                const head = gameState.snake[0];
                const hx = head.x * cellSize + cellSize / 2;
                const hy = head.y * cellSize + cellSize / 2;
                const angle = Math.atan2(ny - hy, nx - hx);
                const arrowLen = cellSize * 1.5;
                ctx.strokeStyle = radarColor;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(hx, hy);
                ctx.lineTo(hx + Math.cos(angle) * arrowLen, hy + Math.sin(angle) * arrowLen);
                ctx.stroke();
                // Arrow head
                ctx.beginPath();
                ctx.moveTo(hx + Math.cos(angle) * arrowLen, hy + Math.sin(angle) * arrowLen);
                ctx.lineTo(hx + Math.cos(angle - 0.5) * arrowLen * 0.5, hy + Math.sin(angle - 0.5) * arrowLen * 0.5);
                ctx.lineTo(hx + Math.cos(angle + 0.5) * arrowLen * 0.5, hy + Math.sin(angle + 0.5) * arrowLen * 0.5);
                ctx.closePath();
                ctx.fillStyle = radarColor;
                ctx.fill();
            }
        }

        // Draw food - optimized: no gradient creation, simple two-circle glow effect
        const fx = gameState.food.x * cellSize + cellSize / 2;
        const fy = gameState.food.y * cellSize + cellSize / 2;
        const foodPulse = cellSize * 0.35 + Math.sin(performance.now() / 150) * cellSize * 0.05;
        const foodColor = theme.colors[2] || '#00ff88';

        // Outer glow (replaces radial gradient)
        ctx.fillStyle = foodColor;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(fx, fy, foodPulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Food core with shadow
        ctx.shadowColor = foodColor;
        ctx.shadowBlur = 8;
        ctx.fillStyle = foodColor;
        ctx.beginPath();
        ctx.arc(fx, fy, cellSize * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Draw snake - optimized: pre-compute animated colors once per frame
        const now = performance.now();
        const isGhostMode = gameState.activeMods.ghost && gameState.ghostTimer > 0;
        const ghostAlpha = isGhostMode ? (0.5 + Math.sin(now / 100) * 0.2) : 1;

        // Pre-compute animated skin colors for all segments
        const segmentColors = [];
        const segmentAlphas = [];
        const segmentShadows = [];

        if (skin.type === 'animated') {
            const headRgb = hexToRgb(skin.colors.head);
            const bodyRgb = hexToRgb(skin.colors.body[0]);
            gameState.snake.forEach((_, index) => {
                const pulse = (Math.sin(now / 200 * 4 + index) + 1) / 2;
                const r = Math.round(headRgb[0] * pulse + bodyRgb[0] * (1 - pulse));
                const g = Math.round(headRgb[1] * pulse + bodyRgb[1] * (1 - pulse));
                const b = Math.round(headRgb[2] * pulse + bodyRgb[2] * (1 - pulse));
                segmentColors[index] = `rgb(${r}, ${g}, ${b})`;
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        } else if (skin.type === 'pulse') {
            const headRgb = hexToRgb(skin.colors.head);
            gameState.snake.forEach((_, index) => {
                const pulsePhase = (now / 150 + index * 0.5) % (Math.PI * 2);
                const pulseIntensity = (Math.sin(pulsePhase) + 1) / 2;
                const bodyRgb = hexToRgb(skin.colors.body[index % skin.colors.body.length]);
                const r = Math.round(headRgb[0] * pulseIntensity + bodyRgb[0] * (1 - pulseIntensity));
                const g = Math.round(headRgb[1] * pulseIntensity + bodyRgb[1] * (1 - pulseIntensity));
                const b = Math.round(headRgb[2] * pulseIntensity + bodyRgb[2] * (1 - pulseIntensity));
                segmentColors[index] = `rgb(${r}, ${g}, ${b})`;
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        } else if (skin.type === 'rainbow') {
            gameState.snake.forEach((_, index) => {
                const hue = (now / 10 + index * 30) % 360;
                segmentColors[index] = `hsl(${hue}, 100%, 50%)`;
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        } else if (skin.type === 'ghost') {
            gameState.snake.forEach((_, index) => {
                segmentColors[index] = index === 0 ? skin.colors.head : skin.colors.body[index % skin.colors.body.length];
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        } else if (skin.type === 'quantum') {
            gameState.snake.forEach((_, index) => {
                const quantumPhase = (now / 200 + index * 0.4) % (Math.PI * 2);
                const colorIndex = Math.floor((Math.sin(quantumPhase) + 1) / 2 * (skin.colors.body.length - 0.001));
                segmentColors[index] = skin.colors.body[colorIndex];
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        } else {
            // Static skins (omega, default, gold, etc.)
            gameState.snake.forEach((_, index) => {
                segmentColors[index] = index === 0 ? skin.colors.head : skin.colors.body[index % skin.colors.body.length];
                segmentAlphas[index] = ghostAlpha;
                segmentShadows[index] = index === 0 ? 12 : 6;
            });
        }

        // Render snake with pre-computed colors
        gameState.snake.forEach((segment, index) => {
            const x = segment.x * cellSize + cellSize / 2;
            const y = segment.y * cellSize + cellSize / 2;
            const segmentSize = cellSize * 0.45;

            ctx.globalAlpha = segmentAlphas[index];
            ctx.fillStyle = segmentColors[index];
            ctx.shadowColor = segmentColors[index];
            ctx.shadowBlur = segmentShadows[index];
            ctx.beginPath();
            ctx.arc(x, y, segmentSize, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.globalAlpha = 1;

            // Head eyes
            if (index === 0) {
                ctx.fillStyle = '#030712';
                const eyeOffset = segmentSize * 0.3;
                const eyeSize = segmentSize * 0.15;
                const dir = gameState.direction;
                ctx.beginPath();
                ctx.arc(x + dir.y * eyeOffset - dir.x * eyeOffset, y + dir.x * eyeOffset + dir.y * eyeOffset, eyeSize, 0, Math.PI * 2);
                ctx.arc(x - dir.y * eyeOffset - dir.x * eyeOffset, y - dir.x * eyeOffset + dir.y * eyeOffset, eyeSize, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Draw particles
        gameState.particles.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        // Time freeze indicator
        if (gameState.timeFreezeTimer > 0) {
            ctx.fillStyle = 'rgba(0, 240, 255, 0.1)';
            ctx.fillRect(0, 0, size, size);
            ctx.font = 'bold 20px Orbitron';
            ctx.fillStyle = theme.colors[0];
            ctx.textAlign = 'center';
            ctx.fillText('⏱️ TEMPO CONGELADO', size / 2, 30);
        }

        ctx.restore();
    }

    function updateGameHUD() {
        els.score.textContent = formatNumber(gameState.score);
        els.time.textContent = formatTime(Math.floor(gameState.time));
        els.gameLevel.textContent = gameState.isCampaign ? gameState.currentCampaignLevel : gameState.level;
        els.gameDifficulty.textContent = DIFFICULTIES[gameState.selectedDifficulty].name;

        if (gameState.isCampaign) {
            const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
            if (level) {
                els.hudObjective.style.display = 'flex';
                els.objectiveText.textContent = `${formatNumber(gameState.score)} / ${formatNumber(level.target)}`;

                // Show campaign timer
                els.hudCampaignTimer.style.display = 'flex';
                els.campaignTimer.textContent = formatTime(Math.floor(gameState.time));
            }
        } else {
            els.hudObjective.style.display = 'none';
            els.hudCampaignTimer.style.display = 'none';
        }
    }

    function pauseGame() {
        if (!gameState.isPlaying || gameState.isPaused) return;
        gameState.isPaused = true;
        els.pauseScore.textContent = formatNumber(gameState.score);
        els.pauseTime.textContent = formatTime(Math.floor(gameState.time));
        els.overlay.classList.add('visible');
    }

    function resumeGame() {
        if (!gameState.isPlaying || !gameState.isPaused) return;
        gameState.isPaused = false;
        els.overlay.classList.remove('visible');
        gameState.lastMoveTime = performance.now();
    }

    function restartGame() {
        stopGame();
        if (gameState.isEndless) {
            startGame('endless');
        } else {
            startGame(gameState.isCampaign);
        }
    }

    function goToMenu() {
        stopGame();
        showScreen('techMenu');
    }

    function stopGame() {
        gameState.isPlaying = false;
        gameState.isPaused = false;
        gameState.countdownActive = false;
        if (gameState.animationId) {
            cancelAnimationFrame(gameState.animationId);
            gameState.animationId = null;
        }
        hideCountdown();
        els.overlay.classList.remove('visible');
        els.eventToastEl.classList.remove('visible');
    }

    function gameOver() {
        stopGame();
        screenShake(15, 300);

        const difficulty = DIFFICULTIES[gameState.selectedDifficulty];
        const mapMode = MAP_MODES[gameState.selectedMapMode];

        // Save high score
        let modeKey;
        if (gameState.isCampaign) {
            modeKey = 'campaign';
        } else if (gameState.isEndless) {
            modeKey = 'endless';
        } else if (Object.values(gameState.activeMods).some(v => v)) {
            modeKey = 'tech';
        } else {
            modeKey = 'classic';
        }
        const scores = gameState.highScores[modeKey] || [];
        scores.push({
            name: gameState.playerName || 'ANÔNIMO',
            score: gameState.score,
            difficulty: difficulty.name,
            mapMode: mapMode.name,
            date: Date.now(),
            mods: { ...gameState.activeMods },
            campaignLevel: gameState.isCampaign ? gameState.currentCampaignLevel : null,
            isEndless: gameState.isEndless
        });
        scores.sort((a, b) => b.score - a.score);
        gameState.highScores[modeKey] = scores.slice(0, 100);

        // Campaign handling
        let isVictory = false;
        if (gameState.isCampaign) {
            const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
            if (level && gameState.score >= level.target) {
                isVictory = true;
                campaignVictory();
                return;
            }
        }

        // Regular game over
        const coinsEarned = Math.floor(gameState.score / 100) + (gameState.isCampaign ? 50 : (gameState.isEndless ? 75 : 0));
        const xpEarned = Math.floor(gameState.score / 10);

        gameState.coins += coinsEarned;
        gameState.xp += xpEarned;
        checkLevelUp();

        // Update stats
        gameState.stats.gamesPlayed++;
        gameState.stats.totalScore += gameState.score;
        gameState.stats.totalFood += gameState.snake.length - 3; // Approximate food eaten
        if (gameState.isEndless && gameState.score > gameState.stats.endlessBestScore) {
            gameState.stats.endlessBestScore = gameState.score;
        }

        // Challenge progress tracking
        updateChallengeProgress('gamesPlayed', 1);
        updateChallengeProgress('totalScore', gameState.score);
        updateChallengeProgress('totalFood', gameState.snake.length - 3);
        updateChallengeProgress('time', Math.floor(gameState.time));
        updateChallengeProgress('ghostTime', gameState.stats.ghostTimeTotal);
        if (gameState.walls.length > 0) {
            updateChallengeProgress('wallsMode', 1);
        }
        if (!gameState.shieldUsed && !gameState.extraLifeUsed) {
            updateChallengeProgress('noDeath', 1);
        }

        saveGame();

        // Show game over modal
        els.modalIcon.textContent = '💀';
        els.modalTitle.textContent = gameState.isEndless ? 'ENDLESS FINALIZADO' : 'CONEXÃO PERDIDA';
        els.modalSubtitle.textContent = gameState.isEndless ? 'Sobrevivência concluída' : 'Sinal neural interrompido';
        els.finalScore.textContent = formatNumber(gameState.score);
        els.finalTime.textContent = formatTime(Math.floor(gameState.time));
        els.earnedCoins.textContent = `+${formatNumber(coinsEarned)}`;
        els.earnedXP.textContent = `+${formatNumber(xpEarned)}`;
        els.nextLevelBtn.style.display = 'none';
        els.playAgainBtn.style.display = 'flex';

        els.gameOver.classList.add('visible');
    }

    function campaignVictory() {
        const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
        if (!level) return;

        // Mark level as completed
        gameState.campaignLevels[level.id] = true;
        if (level.id > gameState.campaignProgress) {
            gameState.campaignProgress = level.id;
        }

        const coinsEarned = 100 + level.id * 25;
        const xpEarned = 200 + level.id * 50;

        gameState.coins += coinsEarned;
        gameState.xp += xpEarned;
        checkLevelUp();

        // Update stats
        gameState.stats.campaignLevelsCompleted++;
        gameState.stats.gamesPlayed++;
        gameState.stats.totalScore += gameState.score;
        gameState.stats.totalFood += gameState.snake.length - 3;

        // Unlock skin at certain levels
        if (level.id === 5 && !gameState.unlockedSkins.includes('magenta')) {
            gameState.unlockedSkins.push('magenta');
            gameState.stats.skinsUnlocked++;
            showToast('NOVA SKIN DESBLOQUEADA: MAGENTA CORE!');
        }
        if (level.id === 10 && !gameState.unlockedSkins.includes('green')) {
            gameState.unlockedSkins.push('green');
            gameState.stats.skinsUnlocked++;
            showToast('NOVA SKIN DESBLOQUEADA: EMERALD NODE!');
        }
        if (level.id === 15 && !gameState.unlockedSkins.includes('amber')) {
            gameState.unlockedSkins.push('amber');
            gameState.stats.skinsUnlocked++;
            showToast('NOVA SKIN DESBLOQUEADA: AMBER LINK!');
        }
        if (level.id === 20 && !gameState.unlockedSkins.includes('omega')) {
            gameState.unlockedSkins.push('omega');
            gameState.stats.skinsUnlocked++;
            showToast('SKIN LENDÁRIA DESBLOQUEADA: ÔMEGA PRIME!');
        }

        // Challenge progress tracking
        updateChallengeProgress('campaignLevels', 1);
        updateChallengeProgress('skinsUnlocked', gameState.stats.skinsUnlocked);
        updateChallengeProgress('gamesPlayed', 1);
        updateChallengeProgress('totalScore', gameState.score);
        updateChallengeProgress('totalFood', gameState.snake.length - 3);

        saveGame();

        // Show victory modal
        els.modalIcon.textContent = level.id === 20 ? '👑' : '🏆';
        els.modalTitle.textContent = level.id === 20 ? 'PROTOCOLO ÔMEGA ATIVADO' : 'FASE CONCLUÍDA';
        els.modalSubtitle.textContent = level.id === 20 ? 'Acesso total ao NEXUS concedido' : `Fase ${level.id} completada com sucesso`;
        els.finalScore.textContent = formatNumber(gameState.score);
        els.finalTime.textContent = formatTime(Math.floor(gameState.time));
        els.earnedCoins.textContent = `+${formatNumber(coinsEarned)}`;
        els.earnedXP.textContent = `+${formatNumber(xpEarned)}`;

        if (level.id < 20) {
            els.nextLevelBtn.style.display = 'flex';
            els.playAgainBtn.style.display = 'flex';
        } else {
            els.nextLevelBtn.style.display = 'none';
            els.playAgainBtn.style.display = 'flex';
        }

        els.gameOver.classList.add('visible');
    }

    function nextCampaignLevel() {
        const nextLevel = gameState.currentCampaignLevel + 1;
        if (nextLevel <= 20) {
            openCampaignLevel(nextLevel);
        }
        els.gameOver.classList.remove('visible');
    }

    // =========================================================================
    // EVENT HANDLERS
    // =========================================================================

    function handleKeydown(e) {
        // Don't handle if typing in input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

        // Global shortcuts
        if (e.key === 'Escape') {
            if (els.overlay.classList.contains('visible')) {
                resumeGame();
            } else if (els.gameOver.classList.contains('visible')) {
                els.gameOver.classList.remove('visible');
                goToMenu();
            } else if (gameState.isPlaying) {
                pauseGame();
            }
            return;
        }

        // Game controls
        if (gameState.isPlaying && !gameState.isPaused && !gameState.countdownActive) {
            switch (e.key) {
                case 'ArrowUp':
                case 'w':
                case 'W':
                    if (gameState.direction.y !== 1) gameState.nextDirection = { x: 0, y: -1 };
                    break;
                case 'ArrowDown':
                case 's':
                case 'S':
                    if (gameState.direction.y !== -1) gameState.nextDirection = { x: 0, y: 1 };
                    break;
                case 'ArrowLeft':
                case 'a':
                case 'A':
                    if (gameState.direction.x !== 1) gameState.nextDirection = { x: -1, y: 0 };
                    break;
                case 'ArrowRight':
                case 'd':
                case 'D':
                    if (gameState.direction.x !== -1) gameState.nextDirection = { x: 1, y: 0 };
                    break;
                case ' ':
                    pauseGame();
                    break;
                case '1': // Activate overclock
                    if (gameState.activeMods.overclock !== undefined) {
                        gameState.activeMods.overclock = !gameState.activeMods.overclock;
                        updateActiveModsDisplay();
                        showEventToast(gameState.activeMods.overclock ? 'OVERCLOCK ATIVADO' : 'OVERCLOCK DESATIVADO');
                    }
                    break;
                case '2': // Activate ghost
                    if (gameState.activeMods.ghost !== undefined && !gameState.activeMods.ghost) {
                        gameState.activeMods.ghost = true;
                        gameState.ghostTimer = 5000 + (gameState.upgradeLevels.ghostTime || 0) * 2000;
                        updateActiveModsDisplay();
                        showEventToast('GHOST PROTOCOL ATIVADO');
                    }
                    break;
                case '3': // Activate multiplier
                    if (gameState.activeMods.multiplier !== undefined) {
                        gameState.activeMods.multiplier = !gameState.activeMods.multiplier;
                        updateActiveModsDisplay();
                        showEventToast(gameState.activeMods.multiplier ? 'MULTIPLICADOR ATIVADO' : 'MULTIPLICADOR DESATIVADO');
                    }
                    break;
                case '4': // Activate time dilation
                    if (gameState.activeMods.timeDilation !== undefined && !gameState.activeMods.timeDilation) {
                        gameState.activeMods.timeDilation = true;
                        gameState.timeDilationTimer = 8000 + (gameState.upgradeLevels.timeDilationPower || 0) * 2000;
                        updateActiveModsDisplay();
                        showEventToast('DILATAÇÃO TEMPORAL ATIVADA');
                    }
                    break;
            }
        }
    }

    function handleTouchStart(e) {
        // D-pad touch handling
        const target = e.target.closest('.tech-dpad-btn');
        if (target) {
            e.preventDefault();
            target.classList.add('pressed');
            const dir = target.id.replace('techDpad', '').toLowerCase();
            handleDpadInput(dir);
        }
    }

    function handleTouchEnd(e) {
        document.querySelectorAll('.tech-dpad-btn.pressed').forEach(btn => {
            btn.classList.remove('pressed');
        });
    }

    function handleDpadInput(dir) {
        if (!gameState.isPlaying || gameState.isPaused || gameState.countdownActive) return;

        switch (dir) {
            case 'up':
                if (gameState.direction.y !== 1) gameState.nextDirection = { x: 0, y: -1 };
                break;
            case 'down':
                if (gameState.direction.y !== -1) gameState.nextDirection = { x: 0, y: 1 };
                break;
            case 'left':
                if (gameState.direction.x !== 1) gameState.nextDirection = { x: -1, y: 0 };
                break;
            case 'right':
                if (gameState.direction.x !== -1) gameState.nextDirection = { x: 1, y: 0 };
                break;
        }
    }

    function bindEvents() {
        // Enter button
        els.enterBtn.addEventListener('click', () => {
            showScreen('techMenu');
        });

        // Menu cards
        els.jogarCard.addEventListener('click', () => {
            showScreen('techSettings');
        });
        els.historiaCard.addEventListener('click', () => {
            renderCampaignGrid();
            showScreen('techCampaign');
        });
        els.endlessCard.addEventListener('click', () => {
            startGame('endless');
        });
        els.modsCard.addEventListener('click', () => {
            showScreen('techUpgrades');
        });
        els.rankingCard.addEventListener('click', () => {
            renderRanking();
            showScreen('techRanking');
        });
        els.helpCard.addEventListener('click', () => {
            showScreen('techHelp');
        });

        // Back buttons
        els.settingsBack.addEventListener('click', () => showScreen('techMenu'));
        els.campaignBack.addEventListener('click', () => showScreen('techMenu'));
        els.campaignLevelBack.addEventListener('click', () => showScreen('techCampaign'));
        els.upgradesBack.addEventListener('click', () => showScreen('techMenu'));
        els.rankingBack.addEventListener('click', () => showScreen('techMenu'));
        els.helpBack = document.getElementById('techHelpBack');
        if (els.helpBack) {
            els.helpBack.addEventListener('click', () => showScreen('techMenu'));
        }

        // Start game
        els.startGameBtn.addEventListener('click', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12) || 'OPERADOR';
            startGame(false);
        });

        // Campaign level start
        els.campaignLevelStart.addEventListener('click', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12) || 'OPERADOR';
            startGame(true);
        });

        // Game controls
        els.continueBtn.addEventListener('click', resumeGame);
        els.restartBtn.addEventListener('click', restartGame);
        els.toMenuBtn.addEventListener('click', goToMenu);
        els.playAgainBtn.addEventListener('click', () => {
            els.gameOver.classList.remove('visible');
            restartGame();
        });
        els.nextLevelBtn.addEventListener('click', () => {
            els.gameOver.classList.remove('visible');
            nextCampaignLevel();
        });
        els.toMenuFromGameOverBtn.addEventListener('click', () => {
            els.gameOver.classList.remove('visible');
            goToMenu();
        });

        // Player name
        els.playerName.addEventListener('input', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12);
        });

        // Mod toggles
        els.modOverclock.addEventListener('change', () => {
            gameState.activeMods.overclock = els.modOverclock.checked;
            saveGame();
        });
        els.modGhost.addEventListener('change', () => {
            gameState.activeMods.ghost = els.modGhost.checked;
            saveGame();
        });
        els.modMultiplier.addEventListener('change', () => {
            gameState.activeMods.multiplier = els.modMultiplier.checked;
            saveGame();
        });
        els.modTimeDilation.addEventListener('change', () => {
            gameState.activeMods.timeDilation = els.modTimeDilation.checked;
            saveGame();
        });

        // Tabs
        els.tabBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                els.tabBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                document.querySelectorAll('.tech-upgrades-panel').forEach(p => p.classList.remove('active'));
                const panelId = `techPanel${btn.dataset.tab.charAt(0).toUpperCase() + btn.dataset.tab.slice(1)}`;
                document.getElementById(panelId).classList.add('active');

                // Render challenges when challenges tab is opened
                if (btn.dataset.tab === 'challenges') {
                    renderChallenges();
                }
            });
        });

        // Ranking mode
        els.rankingMode.addEventListener('change', renderRanking);

        // Skin equip
        els.skinEquipBtn.addEventListener('click', () => {
            selectSkin(currentPreviewSkin);
        });

        // Keyboard
        document.addEventListener('keydown', handleKeydown);

        // Touch for D-pad
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
        document.addEventListener('touchend', handleTouchEnd);

        // Prevent context menu on game canvas
        els.gameCanvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    // =========================================================================
    // INITIALIZATION
    // =========================================================================

    function init() {
        cacheElements();
        loadGame();
        applyTheme();
        initChallenges();
        bindEvents();

        // Initialize UI
        renderThemeGrid();
        renderDifficultyGrid();
        renderMapModeGrid();
        renderSkinsGrid();
        renderUpgradesGrid();
        renderChipsGrid();
        updateModToggles();
        updateSkinPreview(gameState.equippedSkin);
        updateStatsDisplay();

        // Show intro screen (animations will start when techMenu is shown)
        showScreen('techIntro');
    }

    // Start when DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();