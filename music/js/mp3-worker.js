'use strict';
/* แปลงเสียงเป็น MP3 ในเบื้องหลัง (ใช้ lamejs 1.2.1, LGPL) */
if (typeof lamejs === 'undefined') importScripts('lame.min.js');
onmessage = e => {
  const {L, R, sr, kbps} = e.data, enc = new lamejs.Mp3Encoder(2, sr, kbps), N = 1152, out = []; let last = 0;
  for (let i = 0; i < L.length; i += N) { const b = enc.encodeBuffer(L.subarray(i, i + N), R.subarray(i, i + N)); if (b.length) out.push(new Uint8Array(b)); if (i - last > sr * 4) { last = i; postMessage({p: i / L.length}); } }
  const b = enc.flush(); if (b.length) out.push(new Uint8Array(b)); postMessage({done: new Blob(out, {type: 'audio/mpeg'})});
};
