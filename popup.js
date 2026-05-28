// ----------
// Achievement definitions (mirrored from background.js for rendering)
// ----------

const ACHIEVEMENTS = {
  firstFocus: {
    icon: '⏰',
    name: 'First Focus',
    levels: [
      { threshold: 1, points: 10, label: 'Complete your first session' }
    ]
  },
  onFire: {
    icon: '🔥',
    name: 'On Fire',
    levels: [
      { threshold: 1,  points: 10,  label: 'Reach a 1-day streak' },
      { threshold: 10,  points: 50,  label: 'Reach a 10-day streak' },
      { threshold: 50,  points: 100, label: 'Reach a 50-day streak' },
      { threshold: 100, points: 250, label: 'Reach a 100-day streak' },
      { threshold: 365, points: 500, label: 'Reach a 365-day streak' }
    ]
  },
  nightOwl: {
    icon: '🌙',
    name: 'Night Owl',
    levels: [
      { threshold: 1,  points: 10,  label: 'Complete 1 late-night session' },
      { threshold: 10,  points: 50,  label: 'Complete 10 late-night sessions' },
      { threshold: 50,  points: 100, label: 'Complete 50 late-night sessions' },
      { threshold: 100, points: 250, label: 'Complete 100 late-night sessions' },
      { threshold: 250, points: 500, label: 'Complete 250 late-night sessions' }
    ]
  },
  earlyBird: {
    icon: '☀️',
    name: 'Early Bird',
    levels: [
      { threshold: 1,  points: 10,  label: 'Complete 1 early morning session' },
      { threshold: 10,  points: 50,  label: 'Complete 10 early morning sessions' },
      { threshold: 50,  points: 100, label: 'Complete 50 early morning sessions' },
      { threshold: 100, points: 250, label: 'Complete 100 early morning sessions' },
      { threshold: 250, points: 500, label: 'Complete 250 early morning sessions' }
    ]
  },
  hardWorker: {
    icon: '⚡',
    name: 'Hard Worker',
    levels: [
      { threshold: 1,  points: 10,  label: 'Study for 1 total hour' },
      { threshold: 5,  points: 50,  label: 'Study for 5 total hours' },
      { threshold: 10, points: 100, label: 'Study for 10 total hours' },
      { threshold: 25, points: 250, label: 'Study for 25 total hours' },
      { threshold: 50, points: 500, label: 'Study for 50 total hours' }
    ]
  },
  champion: {
    icon: '🏆',
    name: 'Champion',
    levels: [
      { threshold: 100,  points: 10,  label: 'Earn 100 total points' },
      { threshold: 500,  points: 50,  label: 'Earn 500 total points' },
      { threshold: 1000, points: 100, label: 'Earn 1,000 total points' },
      { threshold: 2500, points: 250, label: 'Earn 2,500 total points' },
      { threshold: 5000, points: 500, label: 'Earn 5,000 total points' }
    ]
  }
};

const LEVEL_LABELS = ['I', 'II', 'III', 'IV', 'V'];

// ----------
// Tab switching
// ----------

const tabs = document.querySelectorAll('.nav-tab');
const tabContents = document.querySelectorAll('.tab-content');

tabs.forEach(tab => {
  tab.addEventListener('click', () => {

    tabs.forEach(t => t.classList.remove('active'));
    tabContents.forEach(content => {
      content.classList.remove('active');
    });

    tab.classList.add('active');

    const target = tab.dataset.tab;

    document.getElementById(`tab-${target}`).classList.add('active');
  });
});

// ----------
// Timer logic
// ----------

const display = document.getElementById('display');
const minutesInput = document.getElementById('minutes');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');

function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

startBtn.addEventListener('click', () => {
  const minutes = parseInt(minutesInput.value);
  chrome.runtime.sendMessage({ type: 'START_TIMER', minutes: minutes });
});

stopBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'STOP_TIMER' });
  display.textContent = '--:--';
});

// ----------
// Level Logic
// ----------

function updateCharacterLevel(totalPoints) {
  let level = 1;
  let fpForNext = 100;
  let fpSpent = 0;

  while (totalPoints >= fpSpent + fpForNext) {
    fpSpent += fpForNext;
    level++;
    fpForNext = fpForNext + 100;
  }

  const fpIntoLevel = totalPoints - fpSpent;
  const percent = Math.round((fpIntoLevel / fpForNext) * 100);

  document.getElementById('char-level').textContent = level;
  document.getElementById('char-xp').textContent = fpIntoLevel;
  document.getElementById('char-xp-max').textContent = fpForNext;
  document.getElementById('char-level-fill').style.width = percent + '%';
}

// ----------
// Achievement rendering
// ----------

function renderAchievements(achievementProgress) {
  const list = document.getElementById('achievements-list');
  list.innerHTML = '';

  for (const [id, def] of Object.entries(ACHIEVEMENTS)) {
    const prog = achievementProgress[id] || { level: 0, progress: 0 };
    const completedLevels = prog.level;
    const rawProgress = prog.progress || 0;

    if (id === 'firstFocus') {
      const isUnlocked = completedLevels >= 1;
      const levelDef = def.levels[0];
      const el = buildAchievementEl({
        icon: def.icon,
        name: def.name,
        label: levelDef.label,
        points: levelDef.points,
        levelLabel: null,
        isUnlocked,
        progressValue: isUnlocked ? 1 : Math.min(rawProgress / levelDef.threshold, 1),
        progressText: isUnlocked ? '1 / 1' : `${rawProgress} / ${levelDef.threshold}`,
        isSingleLevel: true
      });
      list.appendChild(el);
      continue;
    }

    for (let i = 0; i < completedLevels; i++) {
      const levelDef = def.levels[i];
      const el = buildAchievementEl({
        icon: def.icon,
        name: def.name,
        label: levelDef.label,
        points: levelDef.points,
        levelLabel: LEVEL_LABELS[i],
        isUnlocked: true,
        progressValue: 1,
        progressText: `${levelDef.threshold} / ${levelDef.threshold}`,
        isSingleLevel: false
      });
      list.appendChild(el);
    }

    if (completedLevels < def.levels.length) {
      const nextIndex = completedLevels;
      const levelDef = def.levels[nextIndex];

      if (nextIndex === 0 || completedLevels > 0) {
        const fraction = Math.min(rawProgress / levelDef.threshold, 1);
        const el = buildAchievementEl({
          icon: def.icon,
          name: def.name,
          label: levelDef.label,
          points: levelDef.points,
          levelLabel: LEVEL_LABELS[nextIndex],
          isUnlocked: false,
          progressValue: fraction,
          progressText: `${formatProgressValue(rawProgress, levelDef.threshold)} / ${levelDef.threshold}`,
          isSingleLevel: false
        });
        list.appendChild(el);
      }
    }
  }
}

function formatProgressValue(val, threshold) {
  if (threshold <= 50 && !Number.isInteger(val)) {
    return val.toFixed(1);
  }
  return Math.floor(val);
}

function buildAchievementEl({ icon, name, label, points, levelLabel, isUnlocked, progressValue, progressText, isSingleLevel }) {
  const div = document.createElement('div');
  div.className = `achievement ${isUnlocked ? 'unlocked' : 'locked'}`;

  const percent = Math.round(progressValue * 100);

  div.innerHTML = `
    <div class="achievement-icon">${icon}</div>
    <div class="achievement-body">
      <div class="achievement-top">
        <div class="achievement-info">
          <span class="achievement-name">
            ${name}${levelLabel ? `<span class="achievement-level-label">${levelLabel}</span>` : ''}
          </span>
          <span class="achievement-desc">${label}</span>
        </div>
        <div class="achievement-right">
          ${isUnlocked
            ? `<div class="achievement-badge">✔</div>`
            : `<div class="achievement-points">+${points}<span class="pts-label">pts</span></div>`
          }
        </div>
      </div>
      <div class="achievement-progress-wrap">
        <div class="achievement-progress-bar">
          <div class="achievement-progress-fill ${isUnlocked ? 'complete' : ''}" style="width: ${percent}%"></div>
        </div>
        <span class="achievement-progress-text">${progressText}</span>
      </div>
    </div>
  `;

  return div;
}

// ----------
// Shop
// ----------

const SHOP_ITEMS = {
  bg_forest:     { cost: 100, type: 'background' },
  bg_night:      { cost: 500, type: 'background' },
  bg_ocean:      { cost: 1000, type: 'background' },
  outfit_Kirby: { cost: 2500, type: 'outfit' },
  outfit_eevee: { cost: 5000, type: 'outfit' },
};

function renderShop(totalPoints, ownedItems, equippedItems) {
  for (const [id, item] of Object.entries(SHOP_ITEMS)) {
    const btn = document.getElementById(`btn-${id}`);
    const card = btn && btn.closest('.shop-item');
    if (!btn || !card) continue;

    const owned = ownedItems.includes(id);
    const equipped = equippedItems[item.type] === id;
    const canAfford = totalPoints >= item.cost;

    card.classList.toggle('owned', owned && !equipped);
    card.classList.toggle('equipped', equipped);

    if (equipped) {
      btn.textContent = 'Equipped';
      btn.className = 'shop-btn equipped-btn';
      btn.disabled = false;
      btn.onclick = () => unequipItem(item.type);
    } else if (owned) {
      btn.textContent = 'Equip';
      btn.className = 'shop-btn equip-btn';
      btn.disabled = false;
      btn.onclick = () => equipItem(id, item.type);
    } else {
      btn.textContent = canAfford ? 'Buy' : `💕 ${item.cost}`;
      btn.className = 'shop-btn';
      btn.disabled = !canAfford;
      btn.onclick = () => buyItem(id, item.cost, item.type);
    }
  }
}

function buyItem(id, cost, type) {
  chrome.storage.local.get(['totalPoints', 'ownedItems', 'equippedItems'], (result) => {
    const points = result.totalPoints || 0;
    if (points < cost) return;
    const owned = result.ownedItems || [];
    if (owned.includes(id)) return;

    chrome.storage.local.set({
      totalPoints: points - cost,
      ownedItems: [...owned, id]
    });
  });
}

function equipItem(id, type) {
  chrome.storage.local.get(['equippedItems'], (result) => {
    const equipped = result.equippedItems || {};
    equipped[type] = id;
    chrome.storage.local.set({ equippedItems: equipped });
  });
}

function unequipItem(type) {
  chrome.storage.local.get(['equippedItems'], (result) => {
    const equipped = result.equippedItems || {};
    delete equipped[type];
    chrome.storage.local.set({ equippedItems: equipped });
  });
}

// ----------
// Polling for live updates
// ----------

const characterImg = document.querySelector('.character-icon img');

function updateUI(result) {
  document.getElementById('total-points').textContent = result.totalPoints || 0;
  document.getElementById('streak-count').textContent = result.streak || 0;

  if (result.timerRunning && result.timerEndTime) {
    const secondsLeft = Math.max(0, Math.round((result.timerEndTime - Date.now()) / 1000));
    display.textContent = formatTime(secondsLeft);
  } else if (!result.timerRunning && display.textContent !== '--:--') {
    display.textContent = '00:00';
  }

  const bgMap = {
    bg_forest: './icons/forest.jpg',
    bg_night:  './icons/nightsky.jpg',
    bg_ocean:  './icons/ocean.jpg',
  };
  const equippedItems = result.equippedItems || {};
  const characterDiv = document.getElementById('character');
  const equippedBg = equippedItems['background'];
  characterDiv.style.backgroundImage = equippedBg && bgMap[equippedBg]
    ? `url('${bgMap[equippedBg]}')`
    : `url('./icons/sky.png')`;

  const outfitMap = {
    outfit_Kirby: './icons/kirby.png',
    outfit_eevee: './icons/eevee.png',
  };
  const equippedOutfit = equippedItems['outfit'];
  if (equippedOutfit && outfitMap[equippedOutfit]) {
    characterImg.src = outfitMap[equippedOutfit];
  } else {
    characterImg.src = result.timerRunning
      ? './icons/character1.png'
      : './icons/character1_sleep.png';
  }

  renderShop(result.totalPoints || 0, result.ownedItems || [], equippedItems);
  renderAchievements(result.achievementProgress || {});
  updateCharacterLevel(result.totalPointsEarned || 0);
}

setInterval(() => {
  chrome.storage.local.get(
    ['timerRunning', 'timerEndTime', 'totalPoints', 'streak',
 'achievementProgress', 'ownedItems', 'equippedItems', 'totalPointsEarned'],
    updateUI
  );
}, 500);

chrome.storage.local.get(
  ['timerRunning', 'timerEndTime', 'totalPoints', 'streak',
 'achievementProgress', 'ownedItems', 'equippedItems', 'totalPointsEarned'],
  updateUI
);