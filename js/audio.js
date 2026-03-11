/** Tomatoes – Audio: focus ambient, alarm, custom file */

let audioCtx = null;
let ambientNode = null;
let ambientGain = null;
const customAudioElement = new Audio();
customAudioElement.loop = true;
let customFileObjUrl = null;

export function initAudioContext() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

export function setCustomAudioUrl(url) {
  if (customFileObjUrl) URL.revokeObjectURL(customFileObjUrl);
  customFileObjUrl = url || null;
  customAudioElement.src = url || '';
}

export function getCustomAudioSrc() {
  return customAudioElement.src || '';
}

function createNoiseBuffer(type) {
  const bufferSize = 2 * audioCtx.sampleRate;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  if (type === 'white') {
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
  } else if (type === 'pink' || type === 'rain') {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      output[i] *= 0.11;
      b6 = white * 0.115926;
    }
  } else if (type === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5;
    }
  }
  return noiseBuffer;
}

export function playFocusAudio(settings) {
  if (!settings || settings.soundFocus === 'none') return;
  if (settings.soundFocus === 'custom') {
    if (customAudioElement.src) {
      customAudioElement.volume = 0;
      customAudioElement.play().catch(() => {});
      let vol = 0;
      const fade = setInterval(() => {
        vol += 0.05;
        if (vol >= 0.5) {
          customAudioElement.volume = 0.5;
          clearInterval(fade);
        } else {
          customAudioElement.volume = vol;
        }
      }, 50);
    }
    return;
  }

  initAudioContext();
  if (ambientNode) return;

  const buffer = createNoiseBuffer(settings.soundFocus);
  ambientNode = audioCtx.createBufferSource();
  ambientNode.buffer = buffer;
  ambientNode.loop = true;
  ambientGain = audioCtx.createGain();

  if (settings.soundFocus === 'rain') {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;
    const lfo = audioCtx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.1;
    const lfoGain = audioCtx.createGain();
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    ambientGain.gain.value = 0.6;
    ambientNode.connect(filter);
    filter.connect(ambientGain);
  } else if (settings.soundFocus === 'white') {
    ambientGain.gain.value = 0.05;
    ambientNode.connect(ambientGain);
  } else {
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;
    ambientGain.gain.value = 0.4;
    ambientNode.connect(filter);
    filter.connect(ambientGain);
  }

  ambientGain.connect(audioCtx.destination);
  ambientNode.start();
}

export function stopFocusAudio() {
  if (customAudioElement && !customAudioElement.paused) {
    let vol = customAudioElement.volume;
    const fade = setInterval(() => {
      vol -= 0.05;
      if (vol <= 0) {
        customAudioElement.pause();
        clearInterval(fade);
      } else {
        customAudioElement.volume = vol;
      }
    }, 50);
  }
  if (ambientNode && ambientGain && audioCtx) {
    ambientGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1);
    setTimeout(() => {
      if (ambientNode) {
        try { ambientNode.stop(); } catch (_) {}
        try { ambientNode.disconnect(); } catch (_) {}
        ambientNode = null;
      }
    }, 1000);
  }
}

export function playAlarm(settings) {
  if (!settings || !settings.soundAlarm) return;
  initAudioContext();
  const playBeep = (timeOffset) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime + timeOffset);
    gain.gain.setValueAtTime(0, audioCtx.currentTime + timeOffset);
    gain.gain.linearRampToValueAtTime(1, audioCtx.currentTime + timeOffset + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + timeOffset + 0.5);
    osc.start(audioCtx.currentTime + timeOffset);
    osc.stop(audioCtx.currentTime + timeOffset + 0.5);
  };
  playBeep(0);
  playBeep(0.2);
}
