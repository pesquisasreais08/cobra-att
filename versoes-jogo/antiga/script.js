/* ==========================================================================
   SNAKE ARCADE - VERSÃO ANTIGA
   Retro Arcade, Pixel Art, CRT Aesthetic
   Complete standalone implementation
   ========================================================================== */

(() => {
    'use strict';

    // =========================================================================
    // GAME CONSTANTS & CONFIGURATION
    // =========================================================================

    const GRID_SIZE = 32;
    const BASE_SPEEDS = {
        slow: 200,
        medium: 130,
        fast: 80,
        insane: 50
    };

    const DIFFICULTIES = [
        { id: 'easy', name: 'FACIL', speed: 'slow', walls: 'death', lives: 3, scoreMult: 0.8 },
        { id: 'normal', name: 'NORMAL', speed: 'medium', walls: 'death', lives: 2, scoreMult: 1.0 },
        { id: 'hard', name: 'DIFICIL', speed: 'fast', walls: 'death', lives: 1, scoreMult: 1.5 },
        { id: 'arcade', name: 'ARCADE', speed: 'insane', walls: 'wrap', lives: 1, scoreMult: 2.0 }
    ];

    const WALL_MODES = [
        { id: 'death', name: 'MORTE', wrap: false },
        { id: 'wrap', name: 'WRAP', wrap: true },
        { id: 'bounce', name: 'REBOTE', wrap: false, bounce: true }
    ];

    const COLOR_SCHEMES = [
        { id: 'green', name: 'VERDE', phosphor: '#00ff00', phosphorDim: '#00aa00', phosphorDark: '#004400', bg: '#001100' },
        { id: 'amber', name: 'AMBAR', phosphor: '#ffaa00', phosphorDim: '#cc8800', phosphorDark: '#442200', bg: '#1a1000' },
        { id: 'white', name: 'BRANCO', phosphor: '#ffffff', phosphorDim: '#cccccc', phosphorDark: '#444444', bg: '#111111' },
        { id: 'blue', name: 'AZUL', phosphor: '#00aaff', phosphorDim: '#0088cc', phosphorDark: '#002244', bg: '#00001a' },
        { id: 'red', name: 'VERMELHO', phosphor: '#ff0000', phosphorDim: '#cc0000', phosphorDark: '#440000', bg: '#1a0000' }
    ];

    const ARCADE_STAGES = [
        { id: 1, name: 'INICIO', target: 30, difficulty: 'easy', walls: 'death', speed: 'slow', desc: 'PRIMEIRO CONTATO' },
        { id: 2, name: 'APRENDIZ', target: 50, difficulty: 'easy', walls: 'death', speed: 'slow', desc: 'APRENDENDO A Rastejar' },
        { id: 3, name: 'NOVATO', target: 70, difficulty: 'normal', walls: 'death', speed: 'medium', desc: 'VELOCIDADE MEDIA' },
        { id: 4, name: 'PAREDES', target: 80, difficulty: 'normal', walls: 'death', speed: 'medium', desc: 'OBSTACULOS APARECEM' },
        { id: 5, name: 'LABIRINTO 1', target: 90, difficulty: 'normal', walls: 'death', speed: 'medium', desc: 'PRIMEIRO LABIRINTO' },
        { id: 6, name: 'VELOCISTA', target: 100, difficulty: 'hard', walls: 'death', speed: 'fast', desc: 'ALTA VELOCIDADE' },
        { id: 7, name: 'LABIRINTO 2', target: 110, difficulty: 'hard', walls: 'death', speed: 'fast', desc: 'MAIS PAREDES' },
        { id: 8, name: 'CAIXA', target: 120, difficulty: 'hard', walls: 'death', speed: 'fast', desc: 'ESPACO RESTRITO' },
        { id: 9, name: 'WRAP ZONE', target: 130, difficulty: 'arcade', walls: 'wrap', speed: 'insane', desc: 'MODO WRAP ATIVO' },
        { id: 10, name: 'CAOS', target: 140, difficulty: 'arcade', walls: 'wrap', speed: 'insane', desc: 'VELOCIDADE MAXIMA' },
        { id: 11, name: 'SOBREVIVENCIA', target: 150, difficulty: 'arcade', walls: 'death', speed: 'insane', desc: 'UMA VIDA APENAS' },
        { id: 12, name: 'REBOTE', target: 160, difficulty: 'arcade', walls: 'bounce', speed: 'fast', desc: 'PAREDES REBOTAM' },
        { id: 13, name: 'LABIRINTO FINAL', target: 180, difficulty: 'arcade', walls: 'death', speed: 'insane', desc: 'ULTIMO LABIRINTO' },
        { id: 14, name: 'MESTRE', target: 200, difficulty: 'arcade', walls: 'wrap', speed: 'insane', desc: 'NIVEL MESTRE' },
        { id: 15, name: 'GRAN MESTRE', target: 250, difficulty: 'arcade', walls: 'bounce', speed: 'insane', desc: 'DESAFIO SUPREMO' },
        { id: 16, name: 'BONUS 1', target: 100, difficulty: 'normal', walls: 'death', speed: 'medium', desc: 'FASE BONUS - PONTOS' },
        { id: 17, name: 'BONUS 2', target: 150, difficulty: 'hard', walls: 'wrap', speed: 'fast', desc: 'FASE BONUS - WRAP' },
        { id: 18, name: 'BONUS 3', target: 200, difficulty: 'arcade', walls: 'death', speed: 'insane', desc: 'FASE BONUS - INSANO' },
        { id: 19, name: 'PENULTIMO', target: 300, difficulty: 'arcade', walls: 'wrap', speed: 'insane', desc: 'QUASE LA' },
        { id: 20, name: 'CAMPEAO', target: 500, difficulty: 'arcade', walls: 'bounce', speed: 'insane', desc: 'O VERDADEIRO CAMPEAO' }
    ];

    // Cabinet Modes - Priority 6 (Arcade Authenticity)
    const CABINET_MODES = [
        { id: 'upright', name: 'UPRIGHT', desc: 'Gabinete vertical classico', aspect: '4:3', curvature: true },
        { id: 'cocktail', name: 'COCKTAIL', desc: 'Mesa de bar (2 jogadores)', aspect: '1:1', curvature: false, flip: true },
        { id: 'cabaret', name: 'CABARET', desc: 'Gabinete mini/baixo', aspect: '3:4', curvature: true },
        { id: 'deluxe', name: 'DELUXE', desc: 'Gabinete premium c/ som', aspect: '16:9', curvature: true, neon: true }
    ];

    // Daily Challenges - Priority 6
    const DAILY_CHALLENGES = [
        { id: 'eat_20', name: 'COLETOR ARCADE', desc: 'Coma 20 comidas', target: 20, reward: 50, type: 'eat' },
        { id: 'eat_50', name: 'COLETOR MASTER', desc: 'Coma 50 comidas', target: 50, reward: 100, type: 'eat' },
        { id: 'score_1000', name: 'PONTUADOR', desc: 'Faça 1000 pontos', target: 1000, reward: 75, type: 'score' },
        { id: 'score_5000', name: 'PONTUADOR EXPERT', desc: 'Faça 5000 pontos', target: 5000, reward: 150, type: 'score' },
        { id: 'survive_120', name: 'SOBREVIVENTE', desc: 'Sobreviva 2 minutos', target: 120, reward: 75, type: 'time' },
        { id: 'survive_300', name: 'SOBREVIVENTE LENDARIO', desc: 'Sobreviva 5 minutos', target: 300, reward: 150, type: 'time' },
        { id: 'clear_3', name: 'AVANCADO', desc: 'Complete 3 fases', target: 3, reward: 100, type: 'stages' },
        { id: 'clear_10', name: 'CONQUISTADOR', desc: 'Complete 10 fases', target: 10, reward: 200, type: 'stages' },
        { id: 'combo_10', name: 'COMBO KING', desc: 'Atinga combo 10', target: 10, reward: 75, type: 'combo' },
        { id: 'length_20', name: 'COBRA GIGANTE', desc: 'Alcance tamanho 20', target: 20, reward: 100, type: 'length' }
    ];

    // Missions - Priority 6
    const MISSIONS = [
        { id: 1, name: 'PRIMEIRO PASSO', desc: 'Complete a fase 1', target: 1, type: 'stage', reward: 25, chain: [2] },
        { id: 2, name: 'APRENDENDO', desc: 'Complete a fase 5', target: 5, type: 'stage', reward: 50, chain: [3] },
        { id: 3, name: 'NOVATO', desc: 'Complete a fase 10', target: 10, type: 'stage', reward: 100, chain: [4] },
        { id: 4, name: 'EXPERIENTE', desc: 'Complete a fase 15', target: 15, type: 'stage', reward: 200, chain: [5] },
        { id: 5, name: 'MESTRE ARCADE', desc: 'Complete a fase 20', target: 20, type: 'stage', reward: 500, chain: [] },
        { id: 6, name: 'COLETOR', desc: 'Coma 100 comidas total', target: 100, type: 'total_eat', reward: 100, chain: [7] },
        { id: 7, name: 'COLETOR MASTER', desc: 'Coma 500 comidas total', target: 500, type: 'total_eat', reward: 250, chain: [8] },
        { id: 8, name: 'COLETOR LENDARIO', desc: 'Coma 1000 comidas total', target: 1000, type: 'total_eat', reward: 500, chain: [] },
        { id: 9, name: 'PONTUADOR', desc: 'Alcance 5000 pontos total', target: 5000, type: 'total_score', reward: 150, chain: [10] },
        { id: 10, name: 'PONTUADOR EXPERT', desc: 'Alcance 25000 pontos total', target: 25000, type: 'total_score', reward: 300, chain: [11] },
        { id: 11, name: 'PONTUADOR LENDARIO', desc: 'Alcance 100000 pontos total', target: 100000, type: 'total_score', reward: 1000, chain: [] },
        { id: 12, name: 'SOBREVIVENTE', desc: 'Jogue por 1 hora total', target: 3600, type: 'total_time', reward: 200, chain: [13] },
        { id: 13, name: 'SOBREVIVENTE VETERANO', desc: 'Jogue por 5 horas total', target: 18000, type: 'total_time', reward: 500, chain: [14] },
        { id: 14, name: 'SOBREVIVENTE LENDARIO', desc: 'Jogue por 20 horas total', target: 72000, type: 'total_time', reward: 1000, chain: [] },
        { id: 15, name: 'HIGH SCORE', desc: 'Bata seu proprio recorde 5 vezes', target: 5, type: 'beat_hiscore', reward: 150, chain: [16] },
        { id: 16, name: 'RECORDISTA', desc: 'Bata seu proprio recorde 20 vezes', target: 20, type: 'beat_hiscore', reward: 500, chain: [] }
    ];

    // =========================================================================
    // GAME STATE
    // =========================================================================

    let gameState = {
        // Player
        credits: 0,
        highScore: 0,
        highScores: [],
        currentInitials: 'AAA',

        // Settings
        difficultyIndex: 1,
        wallModeIndex: 0,
        colorSchemeIndex: 0,
        scanlinesEnabled: true,
        crtEnabled: true,
        cabinetModeIndex: 0,

        // Game session
        isPlaying: false,
        isPaused: false,
        isAttractMode: true,
        isCampaign: false,
        currentStage: 1,
        campaignProgress: 0,
        lives: 3,
        score: 0,
        stageTarget: 0,
        time: 0,
        snake: [],
        direction: { x: 1, y: 0 },
        nextDirection: { x: 1, y: 0 },
        food: { x: 0, y: 0 },
        walls: [],
        gameSpeed: BASE_SPEEDS.medium,
        lastMoveTime: 0,
        animationId: null,
        attractAnimationId: null,
        countdown: 0,
        countdownActive: false,
        particles: [],
        screenShake: 0,
        combo: 0,
        lastFoodTime: 0,
        maxLength: 3,
        continueCountdown: 0,
        continueActive: false,
        pauseSelection: 0,
        gameoverSelection: 0,
        initialsInput: '',
        keyboardSelection: 0,
        // FPS tracking - Priority 2
        fps: 0,
        fpsFrames: 0,
        fpsLastTime: 0,

        // Daily Challenges - Priority 6
        dailyChallenge: null,
        dailyChallengeProgress: 0,
        dailyChallengeClaimed: false,
        dailyChallengeDate: '',
        dailyChallengeRerolls: 0,

        // Missions - Priority 6
        missionProgress: {},

        // Statistics - Priority 6
        stats: {
            totalGames: 0,
            totalWins: 0,
            totalApples: 0,
            totalDistance: 0,
            totalPlayTime: 0,
            bestCombo: 0,
            maxLength: 3,
            stagesCleared: 0,
            highScoresBeat: 0,
            cabinetModesUsed: {}
        }
    };

    // =========================================================================
    // DOM ELEMENTS
    // =========================================================================

    const els = {};

    function cacheElements() {
        // Screens
        els.attract = document.getElementById('arcadeAttract');
        els.menu = document.getElementById('arcadeMenu');
        els.settings = document.getElementById('arcadeSettings');
        els.campaign = document.getElementById('arcadeCampaign');
        els.highScores = document.getElementById('arcadeHighScores');
        els.help = document.getElementById('arcadeHelp');
        els.dailyChallenges = document.getElementById('arcadeDailyChallenges');
        els.missions = document.getElementById('arcadeMissions');
        els.statistics = document.getElementById('arcadeStatistics');
        els.dailyChallenge = document.getElementById('arcadeDailyChallenge');
        els.missionsList = document.getElementById('arcadeMissionsList');
        els.statisticsList = document.getElementById('arcadeStatisticsList');
        els.game = document.getElementById('arcadeGame');

        // Overlays
        els.pause = document.getElementById('arcadePause');
        els.gameOver = document.getElementById('arcadeGameOver');
        els.stageClear = document.getElementById('arcadeStageClear');
        els.initials = document.getElementById('arcadeInitials');

        // Canvases
        els.attractCanvas = document.getElementById('attractCanvas');
        els.stageCanvas = document.getElementById('stageCanvas');
        els.gameCanvas = document.getElementById('arcadeCanvas');

        // UI Elements
        els.credits = document.getElementById('arcadeCredits');
        els.highScore = document.getElementById('arcadeHighScore');
        els.coinDisplay = document.getElementById('coinDisplay');
        els.coinBtn = document.getElementById('insertCoin');
        els.coinIndicator = document.getElementById('coinIndicator');
        els.attractCredits = document.getElementById('attractCredits');

        // Menu
        els.menuOptions = document.getElementById('menuOptions');

        // Settings
        els.settingDifficulty = document.getElementById('settingDifficulty');
        els.settingSpeed = document.getElementById('settingSpeed');
        els.settingWalls = document.getElementById('settingWalls');
        els.settingColor = document.getElementById('settingColor');
        els.settingScanlines = document.getElementById('settingScanlines');
        els.settingCrt = document.getElementById('settingCrt');
        els.settingCabinet = document.getElementById('settingCabinet');
        els.settingReset = document.getElementById('settingReset');

        // Campaign
        els.stageNumber = document.getElementById('stageNumber');
        els.stageName = document.getElementById('stageName');
        els.stageTarget = document.getElementById('stageTarget');
        els.stageDifficulty = document.getElementById('stageDifficulty');
        els.stageSpeed = document.getElementById('stageSpeed');
        els.stageWalls = document.getElementById('stageWalls');
        els.arcadeProgress = document.getElementById('arcadeProgress');

        // High Scores
        els.highscoreList = document.getElementById('highscoreList');

        // Game HUD
        els.score = document.getElementById('arcadeScore');
        els.hiScore = document.getElementById('arcadeHiScore');
        els.stageHud = document.getElementById('arcadeStageHud');
        els.stageNum = document.getElementById('arcadeStageNum');
        els.targetHud = document.getElementById('arcadeTargetHud');
        els.targetNum = document.getElementById('arcadeTargetNum');
        els.gameCredits = document.getElementById('arcadeGameCredits');
        els.length = document.getElementById('arcadeLength');
        els.countdown = document.getElementById('arcadeCountdown');

        // Pause
        els.pauseScore = document.getElementById('pauseScore');
        els.pauseStage = document.getElementById('pauseStage');
        els.pauseOptions = document.querySelectorAll('#arcadePause .pause-option');

        // Game Over
        els.gameoverTitle = document.getElementById('gameoverTitle');
        els.gameoverSub = document.getElementById('gameoverSub');
        els.finalScore = document.getElementById('finalScore');
        els.finalHiScore = document.getElementById('finalHiScore');
        els.finalStage = document.getElementById('finalStage');
        els.finalLength = document.getElementById('finalLength');
        els.gameoverOptions = document.querySelectorAll('#arcadeGameOver .gameover-option');
        els.continueCountdown = document.getElementById('continueCountdown');
        els.countdownNum = document.getElementById('countdownNum');

        // Stage Clear
        els.clearScore = document.getElementById('clearScore');
        els.clearBonus = document.getElementById('clearBonus');
        els.clearTotal = document.getElementById('clearTotal');
        els.stageClearOptions = document.querySelectorAll('#arcadeStageClear .gameover-option');

        // Initials
        els.initialsInput = document.getElementById('initialsInput');
        els.initialsKeyboard = document.getElementById('initialsKeyboard');
        els.initialsOptions = document.querySelectorAll('#arcadeInitials .gameover-option');

        // Controls
        els.btnUp = document.getElementById('btnUp');
        els.btnDown = document.getElementById('btnDown');
        els.btnLeft = document.getElementById('btnLeft');
        els.btnRight = document.getElementById('btnRight');
        els.btnStart = document.getElementById('btnStart');
        els.stickKnob = document.getElementById('stickKnob');

        // FPS Counter
        els.fpsCounter = document.getElementById('arcadeFpsCounter');
    }

    // =========================================================================
    // STORAGE
    // =========================================================================

    const STORAGE_KEY = 'snake_arcade_v1';

    function loadGame() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const data = JSON.parse(saved);
                gameState = { ...gameState, ...data };
                gameState.highScores = gameState.highScores || [];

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
            console.warn('Failed to load:', e);
        }
    }

    function saveGame() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
        } catch (e) {
            console.warn('Failed to save:', e);
        }
    }

    // =========================================================================
    // DAILY CHALLENGES - Priority 6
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
                progress = Math.floor(gameState.stats.totalPlayTime);
                break;
            case 'stages':
                progress = gameState.stats.stagesCleared;
                break;
            case 'combo':
                progress = gameState.stats.bestCombo;
                break;
            case 'length':
                progress = gameState.stats.maxLength;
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

        gameState.credits += gameState.dailyChallenge.reward;
        gameState.dailyChallengeClaimed = true;
        saveGame();
        updateStatsDisplay();
        renderDailyChallenge();
    }

    function rerollDailyChallenge() {
        if (gameState.dailyChallengeRerolls >= 2) return;
        if (gameState.credits < 2) return;

        gameState.credits -= 2;
        gameState.dailyChallenge = getRandomDailyChallenge();
        gameState.dailyChallengeProgress = 0;
        gameState.dailyChallengeClaimed = false;
        gameState.dailyChallengeRerolls++;
        saveGame();
        updateStatsDisplay();
        renderDailyChallenge();
    }

    function renderDailyChallenge() {
        // This will be rendered in the attract mode or menu
        const container = document.getElementById('arcadeDailyChallenge');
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
            <div class="arcade-daily-challenge ${completed && !gameState.dailyChallengeClaimed ? 'ready' : ''} ${gameState.dailyChallengeClaimed ? 'claimed' : ''}">
                <div class="arcade-daily-challenge__header">
                    <span class="arcade-daily-challenge__label">■ DESAFIO DIARIO ■</span>
                    <span class="arcade-daily-challenge__reward">+${challenge.reward} CRED</span>
                </div>
                <div class="arcade-daily-challenge__name">${challenge.name}</div>
                <div class="arcade-daily-challenge__desc">${challenge.desc}</div>
                <div class="arcade-daily-challenge__bar">
                    <div class="arcade-daily-challenge__fill" style="width: ${percent}%"></div>
                </div>
                <div class="arcade-daily-challenge__progress">${progress} / ${target}</div>
                <div class="arcade-daily-challenge__actions">
                    ${!gameState.dailyChallengeClaimed && completed
                        ? '<button class="arcade-btn" data-daily-action="claim">RESGATAR</button>'
                        : gameState.dailyChallengeClaimed
                            ? '<span class="arcade-daily-challenge__done">RESGATADO</span>'
                            : ''
                    }
                    ${!gameState.dailyChallengeClaimed && gameState.dailyChallengeRerolls < 2
                        ? '<button class="arcade-btn" data-daily-action="reroll">RE-ROLL (2 CRED)</button>'
                        : ''
                    }
                </div>
            </div>
        `;
    }

    // =========================================================================
    // MISSIONS - Priority 6
    // =========================================================================

    function initMissions() {
        if (Object.keys(gameState.missionProgress).length === 0) {
            MISSIONS.forEach(m => {
                gameState.missionProgress[m.id] = { completed: false, claimed: false, progress: 0 };
            });
            saveGame();
        }
    }

    function updateMissionProgress(type, value) {
        MISSIONS.forEach(mission => {
            const prog = gameState.missionProgress[mission.id];
            if (prog.completed || prog.claimed) return;

            let progress = 0;
            switch (mission.type) {
                case 'stage':
                    progress = gameState.campaignProgress;
                    break;
                case 'total_eat':
                    progress = gameState.stats.totalApples;
                    break;
                case 'total_score':
                    progress = gameState.stats.totalDistance; // Using distance as proxy for total score
                    break;
                case 'total_time':
                    progress = gameState.stats.totalPlayTime;
                    break;
                case 'beat_hiscore':
                    progress = gameState.stats.highScoresBeat;
                    break;
            }

            prog.progress = Math.min(progress, mission.target);
            if (prog.progress >= mission.target) {
                prog.completed = true;
                renderMissions();
            }
        });
    }

    function claimMission(missionId) {
        const mission = MISSIONS.find(m => m.id === missionId);
        const prog = gameState.missionProgress[missionId];
        if (!mission || !prog.completed || prog.claimed) return;

        gameState.credits += mission.reward;
        prog.claimed = true;

        // Unlock next mission in chain
        mission.chain.forEach(nextId => {
            // Next missions are already in the list, just need to be visible
        });

        saveGame();
        updateStatsDisplay();
        renderMissions();
    }

    function renderMissions() {
        const container = document.getElementById('arcadeMissionsList');
        if (!container) return;

        container.innerHTML = MISSIONS.map(mission => {
            const prog = gameState.missionProgress[mission.id] || { completed: false, claimed: false, progress: 0 };
            const percent = Math.min(100, (prog.progress / mission.target) * 100);
            return `
                <div class="arcade-mission ${prog.completed ? 'completed' : ''} ${prog.claimed ? 'claimed' : ''}">
                    <div class="arcade-mission__name">${mission.name}</div>
                    <div class="arcade-mission__desc">${mission.desc}</div>
                    <div class="arcade-mission__bar">
                        <div class="arcade-mission__fill" style="width: ${percent}%"></div>
                    </div>
                    <div class="arcade-mission__progress">${prog.progress} / ${mission.target}</div>
                    <div class="arcade-mission__reward">+${mission.reward} CRED</div>
                    ${prog.completed && !prog.claimed
                        ? `<button class="arcade-btn" data-mission-claim="${mission.id}">RESGATAR</button>`
                        : prog.claimed
                            ? '<span class="arcade-mission__done">COMPLETO</span>'
                            : ''
                    }
                </div>
            `;
        }).join('');
    }

    // =========================================================================
    // STATISTICS - Priority 6
    // =========================================================================

    function renderStatistics() {
        const container = els.statisticsList;
        if (!container) return;

        const s = gameState.stats;
        container.innerHTML = `
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">PARTIDAS JOGADAS</span>
                <span class="arcade-stat-value">${s.totalGames.toString().padStart(5, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">VITORIAS</span>
                <span class="arcade-stat-value">${s.totalWins.toString().padStart(5, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">COMIDAS COMIDAS</span>
                <span class="arcade-stat-value">${s.totalApples.toString().padStart(5, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">DISTANCIA TOTAL</span>
                <span class="arcade-stat-value">${s.totalDistance.toString().padStart(5, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">TEMPO DE JOGO</span>
                <span class="arcade-stat-value">${Math.floor(s.totalPlayTime / 60)}M ${s.totalPlayTime % 60}S</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">MELHOR COMBO</span>
                <span class="arcade-stat-value">${s.bestCombo.toString().padStart(3, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">TAMANHO MAXIMO</span>
                <span class="arcade-stat-value">${s.maxLength.toString().padStart(3, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">FASES LIMPAS</span>
                <span class="arcade-stat-value">${s.stagesCleared.toString().padStart(3, '0')}</span>
            </div>
            <div class="arcade-stat-row">
                <span class="arcade-stat-label">RECORDES BATIDOS</span>
                <span class="arcade-stat-value">${s.highScoresBeat.toString().padStart(3, '0')}</span>
            </div>
        `;
    }

    // =========================================================================
    // UTILITIES
    // =========================================================================

    function showScreen(screenId) {
        // Stop attract mode when leaving attract screen
        if (screenId !== 'arcadeAttract') {
            stopAttractMode();
        }

        // Stop stage preview when leaving campaign screen
        if (screenId !== 'arcadeCampaign') {
            stopStagePreview();
        }

        document.querySelectorAll('.screen').forEach(s => s.classList.add('hide'));
        const screen = document.getElementById(screenId);
        if (screen) screen.classList.remove('hide');

        // Start attract mode when entering attract screen
        if (screenId === 'arcadeAttract') {
            initAttractMode();
        }

        // Start stage preview when entering campaign screen
        if (screenId === 'arcadeCampaign') {
            startStagePreview();
        }
    }

    function formatScore(score) {
        return score.toString().padStart(6, '0');
    }

    function formatCredits(credits) {
        return credits.toString().padStart(2, '0');
    }

    function formatStage(stage) {
        return stage.toString().padStart(2, '0');
    }

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    function screenShake(intensity = 4, duration = 80) {
        gameState.screenShake = intensity;
        setTimeout(() => { gameState.screenShake = 0; }, duration);
    }

    function addParticles(x, y, color, count = 6) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i;
            const speed = 1 + Math.random() * 1.5;
            gameState.particles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                color,
                life: 1,
                decay: 0.04,
                size: Math.max(1, Math.floor(2 + Math.random() * 2))
            });
        }
    }

    // =========================================================================
    // CRT EFFECTS
    // =========================================================================

    function updateCRTEffects() {
        const crt = document.querySelector('.crt-overlay');
        if (crt) {
            crt.style.display = gameState.crtEnabled ? 'block' : 'none';
        }
        const scanlines = document.querySelector('.scanlines');
        if (scanlines) {
            scanlines.style.display = gameState.scanlinesEnabled ? 'block' : 'none';
        }
    }

    // =========================================================================
    // COLOR SCHEME
    // =========================================================================

    function applyColorScheme() {
        const scheme = COLOR_SCHEMES[gameState.colorSchemeIndex];
        document.documentElement.style.setProperty('--arcade-green', scheme.phosphor);
        document.documentElement.style.setProperty('--arcade-green-dim', scheme.phosphorDim);
        document.documentElement.style.setProperty('--arcade-green-dark', scheme.phosphorDark);
        document.documentElement.style.setProperty('--arcade-screen', scheme.bg);
    }

    // =========================================================================
    // CABINET MODE - Priority 6 (Arcade Authenticity)
    // =========================================================================

    function applyCabinetMode() {
        const mode = CABINET_MODES[gameState.cabinetModeIndex];
        const wrap = document.getElementById('arcadeWrap');
        const canvas = document.getElementById('arcadeCanvas');
        const crtOverlay = document.querySelector('.crt-overlay');
        const curvature = document.querySelector('.curvature');

        if (!wrap || !canvas) return;

        // Apply aspect ratio
        const [w, h] = mode.aspect.split(':').map(Number);
        wrap.style.aspectRatio = `${w} / ${h}`;

        // Apply cabinet-specific styles
        wrap.classList.remove('cabinet-upright', 'cabinet-cocktail', 'cabinet-cabaret', 'cabinet-deluxe');
        wrap.classList.add(`cabinet-${mode.id}`);

        // Cocktail mode: flip screen for player 2
        if (mode.flip) {
            canvas.style.transform = 'rotate(180deg)';
        } else {
            canvas.style.transform = '';
        }

        // Update CRT curvature based on cabinet mode
        if (crtOverlay && curvature) {
            if (mode.curvature) {
                curvature.style.display = 'block';
                curvature.style.borderRadius = mode.id === 'deluxe' ? '8%' : '50%';
                curvature.style.boxShadow = mode.id === 'deluxe'
                    ? 'inset 0 0 150px rgba(0,0,0,0.4), inset 0 0 300px rgba(0,255,0,0.05)'
                    : 'inset 0 0 200px rgba(0,0,0,0.3)';
            } else {
                curvature.style.display = 'none';
            }
        }

        // Deluxe mode: add neon glow effect
        if (mode.neon) {
            wrap.style.boxShadow = '0 0 40px rgba(0,255,0,0.3), inset 0 0 20px rgba(0,0,0,0.5)';
            canvas.style.boxShadow = 'inset 0 0 20px rgba(0,0,0,0.5), 0 0 30px rgba(0,255,0,0.2)';
        } else {
            wrap.style.boxShadow = '';
            canvas.style.boxShadow = 'inset 0 0 20px rgba(0,0,0,0.5)';
        }

        // Track cabinet mode usage in stats
        if (!gameState.stats.cabinetModesUsed[mode.id]) {
            gameState.stats.cabinetModesUsed[mode.id] = 0;
        }
        gameState.stats.cabinetModesUsed[mode.id]++;
    }

    // =========================================================================
    // UI RENDERING
    // =========================================================================

    function renderMenuOptions() {
        const options = els.menuOptions.querySelectorAll('.menu-option');
        options.forEach((opt, i) => {
            opt.classList.toggle('selected', i === gameState.menuSelection);
            opt.setAttribute('tabindex', i === gameState.menuSelection ? '0' : '-1');
        });
    }

    function renderSettings() {
        const diff = DIFFICULTIES[gameState.difficultyIndex];
        const wall = WALL_MODES[gameState.wallModeIndex];
        const color = COLOR_SCHEMES[gameState.colorSchemeIndex];
        const cabinet = CABINET_MODES[gameState.cabinetModeIndex];

        els.settingDifficulty.textContent = diff.name;
        els.settingSpeed.textContent = diff.speed.toUpperCase();
        els.settingWalls.textContent = wall.name;
        els.settingColor.textContent = color.name;
        els.settingScanlines.textContent = gameState.scanlinesEnabled ? 'LIGADO' : 'DESLIGADO';
        els.settingCrt.textContent = gameState.crtEnabled ? 'LIGADO' : 'DESLIGADO';
        els.settingCabinet.textContent = cabinet.name;
    }

    function renderCampaignStage() {
        const stage = ARCADE_STAGES[gameState.currentStage - 1];
        if (!stage) return;

        const diff = DIFFICULTIES.find(d => d.id === stage.difficulty);
        const wall = WALL_MODES.find(w => w.id === stage.walls);
        const speedName = BASE_SPEEDS[stage.speed] === BASE_SPEEDS.slow ? 'LENTA' :
                         BASE_SPEEDS[stage.speed] === BASE_SPEEDS.medium ? 'MEDIA' :
                         BASE_SPEEDS[stage.speed] === BASE_SPEEDS.fast ? 'RAPIDA' : 'INSANA';

        els.stageNumber.textContent = formatStage(stage.id);
        els.stageName.textContent = stage.name;
        els.stageTarget.textContent = `${stage.target} PTS`;
        els.stageDifficulty.textContent = diff.name;
        els.stageSpeed.textContent = speedName;
        els.stageWalls.textContent = wall.name;
        els.arcadeProgress.textContent = formatStage(gameState.campaignProgress);

        // Draw stage preview
        drawStagePreview(stage);
    }

    function drawStagePreview(stage) {
        const canvas = els.stageCanvas;
        const ctx = canvas.getContext('2d');
        const scheme = COLOR_SCHEMES[gameState.colorSchemeIndex];

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 128, 96);

        // Grid
        ctx.strokeStyle = scheme.phosphorDim;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.2;
        for (let x = 0; x <= 128; x += 8) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 96);
            ctx.stroke();
        }
        for (let y = 0; y <= 96; y += 8) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(128, y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Simulate walls
        if (stage.walls !== 'death' || stage.id > 3) {
            ctx.fillStyle = scheme.phosphor;
            // Draw some sample walls
            if (stage.id === 4 || stage.id === 5) {
                for (let i = 20; i < 108; i += 16) {
                    ctx.fillRect(i, 24, 8, 8);
                    ctx.fillRect(i, 64, 8, 8);
                }
            } else if (stage.id >= 7 && stage.id <= 13) {
                for (let x = 16; x < 112; x += 16) {
                    for (let y = 16; y < 80; y += 16) {
                        if (Math.random() > 0.6) ctx.fillRect(x, y, 8, 8);
                    }
                }
            }
        }

        // Snake preview
        ctx.fillStyle = scheme.phosphor;
        for (let i = 0; i < 5; i++) {
            ctx.fillRect(64 - i * 8, 48, 8, 8);
        }

        // Food
        ctx.fillStyle = stage.walls === 'wrap' ? '#ff0000' : '#ffaa00';
        ctx.fillRect(100, 48, 8, 8);
    }

    function renderHighScores() {
        els.highscoreList.innerHTML = '';

        if (gameState.highScores.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'highscore-entry';
            empty.style.gridColumn = '1 / -1';
            empty.style.textAlign = 'center';
            empty.style.color = '#444';
            empty.style.padding = '16px';
            empty.textContent = 'NENHUM RECORDE';
            els.highscoreList.appendChild(empty);
            return;
        }

        gameState.highScores.slice(0, 10).forEach((entry, i) => {
            const div = document.createElement('div');
            div.className = 'highscore-entry' + (i < 3 ? ` top-${i+1}` : '');
            div.innerHTML = `
                <span class="hs-rank">${formatStage(i+1)}</span>
                <span class="hs-name">${entry.initials}</span>
                <span class="hs-score">${formatScore(entry.score)}</span>
                <span class="hs-stage">${formatStage(entry.stage)}</span>
            `;
            els.highscoreList.appendChild(div);
        });
    }

    function updateStatsDisplay() {
        els.credits.textContent = formatCredits(gameState.credits);
        els.coinDisplay.textContent = formatCredits(gameState.credits);
        els.highScore.textContent = formatScore(gameState.highScore);
        if (els.attractCredits) {
            els.attractCredits.textContent = formatCredits(gameState.credits);
        }
    }

    function updateGameHUD() {
        els.score.textContent = formatScore(gameState.score);
        els.hiScore.textContent = formatScore(Math.max(gameState.highScore, gameState.score));
        els.gameCredits.textContent = formatCredits(gameState.credits);
        els.length.textContent = gameState.snake.length.toString().padStart(2, '0');

        if (gameState.isCampaign) {
            els.stageHud.style.display = 'flex';
            els.targetHud.style.display = 'flex';
            els.stageNum.textContent = formatStage(gameState.currentStage);
            els.targetNum.textContent = gameState.stageTarget.toString().padStart(4, '0');
        } else {
            els.stageHud.style.display = 'none';
            els.targetHud.style.display = 'none';
        }
    }

    function showCountdown(num) {
        els.countdown.textContent = num === 0 ? 'GO!' : num;
        els.countdown.style.display = 'flex';
    }

    function hideCountdown() {
        els.countdown.style.display = 'none';
    }

    // =========================================================================
    // ATTRACT MODE DEMO
    // =========================================================================

    let attractTime = 0;
    let attractSnake = [];
    let attractFood = { x: 20, y: 10 };
    let attractDir = { x: 1, y: 0 };
    let attractNextDir = { x: 1, y: 0 };
    let attractWalls = [];
    let attractAnimationId = null;

    function initAttractMode() {
        // Evita deixar animações antigas rodando ao voltar para a tela inicial.
        stopAttractMode();
        const canvas = els.attractCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = 256 * dpr;
        canvas.height = 192 * dpr;
        ctx.scale(dpr, dpr);

        attractSnake = [
            { x: 16, y: 12 },
            { x: 15, y: 12 },
            { x: 14, y: 12 }
        ];
        attractDir = { x: 1, y: 0 };
        attractNextDir = { x: 1, y: 0 };
        attractFood = { x: 20, y: 10 };
        attractWalls = [];
        attractTime = 0;

        // Add some walls for visual interest
        for (let i = 0; i < 32; i++) {
            attractWalls.push({ x: i, y: 0 });
            attractWalls.push({ x: i, y: 23 });
        }
        for (let i = 0; i < 24; i++) {
            attractWalls.push({ x: 0, y: i });
            attractWalls.push({ x: 31, y: i });
        }

        function animate() {
            attractTime++;

            // AI movement - simple food seeking
            if (attractTime % 4 === 0) {
                moveAttractSnake();
            }

            // Change direction randomly sometimes
            if (attractTime % 120 === 0) {
                const dirs = [{x:1,y:0}, {x:-1,y:0}, {x:0,y:1}, {x:0,y:-1}];
                const validDirs = dirs.filter(d =>
                    !(d.x === -attractDir.x && d.y === -attractDir.y) &&
                    !isAttractWall(attractSnake[0].x + d.x, attractSnake[0].y + d.y)
                );
                if (validDirs.length > 0) {
                    attractNextDir = validDirs[Math.floor(Math.random() * validDirs.length)];
                }
            }

            renderAttractFrame();
            attractAnimationId = requestAnimationFrame(animate);
        }

        animate();
    }

    function stopAttractMode() {
        if (attractAnimationId !== null) {
            cancelAnimationFrame(attractAnimationId);
            attractAnimationId = null;
        }
    }

    function isAttractWall(x, y) {
        return attractWalls.some(w => w.x === x && w.y === y);
    }

    function moveAttractSnake() {
        const head = { ...attractSnake[0] };
        attractDir = { ...attractNextDir };
        head.x += attractDir.x;
        head.y += attractDir.y;

        // Wrap around
        if (head.x < 0) head.x = 31;
        if (head.x >= 32) head.x = 0;
        if (head.y < 0) head.y = 23;
        if (head.y >= 24) head.y = 0;

        // Check collision with self
        if (attractSnake.some(s => s.x === head.x && s.y === head.y)) {
            // Reset
            attractSnake = [
                { x: 16, y: 12 },
                { x: 15, y: 12 },
                { x: 14, y: 12 }
            ];
            attractDir = { x: 1, y: 0 };
            attractNextDir = { x: 1, y: 0 };
            return;
        }

        attractSnake.unshift(head);

        // Check food
        if (head.x === attractFood.x && head.y === attractFood.y) {
            // Spawn new food
            let newFood;
            do {
                newFood = { x: Math.floor(Math.random() * 32), y: Math.floor(Math.random() * 24) };
            } while (attractSnake.some(s => s.x === newFood.x && s.y === newFood.y) || isAttractWall(newFood.x, newFood.y));
            attractFood = newFood;
        } else {
            attractSnake.pop();
        }
    }

    function renderAttractFrame() {
        const canvas = els.attractCanvas;
        const ctx = canvas.getContext('2d');
        const scheme = COLOR_SCHEMES[gameState.colorSchemeIndex];

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, 256, 192);

        // Grid
        ctx.strokeStyle = scheme.phosphorDim;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.15;
        for (let x = 0; x <= 256; x += 8) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 192);
            ctx.stroke();
        }
        for (let y = 0; y <= 192; y += 8) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(256, y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Walls
        ctx.fillStyle = scheme.phosphor;
        attractWalls.forEach(w => {
            ctx.fillRect(w.x * 8, w.y * 8, 8, 8);
        });

        // Food (blinking)
        if (Math.floor(attractTime / 15) % 2 === 0) {
            ctx.fillStyle = '#ffaa00';
            ctx.fillRect(attractFood.x * 8 + 1, attractFood.y * 8 + 1, 6, 6);
        }

        // Snake
        attractSnake.forEach((seg, i) => {
            ctx.fillStyle = i === 0 ? '#ffaa00' : scheme.phosphor;
            ctx.fillRect(seg.x * 8 + 1, seg.y * 8 + 1, 6, 6);
        });

        // Scanline effect on canvas
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        for (let y = 0; y < 192; y += 4) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(256, y);
            ctx.stroke();
        }
    }

    // =========================================================================
    // STAGE PREVIEW ANIMATION
    // =========================================================================

    let stagePreviewTime = 0;
    let stagePreviewAnimationId = null;

    function startStagePreview() {
        const canvas = els.stageCanvas;
        const ctx = canvas.getContext('2d');

        function animate() {
            stagePreviewTime++;

            // Redraw every few frames
            if (stagePreviewTime % 30 === 0) {
                const stage = ARCADE_STAGES[gameState.currentStage - 1];
                if (stage) drawStagePreview(stage);
            }

            stagePreviewAnimationId = requestAnimationFrame(animate);
        }
        animate();
    }

    function stopStagePreview() {
        if (stagePreviewAnimationId) {
            cancelAnimationFrame(stagePreviewAnimationId);
            stagePreviewAnimationId = null;
        }
    }

    // =========================================================================
    // GAME LOGIC
    // =========================================================================

    function generateWalls(stage) {
        gameState.walls = [];

        if (stage.walls === 'death' || stage.walls === 'bounce') {
            // Border walls
            for (let x = 0; x < GRID_SIZE; x++) {
                gameState.walls.push({ x, y: 0 });
                gameState.walls.push({ x, y: GRID_SIZE - 1 });
            }
            for (let y = 0; y < GRID_SIZE; y++) {
                gameState.walls.push({ x: 0, y });
                gameState.walls.push({ x: GRID_SIZE - 1, y });
            }

            // Internal walls for later stages
            if (stage.id >= 4) {
                const wallCount = Math.min(stage.id - 2, 8);
                for (let i = 0; i < wallCount; i++) {
                    const length = 4 + Math.floor(Math.random() * 6);
                    const horizontal = Math.random() > 0.5;
                    const x = 2 + Math.floor(Math.random() * (GRID_SIZE - length - 4));
                    const y = 2 + Math.floor(Math.random() * (GRID_SIZE - 4));

                    // Avoid center
                    const cx = Math.floor(GRID_SIZE / 2);
                    const cy = Math.floor(GRID_SIZE / 2);
                    let overlaps = false;
                    for (let j = 0; j < length; j++) {
                        const wx = horizontal ? x + j : x;
                        const wy = horizontal ? y : y + j;
                        if (Math.abs(wx - cx) < 4 && Math.abs(wy - cy) < 4) {
                            overlaps = true; break;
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
    }

    function spawnFood() {
        const occupied = new Set();
        gameState.snake.forEach(s => occupied.add(`${s.x},${s.y}`));
        gameState.walls.forEach(w => occupied.add(`${w.x},${w.y}`));

        const empty = [];
        for (let x = 1; x < GRID_SIZE - 1; x++) {
            for (let y = 1; y < GRID_SIZE - 1; y++) {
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
        const stage = gameState.isCampaign ? ARCADE_STAGES[gameState.currentStage - 1] :
                     { walls: WALL_MODES[gameState.wallModeIndex].id };
        const wallMode = WALL_MODES.find(w => w.id === stage.walls);

        // Wall collision
        if (isWall(x, y)) {
            if (wallMode.wrap) {
                // Wrap handled in moveSnake
                return false;
            }
            if (wallMode.bounce) {
                // Bounce handled in moveSnake
                return 'bounce';
            }
            return true;
        }

        // Self collision
        if (gameState.snake.some((s, i) => i > 0 && s.x === x && s.y === y)) {
            return true;
        }

        return false;
    }

    function startGame(isCampaign = false) {
        // JOGO LIVRE (Free Play) não requer créditos - é modo livre
        // MODO ARCADE (Campaign) requer 1 crédito por tentativa
        if (isCampaign) {
            if (gameState.credits <= 0) {
                showScreen('arcadeMenu');
                return;
            }
            gameState.credits--;
        }
        // Para JOGO LIVRE, não decrementa créditos (modo livre infinito)
        updateStatsDisplay();

        // Initialize daily challenge and missions
        initDailyChallenge();
        initMissions();

        const diff = isCampaign ?
            DIFFICULTIES.find(d => d.id === ARCADE_STAGES[gameState.currentStage - 1].difficulty) :
            DIFFICULTIES[gameState.difficultyIndex];

        const stage = isCampaign ? ARCADE_STAGES[gameState.currentStage - 1] : null;
        const wallMode = WALL_MODES[isCampaign ?
            WALL_MODES.findIndex(w => w.id === stage.walls) :
            gameState.wallModeIndex];

        gameState.isPlaying = true;
        gameState.isPaused = false;
        gameState.isCampaign = isCampaign;
        gameState.lives = isCampaign ? 1 : diff.lives;
        gameState.score = 0;
        gameState.time = 0;
        gameState.maxLength = 3;
        gameState.snake = [
            { x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) },
            { x: Math.floor(GRID_SIZE / 2) - 1, y: Math.floor(GRID_SIZE / 2) },
            { x: Math.floor(GRID_SIZE / 2) - 2, y: Math.floor(GRID_SIZE / 2) }
        ];
        gameState.direction = { x: 1, y: 0 };
        gameState.nextDirection = { x: 1, y: 0 };
        gameState.walls = [];
        gameState.gameSpeed = BASE_SPEEDS[diff.speed] || BASE_SPEEDS.medium;
        gameState.lastMoveTime = performance.now();
        gameState.combo = 0;
        gameState.lastFoodTime = performance.now();
        gameState.stageTarget = stage ? stage.target : 0;

        if (stage) generateWalls(stage);
        spawnFood();

        // Countdown
        gameState.countdown = 3;
        gameState.countdownActive = true;
        showCountdown(3);

        let count = 3;
        const countdownInterval = setInterval(() => {
            count--;
            if (count > 0) showCountdown(count);
            else {
                hideCountdown();
                gameState.countdownActive = false;
                clearInterval(countdownInterval);
            }
        }, 1000);

        showScreen('arcadeGame');
        updateGameHUD();

        // Apply cabinet mode visual effects
        applyCabinetMode();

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

        gameState.time += deltaTime / 1000;
        updateParticles(deltaTime);
        renderGame();

        gameState.animationId = requestAnimationFrame(gameLoop);
    }

    function updateFPSCounter() {
        if (!els.fpsCounter) return;
        const fps = gameState.fps;
        els.fpsCounter.textContent = `FPS: ${fps}`;
        els.fpsCounter.className = 'arcade-fps';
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
            if (p.life <= 0) gameState.particles.splice(i, 1);
        }
    }

    function moveSnake() {
        const head = { ...gameState.snake[0] };
        gameState.direction = { ...gameState.nextDirection };
        head.x += gameState.direction.x;
        head.y += gameState.direction.y;

        const stage = gameState.isCampaign ? ARCADE_STAGES[gameState.currentStage - 1] :
                     { walls: WALL_MODES[gameState.wallModeIndex].id };
        const wallMode = WALL_MODES.find(w => w.id === stage.walls);

        // Handle wrap
        if (wallMode.wrap) {
            if (head.x < 0) head.x = GRID_SIZE - 1;
            if (head.x >= GRID_SIZE) head.x = 0;
            if (head.y < 0) head.y = GRID_SIZE - 1;
            if (head.y >= GRID_SIZE) head.y = 0;
        } else if (wallMode.bounce) {
            // Bounce off walls
            if (head.x <= 0 || head.x >= GRID_SIZE - 1) {
                gameState.direction.x *= -1;
                gameState.nextDirection.x *= -1;
                head.x = Math.max(1, Math.min(GRID_SIZE - 2, head.x));
            }
            if (head.y <= 0 || head.y >= GRID_SIZE - 1) {
                gameState.direction.y *= -1;
                gameState.nextDirection.y *= -1;
                head.y = Math.max(1, Math.min(GRID_SIZE - 2, head.y));
            }
        }

        // Check collision
        const collision = checkCollision(head.x, head.y);
        if (collision) {
            if (collision === 'bounce') {
                // Already handled bounce
            } else {
                loseLife();
                return;
            }
        }

        gameState.snake.unshift(head);

        // Check food
        if (head.x === gameState.food.x && head.y === gameState.food.y) {
            eatFood();
        } else {
            gameState.snake.pop();
        }

        // Update max length
        if (gameState.snake.length > gameState.maxLength) {
            gameState.maxLength = gameState.snake.length;
        }

        updateGameHUD();
    }

    function eatFood() {
        const diff = gameState.isCampaign ?
            DIFFICULTIES.find(d => d.id === ARCADE_STAGES[gameState.currentStage - 1].difficulty) :
            DIFFICULTIES[gameState.difficultyIndex];

        const now = performance.now();
        const timeSinceLastFood = now - gameState.lastFoodTime;
        gameState.lastFoodTime = now;

        if (timeSinceLastFood < 2000) gameState.combo++;
        else gameState.combo = 1;

        let points = 10 * diff.scoreMult;
        points *= (1 + gameState.combo * 0.2);
        points = Math.floor(points);
        gameState.score += points;

        // Update max length
        if (gameState.snake.length + 1 > gameState.maxLength) {
            gameState.maxLength = gameState.snake.length + 1;
        }

        spawnFood();

        // Particles
        const canvas = els.gameCanvas;
        const rect = canvas.getBoundingClientRect();
        const cellSize = rect.width / GRID_SIZE;
        const px = (gameState.food.x + 0.5) * cellSize;
        const py = (gameState.food.y + 0.5) * cellSize;
        const scheme = COLOR_SCHEMES[gameState.colorSchemeIndex];
        addParticles(px, py, scheme.phosphor, 8);

        screenShake(2, 40);

        // Update daily challenge progress
        updateDailyChallengeProgress('eat', gameState.stats.totalApples);
        updateDailyChallengeProgress('combo', gameState.combo);

        // Check campaign victory
        if (gameState.isCampaign && gameState.score >= gameState.stageTarget) {
            stageClear();
        }
    }

    function loseLife() {
        gameState.lives--;
        screenShake(8, 150);

        if (gameState.lives <= 0) {
            gameOver();
        } else {
            // Reset snake position
            gameState.snake = [
                { x: Math.floor(GRID_SIZE / 2), y: Math.floor(GRID_SIZE / 2) },
                { x: Math.floor(GRID_SIZE / 2) - 1, y: Math.floor(GRID_SIZE / 2) },
                { x: Math.floor(GRID_SIZE / 2) - 2, y: Math.floor(GRID_SIZE / 2) }
            ];
            gameState.direction = { x: 1, y: 0 };
            gameState.nextDirection = { x: 1, y: 0 };
            gameState.lastMoveTime = performance.now();
        }
    }

    function renderGame() {
        const canvas = els.gameCanvas;
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;

        const viewport = document.querySelector('.game-viewport');
        const vpRect = viewport.getBoundingClientRect();
        const size = Math.floor(Math.min(vpRect.width, vpRect.height));
        if (size <= 0) return;

        const pixelSize = Math.max(1, Math.round(size * dpr));
        if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
            canvas.width = pixelSize;
            canvas.height = pixelSize;
        }
        if (canvas.style.width !== `${size}px`) canvas.style.width = `${size}px`;
        if (canvas.style.height !== `${size}px`) canvas.style.height = `${size}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const cellSize = size / GRID_SIZE;
        const scheme = COLOR_SCHEMES[gameState.colorSchemeIndex];

        ctx.save();
        if (gameState.screenShake > 0) {
            ctx.translate(
                (Math.random() - 0.5) * gameState.screenShake,
                (Math.random() - 0.5) * gameState.screenShake
            );
        }

        // Background
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, size, size);

        // Grid
        ctx.strokeStyle = scheme.phosphorDim;
        ctx.lineWidth = 0.5;
        ctx.globalAlpha = 0.1;
        for (let x = 0; x <= size; x += cellSize) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, size); ctx.stroke();
        }
        for (let y = 0; y <= size; y += cellSize) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(size, y); ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Walls
        ctx.fillStyle = scheme.phosphor;
        gameState.walls.forEach(w => {
            const x = w.x * cellSize;
            const y = w.y * cellSize;
            ctx.fillRect(x, y, cellSize, cellSize);
        });

        // Food (blinking)
        if (Math.floor(performance.now() / 200) % 2 === 0) {
            const fx = gameState.food.x * cellSize;
            const fy = gameState.food.y * cellSize;
            const padding = cellSize * 0.15;
            ctx.fillStyle = '#ffaa00';
            ctx.fillRect(fx + padding, fy + padding, cellSize - padding * 2, cellSize - padding * 2);
        }

        // Snake
        gameState.snake.forEach((seg, i) => {
            const x = seg.x * cellSize;
            const y = seg.y * cellSize;
            const padding = cellSize * 0.05;

            ctx.fillStyle = i === 0 ? '#ffaa00' : scheme.phosphor;
            ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2);

            // Head detail
            if (i === 0) {
                ctx.fillStyle = '#000';
                const eyeSize = Math.max(1, cellSize * 0.15);
                const eyeOffset = cellSize * 0.25;
                ctx.fillRect(
                    x + cellSize/2 + gameState.direction.y * eyeOffset - gameState.direction.x * eyeOffset - eyeSize/2,
                    y + cellSize/2 + gameState.direction.x * eyeOffset + gameState.direction.y * eyeOffset - eyeSize/2,
                    eyeSize, eyeSize
                );
                ctx.fillRect(
                    x + cellSize/2 - gameState.direction.y * eyeOffset - gameState.direction.x * eyeOffset - eyeSize/2,
                    y + cellSize/2 - gameState.direction.x * eyeOffset + gameState.direction.y * eyeOffset - eyeSize/2,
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

    function pauseGame() {
        if (!gameState.isPlaying || gameState.isPaused) return;
        gameState.isPaused = true;
        gameState.pauseSelection = 0;
        els.pauseScore.textContent = formatScore(gameState.score);
        els.pauseStage.textContent = formatStage(gameState.currentStage);
        renderPauseOptions();
        els.pause.classList.add('visible');
    }

    function resumeGame() {
        if (!gameState.isPlaying || !gameState.isPaused) return;
        gameState.isPaused = false;
        els.pause.classList.remove('visible');
        gameState.lastMoveTime = performance.now();
    }

    function renderPauseOptions() {
        els.pauseOptions.forEach((opt, i) => {
            opt.classList.toggle('selected', i === gameState.pauseSelection);
        });
    }

    function restartGame() {
        stopGame();
        startGame(gameState.isCampaign);
    }

    function quitToMenu() {
        stopGame();
        showScreen('arcadeAttract');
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
        els.pause.classList.remove('visible');
        els.gameOver.classList.remove('visible');
        els.stageClear.classList.remove('visible');
        els.initials.classList.remove('visible');
    }

    function gameOver() {
        stopGame();
        screenShake(12, 200);

        // Update statistics
        gameState.stats.totalGames++;
        gameState.stats.totalApples += gameState.snake.length - 3;
        gameState.stats.totalDistance += gameState.snake.length;
        gameState.stats.totalPlayTime += Math.floor(gameState.time);
        if (gameState.stats.bestCombo < gameState.combo) gameState.stats.bestCombo = gameState.combo;
        if (gameState.stats.maxLength < gameState.maxLength) gameState.stats.maxLength = gameState.maxLength;

        // Update daily challenge progress
        updateDailyChallengeProgress('score', gameState.highScore);
        updateDailyChallengeProgress('time', Math.floor(gameState.time));
        updateDailyChallengeProgress('length', gameState.maxLength);

        // Save high score
        const entry = {
            initials: gameState.currentInitials,
            score: gameState.score,
            stage: gameState.currentStage,
            date: Date.now()
        };
        gameState.highScores.push(entry);
        gameState.highScores.sort((a, b) => b.score - a.score);
        gameState.highScores = gameState.highScores.slice(0, 20);

        if (gameState.score > gameState.highScore) {
            gameState.highScore = gameState.score;
        }

        saveGame();

        // Check if new high score
        const isHighScore = gameState.highScores.slice(0, 10).some(e => e.score === gameState.score && e.initials === gameState.currentInitials);

        if (isHighScore && gameState.score > 0) {
            showInitialsEntry();
        } else {
            showGameOver();
        }
    }

    function showGameOver() {
        els.gameoverTitle.textContent = '■ GAME OVER ■';

        if (gameState.isCampaign) {
            // Modo campanha: precisa de créditos para continuar
            els.gameoverSub.textContent = gameState.credits > 0 ? 'INSIRA MOEDA PARA CONTINUAR' : 'CREDITOS INSUFICIENTES';
        } else {
            // Modo livre (JOGO LIVRE): continua gratuito
            els.gameoverSub.textContent = 'PRESSIONE ENTER PARA CONTINUAR';
        }

        els.finalScore.textContent = formatScore(gameState.score);
        els.finalHiScore.textContent = formatScore(gameState.highScore);
        els.finalStage.textContent = formatStage(gameState.currentStage);
        els.finalLength.textContent = gameState.maxLength.toString().padStart(2, '0');

        gameState.gameoverSelection = 0;
        renderGameOverOptions();

        // Continue countdown para ambos os modos
        startContinueCountdown();

        els.gameOver.classList.add('visible');
    }

    function showInitialsEntry() {
        gameState.initialsInput = 'AAA';
        els.initialsInput.value = 'AAA';
        buildInitialsKeyboard();
        els.initials.classList.add('visible');
    }

    function buildInitialsKeyboard() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        els.initialsKeyboard.innerHTML = '';

        chars.split('').forEach((char, i) => {
            const kbd = document.createElement('kbd');
            kbd.textContent = char;
            kbd.dataset.index = i;
            kbd.addEventListener('click', () => selectInitialChar(i));
            els.initialsKeyboard.appendChild(kbd);
        });

        // Backspace
        const back = document.createElement('kbd');
        back.textContent = 'DEL';
        back.className = 'wide';
        back.dataset.index = -1;
        back.addEventListener('click', () => deleteInitialChar());
        els.initialsKeyboard.appendChild(back);

        // Enter
        const enter = document.createElement('kbd');
        enter.textContent = 'OK';
        enter.className = 'wide';
        enter.dataset.index = -2;
        enter.addEventListener('click', () => saveInitials());
        els.initialsKeyboard.appendChild(enter);
    }

    function selectInitialChar(index) {
        if (gameState.initialsInput.length < 3) {
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
            gameState.initialsInput += chars[index];
            els.initialsInput.value = gameState.initialsInput.padEnd(3, '_');
        }
    }

    function deleteInitialChar() {
        gameState.initialsInput = gameState.initialsInput.slice(0, -1);
        els.initialsInput.value = gameState.initialsInput.padEnd(3, '_');
    }

    function saveInitials() {
        if (gameState.initialsInput.length === 0) gameState.initialsInput = 'AAA';
        gameState.currentInitials = gameState.initialsInput;
        els.initials.classList.remove('visible');
        showGameOver();
    }

    function startContinueCountdown() {
        gameState.continueCountdown = 10;
        gameState.continueActive = true;
        els.continueCountdown.style.display = 'block';
        els.countdownNum.textContent = gameState.continueCountdown;

        const countdownInterval = setInterval(() => {
            gameState.continueCountdown--;
            els.countdownNum.textContent = gameState.continueCountdown;
            if (gameState.continueCountdown <= 0) {
                clearInterval(countdownInterval);
                gameState.continueActive = false;
                els.continueCountdown.style.display = 'none';
                // Auto continue if on continue option and has credits (or free play)
                if (gameState.gameoverSelection === 0) {
                    if (gameState.isCampaign && gameState.credits <= 0) {
                        restartGame(); // No credits in campaign = restart from scratch
                    } else {
                        continueGame(); // Free play or has credits
                    }
                } else {
                    quitToMenu();
                }
            }
        }, 1000);
    }

    function continueGame() {
        // No modo campanha, precisa de crédito para continuar
        // No modo livre (JOGO LIVRE), continua gratuitamente
        if (gameState.isCampaign && gameState.credits <= 0) return;
        if (gameState.isCampaign) {
            gameState.credits--;
        }
        updateStatsDisplay();
        els.gameOver.classList.remove('visible');
        startGame(gameState.isCampaign);
    }

    function renderGameOverOptions() {
        els.gameoverOptions.forEach((opt, i) => {
            opt.classList.toggle('selected', i === gameState.gameoverSelection);
        });
    }

    function stageClear() {
        stopGame();

        const bonus = Math.floor(gameState.stageTarget * 0.5) + gameState.lives * 1000;
        const total = gameState.score + bonus;

        gameState.score = total;
        if (gameState.score > gameState.highScore) gameState.highScore = gameState.score;

        // Update statistics
        gameState.stats.totalGames++;
        gameState.stats.totalWins++;
        gameState.stats.totalApples += gameState.snake.length - 3;
        gameState.stats.totalDistance += gameState.snake.length;
        gameState.stats.totalPlayTime += Math.floor(gameState.time);
        if (gameState.stats.bestCombo < gameState.combo) gameState.stats.bestCombo = gameState.combo;
        if (gameState.stats.maxLength < gameState.maxLength) gameState.stats.maxLength = gameState.maxLength;
        gameState.stats.stagesCleared++;

        // Update daily challenge progress
        updateDailyChallengeProgress('score', gameState.highScore);
        updateDailyChallengeProgress('time', Math.floor(gameState.time));
        updateDailyChallengeProgress('stages', gameState.stats.stagesCleared);
        updateDailyChallengeProgress('length', gameState.maxLength);
        updateDailyChallengeProgress('combo', gameState.combo);

        // Progress campaign
        if (gameState.currentStage > gameState.campaignProgress) {
            gameState.campaignProgress = gameState.currentStage;
        }

        saveGame();

        els.clearScore.textContent = formatScore(gameState.score - bonus);
        els.clearBonus.textContent = '+' + formatScore(bonus);
        els.clearTotal.textContent = formatScore(total);

        gameState.gameoverSelection = 0;
        els.stageClearOptions.forEach((opt, i) => {
            opt.classList.toggle('selected', i === gameState.gameoverSelection);
        });

        els.stageClear.classList.add('visible');
    }

    function nextStage() {
        if (gameState.currentStage < 20) {
            gameState.currentStage++;
            renderCampaignStage();
            els.stageClear.classList.remove('visible');
            startGame(true);
        }
    }

    // =========================================================================
    // INPUT HANDLING
    // =========================================================================

    let menuSelection = 0;
    let settingsSelection = 0;
    let campaignStageSelection = 0;
    let highscoreSelection = 0;

    function openArcadeMenu() {
        showScreen('arcadeMenu');
        menuSelection = 0;
        renderMenuOptions();
    }

    function handleKeydown(e) {
        // Handle initials entry
        if (els.initials.classList.contains('visible')) {
            handleInitialsKeydown(e);
            return;
        }

        // Handle pause
        if (els.pause.classList.contains('visible')) {
            handlePauseKeydown(e);
            return;
        }

        // Handle game over
        if (els.gameOver.classList.contains('visible')) {
            handleGameOverKeydown(e);
            return;
        }

        // Handle stage clear
        if (els.stageClear.classList.contains('visible')) {
            handleStageClearKeydown(e);
            return;
        }

        // Game controls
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
                case 'Escape':
                    pauseGame();
                    break;
            }
            return;
        }

        // Menu navigation
        if (els.menu.classList.contains('screen') && !els.menu.classList.contains('hide')) {
            handleMenuKeydown(e);
        } else if (els.settings.classList.contains('screen') && !els.settings.classList.contains('hide')) {
            handleSettingsKeydown(e);
        } else if (els.campaign.classList.contains('screen') && !els.campaign.classList.contains('hide')) {
            handleCampaignKeydown(e);
        } else if (els.highScores.classList.contains('screen') && !els.highScores.classList.contains('hide')) {
            handleHighscoreKeydown(e);
        } else if (els.dailyChallenges.classList.contains('screen') && !els.dailyChallenges.classList.contains('hide')) {
            if (e.key === 'Escape') showScreen('arcadeMenu');
        } else if (els.missions.classList.contains('screen') && !els.missions.classList.contains('hide')) {
            if (e.key === 'Escape') showScreen('arcadeMenu');
        } else if (els.statistics.classList.contains('screen') && !els.statistics.classList.contains('hide')) {
            if (e.key === 'Escape') showScreen('arcadeMenu');
        } else if (els.help.classList.contains('screen') && !els.help.classList.contains('hide')) {
            handleHelpKeydown(e);
        } else if (els.attract.classList.contains('screen') && !els.attract.classList.contains('hide')) {
            if (e.key === 'Enter' || e.key === ' ') {
                openArcadeMenu();
            }
        }
    }

    function handleMenuKeydown(e) {
        const options = els.menuOptions.querySelectorAll('.menu-option');
        switch (e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                menuSelection = (menuSelection - 1 + options.length) % options.length;
                renderMenuOptions();
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                menuSelection = (menuSelection + 1) % options.length;
                renderMenuOptions();
                break;
            case 'Enter':
            case ' ':
                selectMenuOption();
                break;
            case 'Escape':
                showScreen('arcadeAttract');
                break;
        }
    }

    function selectMenuOption() {
        const options = ['play', 'campaign', 'daily', 'missions', 'stats', 'highscore', 'settings', 'help'];
        const selected = options[menuSelection];

        switch (selected) {
            case 'play':
                gameState.currentStage = 1;
                startGame(false);
                break;
            case 'campaign':
                gameState.currentStage = Math.min(gameState.campaignProgress + 1, 20);
                renderCampaignStage();
                showScreen('arcadeCampaign');
                break;
            case 'daily':
                initDailyChallenge();
                renderDailyChallenge();
                showScreen('arcadeDailyChallenges');
                break;
            case 'missions':
                initMissions();
                renderMissions();
                showScreen('arcadeMissions');
                break;
            case 'stats':
                renderStatistics();
                showScreen('arcadeStatistics');
                break;
            case 'highscore':
                renderHighScores();
                showScreen('arcadeHighScores');
                break;
            case 'settings':
                settingsSelection = 0;
                renderSettings();
                showScreen('arcadeSettings');
                break;
            case 'help':
                showScreen('arcadeHelp');
                break;
        }
    }

    function handleSettingsKeydown(e) {
        const settings = ['difficulty', 'walls', 'color', 'scanlines', 'crt', 'cabinet', 'reset'];
        switch (e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                settingsSelection = (settingsSelection - 1 + settings.length) % settings.length;
                highlightSetting(settingsSelection);
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                settingsSelection = (settingsSelection + 1) % settings.length;
                highlightSetting(settingsSelection);
                break;
            case 'ArrowLeft':
            case 'a':
            case 'A':
                changeSetting(-1);
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                changeSetting(1);
                break;
            case 'Enter':
            case ' ':
                if (settingsSelection === settings.length - 1) {
                    resetHighScores();
                }
                break;
            case 'Escape':
                showScreen('arcadeMenu');
                break;
        }
    }

    function highlightSetting(index) {
        document.querySelectorAll('.setting-row').forEach((row, i) => {
            row.style.borderColor = i === index ? '#00ff00' : '#222';
        });
    }

    function changeSetting(delta) {
        switch (settingsSelection) {
            case 0: // difficulty
                gameState.difficultyIndex = (gameState.difficultyIndex + delta + DIFFICULTIES.length) % DIFFICULTIES.length;
                break;
            case 1: // walls
                gameState.wallModeIndex = (gameState.wallModeIndex + delta + WALL_MODES.length) % WALL_MODES.length;
                break;
            case 2: // color
                gameState.colorSchemeIndex = (gameState.colorSchemeIndex + delta + COLOR_SCHEMES.length) % COLOR_SCHEMES.length;
                applyColorScheme();
                break;
            case 3: // scanlines
                gameState.scanlinesEnabled = !gameState.scanlinesEnabled;
                updateCRTEffects();
                break;
            case 4: // crt
                gameState.crtEnabled = !gameState.crtEnabled;
                updateCRTEffects();
                break;
            case 5: // cabinet
                gameState.cabinetModeIndex = (gameState.cabinetModeIndex + delta + CABINET_MODES.length) % CABINET_MODES.length;
                applyCabinetMode();
                break;
        }
        renderSettings();
        saveGame();
    }

    function resetHighScores() {
        gameState.highScores = [];
        gameState.highScore = 0;
        saveGame();
        renderHighScores();
        updateStatsDisplay();
    }

    function handleCampaignKeydown(e) {
        switch (e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                gameState.currentStage = Math.max(1, gameState.currentStage - 1);
                renderCampaignStage();
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                gameState.currentStage = Math.min(20, gameState.campaignProgress + 1, gameState.currentStage + 1);
                renderCampaignStage();
                break;
            case 'Enter':
            case ' ':
                if (gameState.currentStage <= gameState.campaignProgress + 1) {
                    stopStagePreview();
                    startGame(true);
                }
                break;
            case 'Escape':
                stopStagePreview();
                showScreen('arcadeMenu');
                break;
        }
    }

    function handleHighscoreKeydown(e) {
        if (e.key === 'Escape') {
            showScreen('arcadeMenu');
        }
    }

    function handleHelpKeydown(e) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
            showScreen('arcadeMenu');
        }
    }

    function handlePauseKeydown(e) {
        switch (e.key) {
            case 'ArrowUp':
            case 'w':
            case 'W':
                gameState.pauseSelection = (gameState.pauseSelection - 1 + 3) % 3;
                renderPauseOptions();
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                gameState.pauseSelection = (gameState.pauseSelection + 1) % 3;
                renderPauseOptions();
                break;
            case 'Enter':
            case ' ':
                const actions = ['continue', 'restart', 'quit'];
                switch (actions[gameState.pauseSelection]) {
                    case 'continue': resumeGame(); break;
                    case 'restart': restartGame(); break;
                    case 'quit': quitToMenu(); break;
                }
                break;
            case 'Escape':
                resumeGame();
                break;
        }
    }

    function handleGameOverKeydown(e) {
        switch (e.key) {
            case 'ArrowLeft':
            case 'a':
            case 'A':
                gameState.gameoverSelection = (gameState.gameoverSelection - 1 + 2) % 2;
                renderGameOverOptions();
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                gameState.gameoverSelection = (gameState.gameoverSelection + 1) % 2;
                renderGameOverOptions();
                break;
            case 'Enter':
            case ' ':
                if (gameState.gameoverSelection === 0) {
                    // Opção "TENTAR NOVAMENTE" - continua se tem créditos (campanha) ou sempre (livre)
                    if (gameState.isCampaign) {
                        if (gameState.credits > 0) continueGame();
                        else restartGame(); // Sem créditos no modo campanha = reinicia do zero
                    } else {
                        continueGame(); // Modo livre sempre continua
                    }
                } else {
                    quitToMenu();
                }
                break;
            case 'Escape':
                quitToMenu();
                break;
        }
    }

    function handleStageClearKeydown(e) {
        switch (e.key) {
            case 'ArrowLeft':
            case 'a':
            case 'A':
                gameState.gameoverSelection = (gameState.gameoverSelection - 1 + 2) % 2;
                els.stageClearOptions.forEach((opt, i) => opt.classList.toggle('selected', i === gameState.gameoverSelection));
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                gameState.gameoverSelection = (gameState.gameoverSelection + 1) % 2;
                els.stageClearOptions.forEach((opt, i) => opt.classList.toggle('selected', i === gameState.gameoverSelection));
                break;
            case 'Enter':
            case ' ':
                if (gameState.gameoverSelection === 0) nextStage();
                else quitToMenu();
                break;
            case 'Escape':
                quitToMenu();
                break;
        }
    }

    function handleInitialsKeydown(e) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        switch (e.key) {
            case 'ArrowLeft':
                gameState.keyboardSelection = Math.max(0, gameState.keyboardSelection - 1);
                highlightKeyboard();
                break;
            case 'ArrowRight':
                gameState.keyboardSelection = Math.min(chars.length + 1, gameState.keyboardSelection + 1);
                highlightKeyboard();
                break;
            case 'ArrowUp':
                gameState.keyboardSelection = Math.max(0, gameState.keyboardSelection - 10);
                highlightKeyboard();
                break;
            case 'ArrowDown':
                gameState.keyboardSelection = Math.min(chars.length + 1, gameState.keyboardSelection + 10);
                highlightKeyboard();
                break;
            case 'Enter':
            case ' ':
                if (gameState.keyboardSelection < chars.length) selectInitialChar(gameState.keyboardSelection);
                else if (gameState.keyboardSelection === chars.length) deleteInitialChar();
                else if (gameState.keyboardSelection === chars.length + 1) saveInitials();
                break;
            case 'Backspace':
                deleteInitialChar();
                break;
            case 'Escape':
                saveInitials();
                break;
            default:
                if (e.key.length === 1 && /[a-zA-Z0-9]/.test(e.key) && gameState.initialsInput.length < 3) {
                    gameState.initialsInput += e.key.toUpperCase();
                    els.initialsInput.value = gameState.initialsInput.padEnd(3, '_');
                }
        }
    }

    function highlightKeyboard() {
        const keys = els.initialsKeyboard.querySelectorAll('kbd');
        keys.forEach((k, i) => k.classList.toggle('active', i === gameState.keyboardSelection));
    }

    // Touch controls
    function handleTouchStart(e) {
        const target = e.target.closest('.arcade-btn');
        if (target) {
            e.preventDefault();
            target.classList.add('pressed');
            const action = target.id.replace('btn', '').toLowerCase();
            handleControlInput(action);
        }
    }

    function handleTouchEnd(e) {
        document.querySelectorAll('.arcade-btn.pressed').forEach(btn => btn.classList.remove('pressed'));
    }

    function handleControlInput(action) {
        // Handle START button in attract mode
        if (action === 'start' && els.attract.classList.contains('screen') && !els.attract.classList.contains('hide')) {
            openArcadeMenu();
            return;
        }

        if (!gameState.isPlaying || gameState.isPaused || gameState.countdownActive) return;

        switch (action) {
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
            case 'start':
                pauseGame();
                break;
        }
    }

    // Coin insertion
    function insertCoin() {
        gameState.credits++;
        updateStatsDisplay();
        if (els.attractCredits) {
            els.attractCredits.textContent = formatCredits(gameState.credits);
        }
        els.coinIndicator.classList.add('flash');
        setTimeout(() => els.coinIndicator.classList.remove('flash'), 200);
        // Show the mode menu so the inserted credit has an immediate next step.
        if (!els.attract.classList.contains('hide')) openArcadeMenu();
    }

    // =========================================================================
    // BIND EVENTS
    // =========================================================================

    function bindEvents() {
        // Coin
        els.coinBtn.addEventListener('click', insertCoin);

        // Let mouse and touch players select a menu option without a keyboard.
        els.menuOptions.addEventListener('click', e => {
            const option = e.target.closest('.menu-option');
            if (!option) return;
            const options = Array.from(els.menuOptions.querySelectorAll('.menu-option'));
            menuSelection = options.indexOf(option);
            if (menuSelection >= 0) selectMenuOption();
        });

        els.dailyChallenge.addEventListener('click', e => {
            const action = e.target.closest('[data-daily-action]')?.dataset.dailyAction;
            if (action === 'claim') claimDailyChallenge();
            if (action === 'reroll') rerollDailyChallenge();
        });

        els.missionsList.addEventListener('click', e => {
            const button = e.target.closest('[data-mission-claim]');
            if (button) claimMission(Number(button.dataset.missionClaim));
        });

        // Control buttons
        els.btnUp.addEventListener('click', () => handleControlInput('up'));
        els.btnDown.addEventListener('click', () => handleControlInput('down'));
        els.btnLeft.addEventListener('click', () => handleControlInput('left'));
        els.btnRight.addEventListener('click', () => handleControlInput('right'));
        els.btnStart.addEventListener('click', () => handleControlInput('start'));

        // Keyboard
        document.addEventListener('keydown', handleKeydown);

        // Touch
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
        document.addEventListener('touchend', handleTouchEnd);

        // Prevent context menu
        els.gameCanvas.addEventListener('contextmenu', e => e.preventDefault());
        els.attractCanvas.addEventListener('contextmenu', e => e.preventDefault());
    }

    // =========================================================================
    // INITIALIZATION
    // =========================================================================

    function init() {
        cacheElements();
        loadGame();
        bindEvents();

        applyColorScheme();
        applyCabinetMode();
        updateCRTEffects();
        updateStatsDisplay();
        renderSettings();
        initMissions();

        // Start attract mode (showScreen will initialize it)
        showScreen('arcadeAttract');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Add flash animation for coin
    const style = document.createElement('style');
    style.textContent = `
        .coin-indicator.flash {
            animation: coinFlash 0.2s ease-out 3;
        }
        @keyframes coinFlash {
            0%, 100% { background: rgba(0,255,0,0.1); }
            50% { background: rgba(255,170,0,0.3); border-color: #ffaa00; }
        }
    `;
    document.head.appendChild(style);
})();
