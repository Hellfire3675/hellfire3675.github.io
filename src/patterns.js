(() => {
  'use strict';
  // Each hexadecimal digit is a group of four sixteenth notes, high bit first.
  const grooves = [
    ['Midnight Drive', 112, 12, '8828 0808 0008 aaaa 2020 0241 0012 4100'],
    ['Velvet Breaks', 92, 28, '8290 0818 0800 aabb 0020 4101 0020 0402'],
    ['Neon Avenue', 126, 4, '8888 0808 080a 9999 2222 04a0 0003 4010'],
    ['Low Tide', 78, 19, '8421 0080 0080 abaa 0202 0010 0048 1101'],
    ['Solar Flare', 145, 0, '8924 0848 0808 afaf 2020 0120 0210 0003'],
    ['After Hours', 102, 24, '8190 0808 0008 aaab 0200 2048 0004 0432']
  ];

  function preset(index) {
    const [name, bpm, swing, hex] = grooves[index];
    const rows = hex.split(' ').map(group => {
      const mask = parseInt(group, 16);
      return Array.from({length: 16}, (_, step) => Boolean(mask & (0x8000 >> step)));
    });
    return { name, bpm, swing, rows, muted: Array(8).fill(false) };
  }

  function randomize(bank) {
    // Anchor the downbeat and backbeat while varying the fills and syncopation.
    bank.rows = bank.rows.map((_, voice) => Array.from({length: 16}, (_, step) => {
      if (voice === 0 && step % 8 === 0) return true;
      if (voice === 1) return step % 8 === 4 || (step === 15 && Math.random() < .25);
      if (voice === 2) return step % 8 === 4 && Math.random() < .7;
      if (voice === 3) return step % 2 === 0 || Math.random() < .25;
      if (voice === 4) return step % 4 === 2 && Math.random() < .58;
      return Math.random() < (voice === 0 ? .18 : .12);
    }));
    bank.muted.fill(false);
    bank.name = 'Lucky Break';
  }
  Object.assign(globalThis.Beatpress, { preset, randomize, names: grooves.map(g => g[0]) });
})();
