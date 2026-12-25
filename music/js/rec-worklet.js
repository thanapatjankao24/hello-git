class Rec extends AudioWorkletProcessor { process(i) { const c = i[0] && i[0][0]; if (c) this.port.postMessage({d: c.slice(0), f: currentFrame}); return true; } }
registerProcessor('rec', Rec);
