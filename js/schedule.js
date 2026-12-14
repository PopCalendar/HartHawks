let ALL_GAMES = [];
let currentTeamFilter = 'Varsity';
// Calendar always opens on the current month (day 1, so Prev/Next never
// skip a month at the end of long months).
const TODAY = new Date();
let viewDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);

// The season runs July 1 – June 30. On July 1 the list below the calendar
// starts fresh for the new season (change 7 to another month number if needed).
const SEASON_START_MONTH = 7;
const SEASON_START = new Date(
  TODAY.getMonth() + 1 >= SEASON_START_MONTH ? TODAY.getFullYear() : TODAY.getFullYear() - 1,
  SEASON_START_MONTH - 1, 1);
const SEASON_END = new Date(SEASON_START.getFullYear() + 1, SEASON_START_MONTH - 1, 1); // exclusive
const SEASON_LABEL = `${SEASON_START.getFullYear()}–${String(SEASON_END.getFullYear()).slice(2)} Season`;

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

document.addEventListener('DOMContentLoaded', async () => {
  ALL_GAMES = await fetchSheet(SITE_CONFIG.sheets.schedule, 'data/sample-schedule.csv');


  document.querySelectorAll('.team-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.team-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentTeamFilter = tab.dataset.team;
      render();
    });
  });

  document.getElementById('prevMonth').addEventListener('click', () => {
    viewDate.setMonth(viewDate.getMonth() - 1);
    render();
  });
  document.getElementById('nextMonth').addEventListener('click', () => {
    viewDate.setMonth(viewDate.getMonth() + 1);
    render();
  });
  document.getElementById('printSchedule').addEventListener('click', printSchedule);
  document.getElementById('todayMonth').addEventListener('click', () => {
    viewDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
    render();
  });

  render();
});

// Read a sheet date as a local calendar day. Accepts 2026-03-03 or 3/3/2026.
function parseGameDate(value) {
  const v = String(value || '').trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return new Date(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]);
  return null;
}

function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const TODAY_KEY = dayKey(TODAY);

function gamesForTeam() {
  return ALL_GAMES.filter(g => g.Team === currentTeamFilter);
}

function render() {
  renderCalendar();
  renderList();
}

function renderCalendar() {
  const label = document.querySelector('.month-label');
  label.textContent = `${MONTH_NAMES[viewDate.getMonth()]} ${viewDate.getFullYear()}`;
  const onThisMonth = viewDate.getFullYear() === TODAY.getFullYear() && viewDate.getMonth() === TODAY.getMonth();
  document.getElementById('todayMonth').hidden = onThisMonth;

  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d => {
    const el = document.createElement('div');
    el.className = 'dow';
    el.textContent = d;
    grid.appendChild(el);
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const games = gamesForTeam();

  for (let i = 0; i < firstDay; i++) {
    const cell = document.createElement('div');
    cell.className = 'calendar-cell empty';
    grid.appendChild(cell);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement('div');
    const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
    cell.className = 'calendar-cell' +
      (dateStr === TODAY_KEY ? ' today' : dateStr < TODAY_KEY ? ' past' : '');
    const num = document.createElement('div');
    num.className = 'date-num';
    num.textContent = day;
    cell.appendChild(num);

    games.filter(g => { const d = parseGameDate(g.Date); return d && dayKey(d) === dateStr; }).forEach(g => {
      cell.appendChild(buildGameCard(g));
    });

    grid.appendChild(cell);
  }
}

function buildGameCard(g) {
  const card = document.createElement('div');
  card.className = 'game-card' + (g.HomeAway === 'Away' ? ' away' : '');

  const hasResult = g.Result && g.Result.trim().length > 0;
  const resultClass = g.Result === 'W' ? 'win' : g.Result === 'L' ? 'loss' : '';

  card.innerHTML = `
    ${g.OpponentLogo ? `<img class="opp-logo" src="${g.OpponentLogo}" alt="${g.Opponent} logo">` : ''}
    <div class="matchup">${g.HomeAway === 'Away' ? '@' : 'vs.'} ${g.Opponent}</div>
    ${hasResult
      ? `<div class="game-result ${resultClass}">${g.Result}, ${g.Score}</div>`
      : `<div class="game-time">${g.Time || ''}</div>`}
  `;
  return card;
}

function renderList() {
  const list = document.getElementById('scheduleList');
  list.innerHTML = '';
  const games = gamesForTeam()
    .map(g => ({ g, d: parseGameDate(g.Date) }))
    .sort((a, b) => (a.d || 0) - (b.d || 0));

  if (!games.length) {
    list.innerHTML = '<p>No games on the schedule yet for this team.</p>';
    return;
  }

  // Today's game counts as upcoming; anything before today is in the past.
  // Past results only show for the current season (resets every July 1).
  const upcoming = games.filter(x => !x.d || dayKey(x.d) >= TODAY_KEY);
  const past = games.filter(x => x.d && dayKey(x.d) < TODAY_KEY && x.d >= SEASON_START).reverse();

  // Season header with the W-L record from the Result column.
  const seasonGames = games.filter(x => x.d && x.d >= SEASON_START && x.d < SEASON_END);
  const wins = seasonGames.filter(x => (x.g.Result || '').trim().toUpperCase() === 'W').length;
  const losses = seasonGames.filter(x => (x.g.Result || '').trim().toUpperCase() === 'L').length;
  const ties = seasonGames.filter(x => (x.g.Result || '').trim().toUpperCase() === 'T').length;
  const seasonHead = document.createElement('div');
  seasonHead.className = 'season-head';
  seasonHead.innerHTML = `<h3>${SEASON_LABEL}</h3>` +
    (wins + losses + ties ? `<span class="season-record">Record: ${wins}–${losses}${ties ? '–' + ties : ''}</span>` : '');
  list.appendChild(seasonHead);

  if (upcoming.length) {
    upcoming.forEach(x => list.appendChild(buildTicket(x.g, x.d, false)));
  } else {
    const done = document.createElement('p');
    done.className = 'schedule-note';
    done.textContent = 'No upcoming games right now — check back when the next season schedule is posted.';
    list.appendChild(done);
  }

  if (past.length) {
    const head = document.createElement('div');
    head.className = 'past-results-head';
    head.innerHTML = `<h3>Past Results · ${SEASON_LABEL}</h3>`;
    list.appendChild(head);
    past.forEach(x => list.appendChild(buildTicket(x.g, x.d, true)));
  }
}

function buildTicket(g, d, isPast) {
  const ticket = document.createElement('div');
  ticket.className = 'ticket' + (isPast ? ' past' : '');
  const hasResult = g.Result && g.Result.trim().length > 0;
  const resultClass = g.Result === 'W' ? 'win' : g.Result === 'L' ? 'loss' : '';

  ticket.innerHTML = `
    <div class="date-block">
      <div class="d">${d ? d.getDate() : '--'}</div>
      <div class="m">${d ? MONTH_NAMES[d.getMonth()].slice(0,3) : ''}</div>
    </div>
    <div>
      <div class="opp">${g.HomeAway === 'Away' ? '@' : 'vs'} ${g.Opponent}</div>
      <div class="meta">
        ${hasResult
          ? `<span class="result-inline ${resultClass}">${g.Result}, ${g.Score}</span>`
          : (g.Time || '')} · ${g.Location || ''}
      </div>
    </div>
    <div class="tag">${g.HomeAway || ''}</div>
  `;
  return ticket;
}


// ---- Print: the selected team's games from today through the next 12 months ----
function printSchedule() {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const start = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
  const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate());
  const games = gamesForTeam()
    .map(g => ({ g, d: parseGameDate(g.Date) }))
    .filter(x => x.d && x.d >= start && x.d < end)
    .sort((a, b) => a.d - b.d);

  const longDate = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const rows = games.map(({ g, d }) => {
    const away = (g.HomeAway || '').toLowerCase().startsWith('a');
    return `<tr class="${away ? 'away' : 'home'}">
      <td>${esc(longDate(d))}</td>
      <td>${esc(g.Time || 'TBA')}</td>
      <td>${away ? '@' : 'vs.'} ${esc(g.Opponent || 'TBA')}</td>
      <td>${esc(g.Location || '')}</td>
      <td class="ha">${away ? 'Away' : 'Home'}</td>
    </tr>`;
  }).join('');

  const sheet = document.getElementById('printSheet');
  sheet.innerHTML = `
    <div class="print-head">
      <img src="assets/logo.png" alt="">
      <div>
        <h1>Hart Hawks Baseball · ${esc(currentTeamFilter)} Schedule</h1>
        <p>${esc(longDate(start))} – ${esc(longDate(end))} · ${games.length} game${games.length === 1 ? '' : 's'}</p>
      </div>
    </div>
    ${games.length
      ? `<table class="print-table">
           <thead><tr><th>Date</th><th>Time</th><th>Opponent</th><th>Location</th><th>H/A</th></tr></thead>
           <tbody>${rows}</tbody>
         </table>`
      : '<p>No upcoming games on the schedule yet.</p>'}
    <p class="print-foot">Home games shaded. Schedule subject to change; check harthighbaseball.com for the latest.</p>`;

  // Wait for the logo so it isn't missing from the printout
  const logo = sheet.querySelector('img');
  const go = () => window.print();
  if (logo && !logo.complete) { logo.onload = go; logo.onerror = go; } else { go(); }
}
