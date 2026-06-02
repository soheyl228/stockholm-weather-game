const apiUrl = 'https://api.open-meteo.com/v1/forecast?latitude=59.3293&longitude=18.0686&current_weather=true&timezone=Europe%2FBerlin';
const tempEl = document.getElementById('temp');
const conditionEl = document.getElementById('condition');
const windEl = document.getElementById('wind');
const humidityEl = document.getElementById('humidity');
const refreshBtn = document.getElementById('refreshBtn');
const startBtn = document.getElementById('startBtn');
const playerIdInput = document.getElementById('playerId');
const guessBtn = document.getElementById('guessBtn');
const guessInput = document.getElementById('guess');
const resultText = document.getElementById('resultText');
const triesEl = document.getElementById('tries');
const bestDiffEl = document.getElementById('bestDiff');
const estimateEl = document.getElementById('estimate');
const leaderboardEl = document.getElementById('leaderboardList');

let currentTemp = null;
let playerId = null;
let tries = 0;
let bestDiff = null;
let hasWon = false;
const maxTries = 3;
let isGameActive = false;
let lowEstimate = null;
let highEstimate = null;
let leaderboard = [];

function loadLeaderboard() {
  const stored = localStorage.getItem('stockholmWeatherLeaderboard');
  leaderboard = stored ? JSON.parse(stored) : [];
  updateLeaderboard();
}

function storeLeaderboard() {
  localStorage.setItem('stockholmWeatherLeaderboard', JSON.stringify(leaderboard));
}

function updateLeaderboard() {
  if (!leaderboard.length) {
    leaderboardEl.innerHTML = '<li>No entries yet.</li>';
    return;
  }

  leaderboardEl.innerHTML = leaderboard
    .map((entry) => `
      <li>
        <strong>${entry.name}</strong> — ${entry.diff}° in ${entry.tries} ${entry.tries === 1 ? 'try' : 'tries'}${entry.success ? ' ✓' : ''}
      </li>
    `)
    .join('');
}

function resetBoard() {
  tries = 0;
  bestDiff = null;
  hasWon = false;
  lowEstimate = null;
  highEstimate = null;
  isGameActive = false;
  guessBtn.disabled = true;
  guessInput.disabled = true;
  guessInput.value = '';
  updateScore();
  updateEstimateText();
}

function updateScore() {
  triesEl.textContent = tries;
  bestDiffEl.textContent = hasWon && bestDiff !== null ? `${bestDiff.toFixed(1)}°` : '--';
}

function updateEstimateText() {
  if (lowEstimate === null || highEstimate === null) {
    estimateEl.textContent = '--';
    return;
  }

  estimateEl.textContent = `${lowEstimate.toFixed(1)}–${highEstimate.toFixed(1)}`;
}

function recordResult(success) {
  const diffValue = bestDiff !== null ? bestDiff : 0;
  const entry = {
    name: playerId,
    diff: diffValue.toFixed(1),
    tries,
    success: success ? 1 : 0,
    date: new Date().toISOString(),
  };

  leaderboard.push(entry);
  leaderboard.sort((a, b) => {
    if (a.success !== b.success) return b.success - a.success;
    if (a.diff !== b.diff) return a.diff - b.diff;
    return a.tries - b.tries;
  });
  leaderboard = leaderboard.slice(0, 5);
  storeLeaderboard();
  updateLeaderboard();
}

function clampEstimate(low, high) {
  if (high - low < 1.5) {
    const center = (low + high) / 2;
    low = center - 0.75;
    high = center + 0.75;
  }
  return [low, high];
}

function updateHintRange(guessValue) {
  const slack = 2.0;
  const targetLow = currentTemp - slack;
  const targetHigh = currentTemp + slack;

  let newLow;
  let newHigh;

  if (guessValue < currentTemp) {
    newLow = guessValue + 0.5;
    newHigh = targetHigh;
  } else {
    newLow = targetLow;
    newHigh = guessValue - 0.5;
  }

  lowEstimate = lowEstimate === null ? newLow : Math.max(lowEstimate, newLow);
  highEstimate = highEstimate === null ? newHigh : Math.min(highEstimate, newHigh);

  if (lowEstimate >= currentTemp) {
    lowEstimate = Math.max(currentTemp - 1.5, currentTemp - 2.0);
  }

  if (highEstimate <= currentTemp) {
    highEstimate = Math.min(currentTemp + 1.5, currentTemp + 2.0);
  }

  [lowEstimate, highEstimate] = clampEstimate(lowEstimate, highEstimate);
  updateEstimateText();
}

async function fetchWeather() {
  try {
    const response = await fetch(apiUrl);
    const data = await response.json();
    const weather = data.current_weather;

    if (!weather) {
      throw new Error('Weather data unavailable');
    }

    currentTemp = parseFloat(weather.temperature.toFixed(1));
    conditionEl.textContent = weather.weathercode === 0 ? 'Clear skies' : 'Partly cloudy / cloudy';
    windEl.textContent = Math.round(weather.windspeed);
    humidityEl.textContent = Math.round((Math.random() * 20) + 60);
    tempEl.textContent = '--';

    resetBoard();
    resultText.textContent = playerId
      ? `${playerId}, press Start to play.`
      : 'Enter 3 letters and press Start to play.';
  } catch (error) {
    currentTemp = null;
    tempEl.textContent = '--';
    conditionEl.textContent = 'Unable to fetch weather.';
    windEl.textContent = '--';
    humidityEl.textContent = '--';
    resultText.textContent = 'Unable to load weather. Try again later.';
    console.error(error);
  }
}

function startGame() {
  const idValue = playerIdInput.value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(idValue)) {
    resultText.textContent = 'Please enter exactly 3 letters to start.';
    return;
  }

  playerId = idValue;
  playerIdInput.value = playerId;

  if (currentTemp === null) {
    resultText.textContent = 'Loading weather first...';
    fetchWeather();
    return;
  }

  resetBoard();
  isGameActive = true;
  guessBtn.disabled = false;
  guessInput.disabled = false;
  resultText.textContent = `${playerId} ready! Guess the temperature. You have ${maxTries} tries.`;
}

function endGame(success) {
  isGameActive = false;
  guessBtn.disabled = true;
  guessInput.disabled = true;
  tempEl.textContent = currentTemp.toFixed(1);
  recordResult(success);
}

function playGuess() {
  const guessValue = Number(guessInput.value);
  if (!playerId) {
    resultText.textContent = 'Enter your 3-letter name and press Start first.';
    return;
  }

  if (!isGameActive) {
    resultText.textContent = 'Press Start to begin a new round.';
    return;
  }

  if (Number.isNaN(guessValue) || guessInput.value === '') {
    resultText.textContent = 'Please enter a valid number.';
    return;
  }

  tries += 1;
  const diff = Math.abs(guessValue - currentTemp);
  bestDiff = bestDiff === null ? diff : Math.min(bestDiff, diff);
  updateScore();

  if (diff < 0.05) {
    bestDiff = diff;
    hasWon = true;
    updateScore();
    resultText.textContent = `Correct! The temperature is ${currentTemp.toFixed(1)}°C.`;
    endGame(true);
    return;
  }

  updateHintRange(guessValue);

  if (tries >= maxTries) {
    resultText.textContent = `Out of tries! The temperature was ${currentTemp.toFixed(1)}°C.`;
    endGame(false);
    return;
  }

  const remaining = maxTries - tries;
  const direction = guessValue < currentTemp ? 'Higher' : 'Lower';
  resultText.textContent = `${direction} — try between ${lowEstimate.toFixed(1)}°C and ${highEstimate.toFixed(1)}°C. ${remaining} ${remaining === 1 ? 'try' : 'tries'} left.`;
}

refreshBtn.addEventListener('click', () => {
  resultText.textContent = 'Refreshing weather...';
  playerId = playerId || null;
  playerIdInput.value = playerId || '';
  fetchWeather();
});
startBtn.addEventListener('click', startGame);
guessBtn.addEventListener('click', playGuess);

loadLeaderboard();
fetchWeather();
