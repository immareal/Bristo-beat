import React, { useCallback, useEffect, useRef, useState } from 'react';

const STAGE_ADDRESS = '0xfc7ce4917168a3ad19ae72c5290a369cb79e2c39';
const INSTRUMENT_ADDRESS = '0xca4603c1045294f4cad114e75e403368c24b3977';
const TIP_ADDRESS = '0x896f6a1d8c76157aca4da1aea58fe34e4bfe0e59';
const USDT_ADDRESS = '';
const QUOTER_ADDRESS = '';
const SWAP_ROUTER_ADDRESS = '';
const KKUB_ADDRESS = '';
const ENTROPY_ADAPTER = '';
const MASK = (BigInt(1) << BigInt(64)) - BigInt(1);
const ROT = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
const RC = ['0x1','0x8082','0x800000000000808a','0x8000000080008000','0x808b','0x80000001','0x8000000080008081','0x8000000000008009','0x8a','0x88','0x80008009','0x8000000a','0x8000808b','0x800000000000008b','0x8000000000008089','0x8000000000008003','0x8000000000008002','0x8000000000000080','0x800a','0x800000008000000a','0x8000000080008081','0x8000000000008080','0x80000001','0x8000000080008008'];
function keccak256(bytes) {
  const rate = 136;
  const padded = Array.from(bytes);
  padded.push(1);
  while (padded.length % rate !== rate - 1) padded.push(0);
  padded.push(128);
  let state = Array(25).fill(BigInt(0));
  const rotate = (value, count) => count === 0 ? value : ((value << BigInt(count)) | (value >> BigInt(64 - count))) & MASK;
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let i = 0; i < rate / 8; i += 1) {
      let lane = BigInt(0);
      for (let j = 0; j < 8; j += 1) lane |= BigInt(padded[offset + i * 8 + j]) << BigInt(j * 8);
      state[i] ^= lane;
    }
    for (const round of RC) {
      const c = Array(5).fill(BigInt(0));
      const d = Array(5).fill(BigInt(0));
      const b = Array(25).fill(BigInt(0));
      for (let x = 0; x < 5; x += 1) c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
      for (let x = 0; x < 5; x += 1) d[x] = c[(x + 4) % 5] ^ rotate(c[(x + 1) % 5], 1);
      for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) state[x + 5 * y] = (state[x + 5 * y] ^ d[x]) & MASK;
      for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotate(state[x + 5 * y], ROT[x + 5 * y]);
      for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) state[x + 5 * y] = b[x + 5 * y] ^ ((~b[(x + 1) % 5 + 5 * y] & MASK) & b[(x + 2) % 5 + 5 * y]);
      state[0] ^= BigInt(round);
    }
  }
  return '0x' + state.slice(0, 4).map(lane => lane.toString(16).padStart(16, '0').match(/../g).reverse().join('')).join('');
}
const selector = signature => keccak256(new TextEncoder().encode(signature)).slice(0, 10);
const word = value => BigInt(value).toString(16).padStart(64, '0');
const addressWord = value => value.toLowerCase().replace('0x', '').padStart(64, '0');
function encodeStringCall(signature, fixed, text) {
  const bytes = new TextEncoder().encode(text);
  const offset = word(fixed.length * 32);
  const length = word(bytes.length);
  const data = Array.from(bytes).map(value => value.toString(16).padStart(2, '0')).join('').padEnd(Math.ceil(bytes.length / 32) * 64, '0');
  return selector(signature) + fixed.join('') + offset + length + data;
}
const SELECTORS = {
  approve: selector('approve(address,uint256)'),
  submit: selector('submitGigResult(uint8,uint8,uint32,uint16,string)'),
  openCase: selector('openMysteryCase()'),
  settleCase: selector('settleCase(uint256)'),
  feeAndGas: selector('feeAndGas(uint32)')
};
const CASE_TOPIC = keccak256(new TextEncoder().encode('CaseRequested(address,uint256,bool,uint256)'));
const SONGS = [
  { name: 'Acoustic Guitar', genre: 'Indie Folk / Bossa', bpm: 95, desc: 'Sunday regulars, warm wood and an easy groove.', pro: 'Balanced windows · 1× TIP', con: 'No drawbacks', rarity: 'Starter' },
  { name: 'Lo-Fi Rhodes Keys', genre: 'Lo-Fi Chillhop', bpm: 85, desc: 'Dusty chords drift across the late-night café.', pro: '+20% hit window · softer misses', con: '0.9× score', rarity: 'Common / Rare' },
  { name: 'Bistro Saxophone', genre: 'Smooth Jazz', bpm: 115, desc: 'Velvet solos under the amber stage lights.', pro: '1.5× combo · +30% TIP', con: '15% tighter window', rarity: 'Rare' },
  { name: 'Indie Telecaster', genre: 'Indie Math-Rock', bpm: 132, desc: 'Bright, restless riffs for the midnight crowd.', pro: '2× Fever score · +50% TIP', con: 'Fast, dense patterns', rarity: 'Epic' }
];
const SAMPLE = [
  { address: '0x7a4c…18F2', name: 'Mali & The Paper Moon', score: 184250, instrument: 2, shout: 'Save a window seat for the next set!', tips: 24 },
  { address: '0x19Be…07aC', name: 'Nook’s Sunday Trio', score: 156800, instrument: 0, shout: 'Bossa, coffee, and good company.', tips: 18 },
  { address: '0x4d02…93E1', name: 'The Midnight Special', score: 142300, instrument: 3, shout: 'That last riff was for the kitchen crew.', tips: 11 }
];
const KEY_LANES = { d: 0, f: 1, j: 2, k: 3 };
const fmt = value => Math.round(value).toLocaleString();
const short = value => value ? value.slice(0, 6) + '…' + value.slice(-4) : '';
const studioNetwork = () => {
  const name = window.KUB_STUDIO && window.KUB_STUDIO.networkName;
  return typeof name === 'string' && name ? name : '';
};

function makeChart(song, tutorial) {
  const duration = tutorial ? 15 : 48;
  const beat = 60 / SONGS[song].bpm;
  const result = [];
  let time = 2;
  let index = 0;
  while (time < duration - 1) {
    const step = song === 3 && !tutorial ? beat / 2 : beat;
    const lane = (index * 3 + Math.floor(index / 4)) % 4;
    result.push({ time: time, lane: lane, hit: false, miss: false });
    if (!tutorial && index % 8 === 6) result.push({ time: time, lane: (lane + 2) % 4, hit: false, miss: false });
    if (song === 3 && index % 4 === 2) result.push({ time: time + beat / 4, lane: (lane + 1) % 4, hit: false, miss: false });
    time += step;
    index += 1;
  }
  return result;
}

function tone(context, at, frequency, duration, type, volume, destination) {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type || 'sine';
  oscillator.frequency.setValueAtTime(frequency, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume || 0.08, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain).connect(destination || context.destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.03);
}
function noise(context, at, destination) {
  if (!context) return;
  const duration = 0.05;
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.setValueAtTime(0.025, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  source.connect(gain).connect(destination || context.destination);
  source.start(at);
}

export default function App() {
  const [tab, setTab] = useState('stage');
  const [selected, setSelected] = useState(0);
  const [unlocked, setUnlocked] = useState([true, false, false, false]);
  const [wallet, setWallet] = useState('');
  const [network, setNetwork] = useState('Studio network');
  const [chain, setChain] = useState('');
  const [modal, setModal] = useState('');
  const [toast, setToast] = useState('');
  const [balance, setBalance] = useState('—');
  const [playing, setPlaying] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const [time, setTime] = useState(0);
  const [stats, setStats] = useState({ score: 0, combo: 0, maxCombo: 0, crowd: 70, feedback: '', fever: false, perfect: 0, good: 0, miss: 0 });
  const [result, setResult] = useState(null);
  const [shout, setShout] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [tipOpen, setTipOpen] = useState(null);
  const [pendingTx, setPendingTx] = useState(null);
  const [sending, setSending] = useState(false);
  const [onboardStep, setOnboardStep] = useState(0);
  const [inventory, setInventory] = useState({ status: 'idle', ids: [], error: '' });
  const [caseStep, setCaseStep] = useState('approve');
  const [rollId, setRollId] = useState('');
  const [caseBusy, setCaseBusy] = useState(false);
  const canvas = useRef(null);
  const audio = useRef(null);
  const musicBus = useRef(null);
  const effectsBus = useRef(null);
  const run = useRef(null);
  const notes = useRef([]);
  const audioTimer = useRef(null);
  const nextBeat = useRef(0);
  const statsRef = useRef(stats);
  const lastUI = useRef(0);
  const focus = 'focus-visible:ring-2 ring-focus ring-offset-2 ring-offset-bg';
  const btn = 'rounded-control min-h-11 px-4 font-medium transition-colors disabled:opacity-50 ' + focus;
  const card = 'bg-surface border border-border-subtle rounded-card shadow-sm p-5 sm:p-6';
  const song = SONGS[selected];

  const notify = useCallback(message => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  }, []);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('bistro-unlocked') || 'null');
      if (Array.isArray(saved)) setUnlocked(saved);
    } catch (error) { /* Storage may be disabled. */ }
    const name = studioNetwork();
    if (name) setNetwork(name);
    try {
      if (localStorage.getItem('bistro-onboarded') !== 'yes') setModal('onboarding');
    } catch (error) { setModal('onboarding'); }
  }, []);
  useEffect(() => {
    try { localStorage.setItem('bistro-unlocked', JSON.stringify(unlocked)); } catch (error) { /* Keep in memory. */ }
  }, [unlocked]);
  useEffect(() => {
    if (window.lucide) window.lucide.createIcons();
  });

  const loadTransactions = useCallback((address, chainId) => {
    try {
      const all = JSON.parse(localStorage.getItem('bistro-transactions') || '{}');
      setTransactions(all[address + ':' + chainId] || []);
    } catch (error) { setTransactions([]); }
  }, []);
  const saveTransaction = useCallback(entry => {
    if (!wallet) return;
    try {
      const all = JSON.parse(localStorage.getItem('bistro-transactions') || '{}');
      const key = wallet + ':' + chain;
      all[key] = [entry].concat((all[key] || []).filter(item => item.hash !== entry.hash)).slice(0, 30);
      localStorage.setItem('bistro-transactions', JSON.stringify(all));
      setTransactions(all[key]);
    } catch (error) { /* Storage may be disabled. */ }
  }, [wallet, chain]);

  const loadInventory = useCallback(async address => {
    if (!address || !window.ethereum) { setInventory({ status: 'idle', ids: [], error: '' }); return; }
    setInventory({ status: 'loading', ids: [], error: '' });
    try {
      const balanceData = await window.ethereum.request({ method: 'eth_call', params: [{ to: INSTRUMENT_ADDRESS, data: '0x70a08231' + addressWord(address) }, 'latest'] });
      const count = Number(BigInt(balanceData));
      const raw = await window.ethereum.request({ method: 'eth_call', params: [{ to: INSTRUMENT_ADDRESS, data: '0x7571316b' + addressWord(address) }, 'latest'] });
      const ids = [];
      for (let i = 0; i < count; i += 1) ids.push(BigInt('0x' + raw.slice(130 + i * 64, 194 + i * 64)).toString());
      setInventory({ status: 'ready', ids: ids, error: '' });
    } catch (error) { setInventory({ status: 'error', ids: [], error: 'The collection could not be read. Check your connection and try again.' }); }
  }, []);
  useEffect(() => {
    loadInventory(wallet);
    try {
      const savedRoll = wallet ? localStorage.getItem('bistro-roll-' + wallet) : '';
      setRollId(savedRoll || '');
      setCaseStep(savedRoll ? 'settle' : 'approve');
    } catch (error) { setRollId(''); setCaseStep('approve'); }
  }, [wallet, chain, loadInventory]);
  function finishOnboarding() {
    try { localStorage.setItem('bistro-onboarded', 'yes'); } catch (error) { /* Remember for this session only. */ }
    setModal('');
  }
  async function refreshBalance() {
    if (!wallet || !window.ethereum) return;
    try {
      const wei = await window.ethereum.request({ method: 'eth_getBalance', params: [wallet, 'latest'] });
      setBalance((Number(BigInt(wei)) / 1000000000000000000).toFixed(4) + ' KUB');
    } catch (error) { notify('Balance could not be refreshed. Try again shortly.'); }
  }
  async function connect() {
    try {
      const provider = window.ethereum;
      if (!provider) { notify('No browser wallet found. Soundcheck remains available.'); return; }
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const chainId = await provider.request({ method: 'eth_chainId' });
      setWallet(accounts[0]);
      setChain(chainId);
      loadTransactions(accounts[0], chainId);
      setNetwork(studioNetwork() || 'Connected chain ' + parseInt(chainId, 16));
      return true;
    } catch (error) { notify(error && error.message ? error.message : 'Wallet connection was cancelled.'); return false; }
  }
  useEffect(() => {
    const provider = window.ethereum;
    if (!provider || !provider.on) return undefined;
    const chainChanged = id => { setChain(id); if (wallet) loadTransactions(wallet, id); setNetwork(studioNetwork() || 'Connected chain ' + parseInt(id, 16)); };
    const accountsChanged = accounts => {
      if (!accounts.length) { setWallet(''); setTransactions([]); setBalance('—'); }
      else { setWallet(accounts[0]); loadTransactions(accounts[0], chain); setRollId(''); setCaseStep('approve'); }
    };
    provider.on('chainChanged', chainChanged);
    provider.on('accountsChanged', accountsChanged);
    return () => {
      if (provider.removeListener) {
        provider.removeListener('chainChanged', chainChanged);
        provider.removeListener('accountsChanged', accountsChanged);
      }
    };
  }, [wallet, chain, loadTransactions]);
  useEffect(() => {
    if (!wallet || !window.ethereum) return undefined;
    const refresh = async () => {
      const pending = transactions.filter(item => item.status === 'pending');
      for (const tx of pending) {
        try {
          const receipt = await window.ethereum.request({ method: 'eth_getTransactionReceipt', params: [tx.hash] });
          if (receipt) saveTransaction(Object.assign({}, tx, { status: receipt.status === '0x1' ? 'confirmed' : 'failed' }));
        } catch (error) { /* Retry on the next slow poll. */ }
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 12000);
    return () => window.clearInterval(timer);
  }, [wallet, chain, transactions, saveTransaction]);

  function queueTransaction(label, to, data, value, after) {
    if (!wallet) { setModal('wallet'); return false; }
    if (!to || !data || data === '0x') { notify('This contract is not configured. No transaction was created.'); return false; }
    setPendingTx({ label: label, to: to, data: data, value: value || '0x0', after: after || '' });
    setModal('confirm');
    return true;
  }
  async function waitForReceipt(hash) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      try {
        const receipt = await window.ethereum.request({ method: 'eth_getTransactionReceipt', params: [hash] });
        if (receipt) return receipt;
      } catch (error) { /* Keep the transaction pending in history. */ }
      await new Promise(resolve => window.setTimeout(resolve, 1500));
    }
    return null;
  }
  async function sendPending() {
    if (!pendingTx || !window.ethereum) return;
    setSending(true);
    try {
      const provider = window.ethereum;
      const gasPrice = await provider.request({ method: 'eth_gasPrice' });
      const base = { from: wallet, to: pendingTx.to, data: pendingTx.data, value: pendingTx.value, type: '0x0', gasPrice: gasPrice };
      const estimated = await provider.request({ method: 'eth_estimateGas', params: [base] });
      const gas = '0x' + (BigInt(estimated) * BigInt(120) / BigInt(100)).toString(16);
      const hash = await provider.request({ method: 'eth_sendTransaction', params: [Object.assign({}, base, { gas: gas })] });
      saveTransaction({ hash: hash, label: pendingTx.label, status: 'pending', at: Date.now() });
      notify('Transaction submitted. Waiting for its receipt…');
      const receipt = await waitForReceipt(hash);
      if (receipt) saveTransaction({ hash: hash, label: pendingTx.label, status: receipt.status === '0x1' ? 'confirmed' : 'failed', at: Date.now() });
      if (pendingTx.after === 'approve' && receipt && receipt.status === '0x1') setCaseStep('open');
      if (pendingTx.after === 'open' && receipt && receipt.status === '0x1') {
        const log = receipt.logs.find(item => item.topics[0] === CASE_TOPIC);
        if (log) {
          setRollId(BigInt(log.topics[2]).toString());
          setCaseStep('settle');
          try { localStorage.setItem('bistro-roll-' + wallet, BigInt(log.topics[2]).toString()); } catch (error) { /* Keep in memory. */ }
        } else notify('The case opened, but its roll id was not found. Check the transaction receipt.');
      }
      if (pendingTx.after === 'settle' && receipt && receipt.status === '0x1') {
        setCaseStep('complete');
        try { localStorage.removeItem('bistro-roll-' + wallet); } catch (error) { /* No persistent cleanup available. */ }
      }
      if (!receipt) notify('Still pending. Follow its receipt in My transactions.');
      setModal('');
      refreshBalance();
    } catch (error) { notify(error && error.message ? error.message : 'Transaction was not sent.'); }
    finally { setSending(false); }
  }

  function scheduleMusic() {
    const context = audio.current;
    const current = run.current;
    if (!context || !current) return;
    const beat = 60 / SONGS[current.song].bpm;
    const scales = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [293.7, 370, 440, 554.4], [329.6, 415.3, 493.9, 659.3]];
    while (current.audioStart + nextBeat.current * beat < context.currentTime + 0.25) {
      const index = nextBeat.current;
      const at = current.audioStart + index * beat;
      if (at < context.currentTime) { nextBeat.current += 1; continue; }
      const scale = scales[current.song];
      const root = scale[index % 4];
      if (index % 4 === 0) tone(context, at, 65.4, 0.16, 'sine', 0.16, musicBus.current);
      noise(context, at + beat / 2, musicBus.current);
      if (current.song === 0) { tone(context, at, root, beat * 0.75, 'triangle', 0.045, musicBus.current); tone(context, at + beat / 2, scale[(index + 2) % 4] * 2, 0.18, 'triangle', 0.025, musicBus.current); }
      if (current.song === 1) { tone(context, at, root / 2, beat * 1.7, 'sine', 0.04, musicBus.current); tone(context, at, root, beat * 1.4, 'triangle', 0.025, musicBus.current); }
      if (current.song === 2) { tone(context, at, root / 2, 0.3, 'triangle', 0.05, musicBus.current); tone(context, at + beat * 0.25, root * 2, beat * 0.65, 'sawtooth', 0.022, musicBus.current); }
      if (current.song === 3) { tone(context, at, root * 2, beat * 0.35, 'square', 0.028, musicBus.current); tone(context, at + beat / 2, scale[(index * 3) % 4] * 2, beat * 0.25, 'sawtooth', 0.025, musicBus.current); }
      nextBeat.current += 1;
    }
  }
  async function startGame(isTutorial) {
    if (playing) return;
    if (!isTutorial && !unlocked[selected]) { setModal('shop'); return; }
    if (run.current) cancelAnimationFrame(run.current.raf);
    window.clearInterval(audioTimer.current);
    run.current = null;
    try {
      if (!audio.current) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          audio.current = new AudioContextClass();
          musicBus.current = audio.current.createGain();
          effectsBus.current = audio.current.createGain();
          musicBus.current.gain.value = 1;
          effectsBus.current.gain.value = 1;
          musicBus.current.connect(audio.current.destination);
          effectsBus.current.connect(audio.current.destination);
        }
      }
      if (audio.current) await audio.current.resume();
    } catch (error) { notify('Audio could not start, but visual play is available.'); }
    setTutorial(isTutorial);
    setResult(null);
    setStats({ score: 0, combo: 0, maxCombo: 0, crowd: 70, feedback: 'GET READY', fever: false, perfect: 0, good: 0, miss: 0 });
    notes.current = makeChart(selected, isTutorial);
    nextBeat.current = 0;
    const audioStart = (audio.current ? audio.current.currentTime : 0) + 0.12;
    run.current = { start: performance.now() + 120, audioStart: audioStart, song: selected, tutorial: isTutorial, raf: 0 };
    setPlaying(true);
    setTime(0);
    audioTimer.current = window.setInterval(scheduleMusic, 100);
    scheduleMusic();
  }
  const finish = useCallback(() => {
    if (!run.current) return;
    cancelAnimationFrame(run.current.raf);
    window.clearInterval(audioTimer.current);
    const current = statsRef.current;
    const total = current.perfect + current.good + current.miss;
    const accuracy = total ? (current.perfect + current.good * 0.6) / total : 0;
    const stars = accuracy > 0.92 ? 5 : accuracy > 0.8 ? 4 : accuracy > 0.65 ? 3 : accuracy > 0.45 ? 2 : 1;
    setResult(Object.assign({}, current, { stars: stars, accuracy: accuracy, instrument: selected, date: Date.now() }));
    setPlaying(false);
    run.current = null;
    setModal('result');
  }, [selected]);
  const hitLane = useCallback(lane => {
    const current = run.current;
    if (!current || performance.now() < current.start) return;
    const elapsed = (performance.now() - current.start) / 1000;
    const base = current.song === 1 ? 0.18 : current.song === 2 ? 0.1275 : 0.15;
    let best = null;
    let distance = 999;
    for (const note of notes.current) {
      const difference = Math.abs(note.time - elapsed);
      if (note.lane === lane && !note.hit && !note.miss && difference < distance) { best = note; distance = difference; }
    }
    let judgement = 'MISS';
    let points = 0;
    if (best && distance <= base) {
      best.hit = true;
      const perfect = distance <= base * 0.42;
      judgement = perfect ? 'PERFECT' : 'GOOD';
      points = perfect ? 1000 : 600;
    }
    setStats(old => {
      const good = judgement !== 'MISS';
      const combo = good ? old.combo + (current.song === 2 ? 1.5 : 1) : 0;
      const fever = combo >= 20;
      const multiplier = current.song === 1 ? 0.9 : 1;
      const feverMultiplier = fever ? (current.song === 3 ? 2 : 1.5) : 1;
      return Object.assign({}, old, { score: old.score + Math.round(points * multiplier * feverMultiplier), combo: combo, maxCombo: Math.max(old.maxCombo, Math.floor(combo)), crowd: Math.max(0, Math.min(100, old.crowd + (good ? 1 : current.song === 1 ? -3 : -6))), feedback: judgement, fever: fever, perfect: old.perfect + (judgement === 'PERFECT' ? 1 : 0), good: old.good + (judgement === 'GOOD' ? 1 : 0), miss: old.miss + (good ? 0 : 1) });
    });
    if (audio.current) tone(audio.current, audio.current.currentTime, judgement === 'MISS' ? 90 : 700 + lane * 110, 0.08, judgement === 'MISS' ? 'square' : 'sine', 0.03, effectsBus.current);
  }, []);
  useEffect(() => {
    function frame(now) {
      const current = run.current;
      if (!current) return;
      const elapsed = Math.max(0, (now - current.start) / 1000);
      const judgedElapsed = elapsed;
      const duration = current.tutorial ? 15 : 48;
      if (now - lastUI.current > 70) { setTime(elapsed); lastUI.current = now; }
      const base = current.song === 1 ? 0.18 : current.song === 2 ? 0.1275 : 0.15;
      let missed = 0;
      for (const note of notes.current) if (!note.hit && !note.miss && judgedElapsed > note.time + base) { note.miss = true; missed += 1; }
      if (missed) setStats(old => Object.assign({}, old, { combo: 0, fever: false, crowd: Math.max(0, old.crowd - missed * (current.song === 1 ? 3 : 6)), feedback: 'MISS', miss: old.miss + missed }));
      const element = canvas.current;
      if (element) {
        const ratio = window.devicePixelRatio || 1;
        const width = element.clientWidth;
        const height = element.clientHeight;
        element.width = width * ratio;
        element.height = height * ratio;
        const draw = element.getContext('2d');
        draw.scale(ratio, ratio);
        const lane = width / 4;
        draw.fillStyle = '#20160b';
        draw.fillRect(0, 0, width, height);
        for (let i = 0; i < 4; i += 1) { draw.fillStyle = i % 2 ? '#2b1e10' : '#332412'; draw.fillRect(i * lane, 0, lane, height); draw.strokeStyle = '#72552c'; draw.strokeRect(i * lane, 0, lane, height); }
        const hitY = height - 74;
        draw.fillStyle = '#e5b94e';
        draw.fillRect(0, hitY - 3, width, 6);
        for (const note of notes.current) {
          if (note.hit || note.miss) continue;
          const y = hitY - (note.time - elapsed) * 190;
          if (y < -30 || y > height + 20) continue;
          draw.fillStyle = ['#e8bc68', '#e7d6b2', '#cf8b4a', '#f2d892'][note.lane];
          draw.beginPath();
          draw.roundRect(note.lane * lane + 8, y - 10, lane - 16, 22, 6);
          draw.fill();
        }
        draw.fillStyle = '#f8e8c4';
        draw.font = '600 13px GraphikTH, sans-serif';
        draw.textAlign = 'center';
        ['D', 'F', 'J', 'K'].forEach((key, index) => draw.fillText(key, index * lane + lane / 2, height - 30));
      }
      if (elapsed >= duration) { finish(); return; }
      current.raf = requestAnimationFrame(frame);
    }
    if (playing && run.current) run.current.raf = requestAnimationFrame(frame);
    return () => { if (run.current) cancelAnimationFrame(run.current.raf); };
  }, [playing, finish]);
  useEffect(() => {
    const down = event => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      const isInput = event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA');
      const lane = KEY_LANES[key];
      if (!isInput && lane !== undefined && !modal) { event.preventDefault(); hitLane(lane); }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [hitLane, modal]);
  useEffect(() => () => {
    window.clearInterval(audioTimer.current);
    if (audio.current) audio.current.close();
  }, []);

  function downloadPoster() {
    if (!result) return;
    const element = document.createElement('canvas');
    element.width = 900;
    element.height = 1200;
    const draw = element.getContext('2d');
    draw.fillStyle = '#f7e8c5'; draw.fillRect(0, 0, 900, 1200);
    draw.fillStyle = '#2b1d10'; draw.fillRect(40, 40, 820, 1120);
    draw.strokeStyle = '#d7a947'; draw.lineWidth = 3; draw.strokeRect(65, 65, 770, 1070);
    draw.textAlign = 'center'; draw.fillStyle = '#e5b94e'; draw.font = '24px sans-serif'; draw.fillText('THE CORNER TABLE PRESENTS', 450, 145);
    draw.fillStyle = '#fff1cf'; draw.font = 'bold 90px Georgia'; draw.fillText('BISTRO', 450, 270); draw.fillText('BEAT', 450, 370);
    draw.fillStyle = '#d7a947'; draw.beginPath(); draw.arc(450, 540, 115, 0, Math.PI * 2); draw.fill();
    draw.fillStyle = '#2b1d10'; draw.beginPath(); draw.arc(450, 540, 78, 0, Math.PI * 2); draw.fill();
    draw.fillStyle = '#fff1cf'; draw.font = 'bold 36px sans-serif'; draw.fillText(SONGS[result.instrument].name, 450, 730);
    draw.font = 'bold 64px sans-serif'; draw.fillText(fmt(result.score), 450, 895);
    draw.font = '22px sans-serif'; draw.fillText('MAX COMBO ' + result.maxCombo + ' · ' + new Date(result.date).toLocaleDateString(), 450, 950);
    const link = document.createElement('a'); link.download = 'bistro-beat-gig-poster.png'; link.href = element.toDataURL('image/png'); link.click();
  }
  function submitGig() {
    if (!wallet) { setModal('wallet'); return; }
    if (!STAGE_ADDRESS || !TIP_ADDRESS) { notify('BistroStage and TIP must be deployed and configured first. Your local result is kept.'); return; }
    if (!result || result.score <= 0 || result.score > 10000000) { notify('A gig needs a score between 1 and 10,000,000.'); return; }
    const fixed = [word(result.instrument), word(selected), word(result.score), word(result.maxCombo)];
    const data = encodeStringCall('submitGigResult(uint8,uint8,uint32,uint16,string)', fixed, shout);
    queueTransaction('Submit gig · ' + fmt(result.score) + ' points', STAGE_ADDRESS, data);
  }
  async function beginCase() {
    if (!STAGE_ADDRESS || !TIP_ADDRESS) { notify('BistroStage and TIP are not configured.'); return; }
    setCaseBusy(true);
    try {
      const allowance = await window.ethereum.request({ method: 'eth_call', params: [{ to: TIP_ADDRESS, data: selector('allowance(address,address)') + addressWord(wallet) + addressWord(STAGE_ADDRESS) }, 'latest'] });
      if (BigInt(allowance) >= BigInt('100000000000000000000')) { setCaseStep('open'); return; }
      queueTransaction('Approve 100 TIP for Mystery Case', TIP_ADDRESS, SELECTORS.approve + addressWord(STAGE_ADDRESS) + word('100000000000000000000'), '0x0', 'approve');
    } catch (error) { notify(error.message || 'TIP allowance could not be read.'); }
    finally { setCaseBusy(false); }
  }
  async function requestCase() {
    setCaseBusy(true);
    try {
      let value = '0x0';
      if (ENTROPY_ADAPTER) value = await window.ethereum.request({ method: 'eth_call', params: [{ to: ENTROPY_ADAPTER, data: SELECTORS.feeAndGas + word(120000) }, 'latest'] });
      queueTransaction('Open Mystery Case · 100 TIP', STAGE_ADDRESS, SELECTORS.openCase, value, 'open');
    } catch (error) { notify(error.message || 'The entropy fee could not be read.'); }
    finally { setCaseBusy(false); }
  }
  function settleRoll() {
    if (!rollId) { notify('Open a case first to obtain its roll id.'); return; }
    queueTransaction('Settle Mystery Case #' + rollId, STAGE_ADDRESS, SELECTORS.settleCase + word(rollId), '0x0', 'settle');
  }
  function openShop(kind) {
    if (!wallet) { setModal('wallet'); return; }
    if (!STAGE_ADDRESS || !TIP_ADDRESS || (kind === 'vip' && !USDT_ADDRESS)) { notify('Deploy and configure BistroStage and its token addresses first.'); return; }
    setModal(kind);
  }
  const titles = { wallet: 'Connect your wallet', guide: 'Gas & starter guide', result: 'That’s a wrap!', confirm: 'Review transaction', case: 'Mystery instrument case', vip: 'VIP USDT case', swap: 'Swap KUB to USDT', onboarding: 'Your first night at Bistro Beat' };

  return (
    <div className="min-h-screen bg-bg text-text font-sans antialiased">
    <header className="bg-surface border-b border-border-subtle sticky top-0 z-30"><div className="mx-auto max-w-5xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
      <button onClick={() => setTab('stage')} className={'flex items-center gap-2 font-heading font-bold text-lg ' + focus}><span className="size-9 grid place-items-center rounded-control bg-primary/10 text-link"><i data-lucide="disc-3"></i></span>Bistro Beat</button>
      <div className="flex items-center gap-2"><span className="hidden sm:inline text-sm text-text-muted">{network}</span><button aria-label="Open player onboarding" onClick={() => { setOnboardStep(0); setModal('onboarding'); }} className={btn + ' min-w-11 grid place-items-center border border-border bg-surface'}><i data-lucide="circle-help"></i></button><button onClick={() => setModal(wallet ? 'guide' : 'wallet')} className={btn + ' ' + (wallet ? 'border border-border bg-surface' : 'bg-primary hover:bg-primary-hover text-on-primary') + ' text-sm'}>{wallet ? short(wallet) : 'Connect'}</button></div>
    </div></header>
    <nav className="bg-surface border-b border-border-subtle"><div className="mx-auto max-w-5xl px-2 flex overflow-x-auto">{[['stage', 'Stage', 'music'], ['community', 'Community', 'users'], ['shop', 'Bistro shop', 'shopping-bag'], ['transactions', 'My transactions', 'receipt-text']].map(item => <button key={item[0]} onClick={() => setTab(item[0])} className={'min-h-12 px-3 sm:px-5 flex items-center gap-2 whitespace-nowrap text-sm font-medium border-b-2 ' + focus + ' ' + (tab === item[0] ? 'border-primary text-text' : 'border-transparent text-text-muted')}><i data-lucide={item[2]} className="size-4"></i>{item[1]}</button>)}</div></nav>
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-8">
      {tab === 'stage' && <React.Fragment>
        <section className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4"><div><p className="text-sm font-medium text-link mb-2">TONIGHT AT THE CORNER TABLE</p><h1 className="text-3xl sm:text-4xl font-bold font-heading tracking-tight">Your table. Your tempo.</h1><p className="mt-2 text-text-muted">Play the four lanes, win the room, and make this gig yours.</p></div><button onClick={() => startGame(true)} disabled={playing} className={btn + ' border border-border bg-surface hover:bg-surface-muted shrink-0'}>15s Soundcheck</button></section>
        <div className="grid lg:grid-cols-[1fr_300px] gap-6">
          <section className={card + ' !p-3 sm:!p-4'}>
            <div className="flex items-center justify-between gap-2 mb-3 px-1"><div><h2 className="font-semibold">{tutorial ? 'Soundcheck' : song.name}</h2><p className="text-sm text-text-muted">{tutorial ? 'Learn the groove' : song.genre + ' · ' + song.bpm + ' BPM'}</p></div><div className="text-right"><p className="text-2xl font-bold tabular-nums">{fmt(stats.score)}</p><p className="text-sm text-text-muted">{Math.floor(stats.combo)} combo</p></div></div>
            <div className="h-2 rounded-full bg-surface-muted overflow-hidden mb-3"><div className="h-full bg-primary" style={{ width: (playing ? Math.min(100, time / (tutorial ? 15 : 48) * 100) : 0) + '%' }}></div></div>
            <div className="relative rounded-control overflow-hidden"><canvas ref={canvas} className="w-full h-[380px] sm:h-[440px]" aria-label="Four-lane rhythm note highway"></canvas>
              <div className="absolute top-4 inset-x-0 text-center pointer-events-none"><p className={'font-bold text-xl ' + (stats.feedback === 'PERFECT' ? 'text-success' : stats.feedback === 'MISS' ? 'text-danger' : 'text-text')}>{stats.feedback}</p>{stats.fever && <p className="text-sm font-semibold mt-1">FEVER MODE</p>}</div>
              {!playing && <div className="absolute inset-0 bg-bg/80 grid place-items-center p-6"><div className="text-center max-w-xs"><span className="mx-auto size-12 grid place-items-center rounded-control bg-primary/10 text-link"><i data-lucide="guitar" className="size-6"></i></span><h3 className="mt-3 text-xl font-semibold">Ready for your set?</h3><p className="mt-1 text-sm text-text-muted">Tap the lanes as notes cross the amber line. Use D F J K on desktop.</p><button onClick={() => startGame(false)} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary mt-5 w-full'}>Start 48s gig</button></div></div>}
            </div>
            <div className="grid grid-cols-4 gap-2 mt-3">{['D', 'F', 'J', 'K'].map((key, index) => <button key={key} aria-label={'Tap lane ' + (index + 1)} onPointerDown={event => { event.preventDefault(); hitLane(index); }} className={'lane-key ' + btn + ' h-16 sm:h-14 bg-surface-muted border border-border text-lg font-bold active:bg-primary active:text-on-primary'}>{key}</button>)}</div>
            <div className="mt-4"><div className="flex justify-between text-sm mb-2"><span>Crowd satisfaction</span><span>{Math.round(stats.crowd)}%</span></div><div className="h-3 bg-surface-muted rounded-full overflow-hidden"><div className={'h-full ' + (stats.crowd < 30 ? 'bg-danger' : 'bg-success')} style={{ width: stats.crowd + '%' }}></div></div></div>
          </section>
          <aside className="space-y-6"><section className={card}><h2 className="text-xl font-semibold">Your instruments</h2><p className="text-sm text-text-muted mt-1">Each one changes the set.</p><div className="mt-4 space-y-2">{SONGS.map((item, index) => <button key={item.name} onClick={() => unlocked[index] ? setSelected(index) : setModal('shop')} className={'w-full text-left p-3 rounded-control border min-h-11 ' + focus + ' ' + (selected === index ? 'border-primary bg-primary/10' : 'border-border-subtle hover:bg-surface-muted')}><div className="flex items-center justify-between gap-2"><span className="font-medium text-sm">{item.name}</span>{!unlocked[index] && <i data-lucide="lock" className="size-4"></i>}</div><span className="text-xs text-text-muted">{item.rarity} · {item.bpm} BPM</span></button>)}</div></section><section className={card}><h2 className="font-semibold">Set modifiers</h2><p className="mt-3 text-sm text-success">{song.pro}</p><p className="mt-1 text-sm text-text-muted">{song.con}</p><p className="mt-4 text-sm text-text-muted">{song.desc}</p></section><section className={card}><div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold">InstrumentNFT wallet</h2><p className="text-sm text-text-muted mt-1">Tokens held by your connected wallet.</p></div>{wallet && <button aria-label="Refresh InstrumentNFT inventory" onClick={() => loadInventory(wallet)} className={btn + ' min-w-11 grid place-items-center border border-border'}><i data-lucide="refresh-cw"></i></button>}</div>{!wallet ? <div className="mt-4"><p className="text-sm text-text-muted">Connect to read your collection.</p><button onClick={() => setModal('wallet')} className={btn + ' border border-border w-full mt-3'}>Connect wallet</button></div> : inventory.status === 'loading' ? <div className="mt-4 space-y-2 animate-pulse"><div className="h-12 bg-surface-muted rounded-control"></div><div className="h-12 bg-surface-muted rounded-control"></div></div> : inventory.status === 'error' ? <div className="mt-4"><p className="text-sm text-danger">{inventory.error}</p><button onClick={() => loadInventory(wallet)} className={btn + ' border border-border w-full mt-3'}>Try again</button></div> : inventory.ids.length === 0 ? <div className="mt-4 p-4 rounded-control bg-surface-muted"><p className="text-sm text-text-muted">No InstrumentNFT tokens in this wallet yet.</p></div> : <div className="mt-4 space-y-2"><p className="text-sm text-text-muted">{inventory.ids.length} token{inventory.ids.length === 1 ? '' : 's'} owned</p>{inventory.ids.map(id => <div key={id} className="p-3 rounded-control bg-surface-muted flex items-center gap-3"><i data-lucide="badge-check" className="text-link"></i><span className="text-sm font-medium">InstrumentNFT #{id}</span></div>)}</div>}</section></aside>
        </div>
      </React.Fragment>}
      {tab === 'community' && <React.Fragment><div className="mb-6"><h1 className="text-3xl sm:text-4xl font-bold font-heading tracking-tight">Restaurant stage community</h1><p className="mt-2 text-text-muted">Tonight’s local board. On-chain results appear here after deployment.</p></div><section className={card}><div className="space-y-3">{SAMPLE.map((artist, index) => <article key={artist.address} className="p-4 rounded-control bg-surface-muted flex flex-col sm:flex-row sm:items-center gap-4"><div className="size-10 shrink-0 grid place-items-center rounded-full bg-primary/10 text-link font-bold">{index + 1}</div><div className="min-w-0 flex-1"><h2 className="font-semibold">{artist.name}</h2><p className="text-sm text-text-muted mt-1">“{artist.shout}”</p><p className="text-sm mt-2"><strong>{fmt(artist.score)}</strong> · {SONGS[artist.instrument].name} · {artist.tips} fan tips</p></div><button onClick={() => setTipOpen(artist)} className={btn + ' border border-border bg-surface hover:bg-bg shrink-0'}>Tip artist</button></article>)}</div></section><p className="mt-4 text-sm text-text-muted">Sample entries are local editorial content, not live blockchain data.</p></React.Fragment>}
      {tab === 'shop' && <React.Fragment><div className="mb-6"><h1 className="text-3xl sm:text-4xl font-bold font-heading tracking-tight">The bistro back room</h1><p className="mt-2 text-text-muted">Discover a new sound. Unavailable on-chain actions stay disabled.</p></div><section className={card + ' mb-6'}><div className="flex items-center gap-3"><span className="size-10 grid place-items-center rounded-control bg-primary/10 text-link"><i data-lucide="blocks"></i></span><div><h2 className="text-xl font-semibold">Web3 readiness</h2><p className="text-sm text-text-muted">Contract configuration on the current project.</p></div></div><div className="mt-5 grid sm:grid-cols-2 gap-3">{[['InstrumentNFT', true, 'Deployed · inventory reads available'], ['BistroStage', !!STAGE_ADDRESS, STAGE_ADDRESS ? 'Configured' : 'Deploy and configure address'], ['TIP', !!TIP_ADDRESS, TIP_ADDRESS ? 'Configured' : 'Deploy BistroTip and configure address'], ['USDT · optional VIP', !!USDT_ADDRESS, USDT_ADDRESS ? 'Configured' : 'Not configured · VIP disabled'], ['Entropy · optional', !!ENTROPY_ADAPTER, ENTROPY_ADAPTER ? 'Configured · live fee read' : 'Not configured · testnet fallback only']].map(row => <div key={row[0]} className="p-4 rounded-control bg-surface-muted flex items-start gap-3"><span className={'mt-2 size-2 rounded-full shrink-0 ' + (row[1] ? 'bg-success' : 'bg-danger')}></span><div><p className="font-medium text-sm">{row[0]}</p><p className="text-sm text-text-muted mt-1">{row[2]}</p></div></div>)}</div></section><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{[['case', 'Mystery case', '100 TIP plus any required entropy fee. Approve, open, then settle your roll.', !!STAGE_ADDRESS && !!TIP_ADDRESS], ['vip', 'VIP USDT case', '2 USDT. Requires configured USDT and its transaction flow.', false], ['swap', 'KUB → USDT', 'KUBLERX quoting is available only after its contract addresses are configured.', false]].map(item => <section key={item[0]} className={card}><span className="size-10 grid place-items-center rounded-control bg-primary/10 text-link"><i data-lucide={item[0] === 'case' ? 'package-open' : item[0] === 'vip' ? 'sparkles' : 'arrow-left-right'}></i></span><h2 className="mt-4 text-xl font-semibold">{item[1]}</h2><p className="mt-2 text-sm text-text-muted">{item[2]}</p><button disabled={!item[3]} onClick={() => item[3] && openShop(item[0])} className={btn + ' border border-border bg-surface hover:bg-surface-muted mt-5 w-full'}>{item[3] ? 'Open ' + item[1] : 'Not configured'}</button></section>)}</div></React.Fragment>}
      {tab === 'transactions' && <React.Fragment><div className="mb-6"><h1 className="text-3xl sm:text-4xl font-bold font-heading tracking-tight">My transactions</h1><p className="mt-2 text-text-muted">Stored on this device for {wallet ? short(wallet) : 'your connected wallet'} on the current chain. {wallet && network === 'kub-testnet' && <a href={'https://testnet.kubscan.com/address/' + wallet} target="_blank" rel="noreferrer" className={'text-link underline ' + focus}>View wallet on KUB Scan</a>}</p></div><section className={card}>{!wallet ? <div className="text-center py-8"><p className="text-text-muted">Connect a wallet to see its transaction history.</p><button onClick={() => setModal('wallet')} className={btn + ' bg-primary text-on-primary mt-4'}>Connect wallet</button></div> : transactions.length === 0 ? <p className="text-center py-8 text-text-muted">No transactions from this wallet on this chain yet.</p> : <div className="space-y-3">{transactions.map(tx => <div key={tx.hash} className="p-4 bg-surface-muted rounded-control"><div className="flex justify-between gap-3"><span className="font-medium">{tx.label}</span><span className="text-sm">{tx.status}</span></div><code className="block mt-2 text-xs break-all">{tx.hash}</code><div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs text-text-muted"><span>{tx.at ? new Date(tx.at).toLocaleString() : 'Submitted from this device'}</span>{network === 'kub-testnet' && <a href={'https://testnet.kubscan.com/tx/' + tx.hash} target="_blank" rel="noreferrer" className={'text-link underline min-h-11 inline-flex items-center ' + focus}>View on KUB Scan</a>}</div></div>)}</div>}</section></React.Fragment>}
    </main>
    <footer className="border-t border-border-subtle mt-10"><div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 text-sm text-text-muted flex flex-wrap justify-between gap-2"><span>Bistro Beat · AI Arcade Hackathon</span><button onClick={() => setModal('guide')} className={'underline min-h-11 ' + focus}>Gas & starter guide</button></div></footer>
    {toast && <div role="status" className="fixed bottom-4 left-4 right-4 sm:left-auto sm:max-w-md z-50 bg-text text-bg rounded-control p-4 shadow-lg">{toast}</div>}
    {modal && <div className="fixed inset-0 z-40 bg-text/60 grid place-items-end sm:place-items-center p-0 sm:p-4"><section role="dialog" aria-modal="true" aria-label={titles[modal] || 'Bistro Beat'} className="bg-surface text-text w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-card sm:rounded-card border border-border-subtle p-5 sm:p-6">
      <div className="flex justify-between items-center gap-4"><h2 className="text-xl font-semibold">{titles[modal] || 'Bistro Beat'}</h2><button aria-label="Close dialog" onClick={() => setModal('')} className={btn + ' min-w-11 grid place-items-center border border-border'}><i data-lucide="x"></i></button></div>
      {modal === 'onboarding' && <div className="mt-5"><div className="flex gap-2" aria-label={'Onboarding step ' + (onboardStep + 1) + ' of 4'}>{[0,1,2,3].map(step => <span key={step} className={'h-1.5 flex-1 rounded-full ' + (step <= onboardStep ? 'bg-primary' : 'bg-surface-muted')}></span>)}</div><p className="mt-4 text-sm font-medium text-link">STEP {onboardStep + 1} OF 4</p>{onboardStep === 0 && <div className="mt-2"><h3 className="text-2xl font-semibold">Find the beat first</h3><p className="mt-2 text-text-muted">Try a free 15-second Soundcheck. No wallet, gas or on-chain transaction is needed.</p><div className="mt-4 p-4 rounded-control bg-surface-muted text-sm text-text-muted">Tap the four lanes when notes cross the line. Desktop players can use D F J K.</div><button onClick={() => { finishOnboarding(); startGame(true); }} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary w-full mt-5'}>Try Soundcheck</button></div>}{onboardStep === 1 && <div className="mt-2"><h3 className="text-2xl font-semibold">Connect when you are ready</h3><p className="mt-2 text-text-muted">Your browser or mobile wallet confirms every transaction. Bistro Beat never asks for a recovery phrase or private key.</p>{wallet ? <p className="mt-4 text-success">Connected as {short(wallet)}</p> : <button onClick={async () => { const ok = await connect(); if (ok) setOnboardStep(2); }} className={btn + ' bg-primary text-on-primary w-full mt-5'}>Connect wallet</button>}</div>}{onboardStep === 2 && <div className="mt-2"><h3 className="text-2xl font-semibold">Keep test KUB for gas</h3><p className="mt-2 text-text-muted">Test KUB pays transaction fees on this test network and has no value. Your wallet shows the fee before you approve.</p>{wallet ? <div className="mt-4 p-4 rounded-control bg-surface-muted"><p className="text-sm">Balance: <strong>{balance}</strong></p><button onClick={refreshBalance} className={btn + ' border border-border w-full mt-3'}>Refresh test KUB balance</button></div> : <button onClick={() => setOnboardStep(1)} className={btn + ' border border-border w-full mt-5'}>Connect a wallet first</button>}</div>}{onboardStep === 3 && <div className="mt-2"><h3 className="text-2xl font-semibold">Gigs, rewards and cases</h3><p className="mt-2 text-text-muted">After a full gig, submit its score when BistroStage is ready. Mystery Cases use 100 TIP and separate approve, open and settle transactions.</p><p className="mt-3 text-sm text-text-muted">Cases grant unlock credit in BistroStage; they do not mint an NFT to your wallet.</p></div>}<div className="grid grid-cols-2 gap-3 mt-6"><button disabled={onboardStep === 0} onClick={() => setOnboardStep(value => Math.max(0, value - 1))} className={btn + ' border border-border'}>Back</button>{onboardStep < 3 ? <button onClick={() => setOnboardStep(value => value + 1)} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary'}>Next</button> : <button onClick={finishOnboarding} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary'}>Enter the bistro</button>}</div></div>}
      {modal === 'wallet' && <div className="mt-5 space-y-4"><p className="text-text-muted">Soundcheck never needs a wallet. Connect only for on-chain features.</p><button onClick={connect} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary w-full'}>Connect browser / mobile wallet</button><p className="text-sm text-text-muted">Uses the wallet provider supplied by Studio.</p></div>}
      {modal === 'guide' && <div className="mt-5 space-y-4"><p className="text-text-muted">Start free with Soundcheck. On-chain submissions require native KUB for gas.</p>{wallet ? <div className="p-4 rounded-control bg-surface-muted"><code className="text-sm break-all block">{wallet}</code><div className="flex gap-2 mt-3"><button onClick={() => { if (navigator.clipboard) navigator.clipboard.writeText(wallet); notify('Address copied when clipboard access is available.'); }} className={btn + ' border border-border bg-surface'}>Copy address</button><button onClick={refreshBalance} className={btn + ' border border-border bg-surface'}>Refresh</button></div><p className="mt-3 text-sm">Balance: <strong>{balance}</strong></p>{network === 'kub-testnet' && <a href={'https://testnet.kubscan.com/address/' + wallet} target="_blank" rel="noreferrer" className={'text-link underline inline-flex items-center min-h-11 mt-2 ' + focus}>View wallet on KUB Scan</a>}</div> : <button onClick={() => setModal('wallet')} className={btn + ' bg-primary text-on-primary w-full'}>Connect to view address</button>}</div>}
      {modal === 'result' && result && <div className="mt-5"><div className="text-center py-3"><p className="text-3xl text-link">{'★'.repeat(result.stars)}</p><p className="mt-3 text-4xl font-bold tabular-nums">{fmt(result.score)}</p><p className="text-text-muted">{result.maxCombo} max combo · {Math.round(result.accuracy * 100)}% accuracy</p></div>{!tutorial && <React.Fragment><label className="text-sm font-medium" htmlFor="shout">Crowd shoutout (optional)</label><input id="shout" value={shout} onChange={event => setShout(event.target.value)} maxLength={140} placeholder="Thanks for listening, Corner Table!" className={'mt-2 h-11 w-full rounded-control border border-border bg-surface px-3 ' + focus} /></React.Fragment>}<div className="grid sm:grid-cols-2 gap-3 mt-5"><button onClick={downloadPoster} className={btn + ' border border-border bg-surface hover:bg-surface-muted'}>Download poster</button>{!tutorial && <button onClick={submitGig} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary'}>Submit gig on-chain</button>}</div><button onClick={() => setModal('')} className={btn + ' w-full mt-3 text-text-muted'}>Back to the stage</button></div>}
      {modal === 'confirm' && pendingTx && <div className="mt-5"><p className="text-text-muted">This sends one transaction on {network}. Your wallet shows the gas cost. Transactions cannot be undone.</p><div className="p-4 rounded-control bg-surface-muted mt-4 text-sm"><p className="font-medium">{pendingTx.label}</p><p className="mt-2 break-all text-xs">To: {pendingTx.to}</p></div><button onClick={sendPending} disabled={sending} className={btn + ' bg-primary text-on-primary w-full mt-5'}>{sending ? 'Waiting for confirmation…' : 'Review in wallet'}</button></div>}
      {modal === 'case' && <div className="mt-5"><p className="text-text-muted">Three separate wallet confirmations keep the token spend and roll explicit. The 100 TIP allowance is checked first.</p><ol className="mt-4 space-y-2 text-sm">{[['approve', '1. Approve up to 100 TIP'], ['open', '2. Open case and receive a roll id'], ['settle', '3. Settle the roll for unlock credit']].map(item => <li key={item[0]} className={'p-3 rounded-control ' + (caseStep === item[0] ? 'bg-primary/10 font-medium' : 'bg-surface-muted text-text-muted')}>{item[1]}</li>)}</ol>{caseStep === 'complete' ? <div className="mt-5 p-4 rounded-control bg-surface-muted"><p className="text-success font-medium">Roll settled</p><p className="text-sm text-text-muted mt-1">The unlock credit belongs to your wallet in BistroStage. It is not an NFT mint.</p></div> : <button disabled={caseBusy || sending} onClick={caseStep === 'approve' ? beginCase : caseStep === 'open' ? requestCase : settleRoll} className={btn + ' bg-primary hover:bg-primary-hover text-on-primary w-full mt-5'}>{caseBusy ? 'Reading contract…' : caseStep === 'approve' ? 'Check allowance & approve' : caseStep === 'open' ? 'Open Mystery Case' : 'Settle roll' + (rollId ? ' #' + rollId : '')}</button>}</div>}
      {modal === 'swap' && <div className="mt-5"><p className="text-text-muted">KUBLERX QuoterV2 and SwapRouter addresses are not configured yet. No swap can be sent.</p><button onClick={() => notify('Configure KUBLERX, USDT and KKUB addresses before requesting a quote.')} className={btn + ' border border-border w-full mt-5'}>Check configuration</button></div>}
    </section></div>}
    {tipOpen && <div className="fixed inset-0 z-50 bg-text/60 grid place-items-center p-4"><section role="dialog" aria-modal="true" aria-label="Tip artist" className="bg-surface rounded-card border border-border-subtle p-6 w-full max-w-sm"><h2 className="text-xl font-semibold">Tip {tipOpen.name}</h2><p className="mt-2 text-sm text-text-muted">Sample profiles cannot receive transfers. Use a deployed leaderboard entry for on-chain tips.</p><button onClick={() => setTipOpen(null)} className={btn + ' border border-border w-full mt-5'}>Close</button></section></div>}
    </div>
  );
}
