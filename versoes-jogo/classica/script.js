/* ==========================================================================
   SNAKE CLASSIC - VERSÃO CLÁSSICA
   Clean, Nostalgic, Traditional Snake Game
   Complete standalone implementation
   ========================================================================== */

(() => {
    'use strict';

    // =========================================================================
    // GAME CONSTANTS & CONFIGURATION
    // =========================================================================

    const GRID_SIZE = 20;
    const BASE_SPEED = 150;
    const MIN_SPEED = 60;

    const DIFFICULTIES = [
        { id: 'easy', name: 'FÁCIL', speed: 200, scoreMult: 0.8, color: '#4ade80' },
        { id: 'normal', name: 'NORMAL', speed: 150, scoreMult: 1.0, color: '#fbbf24' },
        { id: 'hard', name: 'DIFÍCIL', speed: 100, scoreMult: 1.3, color: '#ef4444' },
        { id: 'expert', name: 'EXPERT', speed: 70, scoreMult: 1.6, color: '#a78bfa' }
    ];

    const MAP_MODES = [
        { id: 'classic', name: 'CLÁSSICO', walls: false },
        { id: 'walls', name: 'COM PAREDES', walls: true, wallCount: 3 },
        { id: 'box', name: 'CAIXA', walls: true, box: true }
    ];

    const CAMPAIGN_LEVELS = [
        { id: 1, name: 'INICIALIZAÇÃO', target: 30, desc: 'A cobra desperta. Primeiros movimentos no grid.', difficulty: 'easy', mapMode: 'classic' },
        { id: 2, name: 'CRESCIMENTO', target: 50, desc: 'Cada maçã a faz crescer. Cuidado com a cauda.', difficulty: 'easy', mapMode: 'classic' },
        { id: 3, name: 'VELOCIDADE', target: 70, desc: 'O tempo acelera. Mantenha o ritmo.', difficulty: 'normal', mapMode: 'classic' },
        { id: 4, name: 'PAREDES', target: 80, desc: 'Obstáculos aparecem. Navegue com precisão.', difficulty: 'normal', mapMode: 'walls' },
        { id: 5, name: 'CAIXA FECHADA', target: 90, desc: 'O espaço diminui. Cada movimento conta.', difficulty: 'normal', mapMode: 'box' },
        { id: 6, name: 'VELOCIDADE II', target: 100, desc: 'Mais rápido. Mais perigoso.', difficulty: 'hard', mapMode: 'classic' },
        { id: 7, name: 'LABIRINTO SIMPLES', target: 110, desc: 'Paredes internas criam caminhos.', difficulty: 'hard', mapMode: 'walls' },
        { id: 8, name: 'CAIXA MÉDIA', target: 120, desc: 'Espaço reduzido. Planejamento essencial.', difficulty: 'hard', mapMode: 'box' },
        { id: 9, name: 'DESAFIO VELOZ', target: 130, desc: 'Velocidade máxima. Reflexos testados.', difficulty: 'expert', mapMode: 'classic' },
        { id: 10, name: 'LABIRINTO COMPLEXO', target: 140, desc: 'Muitas paredes. Um erro é fatal.', difficulty: 'expert', mapMode: 'walls' },
        { id: 11, name: 'CAIXA PEQUENA', target: 150, desc: 'Quase sem espaço. Precisão cirúrgica.', difficulty: 'expert', mapMode: 'box' },
        { id: 12, name: 'SOBREVIVÊNCIA', target: 160, desc: 'Combine velocidade e paredes.', difficulty: 'expert', mapMode: 'walls' },
        { id: 13, name: 'ESPAÇO MÍNIMO', target: 170, desc: 'Grid 20x20 quase cheio.', difficulty: 'expert', mapMode: 'box' },
        { id: 14, name: 'MESTRE DA COBRA', target: 180, desc: 'Todos os desafios combinados.', difficulty: 'expert', mapMode: 'walls' },
        { id: 15, name: 'ÚLTIMO TESTE', target: 200, desc: 'Prove que é um lendário.', difficulty: 'expert', mapMode: 'box' },
        { id: 16, name: 'FASE BÔNUS 1', target: 100, desc: 'Velocidade normal, sem paredes. Pontuação pura.', difficulty: 'normal', mapMode: 'classic' },
        { id: 17, name: 'FASE BÔNUS 2', target: 120, desc: 'Walls mode com velocidade reduzida.', difficulty: 'normal', mapMode: 'walls' },
        { id: 18, name: 'FASE BÔNUS 3', target: 140, desc: 'Box mode generoso.', difficulty: 'normal', mapMode: 'box' },
        { id: 19, name: 'QUASE LÁ', target: 190, desc: 'Penúltimo desafio. Prepare-se.', difficulty: 'expert', mapMode: 'walls' },
        { id: 20, name: 'LENDA VIVA', target: 250, desc: 'A fase final. Apenas os melhores chegam aqui.', difficulty: 'expert', mapMode: 'box' }
    ];

    const SKINS = [
        { id: 'green', name: 'VERDE CLÁSSICO', price: 0, unlocked: true, colors: { head: '#4ade80', body: ['#22c55e', '#16a34a'], food: '#ef4444' } },
        { id: 'blue', name: 'AZUL ELÉTRICO', price: 200, unlocked: false, colors: { head: '#60a5fa', body: ['#3b82f6', '#2563eb'], food: '#fbbf24' } },
        { id: 'red', name: 'VERMELHO SANGUE', price: 400, unlocked: false, colors: { head: '#ef4444', body: ['#dc2626', '#b91c1c'], food: '#4ade80' } },
        { id: 'purple', name: 'ROXO NEON', price: 600, unlocked: false, colors: { head: '#a78bfa', body: ['#8b5cf6', '#7c3aed'], food: '#fbbf24' } },
        { id: 'orange', name: 'LARANJA SOLAR', price: 800, unlocked: false, colors: { head: '#fb923c', body: ['#f97316', '#ea580c'], food: '#60a5fa' } },
        { id: 'pink', name: 'ROSA CHICLETE', price: 1000, unlocked: false, colors: { head: '#f472b6', body: ['#ec4899', '#db2777'], food: '#4ade80' } },
        { id: 'cyan', name: 'CIANO GELO', price: 1500, unlocked: false, colors: { head: '#22d3ee', body: ['#06b6d4', '#0891b2'], food: '#fbbf24' } },
        { id: 'white', name: 'BRANCO FANTASMA', price: 2000, unlocked: false, colors: { head: '#fafafa', body: ['#e5e5e5', '#d4d4d4'], food: '#ef4444' } },
        { id: 'rainbow', name: 'ARCO-ÍRIS', price: 3000, unlocked: false, colors: { head: '#ef4444', body: [], food: '#fbbf24', rainbow: true } },
        { id: 'gold', name: 'DOURADO LENDÁRIO', price: 5000, unlocked: false, colors: { head: '#fbbf24', body: ['#f59e0b', '#d97706'], food: '#ef4444', gold: true } },
        // NEW SKINS - Priority 5 Expansion (preserving simplicity)
        { id: 'retro_green', name: 'VERDE RETRÔ', price: 1200, unlocked: false, colors: { head: '#00ff00', body: ['#00cc00', '#009900'], food: '#ff0000' } },
        { id: 'amber_mono', name: 'ÂMBAR MONO', price: 1800, unlocked: false, colors: { head: '#ffbf00', body: ['#cc9900', '#997700'], food: '#ff00ff' } },
        { id: 'matrix_green', name: 'MATRIX VERDE', price: 2500, unlocked: false, colors: { head: '#00ff41', body: ['#00cc33', '#009922'], food: '#ff0000', matrix: true } },
        { id: 'neon_pink', name: 'NEON ROSA', price: 3500, unlocked: false, colors: { head: '#ff10f0', body: ['#cc00cc', '#990099'], food: '#00ffff' } }
    ];

    // Simple Upgrades - Priority 5 (keeping it simple)
    const UPGRADES = [
        { id: 'speedBoost', name: 'VELOCIDADE BASE', desc: 'Aumenta velocidade inicial', maxLevel: 3, baseCost: 300, costMult: 2, effect: (level) => 10 * level },
        { id: 'scoreBoost', name: 'BÔNUS PONTOS', desc: 'Aumenta pontos por maçã', maxLevel: 3, baseCost: 400, costMult: 2.5, effect: (level) => 2 * level },
        { id: 'coinBoost', name: 'MAIS MOEDAS', desc: 'Aumenta ganho de moedas', maxLevel: 3, baseCost: 350, costMult: 2, effect: (level) => 1 * level },
        { id: 'wallPass', name: 'PAREDE FRÁGIL', desc: 'Chance de atravessar parede', maxLevel: 2, baseCost: 800, costMult: 3, effect: (level) => 0.1 * level }
    ];

    // Daily Challenges - Priority 5 (Simple)
    const DAILY_CHALLENGES = [
        { id: 'eat_10', name: 'COLETOR INICIANTE', desc: 'Coma 10 maçãs', target: 10, reward: 100, type: 'eat' },
        { id: 'eat_25', name: 'COLETOR EXPERIENTE', desc: 'Coma 25 maçãs', target: 25, reward: 200, type: 'eat' },
        { id: 'eat_50', name: 'COLETOR MESTRE', desc: 'Coma 50 maçãs', target: 50, reward: 400, type: 'eat' },
        { id: 'score_500', name: 'PONTUADOR', desc: 'Faça 500 pontos', target: 500, reward: 150, type: 'score' },
        { id: 'score_2000', name: 'PONTUADOR EXPERT', desc: 'Faça 2000 pontos', target: 2000, reward: 300, type: 'score' },
        { id: 'survive_60', name: 'SOBREVIVENTE', desc: 'Sobreviva 60 segundos', target: 60, reward: 150, type: 'time' },
        { id: 'survive_180', name: 'SOBREVIVENTE VETERANO', desc: 'Sobreviva 3 minutos', target: 180, reward: 300, type: 'time' },
        { id: 'win_classic', name: 'VITÓRIA CLÁSSICA', desc: 'Ganhe 1 partida clássica', target: 1, reward: 200, type: 'win' },
        { id: 'win_campaign', name: 'CONQUISTADOR', desc: 'Complete 1 fase da campanha', target: 1, reward: 250, type: 'campaign' },
        { id: 'combo_5', name: 'COMBO RÁPIDO', desc: 'Atinga combo 5', target: 5, reward: 100, type: 'combo' }
    ];

    // =========================================================================
    // GAME STATE
    // =========================================================================

    let gameState = {
        playerName: '',
        coins: 0,
        xp: 0,
        level: 1,
        xpToNext: 500,
        highScore: 0,

        selectedDifficulty: 1,
        selectedMapMode: 0,

        campaignProgress: 0,
        campaignLevels: {},
        highScores: { classic: [], campaign: [] },

        unlockedSkins: ['green'],
        equippedSkin: 'green',

        // Upgrades - Priority 5
        upgradeLevels: { speedBoost: 0, scoreBoost: 0, coinBoost: 0, wallPass: 0 },

        // Daily Challenges - Priority 5 (simple)
        dailyChallenge: null,
        dailyChallengeProgress: 0,
        dailyChallengeClaimed: false,
        dailyChallengeDate: '',
        dailyChallengeRerolls: 0,

        // Statistics - Priority 5
        stats: {
            totalGames: 0,
            totalWins: 0,
            totalApples: 0,
            totalDistance: 0,
            totalPlayTime: 0,
            bestCombo: 0,
            skinsBought: 0,
            upgradesBought: 0
        },

        isPlaying: false,
        isPaused: false,
        isCampaign: false,
        currentCampaignLevel: 1,
        score: 0,
        time: 0,
        snake: [],
        direction: { x: 1, y: 0 },
        nextDirection: { x: 1, y: 0 },
        food: { x: 0, y: 0 },
        walls: [],
        gameSpeed: BASE_SPEED,
        lastMoveTime: 0,
        animationId: null,
        countdown: 0,
        countdownActive: false,
        particles: [],
        screenShake: 0,
        combo: 0,
        lastFoodTime: 0,
        // FPS tracking - Priority 2
        fps: 0,
        fpsFrames: 0,
        fpsLastTime: 0
    };

    // =========================================================================
    // DOM ELEMENTS CACHE
    // =========================================================================

    const els = {};

    function cacheElements() {
        els.menu = document.getElementById('classicMenu');
        els.campaign = document.getElementById('classicCampaign');
        els.campaignLevel = document.getElementById('classicCampaignLevel');
        els.skins = document.getElementById('classicSkins');
        els.ranking = document.getElementById('classicRanking');
        els.game = document.getElementById('classicGame');
        els.overlay = document.getElementById('classicOverlay');
        els.gameOver = document.getElementById('classicGameOver');

        els.canvas = document.getElementById('classicCanvas');
        els.skinCanvas = document.getElementById('classicSkinCanvas');
        els.cutscene = document.getElementById('classicCutscene');

        els.btnPlay = document.getElementById('classicBtnPlay');
        els.btnCampaign = document.getElementById('classicBtnCampaign');
        els.btnSkins = document.getElementById('classicBtnSkins');
        els.btnUpgrades = document.getElementById('classicBtnUpgrades');
        els.btnRanking = document.getElementById('classicBtnRanking');

        els.campaignBack = document.getElementById('classicCampaignBack');
        els.levelBack = document.getElementById('classicLevelBack');
        els.skinsBack = document.getElementById('classicSkinsBack');
        els.rankingBack = document.getElementById('classicRankingBack');
        els.upgradesBack = document.getElementById('classicUpgradesBack');

        els.playerName = document.getElementById('classicPlayerName');
        els.difficulty = document.getElementById('classicDifficulty');
        els.mapMode = document.getElementById('classicMapMode');
        els.campaignGrid = document.getElementById('classicCampaignGrid');
        els.levelDifficulty = document.getElementById('classicLevelDifficulty');
        els.skinsGrid = document.getElementById('classicSkinsGrid');
        els.rankingList = document.getElementById('classicRankingList');
        els.rankingMode = document.getElementById('classicRankingMode');

        els.levelStart = document.getElementById('classicLevelStart');
        els.skinEquip = document.getElementById('classicSkinEquip');

        els.coins = document.getElementById('classicCoins');
        els.level = document.getElementById('classicLevel');
        els.highScore = document.getElementById('classicHighScore');
        els.skinsCoins = document.getElementById('classicSkinsCoins');
        els.campaignProgress = document.getElementById('classicCampaignProgress');

        els.levelTitle = document.getElementById('classicLevelTitle');
        els.levelName = document.getElementById('classicLevelName');
        els.levelDesc = document.getElementById('classicLevelDesc');
        els.levelTarget = document.getElementById('classicLevelTarget');

        els.skinName = document.getElementById('classicSkinName');
        els.skinStatus = document.getElementById('classicSkinStatus');

        els.score = document.getElementById('classicScore');
        els.time = document.getElementById('classicTime');
        els.hudObjective = document.getElementById('classicHudObjective');
        els.objectiveText = document.getElementById('classicObjectiveText');
        els.gameLevel = document.getElementById('classicGameLevel');
        els.gameDifficulty = document.getElementById('classicGameDifficulty');
        els.countdown = document.getElementById('classicCountdown');
        els.wrap = document.getElementById('classicWrap');

        els.pauseScore = document.getElementById('classicPauseScore');
        els.pauseTime = document.getElementById('classicPauseTime');
        els.continueBtn = document.getElementById('classicContinue');
        els.restartBtn = document.getElementById('classicRestart');
        els.toMenuBtn = document.getElementById('classicToMenu');

        els.modalIcon = document.getElementById('classicModalIcon');
        els.modalTitle = document.getElementById('classicModalTitle');
        els.modalSubtitle = document.getElementById('classicModalSubtitle');
        els.finalScore = document.getElementById('classicFinalScore');
        els.finalTime = document.getElementById('classicFinalTime');
        els.earnedCoins = document.getElementById('classicEarnedCoins');
        els.earnedXP = document.getElementById('classicEarnedXP');
        els.playAgainBtn = document.getElementById('classicPlayAgain');
        els.nextLevelBtn = document.getElementById('classicNextLevel');
        els.toMenuFromGameOverBtn = document.getElementById('classicToMenuFromGameOver');

        els.dpadUp = document.getElementById('classicDpadUp');
        els.dpadDown = document.getElementById('classicDpadDown');
        els.dpadLeft = document.getElementById('classicDpadLeft');
        els.dpadRight = document.getElementById('classicDpadRight');

        // FPS Counter
        els.fpsCounter = document.getElementById('classicFpsCounter');

        // Help screen
        els.help = document.getElementById('classicHelp');
        els.helpBack = document.getElementById('classicHelpBack');
    }

    // =========================================================================
    // STORAGE
    // =========================================================================

    const STORAGE_KEY = 'snake_classic_v1';

    function loadGame() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const data = JSON.parse(saved);
                gameState = { ...gameState, ...data };
                gameState.campaignLevels = gameState.campaignLevels || {};
                gameState.highScores = gameState.highScores || { classic: [], campaign: [] };
                gameState.unlockedSkins = gameState.unlockedSkins || ['green'];
                gameState.upgradeLevels = gameState.upgradeLevels || { speedBoost: 0, scoreBoost: 0, coinBoost: 0, wallPass: 0 };
                gameState.stats = gameState.stats || { totalGames: 0, totalWins: 0, totalApples: 0, totalDistance: 0, totalPlayTime: 0, bestCombo: 0, skinsBought: 0, upgradesBought: 0 };

                // Check daily challenge date
                const today = new Date().toDateString();
                if (gameState.dailyChallengeDate !== today) {
                    gameState.dailyChallengeDate = today;
                    gameState.dailyChallenge = null;
                    gameState.dailyChallengeProgress = 0;
                    gameState.dailyChallengeClaimed = false;
                    gameState.dailyChallengeRerolls = 0;
                }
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
    // DAILY CHALLENGES - Priority 5
    // =========================================================================

    function getRandomDailyChallenge() {
        return DAILY_CHALLENGES[Math.floor(Math.random() * DAILY_CHALLENGES.length)];
    }

    function initDailyChallenge() {
        if (!gameState.dailyChallenge) {
            gameState.dailyChallenge = getRandomDailyChallenge();
            gameState.dailyChallengeProgress = 0;
            gameState.dailyChallengeClaimed = false;
        }
        renderDailyChallenge();
    }

    function updateDailyChallengeProgress(type, value) {
        if (!gameState.dailyChallenge || gameState.dailyChallengeClaimed) return;

        const challenge = gameState.dailyChallenge;
        let progress = 0;

        switch (challenge.type) {
            case 'eat':
                progress = gameState.stats.totalApples;
                break;
            case 'score':
                progress = gameState.highScore;
                break;
            case 'time':
                progress = Math.floor(gameState.time);
                break;
            case 'win':
                progress = gameState.stats.totalWins;
                break;
            case 'campaign':
                progress = gameState.campaignProgress;
                break;
            case 'combo':
                progress = gameState.stats.bestCombo;
                break;
        }

        gameState.dailyChallengeProgress = Math.min(progress, challenge.target);

        if (gameState.dailyChallengeProgress >= challenge.target && !gameState.dailyChallengeClaimed) {
            renderDailyChallenge();
        }
    }

    function claimDailyChallenge() {
        if (!gameState.dailyChallenge || gameState.dailyChallengeClaimed) return;
        if (gameState.dailyChallengeProgress < gameState.dailyChallenge.target) return;

        gameState.coins += gameState.dailyChallenge.reward;
        gameState.dailyChallengeClaimed = true;
        saveGame();
        updateStatsDisplay();
        renderDailyChallenge();
        showToast(`DESAFIO CONCLUÍDO! +${gameState.dailyChallenge.reward} MOEDAS`);
    }

    function rerollDailyChallenge() {
        if (gameState.dailyChallengeRerolls >= 2) {
            showToast('LIMITE DE RE-ROLLS ATINGIDO');
            return;
        }
        if (gameState.coins < 50) {
            showToast('MOEDAS INSUFICIENTES (50)');
            return;
        }

        gameState.coins -= 50;
        gameState.dailyChallenge = getRandomDailyChallenge();
        gameState.dailyChallengeProgress = 0;
        gameState.dailyChallengeClaimed = false;
        gameState.dailyChallengeRerolls++;
        saveGame();
        updateStatsDisplay();
        renderDailyChallenge();
    }

    function renderDailyChallenge() {
        const container = document.getElementById('classicDailyChallenge');
        if (!container) return;

        if (!gameState.dailyChallenge) {
            initDailyChallenge();
            return;
        }

        const challenge = gameState.dailyChallenge;
        const progress = gameState.dailyChallengeProgress;
        const target = challenge.target;
        const percent = Math.min(100, (progress / target) * 100);
        const completed = progress >= target;

        container.innerHTML = `
            <div class="classic-daily-challenge ${completed && !gameState.dailyChallengeClaimed ? 'ready' : ''} ${gameState.dailyChallengeClaimed ? 'claimed' : ''}">
                <div class="classic-daily-challenge__header">
                    <span class="classic-daily-challenge__label">DESAFIO DIÁRIO</span>
                    <span class="classic-daily-challenge__reward">+${challenge.reward} 🪙</span>
                </div>
                <div class="classic-daily-challenge__name">${challenge.name}</div>
                <div class="classic-daily-challenge__desc">${challenge.desc}</div>
                <div class="classic-daily-challenge__bar">
                    <div class="classic-daily-challenge__fill" style="width: ${percent}%"></div>
                </div>
                <div class="classic-daily-challenge__progress">${progress} / ${target}</div>
                <div class="classic-daily-challenge__actions">
                    ${!gameState.dailyChallengeClaimed && completed
                        ? '<button class="classic-btn classic-btn--primary" onclick="claimDailyChallenge()">RESGATAR</button>'
                        : gameState.dailyChallengeClaimed
                            ? '<span class="classic-daily-challenge__done">RESGATADO ✓</span>'
                            : ''
                    }
                    ${!gameState.dailyChallengeClaimed && gameState.dailyChallengeRerolls < 2
                        ? '<button class="classic-btn classic-btn--secondary" onclick="rerollDailyChallenge()">RE-ROLL (50 🪙)</button>'
                        : ''
                    }
                </div>
            </div>
        `;
    }

    // =========================================================================
    // UTILITY FUNCTIONS
    // =========================================================================

    function showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hide'));
        const screen = document.getElementById(screenId);
        if (screen) screen.classList.remove('hide');
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    function formatNumber(num) {
        return num.toLocaleString('pt-BR');
    }

    function screenShake(intensity = 5, duration = 100) {
        gameState.screenShake = intensity;
        setTimeout(() => { gameState.screenShake = 0; }, duration);
    }

    function addParticles(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed = 1 + Math.random() * 2;
            gameState.particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color,
                life: 1,
                decay: 0.03 + Math.random() * 0.02,
                size: 2 + Math.random() * 3
            });
        }
    }

    // =========================================================================
    // UI RENDERING
    // =========================================================================

    function renderDifficulty() {
        els.difficulty.innerHTML = '';
        DIFFICULTIES.forEach((diff, index) => {
            const btn = document.createElement('button');
            btn.className = 'classic-pill' + (index === gameState.selectedDifficulty ? ' selected' : '');
            btn.textContent = diff.name;
            btn.addEventListener('click', () => {
                gameState.selectedDifficulty = index;
                saveGame();
                renderDifficulty();
            });
            els.difficulty.appendChild(btn);
        });
    }

    function renderMapMode() {
        els.mapMode.innerHTML = '';
        MAP_MODES.forEach((mode, index) => {
            const btn = document.createElement('button');
            btn.className = 'classic-pill' + (index === gameState.selectedMapMode ? ' selected' : '');
            btn.textContent = mode.name;
            btn.addEventListener('click', () => {
                gameState.selectedMapMode = index;
                saveGame();
                renderMapMode();
            });
            els.mapMode.appendChild(btn);
        });
    }

    function renderLevelDifficulty() {
        els.levelDifficulty.innerHTML = '';
        DIFFICULTIES.forEach((diff, index) => {
            const btn = document.createElement('button');
            btn.className = 'classic-pill' + (index === gameState.selectedDifficulty ? ' selected' : '');
            btn.textContent = diff.name;
            btn.addEventListener('click', () => {
                gameState.selectedDifficulty = index;
                saveGame();
                renderLevelDifficulty();
            });
            els.levelDifficulty.appendChild(btn);
        });
    }

    function renderCampaignGrid() {
        els.campaignGrid.innerHTML = '';
        CAMPAIGN_LEVELS.forEach(level => {
            const completed = gameState.campaignLevels[level.id];
            const unlocked = level.id === 1 || gameState.campaignLevels[level.id - 1];

            const div = document.createElement('div');
            div.className = 'classic-campaign-level' + (completed ? ' completed' : '') + (!unlocked ? ' locked' : '');
            div.setAttribute('tabindex', unlocked ? '0' : '-1');

            div.innerHTML = `
                <span class="classic-campaign-level__num">${level.id}</span>
                <span class="classic-campaign-level__status">
                    ${completed ? 'OK' : unlocked ? 'DISPONÍVEL' : 'BLOQUEADO'}
                </span>
                ${!unlocked ? '<span class="classic-campaign-level__lock">🔒</span>' : ''}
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
        els.campaignProgress.textContent = `${gameState.campaignProgress} / 20 FASES`;
    }

    function openCampaignLevel(levelId) {
        const level = CAMPAIGN_LEVELS.find(l => l.id === levelId);
        if (!level) return;

        gameState.currentCampaignLevel = levelId;
        gameState.selectedDifficulty = DIFFICULTIES.findIndex(d => d.id === level.difficulty);
        gameState.selectedMapMode = MAP_MODES.findIndex(m => m.id === level.mapMode);

        els.levelTitle.textContent = `FASE ${level.id}`;
        els.levelName.textContent = level.name;
        els.levelDesc.textContent = level.desc;
        els.levelTarget.textContent = `${level.target} PONTOS`;

        // Phase presentation animation
        playPhasePresentation(level);

        renderLevelDifficulty();
        showScreen('classicCampaignLevel');
    }

    function playPhasePresentation(level) {
        const cutscene = els.cutscene;
        cutscene.innerHTML = '';
        cutscene.style.display = 'flex';
        cutscene.style.flexDirection = 'column';
        cutscene.style.alignItems = 'center';
        cutscene.style.justifyContent = 'center';
        cutscene.style.gap = '16px';

        const phaseEl = document.createElement('div');
        phaseEl.className = 'phase-presentation';
        phaseEl.innerHTML = `
            <div class="phase-number" style="font-size: 4rem; font-weight: 700; color: var(--classic-green); text-shadow: 0 0 20px var(--classic-green); opacity: 0; transform: scale(0.5); transition: all 0.5s ease-out;">${level.id.toString().padStart(2, '0')}</div>
            <div class="phase-name" style="font-size: 1.5rem; color: var(--classic-amber); opacity: 0; transform: translateY(20px); transition: all 0.5s ease-out 0.3s;">${level.name}</div>
            <div class="phase-desc" style="font-size: 0.9rem; color: var(--classic-text-dim); opacity: 0; transform: translateY(20px); transition: all 0.5s ease-out 0.5s; max-width: 80%; text-align: center;">${level.desc}</div>
            <div class="phase-target" style="font-size: 1.2rem; color: var(--classic-green); opacity: 0; transform: translateY(20px); transition: all 0.5s ease-out 0.7s;">OBJETIVO: ${level.target} PONTOS</div>
        `;
        cutscene.appendChild(phaseEl);

        // Animate in
        requestAnimationFrame(() => {
            const number = phaseEl.querySelector('.phase-number');
            const name = phaseEl.querySelector('.phase-name');
            const desc = phaseEl.querySelector('.phase-desc');
            const target = phaseEl.querySelector('.phase-target');

            if (number) { number.style.opacity = '1'; number.style.transform = 'scale(1)'; }
            if (name) { name.style.opacity = '1'; name.style.transform = 'translateY(0)'; }
            if (desc) { desc.style.opacity = '1'; desc.style.transform = 'translateY(0)'; }
            if (target) { target.style.opacity = '1'; target.style.transform = 'translateY(0)'; }
        });

        // Clear after animation
        setTimeout(() => {
            cutscene.innerHTML = '';
            cutscene.style.display = 'none';
        }, 3000);
    }

    function renderSkinsGrid() {
        els.skinsGrid.innerHTML = '';
        SKINS.forEach(skin => {
            const unlocked = gameState.unlockedSkins.includes(skin.id);
            const equipped = gameState.equippedSkin === skin.id;

            const div = document.createElement('div');
            div.className = 'classic-skin-card' + (equipped ? ' selected' : '') + (!unlocked ? ' locked' : '');
            div.setAttribute('tabindex', unlocked ? '0' : '-1');

            const canvas = document.createElement('canvas');
            canvas.width = 80;
            canvas.height = 80;
            const ctx = canvas.getContext('2d');
            drawSkinPreview(ctx, skin, 40, 40, 30);
            div.appendChild(canvas);

            if (!unlocked && skin.price > 0) {
                const priceTag = document.createElement('div');
                priceTag.style.cssText = 'position:absolute;bottom:2px;right:2px;font-family:var(--classic-font-mono);font-size:0.55rem;color:var(--classic-amber);background:rgba(0,0,0,0.8);padding:1px 4px;border-radius:2px;border:1px solid var(--classic-amber)';
                priceTag.textContent = `${formatNumber(skin.price)}`;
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
        const segments = 6;
        for (let i = 0; i < segments; i++) {
            const t = Date.now() / 500 - i * 0.4;
            const r = radius * 0.6;
            const x = cx + Math.cos(t) * r;
            const y = cy + Math.sin(t * 0.7) * r;
            const size = 5 - i * 0.4;

            let color;
            if (skin.colors.rainbow) {
                const hue = (Date.now() / 10 + i * 50) % 360;
                color = `hsl(${hue}, 100%, 50%)`;
            } else if (skin.colors.gold) {
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
            } else {
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
            }

            ctx.fillStyle = color;
            ctx.fillRect(x - size/2, y - size/2, size, size);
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
                gameState.stats.skinsBought++;
                saveGame();
                showToast(`SKIN ${skin.name} DESBLOQUEADA!`);
                renderSkinsGrid();
                updateSkinPreview(skinId);
                updateStatsDisplay();
            } else {
                showToast('MOEDAS INSUFICIENTES');
            }
            return;
        }

        gameState.equippedSkin = skinId;
        saveGame();
        renderSkinsGrid();
        updateSkinPreview(skinId);
        showToast(`SKIN ${skin.name} EQUIPADA`);
    }

    function renderUpgradesGrid() {
        const container = document.getElementById('classicUpgradesGrid');
        if (!container) return;

        container.innerHTML = '';
        UPGRADES.forEach(upgrade => {
            const level = gameState.upgradeLevels[upgrade.id] || 0;
            const maxed = level >= upgrade.maxLevel;
            const cost = maxed ? null : Math.floor(upgrade.baseCost * Math.pow(upgrade.costMult, level));
            const canAfford = !maxed && gameState.coins >= cost;
            const effect = upgrade.effect(level);

            const div = document.createElement('div');
            div.className = 'classic-upgrade-card' + (maxed ? ' maxed' : '');
            div.innerHTML = `
                <div class="classic-upgrade-card__header">
                    <h4 class="classic-upgrade-card__name">${upgrade.name}</h4>
                    <span class="classic-upgrade-card__level">NÍVEL ${level} / ${upgrade.maxLevel}</span>
                </div>
                <p class="classic-upgrade-card__desc">${upgrade.desc}</p>
                <div class="classic-upgrade-card__effect">Efeito atual: ${upgrade.id === 'speedBoost' ? `+${effect}ms` : upgrade.id === 'scoreBoost' ? `+${effect} pts/maçã` : upgrade.id === 'coinBoost' ? `+${effect} 🪙/maçã` : `${(effect * 100).toFixed(0)}% chance`}</div>
                <div class="classic-upgrade-card__next">${maxed ? 'MÁXIMO' : `Próximo: ${formatNumber(cost)} 🪙`}</div>
                <button class="classic-btn classic-btn--primary classic-upgrade-card__btn"
                        ${maxed || !canAfford ? 'disabled' : ''}
                        onclick="buyUpgrade('${upgrade.id}')">
                    ${maxed ? 'MÁXIMO' : 'COMPRAR'}
                </button>
            `;
            container.appendChild(div);
        });
    }

    function buyUpgrade(upgradeId) {
        const upgrade = UPGRADES.find(u => u.id === upgradeId);
        if (!upgrade) return;

        const level = gameState.upgradeLevels[upgradeId] || 0;
        if (level >= upgrade.maxLevel) return;

        const cost = Math.floor(upgrade.baseCost * Math.pow(upgrade.costMult, level));
        if (gameState.coins < cost) {
            showToast('MOEDAS INSUFICIENTES');
            return;
        }

        gameState.coins -= cost;
        gameState.upgradeLevels[upgradeId] = level + 1;
        gameState.stats.upgradesBought++;
        saveGame();
        updateStatsDisplay();
        renderUpgradesGrid();
        showToast(`${upgrade.name} MELHORADO PARA NÍVEL ${level + 1}!`);
    }

    function updateSkinPreview(skinId) {
        const skin = SKINS.find(s => s.id === skinId) || SKINS[0];
        const unlocked = gameState.unlockedSkins.includes(skinId);
        const equipped = gameState.equippedSkin === skinId;

        els.skinName.textContent = skin.name;
        if (!unlocked) {
            els.skinStatus.textContent = `BLOQUEADA - ${formatNumber(skin.price)} MOEDAS`;
            els.skinEquip.textContent = 'DESBLOQUEAR';
            els.skinEquip.className = 'classic-btn classic-btn--primary';
        } else if (equipped) {
            els.skinStatus.textContent = 'EQUIPADA';
            els.skinEquip.textContent = 'EQUIPADA';
            els.skinEquip.className = 'classic-btn classic-btn--secondary';
            els.skinEquip.disabled = true;
        } else {
            els.skinStatus.textContent = 'DESBLOQUEADA';
            els.skinEquip.textContent = 'EQUIPAR';
            els.skinEquip.className = 'classic-btn classic-btn--primary';
            els.skinEquip.disabled = false;
        }

        // Draw preview
        const canvas = els.skinCanvas;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 200, 200);
        drawSkinPreviewLarge(ctx, skin, 100, 100, 60);
    }

    function drawSkinPreviewLarge(ctx, skin, cx, cy, radius) {
        const segments = 10;
        for (let i = 0; i < segments; i++) {
            const t = Date.now() / 400 - i * 0.3;
            const r = radius * 0.7;
            const x = cx + Math.cos(t) * r;
            const y = cy + Math.sin(t * 0.7) * r;
            const size = 10 - i * 0.6;

            let color;
            if (skin.colors.rainbow) {
                const hue = (Date.now() / 10 + i * 35) % 360;
                color = `hsl(${hue}, 100%, 50%)`;
            } else if (skin.colors.gold) {
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
            } else {
                color = i === 0 ? skin.colors.head : skin.colors.body[i % skin.colors.body.length];
            }

            ctx.fillStyle = color;
            ctx.fillRect(x - size/2, y - size/2, size, size);
        }
    }

    function renderRanking() {
        const mode = els.rankingMode.value;
        const scores = gameState.highScores[mode] || [];
        els.rankingList.innerHTML = '';

        if (scores.length === 0) {
            els.rankingList.innerHTML = '<div class="classic-ranking-empty">NENHUM RECORDE</div>';
            return;
        }

        scores.slice(0, 50).forEach((entry, index) => {
            const div = document.createElement('div');
            div.className = 'classic-ranking-item' + (index < 3 ? ' top-3' : '');
            div.innerHTML = `
                <span class="classic-ranking-rank">#${index + 1}</span>
                <span class="classic-ranking-name">${entry.name}</span>
                <span class="classic-ranking-score">${formatNumber(entry.score)}</span>
                <span class="classic-ranking-mode">${entry.difficulty}/${entry.mapMode}</span>
            `;
            els.rankingList.appendChild(div);
        });
    }

    function updateStatsDisplay() {
        const coins = formatNumber(gameState.coins);
        const level = gameState.level;
        const highScore = formatNumber(gameState.highScore);

        [els.coins, els.skinsCoins].forEach(el => { if (el) el.textContent = coins; });
        [els.level].forEach(el => { if (el) el.textContent = level; });
        if (els.highScore) els.highScore.textContent = highScore;
    }

    // =========================================================================
    // GAME LOGIC
    // =========================================================================

    function generateWalls() {
        gameState.walls = [];
        const mode = MAP_MODES[gameState.selectedMapMode];

        if (!mode.walls) return;

        if (mode.box) {
            // Box around the edges (leaving 2 cells from border)
            for (let x = 2; x < GRID_SIZE - 2; x++) {
                gameState.walls.push({ x, y: 2 });
                gameState.walls.push({ x, y: GRID_SIZE - 3 });
            }
            for (let y = 2; y < GRID_SIZE - 2; y++) {
                gameState.walls.push({ x: 2, y });
                gameState.walls.push({ x: GRID_SIZE - 3, y });
            }
        } else {
            // Random walls
            const count = mode.wallCount || 3;
            for (let i = 0; i < count; i++) {
                const length = 3 + Math.floor(Math.random() * 4);
                const horizontal = Math.random() > 0.5;
                const x = 1 + Math.floor(Math.random() * (GRID_SIZE - length - 2));
                const y = 1 + Math.floor(Math.random() * (GRID_SIZE - 2));

                // Avoid snake start
                const snakeStartX = Math.floor(GRID_SIZE / 2);
                const snakeStartY = Math.floor(GRID_SIZE / 2);
                let overlaps = false;

                for (let j = 0; j < length; j++) {
                    const wx = horizontal ? x + j : x;
                    const wy = horizontal ? y : y + j;
                    if (Math.abs(wx - snakeStartX) < 3 && Math.abs(wy - snakeStartY) < 3) {
                        overlaps = true;
                        break;
                    }
                }

                if (!overlaps) {
                    for (let j = 0; j < length; j++) {
                        gameState.walls.push({ x: horizontal ? x + j : x, y: horizontal ? y : y + j });
                    }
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

        gameState.food = empty[Math.floor(Math.random() * empty.length)];
    }

    function isWall(x, y) {
        return gameState.walls.some(w => w.x === x && w.y === y);
    }

    function checkCollision(x, y) {
        // Wall collision (including borders)
        if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return true;

        // Wall pass upgrade - chance to pass through internal walls
        if (isWall(x, y)) {
            const wallPassLevel = gameState.upgradeLevels.wallPass || 0;
            if (wallPassLevel > 0) {
                const wallPassEffect = UPGRADES.find(u => u.id === 'wallPass').effect(wallPassLevel);
                if (Math.random() < wallPassEffect) {
                    // Pass through wall - remove it
                    gameState.walls = gameState.walls.filter(w => w.x !== x || w.y !== y);
                    screenShake(5, 100);
                    return false;
                }
            }
            return true;
        }

        // Self collision
        if (gameState.snake.some((s, i) => i > 0 && s.x === x && s.y === y)) return true;

        return false;
    }

    function startGame(isCampaign = false) {
        const difficulty = DIFFICULTIES[gameState.selectedDifficulty];

        gameState.isPlaying = true;
        gameState.isPaused = false;
        gameState.isCampaign = isCampaign;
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
        // Apply speed boost upgrade (reduces gameSpeed = faster)
        const speedBoostLevel = gameState.upgradeLevels.speedBoost || 0;
        const speedBoostEffect = UPGRADES.find(u => u.id === 'speedBoost').effect(speedBoostLevel);
        gameState.gameSpeed = Math.max(40, difficulty.speed - speedBoostEffect);
        gameState.lastMoveTime = performance.now();
        gameState.combo = 0;
        gameState.lastFoodTime = performance.now();

        // Initialize daily challenge
        initDailyChallenge();

        generateWalls();
        spawnFood();

        // Countdown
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

        showScreen('classicGame');
        updateGameHUD();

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

        if (deltaTime >= gameState.gameSpeed) {
            moveSnake();
            gameState.lastMoveTime = timestamp;
        }

        updateParticles(deltaTime);
        renderGame();

        gameState.animationId = requestAnimationFrame(gameLoop);
    }

    function updateFPSCounter() {
        if (!els.fpsCounter) return;
        const fps = gameState.fps;
        els.fpsCounter.textContent = `FPS: ${fps}`;
        els.fpsCounter.className = 'classic-fps';
        if (fps >= 55) els.fpsCounter.classList.add('high');
        else if (fps >= 30) els.fpsCounter.classList.add('medium');
        else els.fpsCounter.classList.add('low');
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

    function moveSnake() {
        const head = { ...gameState.snake[0] };
        gameState.direction = { ...gameState.nextDirection };
        head.x += gameState.direction.x;
        head.y += gameState.direction.y;

        if (checkCollision(head.x, head.y)) {
            gameOver();
            return;
        }

        gameState.snake.unshift(head);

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

        if (timeSinceLastFood < 3000) {
            gameState.combo++;
        } else {
            gameState.combo = 1;
        }

        // Apply score boost upgrade
        const scoreBoostLevel = gameState.upgradeLevels.scoreBoost || 0;
        const scoreBoostEffect = UPGRADES.find(u => u.id === 'scoreBoost').effect(scoreBoostLevel);

        let points = (10 + scoreBoostEffect) * difficulty.scoreMult;
        points *= (1 + gameState.combo * 0.1);
        points = Math.floor(points);
        gameState.score += points;

        // Apply coin boost upgrade
        const coinBoostLevel = gameState.upgradeLevels.coinBoost || 0;
        const coinBoostEffect = UPGRADES.find(u => u.id === 'coinBoost').effect(coinBoostLevel);

        // Coins and XP
        const coinsEarned = 1 + coinBoostEffect;
        const xpEarned = 5;
        gameState.coins += coinsEarned;
        gameState.xp += xpEarned;

        checkLevelUp();

        spawnFood();

        // Particles
        const canvas = els.canvas;
        const rect = canvas.getBoundingClientRect();
        const cellSize = rect.width / GRID_SIZE;
        const px = (gameState.food.x + 0.5) * cellSize;
        const py = (gameState.food.y + 0.5) * cellSize;
        const skin = SKINS.find(s => s.id === gameState.equippedSkin) || SKINS[0];
        addParticles(px, py, skin.colors.head, 10);

        screenShake(3, 50);

        // Update daily challenge progress
        updateDailyChallengeProgress('eat', gameState.stats.totalApples);

        // Check campaign victory
        if (gameState.isCampaign) {
            const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
            if (level && gameState.score >= level.target) {
                campaignVictory();
            }
        }
    }

    function checkLevelUp() {
        while (gameState.xp >= gameState.xpToNext) {
            gameState.xp -= gameState.xpToNext;
            gameState.level++;
            gameState.xpToNext = Math.floor(gameState.xpToNext * 1.5);
            showToast(`NÍVEL ${gameState.level}!`);
        }
        updateStatsDisplay();
    }

    function renderGame() {
        const canvas = els.canvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        const wrap = els.wrap;
        const wrapRect = wrap.getBoundingClientRect();
        const size = Math.min(wrapRect.width, wrapRect.height);

        canvas.width = size * dpr;
        canvas.height = size * dpr;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        ctx.scale(dpr, dpr);

        const cellSize = size / GRID_SIZE;
        const skin = SKINS.find(s => s.id === gameState.equippedSkin) || SKINS[0];

        ctx.save();
        if (gameState.screenShake > 0) {
            ctx.translate(
                (Math.random() - 0.5) * gameState.screenShake,
                (Math.random() - 0.5) * gameState.screenShake
            );
        }

        // Background
        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(0, 0, size, size);

        // Grid lines
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.05)';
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

        // Walls
        ctx.fillStyle = '#374151';
        gameState.walls.forEach(w => {
            const x = w.x * cellSize;
            const y = w.y * cellSize;
            const padding = 1;
            ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2);
        });

        // Food
        const skinColors = skin.colors;
        const fx = gameState.food.x * cellSize + cellSize / 2;
        const fy = gameState.food.y * cellSize + cellSize / 2;
        const foodSize = cellSize * 0.4;

        ctx.fillStyle = skinColors.food || '#ef4444';
        ctx.fillRect(
            fx - foodSize/2, fy - foodSize/2,
            foodSize, foodSize
        );

        // Snake
        gameState.snake.forEach((segment, index) => {
            const x = segment.x * cellSize + cellSize / 2;
            const y = segment.y * cellSize + cellSize / 2;
            const segmentSize = cellSize * 0.8;

            let color;
            if (skin.colors.rainbow) {
                const hue = (Date.now() / 10 + index * 30) % 360;
                color = `hsl(${hue}, 100%, 50%)`;
            } else if (skin.colors.gold) {
                color = index === 0 ? skin.colors.head : skin.colors.body[index % skin.colors.body.length];
            } else {
                color = index === 0 ? skin.colors.head : skin.colors.body[index % skin.colors.body.length];
            }

            ctx.fillStyle = color;
            const segX = x - segmentSize/2;
            const segY = y - segmentSize/2;
            ctx.fillRect(segX, segY, segmentSize, segmentSize);

            // Head eyes
            if (index === 0) {
                ctx.fillStyle = '#0a0a1a';
                const eyeSize = segmentSize * 0.2;
                const eyeOffset = segmentSize * 0.25;
                const dir = gameState.direction;
                ctx.fillRect(
                    segX + segmentSize/2 + dir.y * eyeOffset - dir.x * eyeOffset - eyeSize/2,
                    segY + segmentSize/2 + dir.x * eyeOffset + dir.y * eyeOffset - eyeSize/2,
                    eyeSize, eyeSize
                );
                ctx.fillRect(
                    segX + segmentSize/2 - dir.y * eyeOffset - dir.x * eyeOffset - eyeSize/2,
                    segY + segmentSize/2 - dir.x * eyeOffset + dir.y * eyeOffset - eyeSize/2,
                    eyeSize, eyeSize
                );
            }
        });

        // Particles
        gameState.particles.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
            ctx.globalAlpha = 1;
        });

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
            }
        } else {
            els.hudObjective.style.display = 'none';
        }
    }

    // Campaign timer - shows time remaining or elapsed
    function updateCampaignTimer() {
        if (!gameState.isCampaign) return;
        // Timer could be used for time-limited campaigns
        // Currently showing elapsed time in the main timer
    }

    function showCountdown(num) {
        els.countdown.textContent = num;
        els.countdown.classList.add('visible');
    }

    function hideCountdown() {
        els.countdown.classList.remove('visible');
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
        startGame(gameState.isCampaign);
    }

    function goToMenu() {
        stopGame();
        showScreen('classicMenu');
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
    }

    function gameOver() {
        stopGame();
        screenShake(15, 300);

        const difficulty = DIFFICULTIES[gameState.selectedDifficulty];
        const mapMode = MAP_MODES[gameState.selectedMapMode];

        const modeKey = gameState.isCampaign ? 'campaign' : 'classic';
        const scores = gameState.highScores[modeKey] || [];
        scores.push({
            name: gameState.playerName || 'ANÔNIMO',
            score: gameState.score,
            difficulty: difficulty.name,
            mapMode: mapMode.name,
            date: Date.now(),
            campaignLevel: gameState.isCampaign ? gameState.currentCampaignLevel : null
        });
        scores.sort((a, b) => b.score - a.score);
        gameState.highScores[modeKey] = scores.slice(0, 100);

        if (gameState.score > gameState.highScore) {
            gameState.highScore = gameState.score;
        }

        // Update statistics
        gameState.stats.totalGames++;
        gameState.stats.totalApples += gameState.snake.length - 3;
        gameState.stats.totalDistance += gameState.snake.length;
        gameState.stats.totalPlayTime += Math.floor(gameState.time);
        if (gameState.stats.bestCombo < gameState.combo) gameState.stats.bestCombo = gameState.combo;

        // Update daily challenge progress
        updateDailyChallengeProgress('score', gameState.highScore);
        updateDailyChallengeProgress('time', Math.floor(gameState.time));
        updateDailyChallengeProgress('combo', gameState.combo);

        let isVictory = false;
        if (gameState.isCampaign) {
            const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
            if (level && gameState.score >= level.target) {
                isVictory = true;
                campaignVictory();
                return;
            }
        }

        const coinsEarned = Math.floor(gameState.score / 50) + (gameState.isCampaign ? 30 : 0);
        const xpEarned = Math.floor(gameState.score / 5);

        gameState.coins += coinsEarned;
        gameState.xp += xpEarned;
        checkLevelUp();

        saveGame();

        els.modalIcon.textContent = '💀';
        els.modalTitle.textContent = 'GAME OVER';
        els.modalSubtitle.textContent = 'A cobra colidiu';
        els.finalScore.textContent = formatNumber(gameState.score);
        els.finalTime.textContent = formatTime(Math.floor(gameState.time));
        els.earnedCoins.textContent = `+${formatNumber(coinsEarned)}`;
        els.earnedXP.textContent = `+${formatNumber(xpEarned)}`;
        els.nextLevelBtn.style.display = 'none';
        els.playAgainBtn.style.display = 'block';

        els.gameOver.classList.add('visible');
    }

    function campaignVictory() {
        const level = CAMPAIGN_LEVELS.find(l => l.id === gameState.currentCampaignLevel);
        if (!level) return;

        gameState.campaignLevels[level.id] = true;
        if (level.id > gameState.campaignProgress) {
            gameState.campaignProgress = level.id;
        }

        // Update statistics
        gameState.stats.totalGames++;
        gameState.stats.totalWins++;
        gameState.stats.totalApples += gameState.snake.length - 3;
        gameState.stats.totalDistance += gameState.snake.length;
        gameState.stats.totalPlayTime += Math.floor(gameState.time);
        if (gameState.stats.bestCombo < gameState.combo) gameState.stats.bestCombo = gameState.combo;

        // Update daily challenge progress
        updateDailyChallengeProgress('score', gameState.highScore);
        updateDailyChallengeProgress('time', Math.floor(gameState.time));
        updateDailyChallengeProgress('win', 1);
        updateDailyChallengeProgress('campaign', gameState.campaignProgress);
        updateDailyChallengeProgress('combo', gameState.combo);

        const coinsEarned = 50 + level.id * 15;
        const xpEarned = 100 + level.id * 30;

        gameState.coins += coinsEarned;
        gameState.xp += xpEarned;
        checkLevelUp();

        // Unlock skins at milestones
        if (level.id === 5 && !gameState.unlockedSkins.includes('blue')) {
            gameState.unlockedSkins.push('blue');
            showToast('NOVA SKIN: AZUL ELÉTRICO!');
        }
        if (level.id === 10 && !gameState.unlockedSkins.includes('purple')) {
            gameState.unlockedSkins.push('purple');
            showToast('NOVA SKIN: ROXO NEON!');
        }
        if (level.id === 15 && !gameState.unlockedSkins.includes('cyan')) {
            gameState.unlockedSkins.push('cyan');
            showToast('NOVA SKIN: CIANO GELO!');
        }
        if (level.id === 20 && !gameState.unlockedSkins.includes('gold')) {
            gameState.unlockedSkins.push('gold');
            showToast('SKIN LENDÁRIA: DOURADO!');
        }

        saveGame();

        els.modalIcon.textContent = level.id === 20 ? '👑' : '🏆';
        els.modalTitle.textContent = level.id === 20 ? 'LENDA VIVA!' : 'FASE CONCLUÍDA';
        els.modalSubtitle.textContent = level.id === 20 ? 'Você é um mestre da cobra!' : `Fase ${level.id} completada`;
        els.finalScore.textContent = formatNumber(gameState.score);
        els.finalTime.textContent = formatTime(Math.floor(gameState.time));
        els.earnedCoins.textContent = `+${formatNumber(coinsEarned)}`;
        els.earnedXP.textContent = `+${formatNumber(xpEarned)}`;

        if (level.id < 20) {
            els.nextLevelBtn.style.display = 'block';
            els.playAgainBtn.style.display = 'block';
        } else {
            els.nextLevelBtn.style.display = 'none';
            els.playAgainBtn.style.display = 'block';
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

    function showToast(message) {
        // Simple alert for classic version
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%);
            background: linear-gradient(135deg, #4ade80, #22c55e); color: #0f0f23;
            padding: 12px 24px; border-radius: 8px; font-family: 'Press Start 2P', cursive;
            font-size: 0.6rem; z-index: 1000; box-shadow: 0 0 20px rgba(74,222,128,0.5);
            animation: slideUp 0.3s ease-out;
        `;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'slideUp 0.3s ease-out reverse';
            setTimeout(() => toast.remove(), 300);
        }, 2500);
    }

    // =========================================================================
    // EVENT HANDLERS
    // =========================================================================

    function handleKeydown(e) {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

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

        // Handle game over modal with Enter/Space
        if (els.gameOver.classList.contains('visible')) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                // Default to play again
                els.gameOver.classList.remove('visible');
                restartGame();
            }
            return;
        }

        // Handle pause overlay with Enter/Space
        if (els.overlay.classList.contains('visible')) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                // Default to continue
                resumeGame();
            }
            return;
        }

        if (gameState.isPlaying && !gameState.isPaused && !gameState.countdownActive) {
            switch (e.key) {
                case 'ArrowUp': case 'w': case 'W':
                    if (gameState.direction.y !== 1) gameState.nextDirection = { x: 0, y: -1 };
                    break;
                case 'ArrowDown': case 's': case 'S':
                    if (gameState.direction.y !== -1) gameState.nextDirection = { x: 0, y: 1 };
                    break;
                case 'ArrowLeft': case 'a': case 'A':
                    if (gameState.direction.x !== 1) gameState.nextDirection = { x: -1, y: 0 };
                    break;
                case 'ArrowRight': case 'd': case 'D':
                    if (gameState.direction.x !== -1) gameState.nextDirection = { x: 1, y: 0 };
                    break;
                case ' ':
                    pauseGame();
                    break;
            }
        }
    }

    function handleTouchStart(e) {
        const target = e.target.closest('.classic-dpad-btn');
        if (target) {
            e.preventDefault();
            target.classList.add('pressed');
            const dir = target.id.replace('classicDpad', '').toLowerCase();
            handleDpadInput(dir);
        }
    }

    function handleTouchEnd(e) {
        document.querySelectorAll('.classic-dpad-btn.pressed').forEach(btn => {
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
        els.btnPlay.addEventListener('click', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12) || 'PLAYER';
            startGame(false);
        });

        els.btnCampaign.addEventListener('click', () => {
            renderCampaignGrid();
            showScreen('classicCampaign');
        });

        els.btnSkins.addEventListener('click', () => {
            renderSkinsGrid();
            updateSkinPreview(gameState.equippedSkin);
            showScreen('classicSkins');
        });

        els.btnUpgrades.addEventListener('click', () => {
            renderUpgradesGrid();
            document.getElementById('classicUpgradesCoins').textContent = formatNumber(gameState.coins);
            showScreen('classicUpgrades');
        });

        els.btnRanking.addEventListener('click', () => {
            renderRanking();
            showScreen('classicRanking');
        });

        els.btnHelp.addEventListener('click', () => showScreen('classicHelp'));

        els.campaignBack.addEventListener('click', () => showScreen('classicMenu'));
        els.helpBack.addEventListener('click', () => showScreen('classicMenu'));
        els.levelBack.addEventListener('click', () => showScreen('classicCampaign'));
        els.skinsBack.addEventListener('click', () => showScreen('classicMenu'));
        els.rankingBack.addEventListener('click', () => showScreen('classicMenu'));
        els.upgradesBack.addEventListener('click', () => showScreen('classicMenu'));

        els.levelStart.addEventListener('click', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12) || 'PLAYER';
            startGame(true);
        });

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

        els.playerName.addEventListener('input', () => {
            gameState.playerName = els.playerName.value.trim().substring(0, 12);
        });

        els.skinEquip.addEventListener('click', () => {
            // Get current preview skin from skin preview
            const skinCards = els.skinsGrid.querySelectorAll('.classic-skin-card.selected');
            if (skinCards.length > 0) {
                // Find which skin is selected
                const skinId = Array.from(els.skinsGrid.children).findIndex(c => c.classList.contains('selected'));
                if (skinId >= 0) selectSkin(SKINS[skinId].id);
            }
        });

        els.rankingMode.addEventListener('change', renderRanking);

        document.addEventListener('keydown', handleKeydown);
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
        document.addEventListener('touchend', handleTouchEnd);

        els.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    // =========================================================================
    // INITIALIZATION
    // =========================================================================

    function init() {
        cacheElements();
        loadGame();
        bindEvents();

        renderDifficulty();
        renderMapMode();
        renderSkinsGrid();
        updateSkinPreview(gameState.equippedSkin);
        updateStatsDisplay();
        initDailyChallenge();

        showScreen('classicMenu');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Add toast animation styles
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideUp {
            from { opacity: 0; transform: translateX(-50%) translateY(20px); }
            to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
    `;
    document.head.appendChild(style);
})();