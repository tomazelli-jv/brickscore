/* =============================================================
   BRICKSCORE — app.js
   Vanilla JS, sem frameworks. Organizado em módulos (namespaces).
   ============================================================= */
'use strict';

/* =============================================================
   MODULE: DB  (persistência em localStorage)
   ============================================================= */
const DB_KEY = 'brickscore_db_v1';
const API_BASE = ['127.0.0.1', 'localhost'].includes(location.hostname) && location.port === '5500'
  ? 'https://brickscore.tomaz.host'
  : '';
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  document.getElementById('btn-install-app')?.classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  document.getElementById('btn-install-app')?.classList.add('hidden');
  Toast.show('BRICKSCORE instalado!');
});

const DB = (() => {

    const DEFAULT_LEAGUE_NAME = 'LNT - Liga Nacional de Tijoladas';

    function empty() {

        const year = new Date().getFullYear();

        return {
            seasons: [year],
            currentSeason: year,
            leagueName: DEFAULT_LEAGUE_NAME
        };

    }

    let state = empty();

    async function load() {

        try {

            const response = await fetch(`${API_BASE}/api/db`);

            if (!response.ok)
                throw new Error('Erro ao buscar banco');

            const data = await response.json();

            if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length) {

                state = empty();

                await save();

            } else {

                state = data;

                // Jogadores e partidas possuem tabelas próprias.
                delete state.players;
                delete state.matches;

                if (!state.seasons)
                    state.seasons = [new Date().getFullYear()];

                if (!state.currentSeason)
                    state.currentSeason = state.seasons[state.seasons.length - 1];

                if (!state.leagueName)
                    state.leagueName = DEFAULT_LEAGUE_NAME;

            }

        } catch (e) {

            console.error(e);

            state = empty();

        }

    }

   async function save() {
    try {
        const response = await fetch(`${API_BASE}/api/db`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(state)
        });

        if (!response.ok) {
            const erro = await response.text();
            throw new Error(erro);
        }

        return true;
    } catch (err) {
        console.error(err);
        Toast.show("Erro ao salvar dados.");
        return false;
    }
}

    return {

        get data() {

            return state;

        },

        async load() {

            await load();

        },

        async save() {

            return await save();

        },

        async replace(newState) {

            state = newState;

            await save();

        },

        async reset() {

            state = empty();

            await save();

        }

    };

})();

/* =============================================================
   MODULE: Utils
   ============================================================= */
const Utils = {
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },
  todayISO() {
    return new Date().toISOString().slice(0, 10);
  },
  nowISO() {
    return new Date().toISOString();
  },
  isSameDay(iso, dateISO) {
    return iso.slice(0, 10) === dateISO;
  },
  yearOf(iso) {
    return new Date(iso).getFullYear();
  },
  formatDateShort(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  },
  formatDateFull(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  },
  initials(name) {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  },
  validPhoto(photo) {
    return typeof photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(photo);
  },
  avatarHtml(player, extraClass = '') {
    const classes = `avatar ${extraClass}`.trim();
    if (player && Utils.validPhoto(player.photo))
      return `<div class="${classes} has-photo"><img src="${player.photo}" alt="" loading="lazy"></div>`;
    return `<div class="${classes}">${Utils.initials(player?.name || '?')}</div>`;
  },
  resizePhoto(file, maxSize = 512) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Selecione uma imagem válida'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error('A foto deve ter no máximo 10 MB'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Não foi possível ler a foto'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('Imagem inválida'));
        image.onload = () => {
          const side = Math.min(image.naturalWidth, image.naturalHeight);
          const canvas = document.createElement('canvas');
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext('2d');
          const sourceX = (image.naturalWidth - side) / 2;
          const sourceY = (image.naturalHeight - side) / 2;
          ctx.drawImage(image, sourceX, sourceY, side, side, 0, 0, maxSize, maxSize);
          resolve(canvas.toDataURL('image/jpeg', .82));
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },
  weekRange(refDate = new Date()) {
    const d = new Date(refDate);
    const day = (d.getDay() + 6) % 7; // 0 = segunda
    const monday = new Date(d);
    monday.setDate(d.getDate() - day);
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);
    return { start: monday, end: sunday };
  },
  monthRange(refDate = new Date()) {
    const start = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
    const end = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0, 23, 59, 59, 999);
    return { start, end };
  },
  round1(n) {
    return Math.round(n * 10) / 10;
  },
  formatSize(format) {
    return { '2x2': 2, '3x3': 3, '4x4': 4, '5x5': 5 }[format] || 2;
  },
  escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[m]));
  },
};

/* =============================================================
   MODULE: Toast
   ============================================================= */
const Toast = {
  show(msg) {
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  },
};

/* =============================================================
   MODULE: Players (CRUD)
   ============================================================= */
const Players = {

  list: [],

  async load() {
    const response = await fetch(`${API_BASE}/api/players`);
    if (!response.ok) throw new Error(`Erro ao carregar jogadores (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Resposta inválida de jogadores');
    this.list = data;

  },

  all() {

    return this.list;

  },

  byId(id) {

    return this.list.find(p => p.id === id);

  },

  async add(name, photo = null) {

    const player = {
      id: Utils.uid(),
      name: name.trim(),
      photo,
      createdAt: Utils.nowISO()
    };

    const response = await fetch(`${API_BASE}/api/players`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(player)
    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao cadastrar jogador');

    await this.load();

    return player;

  },

  async rename(id, name, photo = null) {

    const response = await fetch(`${API_BASE}/api/players/` + encodeURIComponent(id), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name,
        photo
      })
    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao alterar jogador');

    await this.load();

  },

  async remove(id) {

    const response = await fetch(`${API_BASE}/api/players/` + encodeURIComponent(id), {
      method: "DELETE"
    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao excluir jogador');

    await this.load();

  },

  search(term) {

    const t = term.trim().toLowerCase();

    if (!t)
      return this.list;

    return this.list.filter(p =>
      p.name.toLowerCase().includes(t)
    );

  }

};

/* =============================================================
   MODULE: Matches (CRUD)
   ============================================================= */
const Matches = {

  list: [],

async load() {

    const response = await fetch(`${API_BASE}/api/matches`);
    if (!response.ok) throw new Error(`Erro ao carregar partidas (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Resposta inválida de partidas');
    this.list = data;

    this.list.forEach(m => {

        if (typeof m.teamAIds === "string")
            m.teamAIds = JSON.parse(m.teamAIds);

        if (typeof m.teamBIds === "string")
            m.teamBIds = JSON.parse(m.teamBIds);

        if (typeof m.stats === "string")
            m.stats = JSON.parse(m.stats);

        if (typeof m.mvpTie === "string")
            m.mvpTie = JSON.parse(m.mvpTie);

    });

},

  all() {

    return this.list.slice().sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

  },

  byId(id) {

    return this.list.find(m => m.id === id);

  },

  bySeason(year) {

    return this.all().filter(m => m.season === year);

  },

  async add(match) {

    match.id = Utils.uid();

    const response = await fetch(`${API_BASE}/api/matches`, {

      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(match)

    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao salvar partida');

    await this.load();

    return match;

  },

  async update(id, patch) {

    const response = await fetch(`${API_BASE}/api/matches/` + encodeURIComponent(id), {

      method: "PUT",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(patch)

    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao alterar partida');

    await this.load();

  },

  async remove(id) {

    const response = await fetch(`${API_BASE}/api/matches/` + encodeURIComponent(id), {

      method: "DELETE"

    });

    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'Erro ao excluir partida');

    await this.load();

  },

  async duplicate(id) {

    const m = this.byId(id);

    if (!m)
      return null;

    const copy = JSON.parse(JSON.stringify(m));

    delete copy.id;

    copy.date = Utils.nowISO();

    copy.season = Utils.yearOf(copy.date);

    return await this.add(copy);

  },

  playerMatches(playerId, matchesPool) {

    const pool = matchesPool || this.all();

    return pool.filter(m =>
      m.teamAIds.includes(playerId) ||
      m.teamBIds.includes(playerId)
    );

  }

};

/* =============================================================
   MODULE: Stats  (motor de estatísticas — tudo derivado do histórico)
   ============================================================= */
const Stats = {
  forPlayer(playerId, matchesPool) {
    const pool = (matchesPool || Matches.all())
      .filter((m) => m.teamAIds.includes(playerId) || m.teamBIds.includes(playerId))
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    const out = {
      games: 0, wins: 0, losses: 0, draws: 0,
      points: 0, threePoints: 0, assists: 0, mvps: 0,
      avgPoints: 0, maxPoints: 0, maxAssists: 0, maxThreePoints: 0,
      currentStreak: 0, bestStreak: 0, efficiency: 0,
      history: [],
    };

    let runStreak = 0;
    pool.forEach((m) => {
      const s = m.stats[playerId];
      if (!s) return;
      const onTeamA = m.teamAIds.includes(playerId);
      const won = (onTeamA && m.winner === 'A') || (!onTeamA && m.winner === 'B');
      const drew = m.winner === 'draw';

      out.games += 1;
      out.points += s.points || 0;
      out.threePoints += s.threePoints || 0;
      out.assists += s.assists || 0;
      if (m.mvpId === playerId) out.mvps += 1;

      out.maxPoints = Math.max(out.maxPoints, s.points || 0);
      out.maxAssists = Math.max(out.maxAssists, s.assists || 0);
      out.maxThreePoints = Math.max(out.maxThreePoints, s.threePoints || 0);

      if (drew) { out.draws += 1; runStreak = 0; }
      else if (won) { out.wins += 1; runStreak += 1; }
      else { out.losses += 1; runStreak = 0; }
      out.bestStreak = Math.max(out.bestStreak, runStreak);

      out.history.push({
        date: m.date, points: s.points || 0, assists: s.assists || 0,
        threePoints: s.threePoints || 0, win: won, matchId: m.id,
      });
    });

    out.currentStreak = runStreak;
    out.avgPoints = out.games ? Utils.round1(out.points / out.games) : 0;
    const avgAssists = out.games ? out.assists / out.games : 0;
    const avgThree = out.games ? out.threePoints / out.games : 0;
    out.efficiency = out.games
      ? Utils.round1(out.avgPoints + avgAssists * 1.5 + avgThree * 1.2)
      : 0;

    return out;
  },

  forAllPlayers(matchesPool) {
    const pool = matchesPool || Matches.all();
    const ids = new Set();
    pool.forEach((m) => { m.teamAIds.forEach((id) => ids.add(id)); m.teamBIds.forEach((id) => ids.add(id)); });
    return Array.from(ids).map((id) => ({ player: Players.byId(id), stats: Stats.forPlayer(id, pool) }))
      .filter((r) => r.player);
  },

  matchesForPeriod(period, season) {
    const all = Matches.all();
    if (period === 'geral') return all;
    if (period === 'temporada') return all.filter((m) => m.season === season);
    if (period === 'hoje') return all.filter((m) => Utils.isSameDay(m.date, Utils.todayISO()));
    if (period === 'semana') {
      const { start, end } = Utils.weekRange();
      return all.filter((m) => { const d = new Date(m.date); return d >= start && d <= end; });
    }
    if (period === 'mes') {
      const { start, end } = Utils.monthRange();
      return all.filter((m) => { const d = new Date(m.date); return d >= start && d <= end; });
    }
    return all;
  },

  ranking(type, matchesPool) {
    const rows = Stats.forAllPlayers(matchesPool);
    const valueOf = (r) => {
      switch (type) {
        case 'pontos': return r.stats.points;
        case 'assistencias': return r.stats.assists;
        case 'bolas3': return r.stats.threePoints;
        case 'vitorias': return r.stats.wins;
        case 'mvp': return r.stats.mvps;
        case 'eficiencia': return r.stats.efficiency;
        case 'media': return r.stats.avgPoints;
        default: return r.stats.points;
      }
    };
    return rows
      .map((r) => ({ ...r, value: valueOf(r) }))
      .sort((a, b) => b.value - a.value);
  },

  mvpOfPeriod(period) {
    const pool = Stats.matchesForPeriod(period, DB.data.currentSeason);
    const rank = Stats.ranking('pontos', pool);
    return rank.length ? rank[0] : null;
  },

  ratingFor(playerId) {
    const s = Stats.forPlayer(playerId);
    if (!s.games) return 0;
    const winRate = s.wins / s.games;
    return Utils.round1(s.avgPoints + winRate * 8 + s.efficiency * 0.5);
  },
};

/* =============================================================
   MODULE: Badges (conquistas)
   ============================================================= */
const Badges = {
  DEFS: [
    { id: 'pts100', icon: '🔥', label: '100 Pontos', test: (s) => s.points >= 100 },
    { id: 'pts500', icon: '🏀', label: '500 Pontos', test: (s) => s.points >= 500 },
    { id: 'wins50', icon: '🏆', label: '50 Vitórias', test: (s) => s.wins >= 50 },
    { id: 'mvp1', icon: '⭐', label: 'MVP', test: (s) => s.mvps >= 1 },
    { id: 'three20', icon: '🎯', label: 'Especialista em 3', test: (s) => s.threePoints >= 20 },
    { id: 'ast100', icon: '🤝', label: 'Mestre das Assistências', test: (s) => s.assists >= 100 },
    { id: 'legend', icon: '💎', label: 'Lenda', test: (s) => s.games >= 50 && s.efficiency >= 20 },
  ],
  forPlayer(playerId) {
    const s = Stats.forPlayer(playerId);
    const earned = Badges.DEFS.filter((b) => b.test(s));
    if (Badges.isChampion(playerId, DB.data.currentSeason)) {
      earned.push({ id: 'champion', icon: '👑', label: `Campeão ${DB.data.currentSeason}` });
    }
    return earned;
  },
  isChampion(playerId, season) {
    const pool = Matches.bySeason(season);
    if (!pool.length) return false;
    const rank = Stats.ranking('vitorias', pool);
    return rank.length > 0 && rank[0].player.id === playerId && rank[0].value > 0;
  },
};

/* =============================================================
   MODULE: Modal (genérico)
   ============================================================= */
const Modal = {
  open(html) {
    document.getElementById('modal-container').innerHTML = html;
    document.getElementById('modal-overlay').classList.remove('hidden');
  },
  close() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-container').innerHTML = '';
  },
  confirm(title, message, onConfirm, confirmLabel = 'Confirmar', onCancel = null) {
    Modal.open(`
      <div class="modal-header"><h2>${Utils.escapeHtml(title)}</h2>
        <button class="modal-close" id="m-close">✕</button></div>
      <div class="modal-body"><p style="color:var(--text-dim);font-size:14px;line-height:1.5;">${Utils.escapeHtml(message)}</p></div>
      <div class="modal-footer">
        <button class="btn-secondary" id="m-cancel">Cancelar</button>
        <button class="btn-danger" id="m-confirm" style="flex:1;">${Utils.escapeHtml(confirmLabel)}</button>
      </div>`);
    const cancel = () => onCancel ? onCancel() : Modal.close();
    document.getElementById('m-close').onclick = cancel;
    document.getElementById('m-cancel').onclick = cancel;
    document.getElementById('m-confirm').onclick = () => { onConfirm(); Modal.close(); };
  },
};

/* =============================================================
   MODULE: PlayerForm (modal de criar/editar jogador)
   ============================================================= */
const PlayerForm = {
  open(playerId) {
    const editing = playerId ? Players.byId(playerId) : null;
    let photo = editing?.photo || null;
    Modal.open(`
      <div class="modal-header"><h2>${editing ? 'Editar jogador' : 'Novo jogador'}</h2>
        <button class="modal-close" id="pf-close">✕</button></div>
      <div class="modal-body">
        <div class="player-photo-picker">
          <div id="pf-photo-preview">${Utils.avatarHtml({ name: editing?.name || 'Novo jogador', photo }, 'xl')}</div>
          <div class="player-photo-actions">
            <label class="btn-secondary" for="pf-photo">Escolher foto</label>
            <button type="button" class="btn-ghost ${photo ? '' : 'hidden'}" id="pf-photo-remove">Remover foto</button>
          </div>
          <input type="file" id="pf-photo" accept="image/jpeg,image/png,image/webp" hidden>
          <span class="photo-hint">A foto será recortada e otimizada automaticamente.</span>
        </div>
        <div class="field">
          <label>Nome do jogador</label>
          <input type="text" id="pf-name" placeholder="Ex: João Silva" value="${editing ? Utils.escapeHtml(editing.name) : ''}" maxlength="40">
        </div>
      </div>
      <div class="modal-footer">
        ${editing ? '<button class="btn-danger" id="pf-delete">Excluir</button>' : '<button class="btn-secondary" id="pf-cancel">Cancelar</button>'}
        <button class="btn-primary" id="pf-save" style="flex:1;">Salvar</button>
      </div>`);
    document.getElementById('pf-close').onclick = Modal.close;
    const cancelBtn = document.getElementById('pf-cancel');
    if (cancelBtn) cancelBtn.onclick = Modal.close;
    const input = document.getElementById('pf-name');
    const photoInput = document.getElementById('pf-photo');
    const photoPreview = document.getElementById('pf-photo-preview');
    const removePhotoButton = document.getElementById('pf-photo-remove');
    const paintPhotoPreview = () => {
      photoPreview.innerHTML = Utils.avatarHtml({ name: input.value.trim() || 'Novo jogador', photo }, 'xl');
      removePhotoButton.classList.toggle('hidden', !photo);
    };
    photoInput.onchange = async () => {
      const file = photoInput.files[0];
      if (!file) return;
      try {
        photo = await Utils.resizePhoto(file);
        paintPhotoPreview();
      } catch (err) {
        Toast.show(err.message);
      }
      photoInput.value = '';
    };
    removePhotoButton.onclick = () => { photo = null; paintPhotoPreview(); };
    input.oninput = () => { if (!photo) paintPhotoPreview(); };
    setTimeout(() => input.focus(), 50);

    document.getElementById('pf-save').onclick = async () => {

  const name = input.value.trim();

  if (!name) {
    Toast.show('Digite um nome');
    return;
  }

  const saveButton = document.getElementById('pf-save');
  saveButton.disabled = true;
  try {
    if (editing)
      await Players.rename(editing.id, name, photo);
    else
      await Players.add(name, photo);

    Modal.close();
    Router.render();
    Toast.show('Jogador salvo');
  } catch (err) {
    console.error(err);
    Toast.show(err.message || 'Não foi possível salvar o jogador');
    saveButton.disabled = false;
  }

};

    const delBtn = document.getElementById('pf-delete');

if (delBtn) {

  delBtn.onclick = () => {

    Modal.confirm(
      'Excluir jogador',
      `Remover ${editing.name}? O histórico de partidas será mantido, mas o jogador sairá das listagens.`,
      async () => {

        try {
          await Players.remove(editing.id);
          Router.go('players');
          Toast.show('Jogador excluído');
        } catch (err) {
          console.error(err);
          Toast.show(err.message || 'Não foi possível excluir o jogador');
        }

      },
      'Excluir'
    );

  };

}
  },
};

/* =============================================================
   MODULE: MatchWizard (fluxo de Registrar/Editar Partida)
   ============================================================= */
const MatchWizard = {
  state: null,

  openNew() {
    const lastMatch = Matches.all()[0];

    if (!lastMatch) {
      this.open();
      return;
    }

    Modal.open(`
      <div class="modal-header">
        <h2>Nova partida</h2>
        <button class="modal-close" id="mw-reuse-close">âœ•</button>
      </div>
      <div class="modal-body">
        <p style="color:var(--text);font-size:15px;font-weight:800;line-height:1.5;margin:0;">
          DESEJA MANTER OS JOGADORES DA &Uacute;LTIMA PARTIDA?
        </p>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" id="mw-reuse-no">N&atilde;o</button>
        <button class="btn-primary" id="mw-reuse-yes" style="flex:1;">Sim</button>
      </div>`);

    document.getElementById('mw-reuse-close').onclick = Modal.close;
    document.getElementById('mw-reuse-no').onclick = () => this.open();
    document.getElementById('mw-reuse-yes').onclick = () => this.open(null, lastMatch);
  },

  open(editingId, previousMatch) {
    const editing = editingId ? Matches.byId(editingId) : null;
    if (editing) {
      this.state = {
        editingId,
        step: 0,
        teamAName: editing.teamA,
        teamBName: editing.teamB,
        format: editing.format,
        selected: new Set([...editing.teamAIds, ...editing.teamBIds]),
        teamAIds: editing.teamAIds.slice(),
        teamBIds: editing.teamBIds.slice(),
        statsMap: JSON.parse(JSON.stringify(editing.stats)),
        finalScoreA: Number(editing.scoreA) || 0,
        finalScoreB: Number(editing.scoreB) || 0,
        scoreAManual: true,
        scoreBManual: true,
        live: null,
        search: '',
      };
    } else if (previousMatch) {
      const availableIds = new Set(Players.all().map((player) => player.id));
      const teamAIds = previousMatch.teamAIds.filter((id) => availableIds.has(id));
      const teamBIds = previousMatch.teamBIds.filter((id) => availableIds.has(id));

      this.state = {
        editingId: null,
        step: 0,
        teamAName: previousMatch.teamA,
        teamBName: previousMatch.teamB,
        format: previousMatch.format,
        selected: new Set([...teamAIds, ...teamBIds]),
        teamAIds,
        teamBIds,
        statsMap: {},
        finalScoreA: null,
        finalScoreB: null,
        scoreAManual: false,
        scoreBManual: false,
        live: null,
        search: '',
      };
    } else {
      this.state = {
        editingId: null,
        step: 0,
        teamAName: 'Time A',
        teamBName: 'Time B',
        format: '3x3',
        selected: new Set(),
        teamAIds: [],
        teamBIds: [],
        statsMap: {},
        finalScoreA: null,
        finalScoreB: null,
        scoreAManual: false,
        scoreBManual: false,
        live: null,
        search: '',
      };
    }
    this.render();
  },

  size() { return Utils.formatSize(this.state.format); },

  render() {
    Modal.open(`
      <div class="modal-header">
        <div class="mh-titles">
          <div class="mh-eyebrow">${this.state.editingId ? 'Editar partida' : 'Nova partida'}</div>
          <h2 id="mw-title"></h2>
        </div>
        <button class="modal-close" id="mw-close">✕</button>
      </div>
      <div class="modal-body" id="mw-body"></div>
      <div class="modal-footer" id="mw-footer"></div>
    `);
    document.getElementById('mw-close').onclick = () => {
      if (this.state.live?.running) this.pauseLiveTimer();
      Modal.confirm('Cancelar registro', 'Deseja descartar esta partida?', () => {
        this.clearLiveTimer();
        this.releaseLiveWakeLock();
        Modal.close();
      }, 'Descartar', () => this.render());
    };
    this.renderStep();
  },

  stepTitle() {
    return ['Times e formato', 'Selecionar jogadores', 'Montar times', 'Registrar estatísticas', 'Partida ao vivo'][this.state.step];
  },

  renderStep() {
    const body = document.getElementById('mw-body');
    const footer = document.getElementById('mw-footer');
    const s = this.state;
    document.getElementById('mw-title').textContent = this.stepTitle();

    if (s.step === 0) {
      body.innerHTML = `
        <div class="field-row">
          <div class="field"><label>Nome do time A</label><input type="text" id="mw-teamA" value="${Utils.escapeHtml(s.teamAName)}" maxlength="20"></div>
          <div class="field"><label>Nome do time B</label><input type="text" id="mw-teamB" value="${Utils.escapeHtml(s.teamBName)}" maxlength="20"></div>
        </div>
        <div class="field">
          <label>Formato da partida</label>
          <div class="format-grid">
            ${['2x2', '3x3', '4x4', '5x5'].map((f) => `<div class="format-opt ${f === s.format ? 'active' : ''}" data-fmt="${f}">${f}</div>`).join('')}
          </div>
        </div>`;
      body.querySelectorAll('.format-opt').forEach((el) => {
        el.onclick = () => {
          s.teamAName = document.getElementById('mw-teamA').value.trim() || 'Time A';
          s.teamBName = document.getElementById('mw-teamB').value.trim() || 'Time B';
          s.format = el.dataset.fmt;
          this.renderStep();
        };
      });
      footer.innerHTML = `<button class="btn-primary" id="mw-next" style="flex:1;">Continuar</button>`;
      document.getElementById('mw-next').onclick = () => {
        s.teamAName = document.getElementById('mw-teamA').value.trim() || 'Time A';
        s.teamBName = document.getElementById('mw-teamB').value.trim() || 'Time B';
        s.step = 1; this.renderStep();
      };
      return;
    }

    if (s.step === 1) {
      const needed = this.size() * 2;
      const list = Players.search(s.search);
      body.innerHTML = `
        <div class="section-title" style="margin-bottom:8px;">
          <h2>Jogadores presentes</h2>
          <span class="link">${s.selected.size} / ${needed}</span>
        </div>
        <div class="field"><input type="text" id="mw-search" placeholder="Buscar jogador..." value="${Utils.escapeHtml(s.search)}"></div>
        <div class="field-row" style="align-items:flex-end;margin-bottom:12px;">
          <div class="field" style="flex:1;margin:0;">
            <label for="mw-new-player">Novo jogador</label>
            <input type="text" id="mw-new-player" placeholder="Nome do jogador" maxlength="40">
          </div>
          <button class="btn-secondary" id="mw-add-player" ${s.selected.size >= needed ? 'disabled style="opacity:.4;"' : ''}>+ Cadastrar</button>
        </div>
        <div class="player-pick-list" id="mw-pick-list">
          ${list.length ? list.map((p) => `
            <div class="player-pick-row ${s.selected.has(p.id) ? 'selected' : ''}" data-id="${p.id}">
              ${Utils.avatarHtml(p, 'sm orange')}
              <div class="row-main"><div class="row-title">${Utils.escapeHtml(p.name)}</div></div>
              <div class="pick-toggle">${s.selected.has(p.id) ? '✓' : '+'}</div>
            </div>`).join('') : '<div class="empty-state">Nenhum jogador. Cadastre em "Jogadores".</div>'}
        </div>`;

      document.getElementById('mw-search').oninput = (e) => { s.search = e.target.value; this.renderStep(); document.getElementById('mw-search').focus(); };
      const newPlayerInput = document.getElementById('mw-new-player');
      const addPlayerBtn = document.getElementById('mw-add-player');
      addPlayerBtn.onclick = async () => {
        const name = newPlayerInput.value.trim();
        if (!name) { Toast.show('Digite o nome do jogador'); newPlayerInput.focus(); return; }
        if (s.selected.size >= needed) { Toast.show(`A partida já tem ${needed} jogadores selecionados`); return; }

        addPlayerBtn.disabled = true;
        addPlayerBtn.textContent = 'Cadastrando...';
        try {
          const player = await Players.add(name);
          s.selected.add(player.id);
          s.search = '';
          this.renderStep();
          Toast.show('Jogador cadastrado e selecionado');
        } catch (err) {
          console.error(err);
          Toast.show('Não foi possível cadastrar o jogador');
          addPlayerBtn.disabled = false;
          addPlayerBtn.textContent = '+ Cadastrar';
        }
      };
      newPlayerInput.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addPlayerBtn.click(); }
      };
      body.querySelectorAll('.player-pick-row').forEach((row) => {
        row.onclick = () => {
          const id = row.dataset.id;
          if (s.selected.has(id)) s.selected.delete(id); else s.selected.add(id);
          this.renderStep();
        };
      });

      footer.innerHTML = `
        <button class="btn-secondary" id="mw-back">Voltar</button>
        <button class="btn-primary" id="mw-next" style="flex:1;" ${s.selected.size !== needed ? 'disabled style="opacity:.4;flex:1;"' : ''}>Continuar</button>`;
      document.getElementById('mw-back').onclick = () => { s.step = 0; this.renderStep(); };
      document.getElementById('mw-next').onclick = () => {
        if (s.selected.size !== needed) { Toast.show(`Selecione exatamente ${needed} jogadores`); return; }
        if (!s.teamAIds.length && !s.teamBIds.length) this.autoDraft();
        else this.reconcileTeams();
        s.step = 2; this.renderStep();
      };
      return;
    }

    if (s.step === 2) {
      const size = this.size();
      body.innerHTML = `
        <p style="color:var(--text-dim);font-size:13px;margin:0 0 4px;">O sorteio equilibra os times pelo histórico de desempenho. Você pode mover jogadores manualmente.</p>
        <button class="btn-chip" id="mw-shuffle" style="margin-bottom:12px;">🔀 Sortear novamente</button>
        <div class="team-split">
          <div class="team-col"><h4>${Utils.escapeHtml(s.teamAName)} (${s.teamAIds.length}/${size})</h4>${this.teamColHtml(s.teamAIds, 'A')}</div>
          <div class="team-col"><h4>${Utils.escapeHtml(s.teamBName)} (${s.teamBIds.length}/${size})</h4>${this.teamColHtml(s.teamBIds, 'B')}</div>
        </div>`;
      document.getElementById('mw-shuffle').onclick = () => { this.autoDraft(); this.renderStep(); };
      body.querySelectorAll('[data-move]').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.dataset.move;
          const from = btn.dataset.from;
          if (from === 'A') { s.teamAIds = s.teamAIds.filter((x) => x !== id); s.teamBIds.push(id); }
          else { s.teamBIds = s.teamBIds.filter((x) => x !== id); s.teamAIds.push(id); }
          this.renderStep();
        };
      });
      const balanced = s.teamAIds.length === size && s.teamBIds.length === size;
      footer.innerHTML = `
        <button class="btn-secondary" id="mw-back">Voltar</button>
        <button class="btn-secondary" id="mw-manual" style="flex:1;" ${balanced ? '' : 'disabled style="opacity:.4;flex:1;"'}>Manual</button>
        <button class="btn-primary" id="mw-live" style="flex:1;" ${balanced ? '' : 'disabled style="opacity:.4;flex:1;"'}>PARTIDA AO VIVO</button>`;
      document.getElementById('mw-back').onclick = () => { s.step = 1; this.renderStep(); };
      document.getElementById('mw-manual').onclick = () => {
        if (!balanced) { Toast.show(`Cada time precisa de ${size} jogadores`); return; }
        [...s.teamAIds, ...s.teamBIds].forEach((id) => { if (!s.statsMap[id]) s.statsMap[id] = { points: 0, assists: 0, threePoints: 0 }; });
        s.step = 3; this.renderStep();
      };
      document.getElementById('mw-live').onclick = () => {
        if (!balanced) { Toast.show(`Cada time precisa de ${size} jogadores`); return; }
        [...s.teamAIds, ...s.teamBIds].forEach((id) => { if (!s.statsMap[id]) s.statsMap[id] = { points: 0, assists: 0, threePoints: 0 }; });
        this.initializeLiveGame();
        s.step = 4;
        this.renderStep();
      };
      return;
    }

    if (s.step === 3) {
      this.renderStatsStep(body, footer);
    }

    if (s.step === 4) {
      this.renderLiveGame(body, footer);
    }
  },

  initializeLiveGame() {
    const existingEvents = Array.isArray(this.state.statsMap._liveEvents) ? this.state.statsMap._liveEvents : [];
    this.state.live = {
      durationMinutes: 10,
      totalSeconds: 600,
      remainingSeconds: 600,
      started: false,
      running: false,
      finished: false,
      endAt: null,
      timerId: null,
      wakeLock: null,
      audioContext: null,
      events: existingEvents.slice(),
      actionTeam: null,
      selectedPlayerId: null,
    };
  },

  clearLiveTimer() {
    const live = this.state?.live;
    if (live?.timerId) clearInterval(live.timerId);
    if (live) live.timerId = null;
  },

  async requestLiveWakeLock() {
    try {
      if ('wakeLock' in navigator && !this.state.live.wakeLock)
        this.state.live.wakeLock = await navigator.wakeLock.request('screen');
    } catch (err) {
      console.warn('Não foi possível manter a tela ligada.', err);
    }
  },

  async releaseLiveWakeLock() {
    const live = this.state?.live;
    if (!live?.wakeLock) return;
    try { await live.wakeLock.release(); } catch {}
    live.wakeLock = null;
  },

  formatLiveTime(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  },

  startLiveTimer() {
    const live = this.state.live;
    this.clearLiveTimer();
    live.running = true;
    live.finished = false;
    live.endAt = Date.now() + live.remainingSeconds * 1000;
    live.timerId = setInterval(() => {
      live.remainingSeconds = Math.max(0, Math.ceil((live.endAt - Date.now()) / 1000));
      this.updateLiveClock();
      if (live.remainingSeconds <= 0) this.finishLiveTimer();
    }, 250);
    this.requestLiveWakeLock();
    this.updateLiveClock();
  },

  pauseLiveTimer() {
    const live = this.state.live;
    if (!live.running) return;
    live.remainingSeconds = Math.max(0, Math.ceil((live.endAt - Date.now()) / 1000));
    live.running = false;
    this.clearLiveTimer();
    this.releaseLiveWakeLock();
    this.renderStep();
  },

  finishLiveTimer() {
    const live = this.state.live;
    live.remainingSeconds = 0;
    live.running = false;
    live.finished = true;
    this.clearLiveTimer();
    this.releaseLiveWakeLock();
    this.playLiveAlarm();
    if (navigator.vibrate) navigator.vibrate([500, 180, 500, 180, 900]);
    this.renderStep();
  },

  playLiveAlarm() {
    try {
      const live = this.state.live;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      live.audioContext = live.audioContext || new AudioCtx();
      const ctx = live.audioContext;
      ctx.resume();
      [0, .42, .84, 1.26].forEach((delay, index) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = index % 2 ? 'square' : 'sine';
        oscillator.frequency.value = index % 2 ? 880 : 1100;
        gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(.75, ctx.currentTime + delay + .02);
        gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + .32);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(ctx.currentTime + delay);
        oscillator.stop(ctx.currentTime + delay + .34);
      });
    } catch (err) {
      console.warn('Não foi possível tocar o alarme.', err);
    }
  },

  updateLiveClock() {
    const live = this.state.live;
    const clock = document.getElementById('live-clock');
    const progress = document.getElementById('live-progress-fill');
    if (clock) clock.textContent = this.formatLiveTime(live.remainingSeconds);
    if (progress) progress.style.width = `${live.totalSeconds ? live.remainingSeconds / live.totalSeconds * 100 : 0}%`;
  },

  liveScore(side) {
    const ids = side === 'A' ? this.state.teamAIds : this.state.teamBIds;
    return ids.reduce((sum, id) => sum + (Number(this.state.statsMap[id]?.points) || 0), 0);
  },

  recordLiveAction(type, value = 0) {
    const s = this.state;
    const live = s.live;
    const playerId = live.selectedPlayerId;
    if (!playerId) { Toast.show('Escolha o jogador'); return; }
    const stats = s.statsMap[playerId] || (s.statsMap[playerId] = { points: 0, assists: 0, threePoints: 0 });
    if (type === 'points') stats.points += value;
    if (type === 'three') { stats.points += 3; stats.threePoints += 1; }
    if (type === 'assist') stats.assists += 1;
    const elapsed = Math.max(0, live.totalSeconds - live.remainingSeconds);
    live.events.push({
      id: Utils.uid(), team: live.actionTeam, playerId, type, value,
      elapsedSeconds: elapsed,
    });
    live.actionTeam = null;
    live.selectedPlayerId = null;
    this.renderStep();
  },

  undoLiveEvent() {
    const live = this.state.live;
    const event = live.events.pop();
    if (!event) return;
    const stats = this.state.statsMap[event.playerId];
    if (stats) {
      if (event.type === 'points') stats.points = Math.max(0, stats.points - event.value);
      if (event.type === 'three') { stats.points = Math.max(0, stats.points - 3); stats.threePoints = Math.max(0, stats.threePoints - 1); }
      if (event.type === 'assist') stats.assists = Math.max(0, stats.assists - 1);
    }
    this.renderStep();
  },

  renderLiveGame(body, footer) {
    const s = this.state;
    const live = s.live;
    if (!live.started) {
      body.innerHTML = `
        <div class="live-setup">
          <div class="live-setup-icon">⏱</div>
          <h3>Defina a duração da partida</h3>
          <p>Quando o cronômetro zerar, o celular tocará um alarme e vibrará.</p>
          <div class="field"><label for="live-duration">Duração em minutos</label><input type="number" id="live-duration" min="1" max="180" value="${live.durationMinutes}"></div>
          <div class="live-duration-chips">${[10, 15, 20, 30, 40].map((minutes) => `<button type="button" class="filter-chip" data-live-minutes="${minutes}">${minutes} min</button>`).join('')}</div>
        </div>`;
      footer.innerHTML = `<button class="btn-secondary" id="live-back">Voltar</button><button class="btn-primary" id="live-start" style="flex:1;">Iniciar partida</button>`;
      body.querySelectorAll('[data-live-minutes]').forEach((button) => {
        button.onclick = () => { document.getElementById('live-duration').value = button.dataset.liveMinutes; };
      });
      document.getElementById('live-back').onclick = () => { s.step = 2; this.renderStep(); };
      document.getElementById('live-start').onclick = () => {
        const minutes = Math.max(1, Math.min(180, Number(document.getElementById('live-duration').value) || 10));
        live.durationMinutes = minutes;
        live.totalSeconds = minutes * 60;
        live.remainingSeconds = live.totalSeconds;
        live.started = true;
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) live.audioContext = new AudioCtx();
        } catch {}
        this.startLiveTimer();
        this.renderStep();
      };
      return;
    }

    const scoreA = this.liveScore('A');
    const scoreB = this.liveScore('B');
    const eventLabel = (event) => event.type === 'assist' ? 'assistência' : event.type === 'three' ? '+3 pontos' : `+${event.value} ponto${event.value === 1 ? '' : 's'}`;
    const eventsFor = (team) => live.events.filter((event) => event.team === team).slice().reverse().map((event) => {
      const player = Players.byId(event.playerId);
      return `<div class="live-event type-${event.type}"><span>${Utils.escapeHtml(player?.name || '?')}</span><strong>${eventLabel(event)} · ${this.formatLiveTime(event.elapsedSeconds)}</strong></div>`;
    }).join('') || '<div class="live-no-events">Nenhuma ação</div>';

    body.innerHTML = `
      <div class="live-clock-panel ${live.finished ? 'finished' : ''}">
        <div class="live-status ${live.finished ? 'finished' : ''}">${live.finished ? 'Tempo encerrado' : live.running ? 'Partida em andamento' : 'Partida pausada'}</div>
        <div class="live-clock" id="live-clock">${this.formatLiveTime(live.remainingSeconds)}</div>
        <div class="live-clock-caption">tempo restante</div>
        <div class="live-progress"><div id="live-progress-fill" style="width:${live.remainingSeconds / live.totalSeconds * 100}%"></div></div>
      </div>
      <div class="live-scoreboard">
        <div class="live-team"><div class="live-team-mark">${Utils.initials(s.teamAName)}</div><span>${Utils.escapeHtml(s.teamAName)}</span><strong>${scoreA}</strong><button type="button" class="live-action-btn" data-live-team="A" ${live.finished ? 'disabled' : ''}><b>+</b> Registrar ação</button></div>
        <div class="live-versus"><span>×</span><small>AO VIVO</small></div>
        <div class="live-team"><div class="live-team-mark">${Utils.initials(s.teamBName)}</div><span>${Utils.escapeHtml(s.teamBName)}</span><strong>${scoreB}</strong><button type="button" class="live-action-btn" data-live-team="B" ${live.finished ? 'disabled' : ''}><b>+</b> Registrar ação</button></div>
      </div>
      <div class="live-timeline"><div><h4>${Utils.escapeHtml(s.teamAName)}</h4>${eventsFor('A')}</div><div><h4>${Utils.escapeHtml(s.teamBName)}</h4>${eventsFor('B')}</div></div>
      ${live.actionTeam ? this.liveActionPanelHtml(live.actionTeam) : ''}`;

    body.querySelectorAll('[data-live-team]').forEach((button) => {
      button.onclick = () => { live.actionTeam = button.dataset.liveTeam; live.selectedPlayerId = null; this.renderStep(); };
    });
    body.querySelectorAll('[data-live-player]').forEach((button) => {
      button.onclick = () => { live.selectedPlayerId = button.dataset.livePlayer; this.renderStep(); };
    });
    body.querySelectorAll('[data-live-action]').forEach((button) => {
      button.onclick = () => this.recordLiveAction(button.dataset.liveAction, Number(button.dataset.value) || 0);
    });
    const cancelAction = document.getElementById('live-action-cancel');
    if (cancelAction) cancelAction.onclick = () => { live.actionTeam = null; live.selectedPlayerId = null; this.renderStep(); };

    footer.innerHTML = live.finished
      ? `<button class="btn-secondary" id="live-undo" ${live.events.length ? '' : 'disabled'}>Desfazer</button><button class="btn-primary" id="live-review" style="flex:1;">Revisar e salvar</button>`
      : `<button class="btn-secondary" id="live-undo" ${live.events.length ? '' : 'disabled'}>Desfazer</button><button class="btn-secondary" id="live-toggle">${live.running ? 'Pausar' : 'Continuar'}</button><button class="btn-danger" id="live-finish">Encerrar</button>`;
    document.getElementById('live-undo').onclick = () => this.undoLiveEvent();
    const toggle = document.getElementById('live-toggle');
    if (toggle) toggle.onclick = () => live.running ? this.pauseLiveTimer() : this.startLiveTimer();
    const finish = document.getElementById('live-finish');
    if (finish) finish.onclick = () => { live.running = false; live.finished = true; this.clearLiveTimer(); this.releaseLiveWakeLock(); this.renderStep(); };
    const review = document.getElementById('live-review');
    if (review) review.onclick = () => {
      s.statsMap._liveEvents = live.events;
      s.statsMap._liveDurationSeconds = live.totalSeconds;
      s.finalScoreA = scoreA;
      s.finalScoreB = scoreB;
      s.scoreAManual = false;
      s.scoreBManual = false;
      s.step = 3;
      this.renderStep();
    };
  },

  liveActionPanelHtml(team) {
    const s = this.state;
    const live = s.live;
    const ids = team === 'A' ? s.teamAIds : s.teamBIds;
    return `<div class="live-action-panel">
      <div class="live-action-head"><div><span>Registrar ação</span><strong>${Utils.escapeHtml(team === 'A' ? s.teamAName : s.teamBName)}</strong></div><button type="button" id="live-action-cancel">×</button></div>
      <div class="live-player-grid">${ids.map((id) => {
        const player = Players.byId(id);
        return `<button type="button" class="${live.selectedPlayerId === id ? 'selected' : ''}" data-live-player="${id}">${Utils.avatarHtml(player, 'sm')}<span>${Utils.escapeHtml(player?.name || '?')}</span></button>`;
      }).join('')}</div>
      <div class="live-action-grid">
        <button type="button" data-live-action="points" data-value="1"><strong>+1</strong><span>Lance livre</span></button>
        <button type="button" data-live-action="points" data-value="2"><strong>+2</strong><span>Cesta</span></button>
        <button type="button" data-live-action="three" data-value="3"><strong>+3</strong><span>Bola de três</span></button>
        <button type="button" data-live-action="assist" data-value="1"><strong>AST</strong><span>Assistência</span></button>
      </div>
    </div>`;
  },

  teamColHtml(ids, side) {
    if (!ids.length) return '<p style="color:var(--text-faint);font-size:12.5px;">Nenhum jogador</p>';
    return ids.map((id) => {
      const p = Players.byId(id);
      if (!p) return '';
      return `<div class="tp"><span>${Utils.escapeHtml(p.name)}</span><button data-move="${id}" data-from="${side}" title="Mover para o outro time">⇄</button></div>`;
    }).join('');
  },

  autoDraft() {
    const s = this.state;
    const size = this.size();
    const ids = Array.from(s.selected);
    const ranked = ids.map((id) => ({ id, rating: Stats.ratingFor(id) + Math.random() * 0.01 }))
      .sort((a, b) => b.rating - a.rating);
    const A = []; const B = [];
    ranked.forEach((r, i) => {
      // draft em serpentina para equilibrar: 0->A,1->B,2->B,3->A,4->A,5->B...
      const cycle = i % 4;
      if (cycle === 0 || cycle === 3) { if (A.length < size) A.push(r.id); else B.push(r.id); }
      else if (B.length < size) B.push(r.id); else A.push(r.id);
    });
    s.teamAIds = A.slice(0, size);
    s.teamBIds = B.slice(0, size);
  },

  reconcileTeams() {
    // mantém alocações existentes, distribui novos selecionados nos times com vaga
    const s = this.state;
    const size = this.size();
    s.teamAIds = s.teamAIds.filter((id) => s.selected.has(id));
    s.teamBIds = s.teamBIds.filter((id) => s.selected.has(id));
    const placed = new Set([...s.teamAIds, ...s.teamBIds]);
    Array.from(s.selected).filter((id) => !placed.has(id)).forEach((id) => {
      if (s.teamAIds.length < size) s.teamAIds.push(id);
      else if (s.teamBIds.length < size) s.teamBIds.push(id);
    });
  },

  renderStatsStep(body, footer) {
    const s = this.state;
    const statsScoreA = s.teamAIds.reduce((sum, id) => sum + (Number(s.statsMap[id]?.points) || 0), 0);
    const statsScoreB = s.teamBIds.reduce((sum, id) => sum + (Number(s.statsMap[id]?.points) || 0), 0);
    const scoreA = s.scoreAManual ? s.finalScoreA : statsScoreA;
    const scoreB = s.scoreBManual ? s.finalScoreB : statsScoreB;

    const rowsFor = (ids) => ids.map((id) => {
      const p = Players.byId(id);
      const st = s.statsMap[id] || { points: 0, assists: 0, threePoints: 0 };
      return `
        <div class="stat-input-row" data-pid="${id}">
          <span class="siname">${Utils.escapeHtml(p ? p.name : '?')}</span>
          <div><input type="number" min="0" class="si-points" value="${st.points}"><div class="silabel">PTS</div></div>
          <div><input type="number" min="0" class="si-assists" value="${st.assists}"><div class="silabel">AST</div></div>
          <div><input type="number" min="0" class="si-three" value="${st.threePoints}"><div class="silabel">3PT</div></div>
        </div>`;
    }).join('');

    body.innerHTML = `
      <div class="score-preview" id="mw-score-preview">
        <div class="side"><div class="tname">${Utils.escapeHtml(s.teamAName)}</div><input class="final-score-input" id="mw-scoreA" type="number" min="0" value="${scoreA}" aria-label="Placar final ${Utils.escapeHtml(s.teamAName)}"></div>
        <div class="vs">VS</div>
        <div class="side"><div class="tname">${Utils.escapeHtml(s.teamBName)}</div><input class="final-score-input" id="mw-scoreB" type="number" min="0" value="${scoreB}" aria-label="Placar final ${Utils.escapeHtml(s.teamBName)}"></div>
      </div>
      <div class="score-sum-note" id="mw-score-note"></div>
      <div class="section-sub">${Utils.escapeHtml(s.teamAName)}</div>
      ${rowsFor(s.teamAIds)}
      <div class="section-sub">${Utils.escapeHtml(s.teamBName)}</div>
      ${rowsFor(s.teamBIds)}
    `;

    const scoreAInput = document.getElementById('mw-scoreA');
    const scoreBInput = document.getElementById('mw-scoreB');
    const scoreNote = document.getElementById('mw-score-note');

    const recalc = () => {
      body.querySelectorAll('.stat-input-row').forEach((row) => {
        const id = row.dataset.pid;
        s.statsMap[id] = {
          points: Number(row.querySelector('.si-points').value) || 0,
          assists: Number(row.querySelector('.si-assists').value) || 0,
          threePoints: Number(row.querySelector('.si-three').value) || 0,
        };
      });
      const nScoreA = s.teamAIds.reduce((sum, id) => sum + (s.statsMap[id]?.points || 0), 0);
      const nScoreB = s.teamBIds.reduce((sum, id) => sum + (s.statsMap[id]?.points || 0), 0);
      if (!s.scoreAManual) scoreAInput.value = nScoreA;
      if (!s.scoreBManual) scoreBInput.value = nScoreB;
      s.finalScoreA = Math.max(0, Number(scoreAInput.value) || 0);
      s.finalScoreB = Math.max(0, Number(scoreBInput.value) || 0);

      const differs = s.finalScoreA !== nScoreA || s.finalScoreB !== nScoreB;
      scoreNote.classList.toggle('warning', differs);
      scoreNote.textContent = differs
        ? `Placar manual. Soma dos jogadores: ${nScoreA} x ${nScoreB}.`
        : 'O placar corresponde à soma dos pontos dos jogadores.';
    };
    body.querySelectorAll('.stat-input-row input').forEach((inp) => { inp.oninput = recalc; });
    scoreAInput.oninput = () => { s.scoreAManual = true; recalc(); };
    scoreBInput.oninput = () => { s.scoreBManual = true; recalc(); };
    recalc();

    footer.innerHTML = `
      <button class="btn-secondary" id="mw-back">Voltar</button>
      <button class="btn-primary" id="mw-save" style="flex:1;">Salvar partida</button>`;
    document.getElementById('mw-back').onclick = () => { recalc(); s.step = 2; this.renderStep(); };
    document.getElementById('mw-save').onclick = async () => {
      recalc();
      const saveBtn = document.getElementById('mw-save');
      saveBtn.disabled = true;
      saveBtn.textContent = 'Salvando...';
      try {
        await this.save();
      } catch (err) {
        console.error(err);
        Toast.show('Não foi possível salvar a partida');
        saveBtn.disabled = false;
        saveBtn.textContent = 'Salvar partida';
      }
    };
  },

 computeMvp() {
    const s = this.state;
    const all = [...s.teamAIds, ...s.teamBIds];
    let best = [];
    let bestKey = null;

    all.forEach((id) => {
      const st = s.statsMap[id] || { points: 0, assists: 0, threePoints: 0 };
      const history = Stats.forPlayer(id);
      const games = history.games || 0;
      const participationFactor = games >= 3 ? 1 : 0.55;
      const key = [
        st.points * participationFactor,
        st.assists * participationFactor,
        st.threePoints * participationFactor,
      ];

      if (!bestKey || key[0] > bestKey[0] ||
          (key[0] === bestKey[0] && key[1] > bestKey[1]) ||
          (key[0] === bestKey[0] && key[1] === bestKey[1] && key[2] > bestKey[2])) {
        bestKey = key;
        best = [id];
      } else if (key[0] === bestKey[0] && key[1] === bestKey[1] && key[2] === bestKey[2]) {
        best.push(id);
      }
    });

    return best.length === 1 ? { mvpId: best[0], tie: null } : { mvpId: null, tie: best };
  },

  async save() {
    const s = this.state;
    const scoreA = Math.max(0, Number(s.finalScoreA) || 0);
    const scoreB = Math.max(0, Number(s.finalScoreB) || 0);
    const winner = scoreA === scoreB ? 'draw' : (scoreA > scoreB ? 'A' : 'B');
    const { mvpId, tie } = this.computeMvp();
    const date = s.editingId ? Matches.byId(s.editingId).date : Utils.nowISO();

    const payload = {
      date,
      season: Utils.yearOf(date),
      format: s.format,
      teamA: s.teamAName,
      teamB: s.teamBName,
      teamAIds: s.teamAIds,
      teamBIds: s.teamBIds,
      stats: s.statsMap,
      scoreA, scoreB, winner,
      mvpId, mvpTie: tie,
    };

    if (s.editingId) await Matches.update(s.editingId, payload);
    else await Matches.add(payload);

    this.clearLiveTimer();
    this.releaseLiveWakeLock();
    Modal.close();
    Toast.show(tie ? 'Partida salva — empate de MVP' : 'Partida salva!');
    Router.go('matches');
  },
};

/* =============================================================
   MODULE: Router / State
   ============================================================= */
const State = {
  view: 'home',
  playerProfileId: null,
  profileChartMetric: 'points',
  matchDetailId: null,
  playersSearch: '',
  matchesSeasonFilter: 'todas',
  rankingPeriod: 'geral',
  rankingType: 'pontos',
  rankingView: 'ranking',
  comparePlayerA: null,
  comparePlayerB: null,
  awardsSeason: null,
};

/* =============================================================
   MODULE: ShareCard (card de resultado em PNG)
   ============================================================= */
const ShareCard = {
  roundedRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  },

  fitText(ctx, text, maxWidth) {
    const value = String(text || '');
    if (ctx.measureText(value).width <= maxWidth) return value;
    let shortened = value;
    while (shortened.length && ctx.measureText(shortened + '…').width > maxWidth)
      shortened = shortened.slice(0, -1);
    return shortened + '…';
  },

  create(match) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    const orange = '#FF7A1A';
    const text = '#FFF7ED';
    const dim = '#A6A19A';

    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350);
    gradient.addColorStop(0, '#1C1310');
    gradient.addColorStop(.48, '#0A0A0B');
    gradient.addColorStop(1, '#130D0A');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(255,122,26,.08)';
    ctx.beginPath(); ctx.arc(960, 150, 330, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(90, 1240, 260, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = orange;
    ctx.font = '900 30px Arial, sans-serif';
    ctx.letterSpacing = '4px';
    ctx.fillText(this.fitText(ctx, (DB.data.leagueName || 'BRICKSCORE').toUpperCase(), 920), 80, 90);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = text;
    ctx.font = '900 70px Arial, sans-serif';
    ctx.fillText('BRICK', 80, 175);
    ctx.fillStyle = orange;
    ctx.fillText('!score', 276, 175);

    ctx.fillStyle = dim;
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText(`${Utils.formatDateFull(match.date)}  •  ${match.format}`, 80, 232);

    this.roundedRect(ctx, 60, 285, 960, 430, 38);
    ctx.fillStyle = '#171719';
    ctx.fill();
    ctx.strokeStyle = '#343033';
    ctx.lineWidth = 2;
    ctx.stroke();

    const aWin = match.winner === 'A';
    const bWin = match.winner === 'B';
    ctx.textAlign = 'center';
    ctx.fillStyle = aWin ? orange : text;
    ctx.font = '800 35px Arial, sans-serif';
    ctx.fillText(this.fitText(ctx, match.teamA, 350), 285, 400);
    ctx.fillStyle = bWin ? orange : text;
    ctx.fillText(this.fitText(ctx, match.teamB, 350), 795, 400);

    ctx.fillStyle = aWin ? orange : text;
    ctx.font = '900 150px Arial, sans-serif';
    ctx.fillText(String(match.scoreA), 285, 585);
    ctx.fillStyle = bWin ? orange : text;
    ctx.fillText(String(match.scoreB), 795, 585);
    ctx.fillStyle = dim;
    ctx.font = '800 34px Arial, sans-serif';
    ctx.fillText('X', 540, 535);

    const winnerLabel = match.winner === 'draw'
      ? 'EMPATE'
      : `${aWin ? match.teamA : match.teamB} VENCEU`;
    ctx.fillStyle = orange;
    ctx.font = '900 28px Arial, sans-serif';
    ctx.fillText(this.fitText(ctx, winnerLabel.toUpperCase(), 780), 540, 665);

    const mvpNames = match.mvpId
      ? Players.byId(match.mvpId)?.name
      : (match.mvpTie || []).map((id) => Players.byId(id)?.name).filter(Boolean).join(' / ');
    this.roundedRect(ctx, 60, 755, 960, 145, 28);
    ctx.fillStyle = 'rgba(255,122,26,.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,122,26,.45)';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = orange;
    ctx.font = '900 22px Arial, sans-serif';
    ctx.fillText(mvpNames ? 'MVP DA PARTIDA' : 'DESTAQUE DA PARTIDA', 95, 808);
    ctx.fillStyle = text;
    ctx.font = '900 38px Arial, sans-serif';
    ctx.fillText(this.fitText(ctx, mvpNames || 'Sem MVP definido', 850), 95, 861);

    const leaders = [...match.teamAIds, ...match.teamBIds]
      .map((id) => ({ player: Players.byId(id), points: Number(match.stats[id]?.points) || 0 }))
      .filter((row) => row.player)
      .sort((a, b) => b.points - a.points)
      .slice(0, 3);
    ctx.fillStyle = dim;
    ctx.font = '800 22px Arial, sans-serif';
    ctx.fillText('CESTINHAS', 80, 970);
    leaders.forEach((leader, index) => {
      const y = 1025 + index * 70;
      ctx.fillStyle = text;
      ctx.font = '700 30px Arial, sans-serif';
      ctx.fillText(`${index + 1}. ${this.fitText(ctx, leader.player.name, 690)}`, 80, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = orange;
      ctx.font = '900 31px Arial, sans-serif';
      ctx.fillText(`${leader.points} PTS`, 1000, y);
      ctx.textAlign = 'left';
    });

    ctx.strokeStyle = '#343033';
    ctx.beginPath(); ctx.moveTo(80, 1260); ctx.lineTo(1000, 1260); ctx.stroke();
    ctx.fillStyle = dim;
    ctx.font = '700 20px Arial, sans-serif';
    ctx.fillText('GERADO PELO BRICKSCORE', 80, 1305);
    ctx.textAlign = 'right';
    ctx.fillStyle = orange;
    ctx.fillText('BASQUETE • NÚMEROS • RESENHA', 1000, 1305);

    return canvas;
  },

  async share(match) {
    const canvas = this.create(match);
    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Falha ao gerar imagem')), 'image/png');
    });
    const filename = `brickscore-${Utils.todayISO()}-${match.id}.png`;
    const file = new File([blob], filename, { type: 'image/png' });

    if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({
          title: `${match.teamA} ${match.scoreA} x ${match.scoreB} ${match.teamB}`,
          text: `Resultado registrado no BRICKSCORE`,
          files: [file],
        });
        return 'shared';
      } catch (err) {
        if (err.name === 'AbortError') return 'cancelled';
      }
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return 'downloaded';
  },
};

const Router = {
  go(view, params = {}) {
    Object.assign(State, params);
    State.view = view;
    this.render();
    window.scrollTo(0, 0);
  },

  render() {
    document.querySelectorAll('.view').forEach((el) => el.classList.add('hidden'));
    const el = document.getElementById(`view-${State.view}`);
    if (el) el.classList.remove('hidden');

    document.querySelectorAll('.nav-item').forEach((btn) => {
      const navTarget = { home: 'home', players: 'players', 'player-profile': 'players', matches: 'matches', 'match-detail': 'matches', ranking: 'ranking' }[State.view];
      btn.classList.toggle('active', btn.dataset.nav === navTarget);
    });

    switch (State.view) {
      case 'home': UI.renderHome(); break;
      case 'players': UI.renderPlayers(); break;
      case 'player-profile': UI.renderPlayerProfile(); break;
      case 'matches': UI.renderMatches(); break;
      case 'match-detail': UI.renderMatchDetail(); break;
      case 'ranking': UI.renderRanking(); break;
      case 'settings': UI.renderSettings(); break;
      default: break;
    }
    UI.paintHeader();
  },
};

/* =============================================================
   MODULE: UI (renderização das telas)
   ============================================================= */
const UI = {

  /* ---------------- HEADER ---------------- */
  paintHeader() {
    const name = DB.data.leagueName;
    document.getElementById('league-name-label').textContent = name.toUpperCase();
    document.getElementById('btn-profile').textContent = Utils.initials(name).slice(0, 1);
    const heroSeason = document.getElementById('hero-season');
    if (heroSeason) {
      const month = new Date().toLocaleDateString('pt-BR', { month: 'long' });
      heroSeason.textContent = `${month.toUpperCase()} ${DB.data.currentSeason}`;
    }
  },

  /* ---------------- HOME ---------------- */
  renderHome() {
    const players = Players.all();
    const matches = Matches.all();
    const todayMatches = Stats.matchesForPeriod('hoje');
    const topScorer = Stats.ranking('pontos').slice(0, 1)[0];
    const topWinner = Stats.ranking('vitorias').slice(0, 1)[0];

    document.getElementById('home-today-summary').innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${todayMatches.length}</div>
        <div class="stat-label">Partidas hoje</div>
        <div class="stat-caption ${todayMatches.length ? '' : 'muted'}">${todayMatches.length ? '↑ em atividade' : 'sem jogos hoje'}</div>
      </div>
      <div class="stat-card accent">
        <div class="stat-value">${topScorer ? topScorer.value : 0}</div>
        <div class="stat-label">Cestinha geral</div>
        <div class="stat-caption ${topScorer ? '' : 'muted'}">${topScorer ? Utils.escapeHtml(topScorer.player.name) : 'sem dados'}</div>
      </div>`;

    document.getElementById('home-overall-summary').innerHTML = `
      <div class="stat-card">
        <div class="stat-value">${topWinner ? topWinner.value : 0}</div>
        <div class="stat-label">Mais vitórias</div>
        <div class="stat-caption ${topWinner ? '' : 'muted'}">${topWinner ? 'no histórico' : 'sem dados'}</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${players.length}</div>
        <div class="stat-label">Jogadores</div>
        <div class="stat-caption">ativos</div>
      </div>`;

    const top5 = Stats.ranking('pontos').slice(0, 5);
    document.getElementById('home-ranking').innerHTML = top5.length
      ? top5.map((r, i) => UI.rankRowHtml(r, i)).join('')
      : '<div class="empty-state">Registre partidas para ver o ranking.</div>';
    document.querySelectorAll('#home-ranking .list-row').forEach((row) => {
      row.onclick = () => Router.go('player-profile', { playerProfileId: row.dataset.id });
    });

    const recent = matches.slice(0, 5);
    document.getElementById('home-recent-matches').innerHTML = recent.length
      ? recent.map((m) => UI.matchCardHtml(m)).join('')
      : '<div class="empty-state">Nenhuma partida registrada ainda.</div>';
    document.querySelectorAll('#home-recent-matches .match-card').forEach((row) => {
      row.onclick = () => Router.go('match-detail', { matchDetailId: row.dataset.id });
    });
  },

  rankRowHtml(r, i) {
    const posClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    return `
      <div class="list-row" data-id="${r.player.id}">
        <div class="rank-pos ${posClass}">${i + 1}</div>
        ${Utils.avatarHtml(r.player, 'sm')}
        <div class="row-main">
          <div class="row-title">${Utils.escapeHtml(r.player.name)}</div>
          <div class="row-sub">${r.stats.games} jogos · ${r.stats.wins}V ${r.stats.losses}D</div>
        </div>
        <div class="row-value">
          <div class="big">${r.value}</div>
          <div class="small">pts</div>
        </div>
      </div>`;
  },

  matchCardHtml(m) {
    const aWin = m.winner === 'A'; const bWin = m.winner === 'B';
    const winnerName = aWin ? m.teamA : (bWin ? m.teamB : null);
    const mvpName = m.mvpId ? (Players.byId(m.mvpId)?.name) : (m.mvpTie ? m.mvpTie.map((id) => Players.byId(id)?.name).filter(Boolean).join(' / ') : null);
    const isToday = Utils.isSameDay(m.date, Utils.todayISO());
    const dateLabel = isToday ? 'Hoje, agora' : Utils.formatDateShort(m.date);
    return `
      <div class="match-card" data-id="${m.id}">
        <div class="mc-date">${isToday ? '<span class="live-dot"></span>' : ''}${dateLabel} · ${m.format}</div>
        <div class="mc-line ${aWin ? 'win' : 'lose'}"><span>${Utils.escapeHtml(m.teamA)}</span><span class="mc-score">${m.scoreA}</span></div>
        <div class="mc-line ${bWin ? 'win' : 'lose'}"><span>${Utils.escapeHtml(m.teamB)}</span><span class="mc-score">${m.scoreB}</span></div>
        ${(winnerName || mvpName) ? `
        <div class="mc-footer">
          <span class="mc-win">${winnerName ? '🏆 ' + Utils.escapeHtml(winnerName) : 'Empate'}</span>
          <span class="mc-mvp">${mvpName ? '⭐ ' + Utils.escapeHtml(mvpName) : ''}</span>
        </div>` : ''}
      </div>`;
  },

  /* ---------------- PLAYERS ---------------- */
  renderPlayers() {
    const wrap = document.getElementById('players-list');
    const input = document.getElementById('player-search');
    input.value = State.playersSearch;
    input.oninput = (e) => { State.playersSearch = e.target.value; UI.paintPlayersList(); };
    UI.paintPlayersList();
  },

  paintPlayersList() {
    const wrap = document.getElementById('players-list');
    const list = Players.search(State.playersSearch);
    wrap.innerHTML = list.length ? list.map((p) => {
      const s = Stats.forPlayer(p.id);
      return `
        <div class="list-row" data-id="${p.id}">
          ${Utils.avatarHtml(p)}
          <div class="row-main">
            <div class="row-title">${Utils.escapeHtml(p.name)}</div>
            <div class="row-sub">${s.games} jogos · ${s.wins}V ${s.losses}D</div>
          </div>
          <div class="row-value">
            <div class="big">${s.avgPoints}</div>
            <div class="small">média pts</div>
          </div>
        </div>`;
    }).join('') : '<div class="empty-state">Nenhum jogador encontrado. Toque em "+ Novo" para cadastrar.</div>';
    wrap.querySelectorAll('.list-row').forEach((row) => {
      row.onclick = () => Router.go('player-profile', { playerProfileId: row.dataset.id });
    });
  },

  /* ---------------- PLAYER PROFILE ---------------- */
  renderPlayerProfile() {
    const p = Players.byId(State.playerProfileId);
    const content = document.getElementById('profile-content');
    if (!p) { content.innerHTML = '<div class="empty-state">Jogador não encontrado.</div>'; return; }
    const s = Stats.forPlayer(p.id);
    const badges = Badges.forPlayer(p.id);

    content.innerHTML = `
      <div class="profile-hero">
        ${Utils.avatarHtml(p)}
        <div class="name">${Utils.escapeHtml(p.name)}</div>
        <div class="since">Desde ${Utils.formatDateFull(p.createdAt)}</div>
        <div class="badge-row">
          ${badges.length ? badges.map((b) => `<span class="badge-pill">${b.icon} ${Utils.escapeHtml(b.label)}</span>`).join('') : '<span class="badge-pill">Sem conquistas ainda</span>'}
        </div>
        <button class="btn-chip" id="pp-edit" style="margin-top:14px;">Editar jogador</button>
      </div>

      <div class="stat-grid">
        <div class="stat-card"><div class="stat-value">${s.games}</div><div class="stat-label">Jogos</div></div>
        <div class="stat-card"><div class="stat-value">${s.wins}V / ${s.losses}D</div><div class="stat-label">Vitórias/Derrotas</div></div>
        <div class="stat-card"><div class="stat-value">${s.points}</div><div class="stat-label">Pontos totais</div></div>
        <div class="stat-card"><div class="stat-value">${s.avgPoints}</div><div class="stat-label">Média de pontos</div></div>
        <div class="stat-card"><div class="stat-value">${s.assists}</div><div class="stat-label">Assistências</div></div>
        <div class="stat-card"><div class="stat-value">${s.threePoints}</div><div class="stat-label">Bolas de 3</div></div>
        <div class="stat-card gold"><div class="stat-value">${s.mvps}</div><div class="stat-label">MVPs</div></div>
        <div class="stat-card accent"><div class="stat-value">${s.efficiency}</div><div class="stat-label">Eficiência</div></div>
      </div>

      <div class="section-sub">Evolução (últimos jogos)</div>
      <div class="profile-chart-tabs">
        ${[['points', 'Pontos'], ['assists', 'Assistências'], ['threePoints', 'Bolas de 3']].map(([key, label]) =>
          `<button type="button" class="filter-chip ${State.profileChartMetric === key ? 'active' : ''}" data-chart-metric="${key}">${label}</button>`
        ).join('')}
      </div>
      <div class="card sparkline-wrap">${UI.sparklineSvg(s.history, State.profileChartMetric)}</div>

      <div class="section-sub">Recordes</div>
      <div class="card">
        <div class="record-item"><span class="rlabel">Maior pontuação</span><span class="rvalue">${s.maxPoints} pts</span></div>
        <div class="record-item"><span class="rlabel">Maior nº de assistências</span><span class="rvalue">${s.maxAssists}</span></div>
        <div class="record-item"><span class="rlabel">Maior nº de bolas de 3</span><span class="rvalue">${s.maxThreePoints}</span></div>
        <div class="record-item"><span class="rlabel">Sequência atual</span><span class="rvalue">${s.currentStreak}</span></div>
        <div class="record-item"><span class="rlabel">Maior sequência de vitórias</span><span class="rvalue">${s.bestStreak}</span></div>
      </div>

      <div class="section-sub">Últimos jogos</div>
      <div class="card list-card" id="pp-history">
        ${s.history.length ? s.history.slice().reverse().slice(0, 10).map((h) => `
          <div class="list-row" data-id="${h.matchId}">
            <div class="row-main">
              <div class="row-title">${h.win ? 'Vitória' : 'Derrota'} · ${Utils.formatDateShort(h.date)}</div>
              <div class="row-sub">${h.points} pts · ${h.assists} ast · ${h.threePoints} 3pt</div>
            </div>
          </div>`).join('') : '<div class="empty-state">Nenhum jogo registrado.</div>'}
      </div>
    `;
    content.querySelectorAll('#pp-history .list-row').forEach((row) => {
      row.onclick = () => Router.go('match-detail', { matchDetailId: row.dataset.id });
    });
    document.getElementById('pp-edit').onclick = () => PlayerForm.open(p.id);
    content.querySelectorAll('[data-chart-metric]').forEach((button) => {
      button.onclick = () => {
        State.profileChartMetric = button.dataset.chartMetric;
        UI.renderPlayerProfile();
      };
    });
    content.querySelectorAll('[data-chart-point]').forEach((point) => {
      point.onclick = () => Toast.show(`${point.dataset.date}: ${point.dataset.value} ${point.dataset.unit}`);
    });
  },

  sparklineSvg(history, metric = 'points') {
    const data = history.slice(-10);
    if (!data.length) return '<div class="empty-state">Sem dados suficientes.</div>';
    const config = {
      points: { label: 'pontos', short: 'pts', color: '#FF7A1A' },
      assists: { label: 'assistências', short: 'ast', color: '#38BDF8' },
      threePoints: { label: 'bolas de 3', short: '3pt', color: '#A78BFA' },
    }[metric] || { label: 'pontos', short: 'pts', color: '#FF7A1A' };
    const w = 500; const h = 120; const padX = 16; const padY = 18;
    const values = data.map((d) => Number(d[metric]) || 0);
    const maxValue = Math.max(...values);
    const max = Math.max(maxValue, 5);
    const average = Utils.round1(values.reduce((sum, value) => sum + value, 0) / values.length);
    const pts = data.map((d, i) => {
      const x = padX + i * ((w - padX * 2) / Math.max(data.length - 1, 1));
      const y = h - padY - ((Number(d[metric]) || 0) / max) * (h - padY * 2);
      return `${x},${y}`;
    });
    const averageY = h - padY - (average / max) * (h - padY * 2);
    const areaPoints = `${padX},${h - padY} ${pts.join(' ')} ${w - padX},${h - padY}`;
    const circles = data.map((d, i) => {
      const [x, y] = pts[i].split(',');
      const value = Number(d[metric]) || 0;
      return `<circle class="chart-point" data-chart-point cx="${x}" cy="${y}" r="5" fill="${d.win ? '#22C55E' : '#EF4444'}" stroke="#171716" stroke-width="3" data-date="${Utils.formatDateShort(d.date)}" data-value="${value}" data-unit="${config.short}"><title>${Utils.formatDateShort(d.date)}: ${value} ${config.short}</title></circle>`;
    }).join('');
    return `
      <div class="chart-summary">
        <div><span>Média</span><strong>${average}</strong></div>
        <div><span>Pico</span><strong>${maxValue}</strong></div>
        <div><span>Jogos</span><strong>${data.length}</strong></div>
      </div>
      <svg class="profile-chart" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" aria-label="Evolução de ${config.label}">
        <defs><linearGradient id="chart-area-${metric}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${config.color}" stop-opacity=".28"/><stop offset="1" stop-color="${config.color}" stop-opacity="0"/></linearGradient></defs>
        <line x1="${padX}" y1="${averageY}" x2="${w - padX}" y2="${averageY}" stroke="#66655F" stroke-width="1" stroke-dasharray="5 6"/>
        <polygon points="${areaPoints}" fill="url(#chart-area-${metric})"/>
        <polyline points="${pts.join(' ')}" fill="none" stroke="${config.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        ${circles}
      </svg>
      <div class="chart-legend"><span><i class="win"></i> Vitória</span><span><i class="loss"></i> Derrota/empate</span><span>Linha tracejada: média</span></div>`;
  },

  /* ---------------- MATCHES (HISTÓRICO) ---------------- */
  renderMatches() {
    const chipsWrap = document.getElementById('matches-season-filter');
    const seasons = DB.data.seasons.slice().sort((a, b) => b - a);
    chipsWrap.innerHTML = ['todas', ...seasons].map((s) => `
      <div class="filter-chip ${State.matchesSeasonFilter == s ? 'active' : ''}" data-s="${s}">${s === 'todas' ? 'Todas' : s}</div>
    `).join('');
    chipsWrap.querySelectorAll('.filter-chip').forEach((c) => {
      c.onclick = () => { State.matchesSeasonFilter = c.dataset.s === 'todas' ? 'todas' : Number(c.dataset.s); UI.paintMatchesList(); UI.renderMatches(); };
    });
    UI.paintMatchesList();
  },

  paintMatchesList() {
    const wrap = document.getElementById('matches-list');
    let list = Matches.all();
    if (State.matchesSeasonFilter !== 'todas') list = list.filter((m) => m.season === State.matchesSeasonFilter);
    wrap.innerHTML = list.length ? list.map((m) => UI.matchCardHtml(m)).join('') : '<div class="empty-state">Nenhuma partida nesta temporada.</div>';
    wrap.querySelectorAll('.match-card').forEach((row) => {
      row.onclick = () => Router.go('match-detail', { matchDetailId: row.dataset.id });
    });
  },

  /* ---------------- MATCH DETAIL ---------------- */
  renderMatchDetail() {
    const m = Matches.byId(State.matchDetailId);
    const content = document.getElementById('match-detail-content');
    if (!m) { content.innerHTML = '<div class="empty-state">Partida não encontrada.</div>'; return; }
    const mvp = m.mvpId ? Players.byId(m.mvpId) : null;
    const aWin = m.winner === 'A'; const bWin = m.winner === 'B';
    const leaderFor = (ids) => ids
      .map((id) => ({ player: Players.byId(id), points: Number(m.stats[id]?.points) || 0 }))
      .filter((row) => row.player)
      .sort((a, b) => b.points - a.points)[0] || null;
    const leaderA = leaderFor(m.teamAIds);
    const leaderB = leaderFor(m.teamBIds);
    const liveEvents = Array.isArray(m.stats?._liveEvents) ? m.stats._liveEvents : [];
    const savedEventLabel = (event) => event.type === 'assist'
      ? 'assistência'
      : event.type === 'three' ? '+3 pontos' : `+${event.value} ponto${event.value === 1 ? '' : 's'}`;
    const savedEventsFor = (team) => liveEvents
      .filter((event) => event.team === team)
      .map((event) => `<div class="live-event type-${event.type}"><span>${Utils.escapeHtml(Players.byId(event.playerId)?.name || '?')}</span><strong>${savedEventLabel(event)} · ${MatchWizard.formatLiveTime(event.elapsedSeconds)}</strong></div>`)
      .join('') || '<div class="live-no-events">Nenhuma ação</div>';

    const tableFor = (ids) => `
      <table class="stat-table">
        <thead><tr><th>Jogador</th><th>PTS</th><th>3PT</th><th>AST</th></tr></thead>
        <tbody>
          ${ids.map((id) => {
            const p = Players.byId(id);
            const st = m.stats[id] || { points: 0, assists: 0, threePoints: 0 };
            return `<tr><td>${Utils.escapeHtml(p ? p.name : '?')}</td><td>${st.points}</td><td>${st.threePoints}</td><td>${st.assists}</td></tr>`;
          }).join('')}
        </tbody>
      </table>`;

    content.innerHTML = `
      <div class="match-scoreboard">
        <div class="scoreboard-topline">
          <span>Partida finalizada</span>
          <span>${Utils.formatDateFull(m.date)} · ${m.format}</span>
        </div>
        <div class="scoreboard-main">
          <div class="scoreboard-team ${aWin ? 'winner' : ''}">
            <div class="team-mark">${Utils.initials(m.teamA)}</div>
            <strong>${Utils.escapeHtml(m.teamA)}</strong>
            ${aWin ? '<span class="winner-chip">Vencedor</span>' : ''}
          </div>
          <div class="scoreboard-score">
            <strong class="${aWin ? 'winner-score' : ''}">${m.scoreA}</strong>
            <span>×</span>
            <strong class="${bWin ? 'winner-score' : ''}">${m.scoreB}</strong>
          </div>
          <div class="scoreboard-team ${bWin ? 'winner' : ''}">
            <div class="team-mark">${Utils.initials(m.teamB)}</div>
            <strong>${Utils.escapeHtml(m.teamB)}</strong>
            ${bWin ? '<span class="winner-chip">Vencedor</span>' : ''}
          </div>
        </div>
        <div class="scoreboard-result">${m.winner === 'draw' ? 'Partida empatada' : `${Utils.escapeHtml(aWin ? m.teamA : m.teamB)} venceu a partida`}</div>
        <div class="scoreboard-leaders">
          <div><span>Cestinha ${Utils.escapeHtml(m.teamA)}</span><strong>${leaderA ? `${Utils.escapeHtml(leaderA.player.name)} · ${leaderA.points} pts` : '—'}</strong></div>
          <div><span>Cestinha ${Utils.escapeHtml(m.teamB)}</span><strong>${leaderB ? `${Utils.escapeHtml(leaderB.player.name)} · ${leaderB.points} pts` : '—'}</strong></div>
        </div>
      </div>

      ${liveEvents.length ? `
        <div class="section-sub">Linha do tempo</div>
        <div class="live-timeline saved-live-timeline">
          <div><h4>${Utils.escapeHtml(m.teamA)}</h4>${savedEventsFor('A')}</div>
          <div><h4>${Utils.escapeHtml(m.teamB)}</h4>${savedEventsFor('B')}</div>
        </div>` : ''}

      ${mvp ? `<div class="mvp-banner"><div><div class="mtag">⭐ MVP DA PARTIDA</div><div class="mname">${Utils.escapeHtml(mvp.name)}</div></div></div>`
        : (m.mvpTie ? `<div class="mvp-banner"><div><div class="mtag">⭐ EMPATE DE MVP</div><div class="mname">${m.mvpTie.map((id) => Utils.escapeHtml(Players.byId(id)?.name || '?')).join(' / ')}</div></div></div>` : '')}

      <div class="section-sub">${Utils.escapeHtml(m.teamA)}</div>
      <div class="card">${tableFor(m.teamAIds)}</div>
      <div class="section-sub">${Utils.escapeHtml(m.teamB)}</div>
      <div class="card">${tableFor(m.teamBIds)}</div>

      <button class="btn-primary" id="md-share" style="width:100%;margin-top:20px;">Compartilhar resultado</button>
      <div class="field-row" style="margin-top:20px;">
        <button class="btn-secondary" id="md-edit" style="flex:1;">Editar</button>
        <button class="btn-secondary" id="md-duplicate" style="flex:1;">Duplicar</button>
      </div>
      <button class="btn-danger" id="md-delete" style="width:100%;margin-top:10px;">Excluir partida</button>
    `;
    document.getElementById('md-share').onclick = async () => {
      const button = document.getElementById('md-share');
      button.disabled = true;
      button.textContent = 'Gerando card...';
      try {
        const result = await ShareCard.share(m);
        if (result === 'downloaded') Toast.show('Card salvo como imagem');
      } catch (err) {
        console.error(err);
        Toast.show('Não foi possível gerar o card');
      } finally {
        button.disabled = false;
        button.textContent = 'Compartilhar resultado';
      }
    };
    document.getElementById('md-edit').onclick = () => MatchWizard.open(m.id);
    document.getElementById('md-duplicate').onclick = () => {
      const copy = Matches.duplicate(m.id);
      Toast.show('Partida duplicada');
      Router.go('match-detail', { matchDetailId: copy.id });
    };
    document.getElementById('md-delete').onclick = () => {
      Modal.confirm('Excluir partida', 'Esta ação removerá a partida e todas as estatísticas associadas a ela.', () => {
        Matches.remove(m.id);
        Toast.show('Partida excluída');
        Router.go('matches');
      }, 'Excluir');
    };
  },

  /* ---------------- RANKING ---------------- */
  renderRanking() {
    const tabs = document.getElementById('ranking-view-tabs');
    tabs.querySelectorAll('[data-ranking-view]').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.rankingView === State.rankingView);
      tab.onclick = () => {
        State.rankingView = tab.dataset.rankingView;
        UI.renderRanking();
      };
    });

    document.getElementById('ranking-content').classList.toggle('hidden', State.rankingView !== 'ranking');
    document.getElementById('records-content').classList.toggle('hidden', State.rankingView !== 'records');
    document.getElementById('compare-content').classList.toggle('hidden', State.rankingView !== 'compare');
    document.getElementById('awards-content').classList.toggle('hidden', State.rankingView !== 'awards');

    if (State.rankingView === 'records') {
      UI.renderRecords();
      return;
    }

    if (State.rankingView === 'compare') {
      UI.renderPlayerComparison();
      return;
    }

    if (State.rankingView === 'awards') {
      UI.renderSeasonAwards();
      return;
    }

    const periodChips = document.getElementById('ranking-period-filter');
    const periods = [['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['temporada', 'Temporada'], ['geral', 'Geral']];
    periodChips.innerHTML = periods.map(([k, label]) => `<div class="filter-chip ${State.rankingPeriod === k ? 'active' : ''}" data-p="${k}">${label}</div>`).join('');
    periodChips.querySelectorAll('.filter-chip').forEach((c) => { c.onclick = () => { State.rankingPeriod = c.dataset.p; UI.renderRanking(); }; });

    const typeChips = document.getElementById('ranking-type-filter');
    const types = [['pontos', 'Pontos'], ['assistencias', 'Assistências'], ['bolas3', 'Bolas de 3'], ['vitorias', 'Vitórias'], ['mvp', 'MVP'], ['eficiencia', 'Eficiência'], ['media', 'Média']];
    typeChips.innerHTML = types.map(([k, label]) => `<div class="filter-chip ${State.rankingType === k ? 'active' : ''}" data-t="${k}">${label}</div>`).join('');
    typeChips.querySelectorAll('.filter-chip').forEach((c) => { c.onclick = () => { State.rankingType = c.dataset.t; UI.renderRanking(); }; });

    const pool = Stats.matchesForPeriod(State.rankingPeriod, DB.data.currentSeason);
    const rank = Stats.ranking(State.rankingType, pool);
    const wrap = document.getElementById('ranking-list');
    wrap.innerHTML = rank.length ? rank.map((r, i) => UI.rankRowHtml(r, i)).join('') : '<div class="empty-state">Sem dados para este filtro.</div>';
    wrap.querySelectorAll('.list-row').forEach((row) => { row.onclick = () => Router.go('player-profile', { playerProfileId: row.dataset.id }); });
  },

  renderRecords() {
    const matches = Matches.all();
    const wrap = document.getElementById('records-content');

    if (!matches.length) {
      wrap.innerHTML = '<div class="card"><div class="empty-state">Registre partidas para criar os recordes da liga.</div></div>';
      return;
    }

    let maxPoints = null;
    let maxAssists = null;
    let maxThree = null;
    let maxTeamScore = null;
    let maxMatchScore = null;
    let maxMargin = null;
    let closestMatch = null;

    const keepMax = (current, candidate) => !current || candidate.value > current.value ? candidate : current;
    const keepMin = (current, candidate) => !current || candidate.value < current.value ? candidate : current;

    matches.forEach((match) => {
      [...match.teamAIds, ...match.teamBIds].forEach((playerId) => {
        const player = Players.byId(playerId);
        const stats = match.stats[playerId] || {};
        if (!player) return;
        maxPoints = keepMax(maxPoints, { value: Number(stats.points) || 0, player, match });
        maxAssists = keepMax(maxAssists, { value: Number(stats.assists) || 0, player, match });
        maxThree = keepMax(maxThree, { value: Number(stats.threePoints) || 0, player, match });
      });

      const teamARecord = { value: Number(match.scoreA) || 0, team: match.teamA, match };
      const teamBRecord = { value: Number(match.scoreB) || 0, team: match.teamB, match };
      maxTeamScore = keepMax(keepMax(maxTeamScore, teamARecord), teamBRecord);
      maxMatchScore = keepMax(maxMatchScore, { value: (Number(match.scoreA) || 0) + (Number(match.scoreB) || 0), match });
      maxMargin = keepMax(maxMargin, { value: Math.abs((Number(match.scoreA) || 0) - (Number(match.scoreB) || 0)), match });
      closestMatch = keepMin(closestMatch, { value: Math.abs((Number(match.scoreA) || 0) - (Number(match.scoreB) || 0)), match });
    });

    const streak = Players.all()
      .map((player) => ({ player, value: Stats.forPlayer(player.id).bestStreak }))
      .sort((a, b) => b.value - a.value)[0];

    const playerRecord = (label, record, unit) => `
      <div class="record-league-row" data-player="${record.player.id}">
        <div class="record-league-main"><span class="record-league-label">${label}</span><strong>${Utils.escapeHtml(record.player.name)}</strong><small>${Utils.formatDateShort(record.match.date)}</small></div>
        <div class="record-league-value">${record.value}<small>${unit}</small></div>
      </div>`;
    const matchRecord = (label, record, value, detail) => `
      <div class="record-league-row" data-match="${record.match.id}">
        <div class="record-league-main"><span class="record-league-label">${label}</span><strong>${Utils.escapeHtml(record.match.teamA)} x ${Utils.escapeHtml(record.match.teamB)}</strong><small>${Utils.formatDateShort(record.match.date)}${detail ? ' · ' + Utils.escapeHtml(detail) : ''}</small></div>
        <div class="record-league-value">${value}</div>
      </div>`;

    wrap.innerHTML = `
      <div class="records-heading">Recordes individuais</div>
      <div class="card list-card">
        ${playerRecord('Mais pontos em uma partida', maxPoints, 'pts')}
        ${playerRecord('Mais assistências em uma partida', maxAssists, 'ast')}
        ${playerRecord('Mais bolas de 3 em uma partida', maxThree, '3pt')}
        ${streak ? `<div class="record-league-row" data-player="${streak.player.id}"><div class="record-league-main"><span class="record-league-label">Maior sequência de vitórias</span><strong>${Utils.escapeHtml(streak.player.name)}</strong></div><div class="record-league-value">${streak.value}<small>vitórias</small></div></div>` : ''}
      </div>
      <div class="records-heading">Recordes de partidas</div>
      <div class="card list-card">
        ${matchRecord('Maior placar de um time', maxTeamScore, maxTeamScore.value, maxTeamScore.team)}
        ${matchRecord('Partida com mais pontos', maxMatchScore, maxMatchScore.value + ' pts')}
        ${matchRecord('Maior diferença no placar', maxMargin, maxMargin.value + ' pts')}
        ${matchRecord('Partida mais equilibrada', closestMatch, closestMatch.value === 0 ? 'Empate' : closestMatch.value + ' pt')}
      </div>`;

    wrap.querySelectorAll('[data-player]').forEach((row) => {
      row.onclick = () => Router.go('player-profile', { playerProfileId: row.dataset.player });
    });
    wrap.querySelectorAll('[data-match]').forEach((row) => {
      row.onclick = () => Router.go('match-detail', { matchDetailId: row.dataset.match });
    });
  },

  renderPlayerComparison() {
    const players = Players.all();
    const wrap = document.getElementById('compare-content');

    if (players.length < 2) {
      wrap.innerHTML = '<div class="card"><div class="empty-state">Cadastre pelo menos dois jogadores para fazer uma comparação.</div></div>';
      return;
    }

    if (!Players.byId(State.comparePlayerA)) State.comparePlayerA = players[0].id;
    if (!Players.byId(State.comparePlayerB) || State.comparePlayerB === State.comparePlayerA)
      State.comparePlayerB = players.find((player) => player.id !== State.comparePlayerA).id;

    const playerA = Players.byId(State.comparePlayerA);
    const playerB = Players.byId(State.comparePlayerB);
    const statsA = Stats.forPlayer(playerA.id);
    const statsB = Stats.forPlayer(playerB.id);
    const optionList = (selectedId) => players.map((player) =>
      `<option value="${player.id}" ${player.id === selectedId ? 'selected' : ''}>${Utils.escapeHtml(player.name)}</option>`
    ).join('');

    const winRateA = statsA.games ? Utils.round1(statsA.wins / statsA.games * 100) : 0;
    const winRateB = statsB.games ? Utils.round1(statsB.wins / statsB.games * 100) : 0;
    const avgAssistsA = statsA.games ? Utils.round1(statsA.assists / statsA.games) : 0;
    const avgAssistsB = statsB.games ? Utils.round1(statsB.assists / statsB.games) : 0;

    const sharedMatches = Matches.all().filter((match) =>
      (match.teamAIds.includes(playerA.id) || match.teamBIds.includes(playerA.id)) &&
      (match.teamAIds.includes(playerB.id) || match.teamBIds.includes(playerB.id))
    );
    const together = sharedMatches.filter((match) =>
      (match.teamAIds.includes(playerA.id) && match.teamAIds.includes(playerB.id)) ||
      (match.teamBIds.includes(playerA.id) && match.teamBIds.includes(playerB.id))
    );
    const rivals = sharedMatches.filter((match) => !together.includes(match));
    let winsA = 0;
    let winsB = 0;
    let draws = 0;
    rivals.forEach((match) => {
      if (match.winner === 'draw') { draws += 1; return; }
      const aWon = (match.teamAIds.includes(playerA.id) && match.winner === 'A') ||
        (match.teamBIds.includes(playerA.id) && match.winner === 'B');
      if (aWon) winsA += 1; else winsB += 1;
    });

    const metrics = [
      ['Jogos', statsA.games, statsB.games, ''],
      ['Vitórias', statsA.wins, statsB.wins, ''],
      ['Aproveitamento', winRateA, winRateB, '%'],
      ['Pontos totais', statsA.points, statsB.points, ''],
      ['Média de pontos', statsA.avgPoints, statsB.avgPoints, ''],
      ['Assistências', statsA.assists, statsB.assists, ''],
      ['Média de assistências', avgAssistsA, avgAssistsB, ''],
      ['Bolas de 3', statsA.threePoints, statsB.threePoints, ''],
      ['MVPs', statsA.mvps, statsB.mvps, ''],
      ['Eficiência', statsA.efficiency, statsB.efficiency, ''],
      ['Melhor sequência', statsA.bestStreak, statsB.bestStreak, ''],
    ];

    const metricRows = metrics.map(([label, valueA, valueB, suffix]) => {
      const aLeads = Number(valueA) > Number(valueB);
      const bLeads = Number(valueB) > Number(valueA);
      return `<div class="comparison-row">
        <strong class="comparison-value ${aLeads ? 'leader' : ''}">${valueA}${suffix}</strong>
        <span>${label}</span>
        <strong class="comparison-value ${bLeads ? 'leader' : ''}">${valueB}${suffix}</strong>
      </div>`;
    }).join('');

    wrap.innerHTML = `
      <div class="comparison-selectors">
        <div class="field"><label for="compare-player-a">Jogador 1</label><select id="compare-player-a">${optionList(playerA.id)}</select></div>
        <div class="comparison-versus">VS</div>
        <div class="field"><label for="compare-player-b">Jogador 2</label><select id="compare-player-b">${optionList(playerB.id)}</select></div>
      </div>
      <div class="comparison-players">
        <button type="button" data-profile="${playerA.id}">${Utils.avatarHtml(playerA)}<strong>${Utils.escapeHtml(playerA.name)}</strong></button>
        <button type="button" data-profile="${playerB.id}">${Utils.avatarHtml(playerB)}<strong>${Utils.escapeHtml(playerB.name)}</strong></button>
      </div>
      <div class="card comparison-table">${metricRows}</div>
      <div class="records-heading">Confronto direto</div>
      <div class="card head-to-head">
        <div><strong>${rivals.length}</strong><span>Jogos como rivais</span></div>
        <div class="head-to-head-score"><strong>${winsA}</strong><span>×</span><strong>${winsB}</strong></div>
        <p>${draws ? `${draws} empate${draws === 1 ? '' : 's'} · ` : ''}${together.length} partida${together.length === 1 ? '' : 's'} no mesmo time</p>
      </div>`;

    document.getElementById('compare-player-a').onchange = (event) => {
      State.comparePlayerA = event.target.value;
      if (State.comparePlayerA === State.comparePlayerB)
        State.comparePlayerB = players.find((player) => player.id !== State.comparePlayerA).id;
      UI.renderPlayerComparison();
    };
    document.getElementById('compare-player-b').onchange = (event) => {
      State.comparePlayerB = event.target.value;
      if (State.comparePlayerA === State.comparePlayerB)
        State.comparePlayerA = players.find((player) => player.id !== State.comparePlayerB).id;
      UI.renderPlayerComparison();
    };
    wrap.querySelectorAll('[data-profile]').forEach((button) => {
      button.onclick = () => Router.go('player-profile', { playerProfileId: button.dataset.profile });
    });
  },

  renderSeasonAwards() {
    const wrap = document.getElementById('awards-content');
    const seasons = DB.data.seasons.slice().sort((a, b) => b - a);
    if (!State.awardsSeason || !seasons.includes(Number(State.awardsSeason)))
      State.awardsSeason = DB.data.currentSeason;

    const season = Number(State.awardsSeason);
    const matches = Matches.bySeason(season);
    const seasonRows = Stats.forAllPlayers(matches);
    const seasonChips = `<div class="filter-row awards-season-filter">${seasons.map((year) =>
      `<button type="button" class="filter-chip ${year === season ? 'active' : ''}" data-awards-season="${year}">${year}</button>`
    ).join('')}</div>`;

    if (!matches.length || !seasonRows.length) {
      wrap.innerHTML = `${seasonChips}<div class="card"><div class="empty-state">Ainda não há partidas suficientes na temporada ${season}.</div></div>`;
      wrap.querySelectorAll('[data-awards-season]').forEach((button) => {
        button.onclick = () => { State.awardsSeason = Number(button.dataset.awardsSeason); UI.renderSeasonAwards(); };
      });
      return;
    }

    const best = (getValue, minimumGames = 1) => seasonRows
      .filter((row) => row.stats.games >= minimumGames)
      .map((row) => ({ ...row, value: getValue(row.stats) }))
      .sort((a, b) => b.value - a.value)[0] || null;
    const minimumGames = Math.min(3, Math.max(1, matches.length));

    const evolution = seasonRows.map((row) => {
      const history = row.stats.history;
      if (history.length < 4) return null;
      const middle = Math.floor(history.length / 2);
      const first = history.slice(0, middle);
      const last = history.slice(middle);
      const firstAvg = first.reduce((sum, game) => sum + game.points, 0) / first.length;
      const lastAvg = last.reduce((sum, game) => sum + game.points, 0) / last.length;
      return { ...row, value: Utils.round1(lastAvg - firstAvg) };
    }).filter(Boolean).sort((a, b) => b.value - a.value)[0] || null;

    const awards = [
      { icon: '⭐', title: 'MVP da temporada', row: best((stats) => stats.mvps), unit: 'MVPs' },
      { icon: '🏀', title: 'Cestinha', row: best((stats) => stats.points), unit: 'pontos' },
      { icon: '🤝', title: 'Líder de assistências', row: best((stats) => stats.assists), unit: 'assistências' },
      { icon: '🎯', title: 'Rei das bolas de 3', row: best((stats) => stats.threePoints), unit: 'bolas de 3' },
      { icon: '🏆', title: 'Mais vitórias', row: best((stats) => stats.wins), unit: 'vitórias' },
      { icon: '📈', title: 'Melhor média', row: best((stats) => stats.avgPoints, minimumGames), unit: 'pts/jogo' },
      { icon: '⚡', title: 'Maior eficiência', row: best((stats) => stats.efficiency, minimumGames), unit: 'eficiência' },
      { icon: '🔥', title: 'Melhor sequência', row: best((stats) => stats.bestStreak), unit: 'vitórias' },
      { icon: '🚀', title: 'Maior evolução', row: evolution, unit: 'pts/jogo' },
    ].filter((award) => award.row);

    const selection = seasonRows
      .filter((row) => row.stats.games >= minimumGames)
      .sort((a, b) => b.stats.efficiency - a.stats.efficiency)
      .slice(0, 5);

    wrap.innerHTML = `
      ${seasonChips}
      <div class="awards-hero">
        <span>Temporada ${season}</span>
        <h2>Premiações da Liga</h2>
        <p>${matches.length} partida${matches.length === 1 ? '' : 's'} considerada${matches.length === 1 ? '' : 's'}</p>
      </div>
      <div class="awards-grid">
        ${awards.map((award) => `
          <button type="button" class="award-card" data-player="${award.row.player.id}">
            <span class="award-icon">${award.icon}</span>
            <span class="award-title">${award.title}</span>
            <strong>${Utils.escapeHtml(award.row.player.name)}</strong>
            <span class="award-value">${award.row.value > 0 && award.title === 'Maior evolução' ? '+' : ''}${award.row.value} ${award.unit}</span>
          </button>`).join('')}
      </div>
      <div class="records-heading">Seleção da temporada</div>
      <div class="card list-card">
        ${selection.length ? selection.map((row, index) => `
          <div class="list-row" data-player="${row.player.id}">
            <div class="rank-pos ${index === 0 ? 'gold' : ''}">${index + 1}</div>
            ${Utils.avatarHtml(row.player, 'sm')}
            <div class="row-main"><div class="row-title">${Utils.escapeHtml(row.player.name)}</div><div class="row-sub">${row.stats.games} jogos · ${row.stats.wins} vitórias</div></div>
            <div class="row-value"><div class="big">${row.stats.efficiency}</div><div class="small">eficiência</div></div>
          </div>`).join('') : '<div class="empty-state">É preciso ter mais partidas para formar a seleção.</div>'}
      </div>`;

    wrap.querySelectorAll('[data-awards-season]').forEach((button) => {
      button.onclick = () => { State.awardsSeason = Number(button.dataset.awardsSeason); UI.renderSeasonAwards(); };
    });
    wrap.querySelectorAll('[data-player]').forEach((element) => {
      element.onclick = () => Router.go('player-profile', { playerProfileId: element.dataset.player });
    });
  },

  /* ---------------- SETTINGS ---------------- */
  renderSettings() {
    const input = document.getElementById('settings-league-name');
    input.value = DB.data.leagueName;
    input.onchange = () => {
      DB.data.leagueName = input.value.trim() || 'BRICKSCORE';
      DB.save();
      UI.paintHeader();
      Toast.show('Nome da liga atualizado');
    };
  },
};

/* =============================================================
   MODULE: Seasons (gerenciar temporadas)
   ============================================================= */
const SeasonManager = {
  open() {
    const seasons = DB.data.seasons.slice().sort((a, b) => b - a);
    Modal.open(`
      <div class="modal-header"><h2>Temporadas</h2><button class="modal-close" id="sm-close">✕</button></div>
      <div class="modal-body">
        <div class="card list-card" id="sm-list">
          ${seasons.map((y) => `
            <div class="list-row" data-y="${y}">
              <div class="row-main"><div class="row-title">Temporada ${y}</div>
                <div class="row-sub">${Matches.bySeason(y).length} partidas</div></div>
              ${y === DB.data.currentSeason ? '<span class="badge-pill">Atual</span>' : '<button class="btn-chip" data-select="' + y + '">Usar</button>'}
            </div>`).join('')}
        </div>
        <button class="btn-secondary" id="sm-add" style="width:100%;margin-top:14px;">+ Adicionar próxima temporada</button>
      </div>`);
    document.getElementById('sm-close').onclick = Modal.close;
    document.getElementById('sm-add').onclick = () => {
      const next = Math.max(...DB.data.seasons) + 1;
      if (!DB.data.seasons.includes(next)) DB.data.seasons.push(next);
      DB.data.currentSeason = next;
      DB.save();
      Toast.show(`Temporada ${next} criada`);
      SeasonManager.open();
      Router.render();
    };
    document.querySelectorAll('[data-select]').forEach((btn) => {
      btn.onclick = () => {
        DB.data.currentSeason = Number(btn.dataset.select);
        DB.save();
        SeasonManager.open();
        Router.render();
      };
    });
  },
};

/* =============================================================
   MODULE: DataTransfer (backup / restauração / reset)
   ============================================================= */
const DataTransfer = {
  export() {
    const blob = new Blob([JSON.stringify(DB.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `brickscore-backup-${Utils.todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    Toast.show('Backup exportado');
  },
  import(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.players || !parsed.matches) throw new Error('Formato inválido');
        DB.replace(parsed);
        Router.render();
        Toast.show('Dados importados com sucesso');
      } catch (e) {
        Toast.show('Arquivo inválido');
      }
    };
    reader.readAsText(file);
  },
};

/* =============================================================
   INIT / EVENTOS GLOBAIS
   ============================================================= */

const CompleteDataTransfer = {
  async export() {
    let backup = null;

    try {
      const response = await fetch(`${API_BASE}/api/db/backup`);
      const contentType = response.headers.get('content-type') || '';
      if (response.ok && contentType.includes('application/json'))
        backup = await response.json();
    } catch (err) {
      console.warn('Endpoint de backup indisponivel; usando dados carregados.', err);
    }

    // Compatibilidade com servidores que ainda não possuem /api/db/backup.
    if (!backup || !Array.isArray(backup.players) || !Array.isArray(backup.matches)) {
      backup = {
        ...DB.data,
        version: 2,
        exportedAt: Utils.nowISO(),
        players: Players.all().map((player) => ({
          id: player.id,
          name: player.name,
          photo: player.photo || null,
          createdAt: player.createdAt || player.created_at,
        })),
        matches: Matches.all(),
      };
    }

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `brickscore-backup-${Utils.todayISO()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    Toast.show('Backup completo exportado');
  },

  async import(file) {
    const backup = JSON.parse(await file.text());
    if (!Array.isArray(backup.players) || !Array.isArray(backup.matches))
      throw new Error('Formato de backup invalido');

    const response = await fetch(`${API_BASE}/api/db/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(backup),
    });
    if (!response.ok)
      throw new Error((await response.json().catch(() => null))?.error || 'Falha ao importar o backup');

    await Promise.all([DB.load(), Players.load(), Matches.load()]);
    Router.render();
    Toast.show('Dados importados com sucesso');
  },

  async reset() {
    const response = await fetch(`${API_BASE}/api/db/reset`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Falha ao apagar os dados');
    await DB.reset();
    await Promise.all([Players.load(), Matches.load()]);
  },
};

async function initApp() {

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js')
        .then((registration) => registration.update())
        .catch((err) => {
          console.warn('Service worker não pôde ser registrado.', err);
        });
    });
  }

  await DB.load();

  const results = await Promise.allSettled([Players.load(), Matches.load()]);
  if (results.some((result) => result.status === 'rejected')) {
    Toast.show('Erro ao carregar dados. Tente atualizar a página.');
  }
 
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => Router.go(el.dataset.nav));
  });

  document.getElementById('btn-open-register').onclick = () => MatchWizard.openNew();
  document.getElementById('btn-open-register-2').onclick = () => MatchWizard.openNew();
  document.getElementById('btn-add-player').onclick = () => PlayerForm.open();
  document.getElementById('btn-profile').onclick = () => Router.go('settings');
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true)
    document.getElementById('btn-install-app').classList.add('hidden');
  document.getElementById('btn-install-app').onclick = async () => {
    if (!deferredInstallPrompt) {
      Modal.open(`
        <div class="modal-header"><h2>Instalar BRICKSCORE</h2><button class="modal-close" id="install-help-close">×</button></div>
        <div class="modal-body">
          <p style="color:var(--text-dim);font-size:14px;line-height:1.6;margin:0;">
            No menu do navegador, escolha <strong style="color:var(--text);">Instalar aplicativo</strong> ou <strong style="color:var(--text);">Adicionar à tela inicial</strong>.
            Se a opção ainda não aparecer, atualize a página e aguarde alguns segundos.
          </p>
        </div>`);
      document.getElementById('install-help-close').onclick = Modal.close;
      return;
    }
    await deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('btn-install-app').classList.add('hidden');
  };
  document.getElementById('btn-manage-seasons').onclick = () => SeasonManager.open();
  document.getElementById('btn-export').onclick = async () => {
    try {
      await CompleteDataTransfer.export();
    } catch (err) {
      console.error(err);
      Toast.show(err.message || 'Falha ao exportar backup');
    }
  };
  document.getElementById('btn-import').onclick = () => document.getElementById('import-file').click();
  document.getElementById('import-file').onchange = async (e) => {
    if (e.target.files[0]) {
      try {
        await CompleteDataTransfer.import(e.target.files[0]);
      } catch (err) {
        console.error(err);
        Toast.show(err.message || 'Arquivo invalido');
      }
    }
    e.target.value = '';
  };
  document.getElementById('btn-reset').onclick = () => {
    Modal.confirm('Apagar todos os dados', 'Esta ação é irreversível e removerá todos os jogadores e partidas deste dispositivo.', () => {
      CompleteDataTransfer.reset()
        .then(() => {
          Router.go('home');
          Toast.show('Dados apagados');
        })
        .catch((err) => {
          console.error(err);
          Toast.show(err.message || 'Falha ao apagar os dados');
        });
    }, 'Apagar tudo');
  };

  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target.id === 'modal-overlay') { /* clique fora não fecha durante fluxo de registro para evitar perda acidental */ }
  });

  Router.render();
}

document.addEventListener('DOMContentLoaded', initApp);
