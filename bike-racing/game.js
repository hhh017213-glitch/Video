(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const canvas = byId('game-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const menu = byId('menu');
  const hud = byId('hud');
  const pauseScreen = byId('pause-screen');
  const resultsScreen = byId('results-screen');
  const touchControls = byId('touch-controls');
  const raceMessage = byId('race-message');
  const speedValue = byId('speed-value');
  const gearValue = byId('gear-value');
  const lapValue = byId('lap-value');
  const positionValue = byId('position-value');
  const timeValue = byId('time-value');
  const lapTimeValue = byId('lap-time-value');
  const bestLapValue = byId('best-lap-value');
  const weatherValue = byId('weather-value');
  const soundButton = byId('sound-button');

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (value, divisor) => ((value % divisor) + divisor) % divisor;
  const easeIn = (a, b, percent) => a + (b - a) * percent * percent;
  const mix = (a, b, t) => a.map((value, index) => lerp(value, b[index], clamp(t, 0, 1)));
  const rgba = (color, alpha = 1) => `rgba(${Math.round(color[0])},${Math.round(color[1])},${Math.round(color[2])},${alpha})`;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return '—';
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const millis = Math.floor((seconds % 1) * 1000);
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
  }

  function ordinal(value) {
    const mod100 = value % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
    return `${value}${value % 10 === 1 ? 'st' : value % 10 === 2 ? 'nd' : value % 10 === 3 ? 'rd' : 'th'}`;
  }

  function loadBestLap() {
    try {
      return Number(localStorage.getItem('apex-rider-best-lap')) || null;
    } catch {
      return null;
    }
  }

  function saveBestLap(value) {
    try {
      localStorage.setItem('apex-rider-best-lap', String(value));
    } catch {
      return;
    }
  }

  let width = 1;
  let height = 1;
  let ambientTime = 0;
  let messageTimer = 0;
  let currentHorizon = [186, 230, 253];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, window.innerWidth);
    height = Math.max(1, window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();

  const segmentLength = 300;
  const rumbleLength = 3;
  const roadWidth = 2000;
  const lanes = 3;
  const cameraHeight = 1100;
  const fieldOfView = 100;
  const cameraDepth = 1 / Math.tan((fieldOfView / 2) * Math.PI / 320);
  const playerZ = cameraHeight * cameraDepth;
  const drawDistance = 240;
  const fogDensity = 4;
  const maxSpeed = segmentLength * 32;
  const totalLaps = 3;
  const segments = [];

  function lastY() {
    return segments.length ? segments[segments.length - 1].p2.world.y : 0;
  }

  function addSegment(curve, y) {
    const index = segments.length;
    const y1 = lastY();
    const y2 = y1 + y;
    segments.push({
      index,
      curve,
      p1: { world: { x: 0, y: y1, z: index * segmentLength } },
      p2: { world: { x: 0, y: y2, z: (index + 1) * segmentLength } },
      color: Math.floor(index / rumbleLength) % 2 ? 'light' : 'dark',
      fog: 1,
      clip: 0,
      objects: []
    });
  }

  function addRoad(enter, hold, leave, curve, y) {
    const startCurve = curve;
    const startY = y;
    for (let i = 0; i < enter; i++) addSegment(easeIn(0, startCurve, i / enter), easeIn(0, startY, i / enter));
    for (let i = 0; i < hold; i++) addSegment(startCurve, startY);
    for (let i = 0; i < leave; i++) addSegment(easeIn(startCurve, 0, i / leave), easeIn(startY, 0, i / leave));
  }

  const trackSections = [
    [20, 30, 20, 0, 0],
    [20, 40, 20, 2, 8],
    [20, 30, 20, -2, -8],
    [15, 25, 15, 3.4, 14],
    [15, 25, 15, -3.4, -14],
    [25, 35, 25, 1.2, 0],
    [20, 30, 20, -2.6, 10],
    [20, 35, 20, 2.6, -10],
    [18, 28, 18, 3.8, 16],
    [18, 28, 18, -3.8, -16],
    [25, 40, 25, 0.8, 0],
    [20, 30, 20, -1.8, 8]
  ];

  let sectionIndex = 0;
  while (segments.length < 520) {
    const section = trackSections[sectionIndex % trackSections.length];
    addRoad(...section);
    sectionIndex++;
  }
  addRoad(30, 30, 30, 0, 0);

  const trackLength = segments.length * segmentLength;

  segments.forEach((segment, index) => {
    if (index % 8 === 0) {
      const side = index % 16 === 0 ? -1 : 1;
      segment.objects.push({ type: 'tree', offset: side * (1.35 + (Math.sin(index * 12.9898) + 1) * 0.35), size: 0.8 + (Math.sin(index * 4.1) + 1) * 0.18 });
    }
    if (index % 19 === 0) {
      const side = index % 38 === 0 ? 1 : -1;
      segment.objects.push({ type: 'sign', offset: side * 1.18, size: 1 });
    }
  });

  function findSegment(distance) {
    const wrapped = mod(distance, trackLength);
    return segments[Math.floor(wrapped / segmentLength) % segments.length];
  }

  function segmentPercent(distance) {
    return mod(distance, segmentLength) / segmentLength;
  }

  function project(point, cameraX, cameraY, cameraZ) {
    if (!point.camera) point.camera = {};
    if (!point.screen) point.screen = {};
    point.camera.x = (point.world.x || 0) - cameraX;
    point.camera.y = (point.world.y || 0) - cameraY;
    point.camera.z = (point.world.z || 0) - cameraZ;
    point.screen.scale = cameraDepth / point.camera.z;
    point.screen.x = Math.round(width / 2 + point.screen.scale * point.camera.x * width / 2);
    point.screen.y = Math.round(height / 2 - point.screen.scale * point.camera.y * height / 2);
    point.screen.world = point.camera.z;
  }

  const state = {
    mode: 'menu',
    pausedFrom: 'racing',
    position: 0,
    speed: 2400,
    playerX: 0,
    lap: 1,
    raceTime: 0,
    lapTime: 0,
    countdown: 3,
    countdownNumber: 3,
    topSpeed: 0,
    bestLap: loadBestLap(),
    finishTime: 0,
    finishPosition: 1,
    weatherChoice: 'dynamic',
    weatherTimer: 0,
    weatherIndex: 0,
    sound: true
  };

  const keys = { left: false, right: false, accelerate: false, brake: false };
  const weather = { mode: 'clear', cloud: 0.12, rain: 0, wet: 0, targetCloud: 0.12, targetRain: 0, targetWet: 0 };
  const weatherPresets = {
    clear: { cloud: 0.12, rain: 0, wet: 0 },
    cloudy: { cloud: 0.74, rain: 0, wet: 0.24 },
    rain: { cloud: 0.96, rain: 1, wet: 1 }
  };

  const aiRacers = [
    { name: 'Vortex', color: '#f59e0b', skill: 0.94, baseLane: -0.42, lane: -0.42, seed: 1.3, position: 0, speed: 0, lap: 1, finished: false, finishTime: 0 },
    { name: 'Nyx', color: '#22d3ee', skill: 0.86, baseLane: 0.46, lane: 0.46, seed: 3.7, position: 0, speed: 0, lap: 1, finished: false, finishTime: 0 },
    { name: 'Blaze', color: '#a78bfa', skill: 0.9, baseLane: 0.05, lane: 0.05, seed: 5.1, position: 0, speed: 0, lap: 1, finished: false, finishTime: 0 }
  ];

  const clouds = Array.from({ length: 14 }, (_, index) => ({
    x: Math.random(),
    y: 0.07 + Math.random() * 0.27,
    scale: 0.55 + Math.random() * 1.15,
    speed: 0.002 + Math.random() * 0.004,
    shade: index % 3
  }));

  const rainDrops = Array.from({ length: 240 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: 0.75 + Math.random() * 0.85,
    length: 0.018 + Math.random() * 0.035
  }));

  const sprayParticles = [];

  function setWeather(mode, immediate = false) {
    const preset = weatherPresets[mode];
    weather.mode = mode;
    weather.targetCloud = preset.cloud;
    weather.targetRain = preset.rain;
    weather.targetWet = preset.wet;
    if (immediate) {
      weather.cloud = preset.cloud;
      weather.rain = preset.rain;
      weather.wet = preset.wet;
    }
  }

  function showMessage(text, duration = 1) {
    raceMessage.textContent = text;
    messageTimer = duration;
  }

  function playerDistance() {
    return (state.lap - 1) * trackLength + state.position;
  }

  function aiDistance(racer) {
    return (racer.lap - 1) * trackLength + racer.position;
  }

  function racePosition() {
    const distance = playerDistance();
    const ahead = aiRacers.filter((racer) => racer.finished || aiDistance(racer) > distance).length;
    return ahead + 1;
  }

  function resetRace() {
    state.position = 0;
    state.speed = 0;
    state.playerX = 0;
    state.lap = 1;
    state.raceTime = 0;
    state.lapTime = 0;
    state.countdown = 3;
    state.countdownNumber = 3;
    state.topSpeed = 0;
    state.finishTime = 0;
    state.finishPosition = 1;
    state.weatherTimer = 0;
    state.weatherIndex = 0;
    keys.left = false;
    keys.right = false;
    keys.accelerate = false;
    keys.brake = false;
    const offsets = [1800, -1200, 3200];
    aiRacers.forEach((racer, index) => {
      racer.position = playerZ + offsets[index];
      racer.speed = maxSpeed * 0.42;
      racer.lane = racer.baseLane;
      racer.lap = 1;
      racer.finished = false;
      racer.finishTime = 0;
    });
    sprayParticles.length = 0;
    const initialWeather = state.weatherChoice === 'dynamic' ? 'clear' : state.weatherChoice;
    setWeather(initialWeather, true);
  }

  function startRace() {
    resetRace();
    state.mode = 'countdown';
    menu.classList.add('hidden');
    resultsScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    touchControls.classList.remove('hidden');
    showMessage('3', 1);
    initializeAudio();
  }

  function backToMenu() {
    state.mode = 'menu';
    state.speed = 2400;
    state.playerX = 0;
    menu.classList.remove('hidden');
    hud.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    resultsScreen.classList.add('hidden');
    touchControls.classList.add('hidden');
    raceMessage.textContent = '';
    messageTimer = 0;
  }

  function completeLap() {
    const completedLap = state.lapTime;
    if (!state.bestLap || completedLap < state.bestLap) {
      state.bestLap = completedLap;
      saveBestLap(completedLap);
    }
    state.lap++;
    state.lapTime = 0;
    if (state.lap > totalLaps) {
      finishRace();
    } else {
      showMessage(`LAP ${state.lap}`, 1.4);
    }
  }

  function finishRace() {
    state.mode = 'finished';
    state.finishTime = state.raceTime;
    state.finishPosition = 1 + aiRacers.filter((racer) => racer.finished && racer.finishTime < state.finishTime).length;
    state.speed = 0;
    byId('result-title').textContent = state.finishPosition === 1 ? 'Victory' : state.finishPosition <= 3 ? 'Podium finish' : 'Race complete';
    byId('result-position').textContent = ordinal(state.finishPosition);
    byId('result-time').textContent = formatTime(state.finishTime);
    byId('result-best-lap').textContent = formatTime(state.bestLap);
    byId('result-top-speed').textContent = `${Math.round(state.topSpeed / maxSpeed * 320)} km/h`;
    hud.classList.add('hidden');
    touchControls.classList.add('hidden');
    resultsScreen.classList.remove('hidden');
  }

  function togglePause() {
    if (state.mode === 'racing' || state.mode === 'countdown') {
      state.pausedFrom = state.mode;
      state.mode = 'paused';
      pauseScreen.classList.remove('hidden');
      touchControls.classList.add('hidden');
    } else if (state.mode === 'paused') {
      state.mode = state.pausedFrom;
      pauseScreen.classList.add('hidden');
      touchControls.classList.remove('hidden');
    }
  }

  function updatePlayer(dt) {
    const speedRatio = state.speed / maxSpeed;
    if (keys.accelerate) state.speed += maxSpeed * 0.34 * dt;
    else state.speed -= maxSpeed * 0.075 * dt;
    if (keys.brake) state.speed -= maxSpeed * 0.82 * dt;

    const offRoad = Math.abs(state.playerX) > 1;
    if (offRoad) state.speed -= maxSpeed * 0.48 * dt;
    state.speed = clamp(state.speed, 0, maxSpeed);

    const steering = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const steeringRate = 0.98 * (0.22 + speedRatio * 0.78);
    state.playerX += steering * steeringRate * dt;
    const playerSegment = findSegment(state.position + playerZ);
    state.playerX -= playerSegment.curve * speedRatio * 0.105 * dt;
    state.playerX = clamp(state.playerX, -1.35, 1.35);

    state.position += state.speed * dt;
    state.topSpeed = Math.max(state.topSpeed, state.speed);
    if (state.position >= trackLength) {
      state.position -= trackLength;
      completeLap();
    }
  }

  function updateAI(dt) {
    aiRacers.forEach((racer) => {
      if (racer.finished) return;
      const difference = playerDistance() - aiDistance(racer);
      const rubberBand = clamp(difference / trackLength, -1, 1) * maxSpeed * 0.16;
      const targetSpeed = maxSpeed * (0.67 + racer.skill * 0.23) + rubberBand;
      const acceleration = targetSpeed > racer.speed ? maxSpeed * 0.42 : -maxSpeed * 0.65;
      racer.speed = clamp(racer.speed + acceleration * dt, 0, maxSpeed);
      racer.position += racer.speed * dt;
      racer.lane = clamp(racer.baseLane + Math.sin(state.raceTime * 0.42 + racer.seed) * 0.2, -0.82, 0.82);
      if (racer.position >= trackLength) {
        racer.position -= trackLength;
        racer.lap++;
        if (racer.lap > totalLaps) {
          racer.finished = true;
          racer.finishTime = state.raceTime;
        }
      }
    });
  }

  function checkCollisions(dt) {
    aiRacers.forEach((racer) => {
      if (racer.finished) return;
      let relative = racer.position - state.position;
      if (relative < -trackLength / 2) relative += trackLength;
      if (relative > trackLength / 2) relative -= trackLength;
      const longitudinal = Math.abs(relative - playerZ);
      const lateral = Math.abs(racer.lane - state.playerX);
      if (longitudinal < 420 && lateral < 0.16) {
        state.speed = Math.max(0, state.speed - maxSpeed * 0.9 * dt);
        state.playerX += (state.playerX - racer.lane) * dt * 2.4;
      }
    });
  }

  function updateWeather(dt) {
    if (state.weatherChoice === 'dynamic' && (state.mode === 'racing' || state.mode === 'countdown' || state.mode === 'menu')) {
      state.weatherTimer += dt;
      if (state.weatherTimer >= 34) {
        state.weatherTimer = 0;
        const cycle = ['clear', 'cloudy', 'rain', 'cloudy'];
        state.weatherIndex = (state.weatherIndex + 1) % cycle.length;
        setWeather(cycle[state.weatherIndex]);
      }
    }
    const blend = 1 - Math.exp(-dt * 0.42);
    weather.cloud = lerp(weather.cloud, weather.targetCloud, blend);
    weather.rain = lerp(weather.rain, weather.targetRain, blend);
    weather.wet = lerp(weather.wet, weather.targetWet, blend);
  }

  function updateAmbient(dt) {
    clouds.forEach((cloud) => {
      cloud.x += cloud.speed * dt * (0.35 + weather.cloud);
      if (cloud.x > 1.15) cloud.x = -0.15;
    });
    rainDrops.forEach((drop) => {
      drop.y += drop.speed * dt * (0.35 + weather.rain * 0.9);
      drop.x += dt * 0.035 * weather.rain;
      if (drop.y > 1.08) {
        drop.y = -0.08;
        drop.x = Math.random();
      }
      if (drop.x > 1.08) drop.x = -0.08;
    });
  }

  function updateSpray(dt) {
    const offRoad = Math.abs(state.playerX) > 1;
    const shouldEmit = state.mode === 'racing' && state.speed > maxSpeed * 0.12 && (weather.wet > 0.25 || offRoad);
    if (shouldEmit && Math.random() < dt * 42) {
      sprayParticles.push({
        x: width / 2 + (Math.random() - 0.5) * 90,
        y: height * 0.93,
        vx: (Math.random() - 0.5) * 150,
        vy: -60 - Math.random() * 130,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: 2 + Math.random() * 5
      });
    }
    for (let i = sprayParticles.length - 1; i >= 0; i--) {
      const particle = sprayParticles[i];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 240 * dt;
      if (particle.life <= 0) sprayParticles.splice(i, 1);
    }
    if (sprayParticles.length > 180) sprayParticles.splice(0, sprayParticles.length - 180);
  }

  function updateMessage(dt) {
    if (messageTimer > 0) {
      messageTimer -= dt;
      if (messageTimer <= 0) raceMessage.textContent = '';
    }
  }

  function updateHUD() {
    if (hud.classList.contains('hidden')) return;
    const speedRatio = state.speed / maxSpeed;
    speedValue.textContent = String(Math.round(speedRatio * 320));
    gearValue.textContent = speedRatio < 0.04 ? 'N' : String(Math.min(6, Math.floor(speedRatio * 6) + 1));
    lapValue.textContent = `${Math.min(state.lap, totalLaps)}/${totalLaps}`;
    positionValue.textContent = ordinal(racePosition());
    timeValue.textContent = formatTime(state.raceTime);
    lapTimeValue.textContent = formatTime(state.lapTime);
    bestLapValue.textContent = state.bestLap ? `Best ${formatTime(state.bestLap)}` : 'Best —';
    weatherValue.textContent = weather.mode === 'rain' ? 'Rain' : weather.mode === 'cloudy' ? 'Cloudy' : 'Clear';
  }

  function polygon(points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function fogged(color, fog) {
    return rgba(mix(color, currentHorizon, fog));
  }

  function drawSky() {
    const cloudMix = clamp(weather.cloud * 1.15, 0, 1);
    let top = mix([45, 126, 246], [71, 85, 105], cloudMix);
    let bottom = mix([186, 230, 253], [203, 213, 225], cloudMix);
    top = mix(top, [15, 23, 42], weather.rain * 0.82);
    bottom = mix(bottom, [100, 116, 139], weather.rain * 0.72);
    currentHorizon = bottom;

    const gradient = ctx.createLinearGradient(0, 0, 0, height * 0.62);
    gradient.addColorStop(0, rgba(top));
    gradient.addColorStop(1, rgba(bottom));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const sunAlpha = clamp(1 - weather.cloud * 1.2, 0, 1);
    if (sunAlpha > 0.02) {
      const sunX = width * 0.78;
      const sunY = height * 0.17 + Math.sin(ambientTime * 0.08) * 8;
      const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, Math.min(width, height) * 0.22);
      glow.addColorStop(0, `rgba(255,247,210,${sunAlpha * 0.85})`);
      glow.addColorStop(0.18, `rgba(255,221,140,${sunAlpha * 0.35})`);
      glow.addColorStop(1, 'rgba(255,221,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height * 0.55);
      ctx.beginPath();
      ctx.arc(sunX, sunY, Math.min(width, height) * 0.035, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,252,235,${sunAlpha})`;
      ctx.fill();
    }

    clouds.forEach((cloud) => {
      if (weather.cloud < 0.04) return;
      const size = cloud.scale * Math.min(width / 1100, 1.5) * 72;
      const x = cloud.x * width;
      const y = cloud.y * height;
      ctx.save();
      ctx.globalAlpha = weather.cloud * (cloud.shade === 0 ? 0.72 : 0.54);
      ctx.fillStyle = cloud.shade === 2 && weather.rain > 0.3 ? '#64748b' : '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.25, size * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(x - size * 0.55, y + size * 0.06, size * 0.65, size * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(x + size * 0.48, y + size * 0.04, size * 0.78, size * 0.3, 0, 0, Math.PI * 2);
      ctx.ellipse(x + size * 0.08, y - size * 0.18, size * 0.62, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    const horizon = height * 0.5;
    const mountainFar = mix(mix([100, 116, 139], [71, 85, 105], weather.cloud), [30, 41, 59], weather.rain * 0.6);
    const mountainNear = mix(mix([51, 65, 85], [51, 65, 85], weather.cloud), [15, 23, 42], weather.rain * 0.55);
    [mountainFar, mountainNear].forEach((color, layer) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, horizon);
      for (let x = 0; x <= width + 24; x += 24) {
        const wave = Math.sin(x * (0.005 + layer * 0.002) + layer * 2.4) * 0.55 + Math.sin(x * 0.013 + layer) * 0.25;
        const y = horizon - height * (0.035 + layer * 0.025) - wave * height * (0.055 + layer * 0.025);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = rgba(color);
      ctx.fill();
    });

    const ground = ctx.createLinearGradient(0, horizon, 0, height);
    ground.addColorStop(0, rgba(mix([63, 98, 45], [30, 41, 59], weather.rain * 0.65)));
    ground.addColorStop(1, rgba(mix([24, 55, 20], [15, 23, 42], weather.rain * 0.7)));
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, width, height - horizon);
  }

  function renderSegment(segment) {
    const p1 = segment.p1.screen;
    const p2 = segment.p2.screen;
    const fog = 1 - segment.fog;
    const light = segment.color === 'light';
    const grass = light ? [66, 116, 58] : [43, 88, 45];
    const road = light ? [62, 62, 66] : [48, 48, 52];
    const rumble = light ? [235, 235, 235] : [190, 45, 55];
    const wetRoad = mix(road, [30, 41, 59], weather.wet * 0.55);
    const wetGrass = mix(grass, [30, 41, 59], weather.wet * 0.35);
    const r1 = p1.scale * roadWidth * width / 2;
    const r2 = p2.scale * roadWidth * width / 2;
    const grass1 = r1 * 2.8;
    const grass2 = r2 * 2.8;
    const rumble1 = r1 * 1.12;
    const rumble2 = r2 * 1.12;

    polygon([
      [p1.x - grass1, p1.y], [p1.x + grass1, p1.y],
      [p2.x + grass2, p2.y], [p2.x - grass2, p2.y]
    ], fogged(wetGrass, fog));

    polygon([
      [p1.x - rumble1, p1.y], [p1.x + rumble1, p1.y],
      [p2.x + rumble2, p2.y], [p2.x - rumble2, p2.y]
    ], fogged(rumble, fog));

    polygon([
      [p1.x - r1, p1.y], [p1.x + r1, p1.y],
      [p2.x + r2, p2.y], [p2.x - r2, p2.y]
    ], fogged(wetRoad, fog));

    if (light) {
      [-1 / 3, 1 / 3].forEach((laneOffset) => {
        const bottomX = p1.x + r1 * laneOffset;
        const topX = p2.x + r2 * laneOffset;
        const bottomWidth = Math.max(1, r1 * 0.035);
        const topWidth = Math.max(0.5, r2 * 0.035);
        polygon([
          [bottomX - bottomWidth, p1.y], [bottomX + bottomWidth, p1.y],
          [topX + topWidth, p2.y], [topX - topWidth, p2.y]
        ], fogged([238, 238, 228], fog * 0.85));
      });
    }

    if (weather.wet > 0.08) {
      polygon([
        [p1.x - r1 * 0.82, p1.y], [p1.x + r1 * 0.82, p1.y],
        [p2.x + r2 * 0.82, p2.y], [p2.x - r2 * 0.82, p2.y]
      ], `rgba(180,210,230,${weather.wet * 0.055 * segment.fog})`);
    }
  }

  function drawTree(x, groundY, size, alpha) {
    const h = size;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(x + h * 0.16, groundY + 2, h * 0.28, h * 0.055, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3422';
    ctx.fillRect(x - h * 0.035, groundY - h * 0.58, h * 0.07, h * 0.58);
    ctx.fillStyle = '#166534';
    ctx.beginPath();
    ctx.arc(x, groundY - h * 0.72, h * 0.24, 0, Math.PI * 2);
    ctx.arc(x - h * 0.16, groundY - h * 0.58, h * 0.18, 0, Math.PI * 2);
    ctx.arc(x + h * 0.17, groundY - h * 0.58, h * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(74,222,128,0.35)';
    ctx.beginPath();
    ctx.arc(x - h * 0.07, groundY - h * 0.8, h * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSign(x, groundY, size, alpha) {
    const h = size;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - h * 0.025, groundY - h * 0.72, h * 0.05, h * 0.72);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - h * 0.22, groundY - h * 0.92, h * 0.44, h * 0.25);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(x - h * 0.22, groundY - h * 0.92, h * 0.44, h * 0.06);
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${Math.max(5, h * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('APEX', x, groundY - h * 0.75);
    ctx.restore();
  }

  function renderRoadside(visibleSegments) {
    for (let i = visibleSegments.length - 1; i >= 0; i--) {
      const segment = visibleSegments[i];
      const screen = segment.p1.screen;
      segment.objects.forEach((object) => {
        const scale = screen.scale;
        const x = screen.x + scale * object.offset * roadWidth * width / 2;
        const baseSize = scale * 560 * height / 2 * object.size;
        const size = clamp(baseSize, 3, 340);
        const alpha = clamp(segment.fog * 1.4, 0.08, 1);
        if (object.type === 'tree') drawTree(x, screen.y, size, alpha);
        else drawSign(x, screen.y, size, alpha);
      });
    }
  }

  function roundedRect(x, y, w, h, radius) {
    const r = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawBike(x, groundY, scale, color, isPlayer, lean = 0, alpha = 1, braking = false) {
    const shadowOffset = (1 - weather.cloud) * 18 * scale;
    ctx.save();
    ctx.globalAlpha = alpha * 0.32;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x + shadowOffset, groundY + 5 * scale, 58 * scale, 13 * scale, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, groundY);
    ctx.rotate(lean);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#05070b';
    ctx.beginPath();
    ctx.ellipse(0, -38, 25, 39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#252a33';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      const treadY = mod(i * 14 + ambientTime * state.speed * 0.002, 70) - 70;
      ctx.beginPath();
      ctx.moveTo(-18, treadY);
      ctx.lineTo(18, treadY);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    roundedRect(-39, -72, 14, 48, 6);
    ctx.fill();
    roundedRect(25, -72, 14, 48, 6);
    ctx.fill();
    ctx.fillStyle = '#334155';
    roundedRect(-36, -66, 8, 34, 4);
    ctx.fill();
    roundedRect(28, -66, 8, 34, 4);
    ctx.fill();

    ctx.fillStyle = color;
    polygon([[-39, -108], [39, -108], [29, -55], [-29, -55]], color);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    polygon([[-7, -108], [7, -108], [5, -58], [-5, -58]], 'rgba(255,255,255,0.82)');
    ctx.fillStyle = '#f8fafc';
    roundedRect(-17, -101, 34, 25, 5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isPlayer ? '07' : 'GP', 0, -83);

    ctx.fillStyle = braking ? '#ff2745' : '#7f1d1d';
    if (braking) {
      ctx.shadowColor = '#ff2745';
      ctx.shadowBlur = 22;
    }
    roundedRect(-12, -62, 24, 7, 3);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#111827';
    polygon([[-27, -137], [-7, -137], [-18, -72], [-43, -55], [-48, -70]], '#111827');
    polygon([[27, -137], [7, -137], [18, -72], [43, -55], [48, -70]], '#111827');
    ctx.fillStyle = color;
    polygon([[-31, -126], [-20, -126], [-30, -82], [-39, -72]], color);
    polygon([[31, -126], [20, -126], [30, -82], [39, -72]], color);
    ctx.fillStyle = '#020617';
    roundedRect(-43, -61, 24, 13, 5);
    ctx.fill();
    roundedRect(19, -61, 24, 13, 5);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    polygon([[-34, -181], [34, -181], [43, -123], [-43, -123]], '#0f172a');
    ctx.fillStyle = color;
    polygon([[-8, -181], [8, -181], [13, -123], [-13, -123]], color);
    ctx.fillStyle = '#334155';
    roundedRect(-37, -132, 74, 15, 7);
    ctx.fill();

    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-29, -169);
    ctx.lineTo(-62, -119);
    ctx.moveTo(29, -169);
    ctx.lineTo(62, -119);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30, -169);
    ctx.lineTo(-61, -121);
    ctx.moveTo(30, -169);
    ctx.lineTo(61, -121);
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-62, -119);
    ctx.lineTo(-76, -126);
    ctx.moveTo(62, -119);
    ctx.lineTo(76, -126);
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(-79, -130, 10, 5, -0.2, 0, Math.PI * 2);
    ctx.ellipse(79, -130, 10, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(-64, -117, 8, 0, Math.PI * 2);
    ctx.arc(64, -117, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, -201, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -204, 29, Math.PI, Math.PI * 2);
    ctx.lineTo(29, -196);
    ctx.lineTo(-29, -196);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    roundedRect(-5, -224, 10, 18, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-10, -211, 7, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderAI(visibleSegments) {
    for (let i = visibleSegments.length - 1; i >= 0; i--) {
      const segment = visibleSegments[i];
      aiRacers.forEach((racer) => {
        let relative = racer.position - state.position;
        if (relative < -trackLength / 2) relative += trackLength;
        if (relative > trackLength / 2) relative -= trackLength;
        if (relative <= 0 || relative > drawDistance * segmentLength) return;
        const racerDistance = state.position + relative;
        if (findSegment(racerDistance).index !== segment.index) return;
        const percent = segmentPercent(racerDistance);
        const p1 = segment.p1.screen;
        const p2 = segment.p2.screen;
        const scale = lerp(p1.scale, p2.scale, percent);
        const x = lerp(p1.x, p2.x, percent) + scale * racer.lane * roadWidth * width / 2;
        const y = lerp(p1.y, p2.y, percent);
        const bikeScale = clamp(scale * 520 * height / 2 / 220, 0.045, 1.05);
        drawBike(x, y, bikeScale, racer.color, false, Math.sin(ambientTime + racer.seed) * 0.025, clamp(segment.fog * 1.5, 0.15, 1), false);
      });
    }
  }

  function drawSpray() {
    ctx.save();
    sprayParticles.forEach((particle) => {
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1) * 0.45;
      ctx.fillStyle = weather.wet > 0.4 ? '#bae6fd' : '#d6c49a';
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawRain() {
    if (weather.rain < 0.02) return;
    ctx.save();
    ctx.strokeStyle = `rgba(190,220,240,${weather.rain * 0.42})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    rainDrops.forEach((drop) => {
      const x = drop.x * width;
      const y = drop.y * height;
      const length = drop.length * height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - length * 0.22, y + length);
    });
    ctx.stroke();
    ctx.restore();
  }

  function drawSpeedLines() {
    const ratio = state.speed / maxSpeed;
    if (state.mode !== 'racing' || ratio < 0.72) return;
    const alpha = (ratio - 0.72) * 0.32;
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const y = mod(i * 97 + ambientTime * 240, height);
      const x = side < 0 ? mod(i * 131, width * 0.22) : width - mod(i * 131, width * 0.22);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - side * 70, y + 18);
      ctx.stroke();
    }
    ctx.restore();
  }

  function render() {
    const baseSegment = findSegment(state.position);
    const basePercent = segmentPercent(state.position);
    const playerSegment = findSegment(state.position + playerZ);
    const playerPercent = segmentPercent(state.position + playerZ);
    const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
    const visibleSegments = [];
    let maxy = height;
    let x = 0;
    let dx = -(baseSegment.curve * basePercent);

    drawSky();

    for (let n = 0; n < drawDistance; n++) {
      const segment = segments[(baseSegment.index + n) % segments.length];
      segment.looped = segment.index < baseSegment.index;
      segment.fog = 1 / Math.pow(Math.E, (n / drawDistance) * (n / drawDistance) * fogDensity);
      segment.clip = maxy;
      const cameraZ = state.position - (segment.looped ? trackLength : 0);
      project(segment.p1, state.playerX * roadWidth - x, playerY + cameraHeight, cameraZ);
      project(segment.p2, state.playerX * roadWidth - x - dx, playerY + cameraHeight, cameraZ);
      x += dx;
      dx += segment.curve;
      if (segment.p1.camera.z <= cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
      renderSegment(segment);
      visibleSegments.push(segment);
      maxy = segment.p2.screen.y;
    }

    renderRoadside(visibleSegments);
    renderAI(visibleSegments);
    drawSpray();
    drawSpeedLines();

    const speedRatio = state.speed / maxSpeed;
    const steering = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const offRoad = Math.abs(state.playerX) > 1;
    const bounce = Math.sin(ambientTime * 19) * speedRatio * 2 + (offRoad ? Math.sin(ambientTime * 43) * 5 : 0);
    const lean = steering * 0.13 + findSegment(state.position + playerZ).curve * speedRatio * 0.012;
    const bikeScale = clamp(Math.min(width / 1200, height / 800), 0.55, 1.35) * 1.05;
    drawBike(width / 2, height * 0.94 + bounce, bikeScale, '#e11d48', true, lean, 1, keys.brake);
    drawRain();
  }

  let audioContext = null;
  let engineOscillator = null;
  let engineGain = null;
  let rainGain = null;

  function initializeAudio() {
    if (!state.sound) return;
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioContext = new AudioContextClass();
      engineOscillator = audioContext.createOscillator();
      engineOscillator.type = 'sawtooth';
      const engineFilter = audioContext.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 620;
      engineGain = audioContext.createGain();
      engineGain.gain.value = 0;
      engineOscillator.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(audioContext.destination);
      engineOscillator.start();

      const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = audioContext.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      rainGain = audioContext.createGain();
      rainGain.gain.value = 0;
      noise.connect(rainGain);
      rainGain.connect(audioContext.destination);
      noise.start();
    }
    if (audioContext.state === 'suspended') audioContext.resume();
  }

  function updateAudio() {
    if (!audioContext || !engineOscillator || !engineGain || !rainGain) return;
    const now = audioContext.currentTime;
    const ratio = state.speed / maxSpeed;
    const active = state.sound && state.mode !== 'menu' && state.mode !== 'paused';
    engineOscillator.frequency.setTargetAtTime(48 + ratio * 155, now, 0.06);
    engineGain.gain.setTargetAtTime(active ? 0.018 + ratio * 0.035 : 0, now, 0.08);
    rainGain.gain.setTargetAtTime(state.sound && state.mode !== 'menu' ? weather.rain * 0.016 : 0, now, 0.2);
  }

  function toggleSound() {
    state.sound = !state.sound;
    soundButton.textContent = state.sound ? 'Sound on' : 'Sound off';
    if (state.sound) initializeAudio();
  }

  function updateCountdown(dt) {
    state.countdown -= dt;
    const number = Math.ceil(state.countdown);
    if (number !== state.countdownNumber && number > 0) {
      state.countdownNumber = number;
      showMessage(String(number), 1);
    }
    if (state.countdown <= 0) {
      state.mode = 'racing';
      showMessage('GO!', 0.85);
    }
  }

  function frame(now) {
    const dt = Math.min((now - frame.lastTime) / 1000 || 0, 0.05);
    frame.lastTime = now;
    ambientTime += dt;
    updateWeather(dt);
    updateAmbient(dt);
    updateSpray(dt);
    updateMessage(dt);

    if (state.mode === 'menu') {
      state.position = mod(state.position + 1800 * dt, trackLength);
      state.speed = 2400;
      state.playerX = Math.sin(ambientTime * 0.22) * 0.24;
    } else if (state.mode === 'countdown') {
      updateCountdown(dt);
    } else if (state.mode === 'racing') {
      state.raceTime += dt;
      state.lapTime += dt;
      updatePlayer(dt);
      updateAI(dt);
      checkCollisions(dt);
    }

    updateAudio();
    updateHUD();
    render();
    requestAnimationFrame(frame);
  }
  frame.lastTime = performance.now();
  requestAnimationFrame(frame);

  document.querySelectorAll('[data-weather]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-weather]').forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      state.weatherChoice = button.dataset.weather;
      state.weatherTimer = 0;
      state.weatherIndex = 0;
      setWeather(state.weatherChoice === 'dynamic' ? 'clear' : state.weatherChoice, true);
    });
  });

  byId('start-button').addEventListener('click', startRace);
  byId('pause-button').addEventListener('click', togglePause);
  byId('resume-button').addEventListener('click', togglePause);
  byId('restart-button').addEventListener('click', startRace);
  byId('quit-button').addEventListener('click', backToMenu);
  byId('race-again-button').addEventListener('click', startRace);
  byId('results-menu-button').addEventListener('click', backToMenu);
  soundButton.addEventListener('click', toggleSound);

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.code === 'ArrowUp' || event.code === 'KeyW') keys.accelerate = true;
    if (event.code === 'ArrowDown' || event.code === 'KeyS' || event.code === 'Space') keys.brake = true;
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) togglePause();
    if (event.code === 'KeyM' && !event.repeat) toggleSound();
    if (event.code === 'KeyR' && !event.repeat && state.mode !== 'menu') startRace();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = false;
    if (event.code === 'ArrowUp' || event.code === 'KeyW') keys.accelerate = false;
    if (event.code === 'ArrowDown' || event.code === 'KeyS' || event.code === 'Space') keys.brake = false;
  });

  function bindTouch(id, key) {
    const button = byId(id);
    const press = (event) => {
      event.preventDefault();
      keys[key] = true;
      button.classList.add('active');
      initializeAudio();
    };
    const release = (event) => {
      event.preventDefault();
      keys[key] = false;
      button.classList.remove('active');
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  }

  bindTouch('touch-left', 'left');
  bindTouch('touch-right', 'right');
  bindTouch('touch-accelerate', 'accelerate');
  bindTouch('touch-brake', 'brake');
})();
