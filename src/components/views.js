import { SHOP_ITEMS, COMPANIONS, itemById } from '../domain/catalog.js';
import { decorationAt, isOpenCell, landSize } from '../domain/camp.js';
import { getHabitStreak, habitsForDate, isHabitComplete, levelForXP, levelProgress, localDateKey, mascotStage, dateLabel, WEEKDAYS } from '../domain/model.js';
import { gardenProgress } from '../domain/economy.js';
import { completionSeries, monthlyWeeklySeries, streakHistory, streakSummary, todayProgress } from '../domain/stats.js';
import { icon, mascotSVG } from './icons.js';

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const pages = [
  { id: 'today', label: 'Today', icon: 'home' },
  { id: 'camp', label: 'My camp', icon: 'camp' },
  { id: 'focus', label: 'Focus nook', icon: 'focus' },
  { id: 'stats', label: 'My growth', icon: 'stats' },
];

export function renderSidebar(active, state) {
  const level = levelForXP(state.profile.xp);
  const progress = levelProgress(state.profile.xp);
  return `<aside class="sidebar">
    <a class="brand" href="#today" aria-label="Mosslight home"><span class="brand-mark">${icon('sprout', 23)}</span><span>Mosslight<small>grow gently</small></span></a>
    <nav class="side-nav" aria-label="Main navigation">${pages.map((page) => `<button class="nav-link ${active === page.id ? 'is-active' : ''}" data-page="${page.id}" ${active === page.id ? 'aria-current="page"' : ''}>${icon(page.icon, 19)}<span>${page.label}</span>${page.id === 'today' ? '<span class="nav-dot" aria-hidden="true"></span>' : ''}</button>`).join('')}</nav>
    <div class="sidebar-bottom">
      <div class="sidebar-mascot">${mascotSVG(level, 'sidebar-moss')}</div>
      <p>“Small steps still count. I checked.”</p>
      <div class="level-label"><span>Forest level ${level}</span><span>${progress.xpIntoLevel}/${progress.xpForNextLevel} XP</span></div>
      <div class="xp-track"><span style="width:${Math.round(progress.ratio * 100)}%"></span></div>
      <button class="nav-link settings-link ${active === 'settings' ? 'is-active' : ''}" data-page="settings">${icon('settings', 19)}<span>Settings & backup</span></button>
    </div>
  </aside>`;
}

export function pageTitle(page) {
  return ({ today: 'Your little corner', camp: 'The camp', focus: 'A moment for you', stats: 'Look how far', settings: 'A few preferences' })[page] || 'Your little corner';
}

function habitIcon(name) {
  const map = { drop: 'drop', book: 'book', sun: 'sun', sprout: 'sprout', flower: 'flower', spark: 'spark', bird: 'bird' };
  return icon(map[name] || 'sprout', 20);
}

function renderHabitCard(habit, state, dateKey) {
  const completed = isHabitComplete(state, dateKey, habit.id);
  const streak = getHabitStreak(state, habit);
  const weekdayNames = habit.schedule.type === 'daily' ? 'Every day' : WEEKDAYS.filter((day) => habit.schedule.days.includes(day.value)).map((day) => day.short).join(' · ');
  return `<article class="habit-card ${completed ? 'is-complete' : ''}">
    <button class="habit-check ${completed ? 'checked' : ''}" data-action="toggle-habit" data-id="${esc(habit.id)}" aria-label="${completed ? 'Mark incomplete' : 'Mark complete'}: ${esc(habit.name)}" aria-pressed="${completed}">${completed ? icon('check', 18) : ''}</button>
    <div class="habit-icon">${habitIcon(habit.icon)}</div>
    <div class="habit-copy"><h3>${esc(habit.name)}</h3><p>${esc(weekdayNames)}${streak ? ` <span class="streak-dot">·</span> ${streak} day streak` : ''}</p></div>
    <button class="icon-button habit-edit" data-action="edit-habit" data-id="${esc(habit.id)}" aria-label="Edit ${esc(habit.name)}">${icon('edit', 17)}</button>
  </article>`;
}

function renderToday(state, selectedDate, collapsed) {
  const today = localDateKey();
  const progress = todayProgress(state, selectedDate);
  const dueHabits = habitsForDate(state, selectedDate);
  const allComplete = progress.due > 0 && progress.complete === progress.due;
  const isPast = selectedDate !== today;
  const level = levelForXP(state.profile.xp);
  const dialogue = allComplete
    ? 'You did the things. I will guard your excellent little momentum.'
    : progress.complete > 0
      ? 'A few kind things for yourself. Moss approves.'
      : 'One tiny promise to yourself is a lovely place to start.';
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  return `<section class="welcome-grid">
    <div class="welcome-card">
      <div class="welcome-copy"><span class="eyebrow">${dateLabel(localDateKey(), { weekday: 'long', month: 'long', day: 'numeric' })}</span><h1>${greeting}, ${esc(state.profile.name)}.</h1><p>Your only job is to begin. The rest can grow from there.</p>
      <div class="welcome-stats"><div><strong>${progress.complete}<span>/${progress.due}</span></strong><small>little wins</small></div><div><strong>${level}</strong><small>forest level</small></div><div><strong>${state.profile.coins}</strong><small>camp coins</small></div></div></div>
      <div class="welcome-moss">${mascotSVG(level)}<span class="sun-dot"></span><span class="welcome-spark">${icon('spark', 18)}</span></div>
    </div>
    <div class="quote-card"><div class="quote-illustration">${icon(allComplete ? 'flower' : 'sprout', 26)}</div><p>${esc(dialogue)}</p><span>— Moss, camp philosopher</span></div>
  </section>
  <section class="surface-card habit-section" aria-labelledby="habits-heading">
    <div class="section-head habit-head"><div><span class="eyebrow">A little at a time</span><h2 id="habits-heading">${isPast ? 'Your rhythm that day' : 'Today’s rhythm'}</h2></div>
    <div class="habit-actions"><label class="date-control">${icon('calendar', 16)}<span class="sr-only">Choose a day to edit</span><input data-field="selected-date" type="date" value="${esc(selectedDate)}" max="${today}" aria-label="Choose a day to edit past habits"></label><button class="button button-primary button-small" data-action="new-habit">${icon('plus', 16)}<span>Add habit</span></button></div></div>
    <div class="progress-line"><span style="width:${Math.round(progress.ratio * 100)}%"></span></div>
    <div class="habit-subhead"><span>${progress.complete} of ${progress.due} ${progress.due === 1 ? 'habit' : 'habits'} complete</span><button class="text-button" data-action="toggle-habit-list" aria-expanded="${!collapsed}">${collapsed ? 'Show habits' : 'Tuck list away'} ${icon(collapsed ? 'down' : 'chevron', 15)}</button></div>
    ${collapsed ? '<div class="collapsed-note">Your list is tucked in. The important part still counts.</div>' : `<div class="habit-list">${dueHabits.length ? dueHabits.map((habit) => renderHabitCard(habit, state, selectedDate)).join('') : '<div class="empty-state"><span class="empty-icon">' + icon('sprout', 22) + '</span><h3>A quiet day, on purpose.</h3><p>No habits are scheduled for this day. Add one whenever you like.</p><button class="button button-soft" data-action="new-habit">Add a habit</button></div>'}</div>`}
    ${isPast ? '<p class="history-note">You’re editing a past day. Rewards are only granted once for each habit and date.</p>' : ''}
  </section>
  <section class="below-grid">
    <article class="surface-card focus-preview"><div class="preview-icon focus-icon">${icon('focus', 22)}</div><div><span class="eyebrow">A pause that pays</span><h2>Focus nook</h2><p>Take a quiet focus break. Earn 16 coins and 20 XP when you finish.</p><button class="text-button" data-page="focus">Settle in ${icon('chevron', 15)}</button></div><div class="preview-timer">25<span>min</span></div></article>
    <article class="surface-card camp-preview"><div class="preview-icon camp-icon">${icon('camp', 22)}</div><div><span class="eyebrow">A place to grow</span><h2>Your camp</h2><p>${state.placed.length} ${state.placed.length === 1 ? 'decoration' : 'decorations'} settled in. ${state.inventory.length ? `${state.inventory.length} waiting to be placed.` : 'Room for one more little thing.'}</p><button class="text-button" data-page="camp">Visit the camp ${icon('chevron', 15)}</button></div><div class="camp-preview-art">${icon('flower', 32)}<span>${icon('sprout', 25)}</span></div></article>
  </section>`;
}

function renderCampGrid(state, selectedInstance) {
  const level = levelForXP(state.profile.xp);
  return `<div class="camp-grid" role="group" aria-label="Camp map, five by five grid">${Array.from({ length: 25 }, (_, cell) => {
    const open = isOpenCell(cell, level);
    const placed = decorationAt(state, cell);
    const item = placed ? itemById(placed.itemId) : null;
    const placeTarget = open && !placed && selectedInstance;
    const label = !open ? `Land tile ${cell + 1}, locked until level ${Math.floor(cell / 5) + 1}` : placed ? `${item.name}, placed. Activate to pick up.` : placeTarget ? `Place selected decoration in tile ${cell + 1}` : `Empty camp tile ${cell + 1}`;
    return `<button class="camp-cell ${!open ? 'is-locked' : ''} ${placed ? `has-item item-${esc(placed.itemId)}` : ''} ${placeTarget ? 'is-target' : ''}" data-cell="${cell}" ${!open ? 'disabled' : ''} aria-label="${esc(label)}" ${placed ? `data-action="pickup-item" data-instance="${esc(placed.instanceId)}"` : placeTarget ? `data-action="place-item"` : ''}>${!open ? icon('close', 13, 'lock-glyph') : placed ? `<span class="camp-object">${icon(item.icon, 28)}</span><span class="camp-object-shadow"></span>` : `<span class="grass-speck speck-${cell % 4}"></span>`}</button>`;
  }).join('')}</div>`;
}

function renderShop(state) {
  return `<div class="shop-grid">${SHOP_ITEMS.map((item) => `<article class="shop-item"><div class="shop-art art-${esc(item.id)}">${icon(item.icon, 30)}</div><div class="shop-copy"><span>${esc(item.category)}</span><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><button class="button ${state.profile.coins >= item.cost ? 'button-soft' : 'button-disabled'} buy-button" data-action="buy-item" data-id="${esc(item.id)}" ${state.profile.coins < item.cost ? 'disabled' : ''}>${icon('coin', 15)} ${item.cost}</button></div></article>`).join('')}</div>`;
}

function renderCamp(state, selectedInstance) {
  const level = levelForXP(state.profile.xp);
  const size = landSize(level);
  const gardenCoins = Math.floor(state.passive.bank);
  const nextIncome = Math.max(0, Math.ceil((1 - gardenProgress(state)) * 6));
  return `<section class="camp-heading"><div><span class="eyebrow">A little patch of somewhere</span><h1>Welcome to camp.</h1><p>Make a place that feels like you. There’s no wrong way to arrange a forest.</p></div><div class="camp-balance"><span class="coin-icon">${icon('coin', 20)}</span><div><strong>${state.profile.coins}</strong><small>camp coins</small></div></div></section>
  <section class="camp-layout"><article class="surface-card map-card"><div class="map-topline"><div><span class="eyebrow">Your clearing</span><h2>Little by little</h2></div><span class="land-chip">${icon('spark', 14)} Level ${level} · ${size} × ${size} land</span></div><div class="map-sky"><span class="map-cloud cloud-one"></span><span class="map-cloud cloud-two"></span><span class="mountain mountain-back"></span><span class="mountain mountain-front"></span><div class="map-ground">${renderCampGrid(state, selectedInstance)}</div></div>
  ${selectedInstance ? '<p class="placement-hint">Choose an open tile to settle your decoration. <button class="text-button" data-action="cancel-place">Cancel</button></p>' : '<p class="placement-hint">Tap a decoration to pick it up. Reach level 3 and 6 to find more land.</p>'}
  <div class="inventory-row"><div><strong>In your backpack</strong><span>${state.inventory.length ? 'Choose one to place' : 'Nothing waiting here yet'}</span></div>${state.inventory.length ? state.inventory.map((entry) => { const item = itemById(entry.itemId); return `<button class="inventory-item ${selectedInstance === entry.instanceId ? 'selected' : ''}" data-action="select-item" data-instance="${esc(entry.instanceId)}" aria-label="${selectedInstance === entry.instanceId ? 'Selected ' : ''}${esc(item.name)}">${icon(item.icon, 20)}<span>${esc(item.name)}</span></button>`; }).join('') : '<span class="inventory-empty">The shop has some ideas.</span>'}</div></article>
  <aside class="surface-card garden-card"><div class="garden-card-top"><span class="preview-icon garden-icon">${icon('berry', 22)}</span><span class="eyebrow">Slow, happy income</span></div><h2>Your garden</h2><p>Every berry patch grows a coin every six hours. Time away counts, too.</p><div class="garden-meter"><div><span>Growing toward the next coin</span><strong>${gardenCoins} ready</strong></div><div class="meter-track"><span style="width:${Math.round(gardenProgress(state) * 100)}%"></span></div><small>About ${nextIncome} ${nextIncome === 1 ? 'hour' : 'hours'} to go · up to 50 coins saved</small></div><button class="button ${gardenCoins ? 'button-primary' : 'button-disabled'} collect-button" data-action="collect-garden" ${gardenCoins ? '' : 'disabled'}>${icon('coin', 17)} Collect ${gardenCoins} coins</button><div class="moss-tip">${mascotSVG(level, 'garden-moss')}<p>“I’m not saying I’m a professional gardener. I’m just saying the berries are excellent.”</p></div></aside></section>
  <section class="surface-card shop-section"><div class="section-head"><div><span class="eyebrow">No real money, ever</span><h2>The little shop</h2></div><span class="shop-note">Everything costs camp coins you earn here.</span></div>${renderShop(state)}</section><section class="surface-card companion-collection"><div class="section-head"><div><span class="eyebrow">A little company</span><h2>Forest friends</h2></div><span class="shop-note">A tiny chance to meet one with every habit or focus reward.</span></div><div class="companion-grid">${COMPANIONS.map((companion) => { const found = state.profile.companions.includes(companion.id); return `<article class="companion-card ${found ? 'is-found' : 'is-hidden'}"><span class="companion-face" aria-hidden="true">${found ? companion.emoji : '？'}</span><div><strong>${found ? esc(companion.name) : 'A shy friend'}</strong><small>${found ? esc(companion.title) : 'Keep tending your habits to meet them.'}</small></div>${found ? '<span class="found-check" aria-label="Unlocked">✓</span>' : ''}</article>`; }).join('')}</div></section>`;
}

function renderFocus(state, timer) {
  const total = timer.duration * 60;
  const progress = total ? Math.max(0, Math.min(1, timer.remaining / total)) : 0;
  const circumference = 2 * Math.PI * 87;
  const offset = circumference * (1 - progress);
  const mm = String(Math.floor(timer.remaining / 60)).padStart(2, '0');
  const ss = String(timer.remaining % 60).padStart(2, '0');
  return `<section class="focus-layout"><div class="focus-intro"><span class="eyebrow">A soft place to land</span><h1>One thing at a time.</h1><p>Pick one small thing. Let the rest wait kindly outside.</p><div class="focus-reward"><span class="reward-spark">${icon('spark', 19)}</span><span><strong>Finish a session, find 16 dew-coins</strong><small>And 20 little XP. Moss is rooting for you.</small></span></div></div>
    <article class="surface-card timer-card"><div class="timer-tabs" role="group" aria-label="Timer length">${[15, 25, 45].map((minutes) => `<button class="timer-tab ${timer.duration === minutes ? 'selected' : ''}" data-action="set-duration" data-minutes="${minutes}" ${timer.running ? 'disabled' : ''} aria-pressed="${timer.duration === minutes}">${minutes} min</button>`).join('')}</div><div class="timer-custom"><label for="customFocusMinutes">Custom minutes</label><input id="customFocusMinutes" data-field="custom-focus-minutes" type="number" min="5" max="90" step="5" value="${timer.duration}" ${timer.running ? 'disabled' : ''}/><button class="button button-outline" data-action="set-custom-duration" ${timer.running ? 'disabled' : ''}>Set</button></div><div class="timer-dial" role="timer" aria-label="${mm} minutes ${ss} seconds remaining"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="timer-track" cx="100" cy="100" r="87"></circle><circle class="timer-progress" cx="100" cy="100" r="87" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle></svg><div class="timer-digits"><strong>${mm}:${ss}</strong><span>${timer.running ? 'A little focus' : timer.remaining === 0 ? 'Lovely work' : 'Ready when you are'}</span></div></div><div class="timer-actions">${timer.running ? `<button class="button button-soft" data-action="pause-timer">${icon('pause', 17)} Pause</button>` : `<button class="button button-primary" data-action="start-timer">${icon('play', 17)} ${timer.remaining < total ? 'Keep going' : 'Begin gently'}</button>`}<button class="icon-button reset-button" data-action="reset-timer" aria-label="Reset timer">${icon('reset', 18)}</button></div><p class="timer-hint">${timer.running ? 'The timer keeps going while you wander around the app.' : 'No rush. Your timer will be right here.'}</p></article></section><section class="focus-bottom"><div class="focus-note"><span>${icon('sun', 20)}</span><div><strong>A tiny permission slip</strong><p>It’s okay if you get distracted. Coming back is part of focus.</p></div></div><div class="focus-companions"><span class="eyebrow">On the team</span><div>${state.profile.companions.map((id) => { const companion = id === 'moss' ? { name: 'Moss', title: 'Tiny forest pal' } : COMPANIONS.find((entry) => entry.id === id); return `<span class="companion-pill">${icon(id === 'moth' ? 'spark' : id === 'snail' ? 'sprout' : id === 'mushroom' ? 'flower' : 'sprout', 15)}<span>${esc(companion?.name || 'Forest friend')}</span></span>`; }).join('')}</div></div></section>`;
}

function renderStats(state, range, tableOpen) {
  const days = range === 30 ? monthlyWeeklySeries(state) : completionSeries(state, 7);
  const history = streakHistory(state, 30);
  const summary = streakSummary(state);
  const max = Math.max(1, ...days.map((day) => day.due));
  const pct = Math.max(0, summary.weeklyRate);
  const chart = `<div class="chart-scroll"><div class="completion-chart ${range === 30 ? 'month-chart' : ''}" role="img" aria-label="${range}-day habit completion chart. ${days.reduce((sum, day) => sum + day.completed, 0)} habits completed.">
    <div class="chart-y-axis"><span>${max}</span><span>0</span></div><div class="chart-plot"><div class="chart-grid-line top-line"></div><div class="chart-grid-line mid-line"></div><div class="chart-baseline"></div><div class="chart-columns">${days.map((day) => { const height = Math.max(day.completed ? 6 : 0, Math.round((day.completed / max) * 100)); const label = range === 30 ? `${day.day}: ${day.completed} of ${day.due} habits completed` : `${dayLabel(day.key, range)}: ${day.completed} of ${day.due} habits completed`; return `<button class="chart-column" style="--bar-height:${height}%" data-tooltip="${esc(label)}" aria-label="${esc(label)}" title="${esc(label)}"><span class="bar-value">${range === 7 ? day.completed : ''}</span><span class="chart-bar"><i></i></span><span class="chart-day">${esc(day.day)}</span></button>`; }).join('')}</div></div></div></div>`;
  const table = `<div class="chart-table-wrap"><table class="chart-table"><caption class="sr-only">${range === 7 ? 'Habit completions for the last 7 days' : 'Habit completions by week for this month'}</caption><thead><tr><th scope="col">Day</th><th scope="col">Completed</th><th scope="col">Scheduled</th></tr></thead><tbody>${days.slice().reverse().map((day) => `<tr><th scope="row">${esc(dateLabel(day.key))}</th><td>${day.completed}</td><td>${day.due}</td></tr>`).join('')}</tbody></table></div>`;
  const streaks = state.habits.map((habit) => ({ habit, streak: getHabitStreak(state, habit) })).sort((a, b) => b.streak - a.streak);
  return `<section class="stats-intro"><span class="eyebrow">Progress, not perfection</span><h1>Look at you, growing.</h1><p>Every mark is something you did for yourself. That matters.</p></section>
  <div class="stats-range-row"><div class="range-tabs" role="group" aria-label="Chart date range">${[7, 30].map((count) => `<button class="range-tab ${range === count ? 'selected' : ''}" data-action="set-range" data-days="${count}" aria-pressed="${range === count}">${count === 7 ? 'This week' : 'This month'}</button>`).join('')}</div><button class="text-button table-toggle" data-action="toggle-chart-table" aria-expanded="${tableOpen}">${tableOpen ? 'Hide data table' : 'View data table'}</button></div>
  <section class="surface-card stats-chart-card"><div class="section-head chart-heading"><div><span class="eyebrow">A little consistency goes a long way</span><h2>${range === 7 ? 'The last 7 days' : 'This month, by week'}</h2></div><span class="chart-key"><i></i> Habits completed</span></div><div class="chart-summary"><strong>${days.reduce((sum, day) => sum + day.completed, 0)}</strong><span>habits completed in this view</span></div>${chart}${tableOpen ? table : ''}</section>
  <section class="stats-summary-grid"><article class="surface-card stat-card"><span class="stat-icon streak-stat">${icon('spark', 18)}</span><strong>${summary.longest}</strong><span>longest active-day run</span></article><article class="surface-card stat-card"><span class="stat-icon week-stat">${icon('calendar', 18)}</span><strong>${summary.weeklyCount}</strong><span>habits done this week</span></article><article class="surface-card stat-card"><span class="stat-icon rate-stat">${icon('flower', 18)}</span><strong>${pct}%</strong><span>of scheduled habits this week</span></article></section>
  <section class="surface-card streak-history-card"><div class="section-head"><div><span class="eyebrow">The small things add up</span><h2>Your last 30 days</h2></div><span class="heat-legend"><span>Less</span><i aria-hidden="true"></i><span>More</span></span></div><div class="streak-history-grid" role="group" aria-label="Habit completion history for the past 30 days">${history.map((day) => { const label = day.due ? `${dayLabel(day.key, 30)}: ${day.completed} of ${day.due} habits, ${day.rate}%` : `${dayLabel(day.key, 30)}: no habits scheduled`; return `<button class="history-day ${day.due ? '' : 'no-habits'}" style="--heat:${day.rate}" title="${esc(label)}" aria-label="${esc(label)}"></button>`; }).join('')}</div><details class="history-details"><summary>Read the daily numbers</summary><div class="chart-table-wrap"><table class="chart-table"><thead><tr><th scope="col">Date</th><th scope="col">Completed</th><th scope="col">Scheduled</th><th scope="col">Rate</th></tr></thead><tbody>${history.slice().reverse().map((day) => `<tr><th scope="row">${esc(dateLabel(day.key))}</th><td>${day.completed}</td><td>${day.due}</td><td>${day.due ? `${day.rate}%` : '—'}</td></tr>`).join('')}</tbody></table></div></details></section>
  <section class="surface-card streak-section"><div class="section-head"><div><span class="eyebrow">Your tiny traditions</span><h2>Habit streaks</h2></div><span class="muted-copy">A streak is a story, not a score.</span></div>${streaks.length ? `<div class="streak-list">${streaks.map(({ habit, streak }) => `<div class="streak-row"><span class="streak-icon">${habitIcon(habit.icon)}</span><span class="streak-name">${esc(habit.name)}</span><strong>${streak} <small>${streak === 1 ? 'day' : 'days'}</small></strong></div>`).join('')}</div>` : '<p class="empty-copy">Your first habit is waiting to be planted.</p>'}</section>`;
}

function dayLabel(key, range) {
  const date = new Date(`${key}T12:00:00`);
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

function renderSettings(state) {
  return `<section class="settings-intro"><span class="eyebrow">Your garden, your rules</span><h1>A few preferences.</h1><p>Your progress stays right here on this device. No account, ads, or subscriptions.</p></section>
  <div class="settings-list">
    <section class="surface-card settings-card"><div class="settings-card-icon">${icon('sprout', 20)}</div><div class="settings-card-main"><h2>What should Moss call you?</h2><p>Just a name for the little hello on your home screen.</p><form data-form="profile" class="profile-form"><label for="profileName">Your name</label><div class="inline-form"><input id="profileName" name="name" maxlength="24" value="${esc(state.profile.name)}" required /><button class="button button-soft" type="submit">Save name</button></div></form></div></section>
    <section class="surface-card settings-card"><div class="settings-card-icon">${icon('bell', 20)}</div><div class="settings-card-main"><h2>A gentle daily reminder</h2><p>Browser notifications work while Mosslight is open. They’re optional and can be turned off any time.</p><div class="reminder-controls"><label class="switch-label"><input type="checkbox" data-field="reminder-enabled" ${state.reminders.enabled ? 'checked' : ''} /><span class="switch-ui"></span><span>Send me a nudge</span></label><label class="time-label" for="reminderTime">At <input id="reminderTime" data-field="reminder-time" type="time" value="${esc(state.reminders.time)}" /></label></div><span class="settings-note">A browser limitation: reminders only fire while this app is open. No server or tracking is involved.</span></div></section>
    <section class="surface-card settings-card"><div class="settings-card-icon">${icon('export', 20)}</div><div class="settings-card-main"><h2>Back up your garden</h2><p>Export a copy of your habits, coins, and camp, or bring a backup back in.</p><div class="backup-actions"><button class="button button-soft" data-action="export-data">${icon('export', 16)} Export my data</button><button class="button button-outline" data-action="import-data">Import a backup</button><input type="file" accept="application/json,.json" data-field="backup-file" class="sr-only" /></div><span class="settings-note">Your backup is a plain JSON file that stays on your device.</span></div></section>
    <section class="privacy-note"><span>${icon('spark', 18)}</span><p><strong>Private by nature.</strong> Mosslight stores data in this browser’s local storage. Clear your browser data and your garden goes with it, so an occasional backup is a kind idea.</p></section>
  </div>`;
}

export function renderPage(page, state, options = {}) {
  if (page === 'camp') return renderCamp(state, options.selectedInstance);
  if (page === 'focus') return renderFocus(state, options.timer);
  if (page === 'stats') return renderStats(state, options.range || 7, options.tableOpen || false);
  if (page === 'settings') return renderSettings(state);
  return renderToday(state, options.selectedDate || localDateKey(), options.collapsed || false);
}

export function renderMobileNav(active) {
  return `<nav class="mobile-nav" aria-label="Main navigation">${pages.map((page) => `<button data-page="${page.id}" class="mobile-nav-link ${active === page.id ? 'is-active' : ''}" ${active === page.id ? 'aria-current="page"' : ''}>${icon(page.icon, 20)}<span>${page.label}</span></button>`).join('')}<button data-page="settings" class="mobile-nav-link ${active === 'settings' ? 'is-active' : ''}" ${active === 'settings' ? 'aria-current="page"' : ''}>${icon('settings', 20)}<span>Settings</span></button></nav>`;
}

export function renderModal({ habit, error = '' } = {}) {
  const editing = Boolean(habit);
  const selectedDays = habit?.schedule?.days || [1, 2, 3, 4, 5];
  const selectedIcon = habit?.icon || 'sprout';
  return `<div class="modal-backdrop" data-action="close-modal-backdrop"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="habitModalTitle"><div class="modal-head"><div><span class="eyebrow">A promise to yourself</span><h2 id="habitModalTitle">${editing ? 'Tend this habit' : 'Plant a new habit'}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close dialog">${icon('close', 19)}</button></div>
    <form data-form="habit" novalidate><input type="hidden" name="id" value="${esc(habit?.id || '')}"/><label class="field-label" for="habitName">What would you like to do?</label><input class="text-input" id="habitName" name="name" maxlength="50" placeholder="e.g. Step outside for a minute" value="${esc(habit?.name || '')}" required/><div class="field-label icon-field-label">Pick a little icon</div><div class="icon-picker" role="radiogroup" aria-label="Habit icon">${['sprout', 'drop', 'book', 'sun', 'flower', 'spark', 'bird'].map((id) => `<label class="icon-choice ${selectedIcon === id ? 'chosen' : ''}"><input type="radio" name="icon" value="${id}" ${selectedIcon === id ? 'checked' : ''}/>${icon(id, 19)}<span>${id}</span></label>`).join('')}</div><fieldset class="schedule-fieldset"><legend class="field-label">When should it show up?</legend><label class="radio-line"><input type="radio" name="scheduleType" value="daily" ${!habit || habit.schedule.type === 'daily' ? 'checked' : ''}/><span>Every day</span></label><label class="radio-line"><input type="radio" name="scheduleType" value="weekdays" ${habit?.schedule?.type === 'weekdays' ? 'checked' : ''}/><span>Choose days</span></label><div class="weekday-picker">${WEEKDAYS.map((day) => `<label class="weekday-choice"><input type="checkbox" name="days" value="${day.value}" ${selectedDays.includes(day.value) ? 'checked' : ''}/><span>${day.short}</span><span class="sr-only">${day.label}</span></label>`).join('')}</div></fieldset>${error ? `<p class="form-error" role="alert">${esc(error)}</p>` : ''}<div class="modal-actions"><button class="button button-outline" type="button" data-action="close-modal">Cancel</button>${editing ? `<button class="button button-danger" type="button" data-action="delete-habit" data-id="${esc(habit.id)}">Delete</button>` : ''}<button class="button button-primary" type="submit">${editing ? 'Save changes' : 'Plant habit'}</button></div></form></section></div>`;
}

export function renderShell(page, state, options = {}) {
  const heading = pageTitle(page);
  return `<div class="app-shell">${renderSidebar(page, state)}<main class="main-area"><header class="topbar"><div><span class="eyebrow">Mosslight</span><div class="topbar-title">${esc(heading)}</div></div><div class="topbar-actions"><span class="today-chip">${icon('calendar', 15)} ${dateLabel(localDateKey(), { weekday: 'short', month: 'short', day: 'numeric' })}</span><div class="coin-pill" aria-label="${state.profile.coins} camp coins">${icon('coin', 17)}<strong>${state.profile.coins}</strong></div><button class="avatar-button" data-page="settings" aria-label="Open settings"><span>${esc((state.profile.name || 'A').charAt(0).toUpperCase())}</span></button></div></header><div class="page-content" id="pageContent" tabindex="-1">${renderPage(page, state, options)}</div></main></div>${renderMobileNav(page)}<div id="modalHost"></div><div id="toastRegion" class="toast-region" aria-live="polite" aria-atomic="true"></div><div id="chartTooltip" class="chart-tooltip" role="status" hidden></div>`;
}
