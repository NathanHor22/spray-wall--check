// Spray hiss, ball rattle and start ping, all synthesised.
const HISS_VOLUME = 0.065

export function createSound() {
  let audio
  let hissGain
  let on = true

  function unlock() {
    try {
      if (!audio) {
        audio = new (window.AudioContext || window.webkitAudioContext)()
        const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
        const samples = buffer.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        const noise = audio.createBufferSource()
        noise.buffer = buffer
        noise.loop = true
        hissGain = audio.createGain()
        hissGain.gain.value = 0
        noise.connect(hissGain).connect(audio.destination)
        noise.start()
      }
      audio.resume()
    } catch {} // Painting still works without audio.
  }

  function tone(type, frequency, volume, at, duration) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = type
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(volume, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(at)
    oscillator.stop(at + duration + 0.01)
  }

  return {
    unlock,
    hiss(level) { if (hissGain) hissGain.gain.value = on ? HISS_VOLUME * level : 0 },
    ping() { if (audio && on) tone('sine', 700, 0.08, audio.currentTime, 0.14) },
    clink() { if (audio && on) tone('triangle', 1500, 0.12, audio.currentTime, 0.07) },
    rattle() {
      if (!audio || !on) return
      for (let i = 0; i < 3; i++) tone('triangle', 900 + Math.random() * 900, 0.25, audio.currentTime + i * 0.055, 0.04)
    },
    toggle() { on = !on; unlock(); return on }
  }
}
