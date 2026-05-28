// ----------
// Achievement definitions
// ----------

const ACHIEVEMENTS = {
  firstFocus: {
    id: 'firstFocus',
    levels: [
      { threshold: 1, points: 10, label: 'Complete your first session' }
    ]
  },
  onFire: {
    id: 'onFire',
    levels: [
      { threshold: 1,  points: 10,  label: 'Reach a 1-day streak' },
      { threshold: 10,  points: 50,  label: 'Reach a 10-day streak' },
      { threshold: 50,  points: 100, label: 'Reach a 50-day streak' },
      { threshold: 100, points: 250, label: 'Reach a 100-day streak' },
      { threshold: 365, points: 500, label: 'Reach a 365-day streak' }
    ]
  },
  nightOwl: {
    id: 'nightOwl',
    levels: [
      { threshold: 1,  points: 10,  label: 'Complete 1 late-night session' },
      { threshold: 10,  points: 50,  label: 'Complete 10 late-night sessions' },
      { threshold: 50,  points: 100, label: 'Complete 50 late-night sessions' },
      { threshold: 100, points: 250, label: 'Complete 100 late-night sessions' },
      { threshold: 250, points: 500, label: 'Complete 250 late-night sessions' }
    ]
  },
  earlyBird: {
    id: 'earlyBird',
    levels: [
      { threshold: 1,  points: 10,  label: 'Complete 1 early morning session' },
      { threshold: 10,  points: 50,  label: 'Complete 10 early morning sessions' },
      { threshold: 50,  points: 100, label: 'Complete 50 early morning sessions' },
      { threshold: 100, points: 250, label: 'Complete 100 early morning sessions' },
      { threshold: 250, points: 500, label: 'Complete 250 early morning sessions' }
    ]
  },
  hardWorker: {
    id: 'hardWorker',
    levels: [
      { threshold: 1,  points: 10,  label: 'Study for 1 total hour' },
      { threshold: 5,  points: 50,  label: 'Study for 5 total hours' },
      { threshold: 10, points: 100, label: 'Study for 10 total hours' },
      { threshold: 25, points: 250, label: 'Study for 25 total hours' },
      { threshold: 50, points: 500, label: 'Study for 50 total hours' }
    ]
  },
  champion: {
    id: 'champion',
    levels: [
      { threshold: 100,  points: 10,  label: 'Earn 100 total points' },
      { threshold: 500,  points: 50,  label: 'Earn 500 total points' },
      { threshold: 1000, points: 100, label: 'Earn 1,000 total points' },
      { threshold: 2500, points: 250, label: 'Earn 2,500 total points' },
      { threshold: 5000, points: 500, label: 'Earn 5,000 total points' }
    ]
  }
};

// ----------
// Install — initialize storage
// ----------

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(null, (existing) => {
    const defaults = {
      totalPoints: 0,
      totalPointsEarned: 0,
      streak: 0,
      ownedItems: [],
      equippedItems: {},
      totalSessions: 0,
      totalMinutes: 0,
      nightOwlSessions: 0,
      earlyBirdSessions: 0,
      achievementProgress: {}
    };
    const toSet = {};
    for (const [key, val] of Object.entries(defaults)) {
      if (existing[key] === undefined) toSet[key] = val;
    }
    if (Object.keys(toSet).length > 0) {
      chrome.storage.local.set(toSet);
    }
  });
});

// ----------
// Message listener for timer control
// ----------

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'START_TIMER') startTimer(message.minutes);
  if (message.type === 'STOP_TIMER') stopTimer();
});

function startTimer(minutes) {
  chrome.storage.local.get(['timerRunning'], (result) => {
    if (result.timerRunning) return;

    const endTime = Date.now() + minutes * 60 * 1000;

    chrome.storage.local.set({
      timerRunning: true,
      timerEndTime: endTime,
      timerMinutes: minutes,
      currentSeconds: minutes * 60
    });

    chrome.alarms.create('timerDone', { when: endTime });

    chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 });
  });
}

function stopTimer() {
  chrome.alarms.clear('timerDone');
  chrome.alarms.clear('timerTick');
  chrome.storage.local.set({ timerRunning: false, currentSeconds: 0, timerEndTime: null });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'timerTick') {
    chrome.storage.local.get(['timerEndTime', 'timerRunning'], (result) => {
      if (!result.timerRunning || !result.timerEndTime) return;
      const secondsLeft = Math.max(0, Math.round((result.timerEndTime - Date.now()) / 1000));
      chrome.storage.local.set({ currentSeconds: secondsLeft });
    });
  }

  if (alarm.name === 'timerDone') {
    chrome.alarms.clear('timerTick');
    chrome.storage.local.get(['timerMinutes'], (result) => {
      chrome.storage.local.set({ timerRunning: false, currentSeconds: 0, timerEndTime: null });
      onSessionComplete(result.timerMinutes || 25);
    });
  }
});

// ----------
// Called when a session finishes
// ----------

function onSessionComplete(minutes) {
  const hour = new Date().getHours();

  chrome.storage.local.get(
    ['totalPoints', 'lastStudyDate', 'streak', 'totalSessions',
     'totalMinutes', 'nightOwlSessions', 'earlyBirdSessions', 'achievementProgress'],
    (result) => {

      // --- Base points ---
      const basePoints = Math.floor((minutes / 30) * 50);

      // --- Streak ---
      const today = new Date().toDateString();
      const yesterday = new Date(Date.now() - 86400000).toDateString();
      const lastDate = result.lastStudyDate;
      let newStreak = result.streak || 0;

      if (lastDate === today) {
        // already studied today, streak unchanged
      } else if (lastDate === yesterday) {
        newStreak++;
      } else {
        newStreak = 1;
      }

      // --- Counters ---
      const newSessions  = (result.totalSessions    || 0) + 1;
      const newMinutes   = (result.totalMinutes      || 0) + minutes;
      const newNightOwl  = (result.nightOwlSessions  || 0) + (hour >= 22 ? 1 : 0);
      const newEarlyBird = (result.earlyBirdSessions || 0) + (hour < 9  ? 1 : 0);

      const pointsBeforeBonus = (result.totalPoints || 0) + basePoints;

      // --- Check achievements ---
      const progress = result.achievementProgress || {};

      const statSnapshot = {
        totalSessions:    newSessions,
        streak:           newStreak,
        nightOwlSessions: newNightOwl,
        earlyBirdSessions: newEarlyBird,
        totalHours:       newMinutes / 60,
        totalPoints:      pointsBeforeBonus
      };

      const updatedProgress = checkAchievements(progress, statSnapshot);

      // Sum bonus points from newly unlocked levels
      let bonusPoints = 0;
      for (const id of Object.keys(ACHIEVEMENTS)) {
        const prev = (progress[id]        && progress[id].level)        || 0;
        const curr = (updatedProgress[id] && updatedProgress[id].level) || 0;
        for (let lvl = prev; lvl < curr; lvl++) {
          bonusPoints += ACHIEVEMENTS[id].levels[lvl].points;
        }
      }

      const finalPoints = pointsBeforeBonus + bonusPoints;

      // Re-run champion check now that bonus points are included
      statSnapshot.totalPoints = finalPoints;
      const finalProgress = checkAchievements(updatedProgress, statSnapshot);

      let extraChampion = 0;
      const prevC = (updatedProgress.champion && updatedProgress.champion.level) || 0;
      const currC = (finalProgress.champion   && finalProgress.champion.level)   || 0;
      for (let lvl = prevC; lvl < currC; lvl++) {
        extraChampion += ACHIEVEMENTS.champion.levels[lvl].points;
      }

      chrome.storage.local.set({
        totalPoints:        finalPoints + extraChampion,
        totalPointsEarned: (result.totalPointsEarned || 0) + basePoints + bonusPoints + extraChampion,
        streak:             newStreak,
        lastStudyDate:      today,
        totalSessions:      newSessions,
        totalMinutes:       newMinutes,
        nightOwlSessions:   newNightOwl,
        earlyBirdSessions:  newEarlyBird,
        achievementProgress: finalProgress
      });
    }
  );
}

// ----------
// Achievement checking — returns updated progress object
// ----------

function checkAchievements(progress, stats) {
  const updated = JSON.parse(JSON.stringify(progress));

  const statMap = {
    firstFocus:  stats.totalSessions,
    onFire:      stats.streak,
    nightOwl:    stats.nightOwlSessions,
    earlyBird:   stats.earlyBirdSessions,
    hardWorker:  stats.totalHours,
    champion:    stats.totalPoints
  };

  for (const [id, achievement] of Object.entries(ACHIEVEMENTS)) {
    if (!updated[id]) updated[id] = { level: 0, progress: 0 };

    const currentLevel = updated[id].level;
    const rawValue     = statMap[id];
    updated[id].progress = rawValue;

    let newLevel = currentLevel;
    for (let i = currentLevel; i < achievement.levels.length; i++) {
      if (rawValue >= achievement.levels[i].threshold) {
        newLevel = i + 1;
      } else {
        break;
      }
    }
    updated[id].level = newLevel;
  }

  return updated;
}