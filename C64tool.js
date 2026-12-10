const TOOL_ID = 'c64',
TOOL_NAME = 'Commodore 64';
if (typeof tool.registerCleanup !== 'function') 
	return { id: TOOL_ID, name: TOOL_NAME };

function makeCPU(rd, wr) {
  const IMP=0,ACC=1,IMM=2,ZP=3,ZPX=4,ZPY=5,ABS=6,ABX=7,ABY=8,IND=9,IZX=10,IZY=11,REL=12;
  const OPN = new Array(256).fill(null), OPM = new Uint8Array(256);
  const def = (n, l) => l.forEach(([o, m]) => { OPN[o] = n; OPM[o] = m; });
  const g1 = b => [[b+9,IMM],[b+5,ZP],[b+0x15,ZPX],[b+0xd,ABS],[b+0x1d,ABX],[b+0x19,ABY],[b+1,IZX],[b+0x11,IZY]];
  ['ORA','AND','EOR','ADC','STA','LDA','CMP','SBC'].forEach((n,i)=>def(n, g1(i*0x20).filter(([o])=>o!==0x89)));
  const sh = b => [[b+0xa,ACC],[b+6,ZP],[b+0x16,ZPX],[b+0xe,ABS],[b+0x1e,ABX]];
  def('ASL',sh(0)); def('ROL',sh(0x20)); def('LSR',sh(0x40)); def('ROR',sh(0x60));
  def('INC',[[0xe6,ZP],[0xf6,ZPX],[0xee,ABS],[0xfe,ABX]]);
  def('DEC',[[0xc6,ZP],[0xd6,ZPX],[0xce,ABS],[0xde,ABX]]);
  def('LDX',[[0xa2,IMM],[0xa6,ZP],[0xb6,ZPY],[0xae,ABS],[0xbe,ABY]]);
  def('LDY',[[0xa0,IMM],[0xa4,ZP],[0xb4,ZPX],[0xac,ABS],[0xbc,ABX]]);
  def('STX',[[0x86,ZP],[0x96,ZPY],[0x8e,ABS]]);
  def('STY',[[0x84,ZP],[0x94,ZPX],[0x8c,ABS]]);
  def('CPX',[[0xe0,IMM],[0xe4,ZP],[0xec,ABS]]);
  def('CPY',[[0xc0,IMM],[0xc4,ZP],[0xcc,ABS]]);
  def('BIT',[[0x24,ZP],[0x2c,ABS]]);
  def('JMP',[[0x4c,ABS],[0x6c,IND]]); def('JSR',[[0x20,ABS]]);
  [['BPL',0x10],['BMI',0x30],['BVC',0x50],['BVS',0x70],['BCC',0x90],['BCS',0xb0],['BNE',0xd0],['BEQ',0xf0]].forEach(([n,o])=>def(n,[[o,REL]]));
  [['BRK',0],['PHP',8],['CLC',0x18],['PLP',0x28],['SEC',0x38],['RTI',0x40],['PHA',0x48],['CLI',0x58],['RTS',0x60],
   ['PLA',0x68],['SEI',0x78],['DEY',0x88],['TXA',0x8a],['TYA',0x98],['TXS',0x9a],['TAY',0xa8],['TAX',0xaa],
   ['CLV',0xb8],['TSX',0xba],['INY',0xc8],['DEX',0xca],['CLD',0xd8],['INX',0xe8],['NOP',0xea],['SED',0xf8]]
   .forEach(([n,o])=>def(n,[[o,IMP]]));
  [0x1a,0x3a,0x5a,0x7a,0xda,0xfa].forEach(o=>def('NOP',[[o,IMP]]));
  [0x80,0x82,0x89,0xc2,0xe2].forEach(o=>def('NOP',[[o,IMM]]));
  [0x04,0x44,0x64].forEach(o=>def('NOP',[[o,ZP]]));
  [0x14,0x34,0x54,0x74,0xd4,0xf4].forEach(o=>def('NOP',[[o,ZPX]]));
  def('NOP',[[0x0c,ABS]]); [0x1c,0x3c,0x5c,0x7c,0xdc,0xfc].forEach(o=>def('NOP',[[o,ABX]]));
  const rmw = b => [[b+3,IZX],[b+7,ZP],[b+0xf,ABS],[b+0x13,IZY],[b+0x17,ZPX],[b+0x1b,ABY],[b+0x1f,ABX]];
  def('SLO',rmw(0)); def('RLA',rmw(0x20)); def('SRE',rmw(0x40)); def('RRA',rmw(0x60)); def('DCP',rmw(0xc0)); def('ISC',rmw(0xe0));
  def('SAX',[[0x83,IZX],[0x87,ZP],[0x8f,ABS],[0x97,ZPY]]);
  def('LAX',[[0xa3,IZX],[0xa7,ZP],[0xaf,ABS],[0xb3,IZY],[0xb7,ZPY],[0xbf,ABY]]);
  def('LXA',[[0xab,IMM]]); def('XAA',[[0x8b,IMM]]); def('ANC',[[0x0b,IMM],[0x2b,IMM]]);
  def('ALR',[[0x4b,IMM]]); def('ARR',[[0x6b,IMM]]); def('SBX',[[0xcb,IMM]]); def('SBC',[[0xeb,IMM]]);
  def('LAS',[[0xbb,ABY]]); def('SHA',[[0x93,IZY],[0x9f,ABY]]); def('SHX',[[0x9e,ABY]]); def('SHY',[[0x9c,ABX]]); def('TAS',[[0x9b,ABY]]);
  [0x02,0x12,0x22,0x32,0x42,0x52,0x62,0x72,0x92,0xb2,0xd2,0xf2].forEach(o=>def('JAM',[[o,IMP]]));

  // access kind per mnemonic: r = read, w = write, m = read-modify-write, x = special
  const KIND = {};
  'LDA LDX LDY ADC SBC AND ORA EOR CMP CPX CPY BIT LAX LXA XAA ANC ALR ARR SBX LAS NOP'.split(' ').forEach(n=>KIND[n]='r');
  'STA STX STY SAX SHA SHX SHY TAS'.split(' ').forEach(n=>KIND[n]='w');
  'ASL LSR ROL ROR INC DEC SLO RLA SRE RRA DCP ISC'.split(' ').forEach(n=>KIND[n]='m');

  const c = { A:0, X:0, Y:0, S:0xfd, PC:0, C:0, Z:0, I:1, D:0, V:0, N:0,
    irq:()=>false, nmiPending:false, ip1:false, ip2:false, np1:false, np2:false, jammed:false };
  let noPoll = false, hiBase = 0, crossed = false;
  const poll = () => {
    if (noPoll) return;
    c.ip2 = c.ip1; c.ip1 = !c.I && c.irq();
    c.np2 = c.np1; c.np1 = c.nmiPending;
  };
  const R = a => { const v = rd(a); poll(); return v; };
  const W = (a, v) => { wr(a, v); poll(); };
  const fetch = () => { const v = R(c.PC); c.PC = (c.PC + 1) & 0xffff; return v; };
  const push = v => { W(0x100 | c.S, v); c.S = (c.S - 1) & 255; };
  const pop = () => { c.S = (c.S + 1) & 255; return R(0x100 | c.S); };
  const getP = b => (c.N?0x80:0)|(c.V?0x40:0)|0x20|(b?0x10:0)|(c.D?8:0)|(c.I?4:0)|(c.Z?2:0)|(c.C?1:0);
  const setP = v => { c.N=v&0x80?1:0; c.V=v&0x40?1:0; c.D=v&8?1:0; c.I=v&4?1:0; c.Z=v&2?1:0; c.C=v&1; };
  const nz = v => { c.Z = v===0?1:0; c.N = v&0x80?1:0; return v; };
  function adc(m) {
    if (c.D) {
      let lo=(c.A&0xf)+(m&0xf)+c.C, hi=(c.A&0xf0)+(m&0xf0);
      c.Z = ((c.A+m+c.C)&255)===0?1:0;
      if (lo>9) lo+=6; if (lo>0xf) hi+=0x10;
      c.N = hi&0x80?1:0; c.V = (~(c.A^m)&(c.A^hi)&0x80)?1:0;
      if (hi>0x90) hi+=0x60;
      c.C = hi>0xff?1:0; c.A = ((lo&0xf)|(hi&0xf0))&255;
    } else { const t = c.A+m+c.C; c.V = (~(c.A^m)&(c.A^t)&0x80)?1:0; c.C = t>0xff?1:0; c.A = nz(t&255); }
  }
  function sbc(m) {
    if (c.D) {
      const b = 1-c.C, t = c.A-m-b;
      let lo=(c.A&0xf)-(m&0xf)-b, hi=(c.A>>4)-(m>>4);
      if (lo<0) { lo-=6; hi--; } if (hi<0) hi-=6;
      c.V = ((c.A^m)&(c.A^t)&0x80)?1:0; c.C = t>=0?1:0; nz(t&255);
      c.A = ((hi<<4)|(lo&0xf))&255;
    } else adc(m^0xff);
  }
  const cmp = (r, m) => { const t=r-m; c.C = t>=0?1:0; nz(t&255); };
  // indexed absolute: dummy read of the un-fixed address when the page is crossed (reads) or always (writes/RMW)
  function absIdx(idx, always) {
    const lo = fetch(), hi = fetch(), l2 = lo + idx;
    hiBase = hi; crossed = l2 > 255;
    if (crossed || always) R((hi << 8) | (l2 & 255));
    return ((hi << 8) + l2) & 0xffff;
  }
  function izy(always) {
    const z = fetch(), lo = R(z), hi = R((z + 1) & 255), l2 = lo + c.Y;
    hiBase = hi; crossed = l2 > 255;
    if (crossed || always) R((hi << 8) | (l2 & 255));
    return ((hi << 8) + l2) & 0xffff;
  }
  function interrupt(nmi) {
    R(c.PC); R(c.PC);
    push(c.PC >> 8); push(c.PC & 255);
    // a pending NMI can hijack an IRQ sequence up to the vector fetch
    if (!nmi && c.nmiPending && c.np1) nmi = true;
    if (nmi) c.nmiPending = false;
    push(getP(0)); c.I = 1;
    const v = nmi ? 0xfffa : 0xfffe;
    const lo = R(v); c.PC = lo | (R(v + 1) << 8);
    c.ip1 = c.ip2 = false; c.np1 = c.np2 = false;
  }
  c.reset = () => { c.S=0xfd; c.I=1; c.D=0; c.PC=rd(0xfffc)|(rd(0xfffd)<<8); c.nmiPending=false; c.ip1=c.ip2=c.np1=c.np2=false; c.jammed=false; };
  c.rts = () => { c.S=(c.S+1)&255; const lo=rd(0x100|c.S); c.S=(c.S+1)&255; c.PC=((lo|(rd(0x100|c.S)<<8))+1)&0xffff; };

  c.step = function () {
    if (c.np2 && c.nmiPending) { interrupt(true); return; }
    if (c.ip2) { interrupt(false); return; }
    if (c.jammed) { R(0xffff); return; }
    const op = fetch(), n = OPN[op], mode = OPM[op];
    if (n === null) { R(c.PC); return; }
    const kind = KIND[n];
    let ad = 0, m;
    switch (mode) {
      case IMP: case ACC: R(c.PC); break;
      case IMM: ad = c.PC; c.PC = (c.PC + 1) & 0xffff; break;
      case ZP: ad = fetch(); break;
      case ZPX: { const z = fetch(); R(z); ad = (z + c.X) & 255; break; }
      case ZPY: { const z = fetch(); R(z); ad = (z + c.Y) & 255; break; }
      case ABS: if (n === 'JMP' || n === 'JSR') break; ad = fetch(); ad |= fetch() << 8; break;
      case ABX: ad = absIdx(c.X, kind !== 'r'); break;
      case ABY: ad = absIdx(c.Y, kind !== 'r'); break;
      case IZX: { const z = fetch(); R(z); const p = (z + c.X) & 255; const lo = R(p); ad = lo | (R((p + 1) & 255) << 8); break; }
      case IZY: ad = izy(kind !== 'r'); break;
    }
    if (kind === 'm') {
      if (mode === ACC) m = c.A; else { m = R(ad); W(ad, m); }
      let r;
      switch (n) {
        case 'ASL': case 'SLO': c.C = m >> 7; r = (m << 1) & 255; break;
        case 'LSR': case 'SRE': c.C = m & 1; r = m >> 1; break;
        case 'ROL': case 'RLA': r = ((m << 1) | c.C) & 255; c.C = m >> 7; break;
        case 'ROR': case 'RRA': r = (m >> 1) | (c.C << 7); c.C = m & 1; break;
        case 'INC': case 'ISC': r = (m + 1) & 255; break;
        case 'DEC': case 'DCP': r = (m - 1) & 255; break;
      }
      if (mode === ACC) c.A = nz(r); else W(ad, r);
      switch (n) {
        case 'ASL': case 'LSR': case 'ROL': case 'ROR': case 'INC': case 'DEC': if (mode !== ACC) nz(r); break;
        case 'SLO': c.A = nz(c.A | r); break; case 'RLA': c.A = nz(c.A & r); break;
        case 'SRE': c.A = nz(c.A ^ r); break; case 'RRA': adc(r); break;
        case 'DCP': cmp(c.A, r); break; case 'ISC': sbc(r); break;
      }
      return;
    }
    if (kind === 'r') {
      if (mode === IMP) return;
      m = R(ad);
      switch (n) {
        case 'LDA': c.A = nz(m); break; case 'LDX': c.X = nz(m); break; case 'LDY': c.Y = nz(m); break;
        case 'ADC': adc(m); break; case 'SBC': sbc(m); break;
        case 'AND': c.A = nz(c.A & m); break; case 'ORA': c.A = nz(c.A | m); break; case 'EOR': c.A = nz(c.A ^ m); break;
        case 'CMP': cmp(c.A, m); break; case 'CPX': cmp(c.X, m); break; case 'CPY': cmp(c.Y, m); break;
        case 'BIT': c.Z = (c.A & m) ? 0 : 1; c.N = m & 0x80 ? 1 : 0; c.V = m & 0x40 ? 1 : 0; break;
        case 'LAX': c.A = c.X = nz(m); break;
        case 'LXA': c.A = c.X = nz((c.A | 0xee) & m); break;
        case 'XAA': c.A = nz((c.A | 0xee) & c.X & m); break;
        case 'ANC': c.A = nz(c.A & m); c.C = c.N; break;
        case 'ALR': { const t = c.A & m; c.C = t & 1; c.A = nz(t >> 1); break; }
        case 'ARR': {
          const t = c.A & m, r = (t >> 1) | (c.C << 7);
          if (c.D) {
            c.N = c.C; c.Z = r === 0 ? 1 : 0; c.V = ((t ^ r) & 0x40) ? 1 : 0; let a = r;
            if ((t & 15) + (t & 1) > 5) a = (a & 0xf0) | ((a + 6) & 0xf);
            if ((t >> 4) + ((t >> 4) & 1) > 5) { c.C = 1; a = (a + 0x60) & 255; } else c.C = 0;
            c.A = a;
          } else { c.A = nz(r); c.C = (r >> 6) & 1; c.V = ((r >> 6) ^ (r >> 5)) & 1; }
          break; }
        case 'SBX': { const t = (c.A & c.X) - m; c.C = t >= 0 ? 1 : 0; c.X = nz(t & 255); break; }
        case 'LAS': { const t = m & c.S; c.A = c.X = c.S = nz(t); break; }
      }
      return;
    }
    if (kind === 'w') {
      let v;
      switch (n) {
        case 'STA': v = c.A; break; case 'STX': v = c.X; break; case 'STY': v = c.Y; break;
        case 'SAX': v = c.A & c.X; break;
        default: {
          if (n === 'TAS') c.S = c.A & c.X;
          const src = n === 'SHA' ? c.A & c.X : n === 'SHX' ? c.X : n === 'SHY' ? c.Y : c.S;
          v = src & ((hiBase + 1) & 255);
          if (crossed) ad = (v << 8) | (ad & 255);
        }
      }
      W(ad, v);
      return;
    }
    // specials
    switch (n) {
      case 'JMP':
        if (mode === ABS) { const lo = fetch(); c.PC = lo | (fetch() << 8); }
        else { const pl = fetch(), ph = fetch(), p = (ph << 8) | pl;
          const lo = R(p); c.PC = lo | (R((p & 0xff00) | ((p + 1) & 0xff)) << 8); }
        break;
      case 'JSR': { const lo = fetch(); R(0x100 | c.S); push(c.PC >> 8); push(c.PC & 255); c.PC = lo | (fetch() << 8); break; }
      case 'RTS': { R(0x100 | c.S); const lo = pop(); const hi = pop(); c.PC = (lo | (hi << 8)); R(c.PC); c.PC = (c.PC + 1) & 0xffff; break; }
      case 'RTI': { R(0x100 | c.S); setP(pop()); const lo = pop(); c.PC = lo | (pop() << 8); break; }
      case 'BRK': {
        c.PC = (c.PC + 1) & 0xffff;
        push(c.PC >> 8); push(c.PC & 255);
        const nmi = c.nmiPending && c.np1; if (nmi) c.nmiPending = false;
        push(getP(1)); c.I = 1;
        const v = nmi ? 0xfffa : 0xfffe; const lo = R(v); c.PC = lo | (R(v + 1) << 8);
        c.ip1 = c.ip2 = false; c.np1 = c.np2 = false; break; }
      case 'PHA': push(c.A); break;
      case 'PHP': push(getP(1)); break;
      case 'PLA': R(0x100 | c.S); c.A = nz(pop()); break;
      case 'PLP': R(0x100 | c.S); setP(pop()); break;
      case 'BPL': case 'BMI': case 'BVC': case 'BVS': case 'BCC': case 'BCS': case 'BNE': case 'BEQ': {
        const off = fetch();
        const cond = n === 'BPL' ? !c.N : n === 'BMI' ? c.N : n === 'BVC' ? !c.V : n === 'BVS' ? c.V :
                     n === 'BCC' ? !c.C : n === 'BCS' ? c.C : n === 'BNE' ? !c.Z : c.Z;
        if (cond) {
          const t = (c.PC + (off < 128 ? off : off - 256)) & 0xffff;
          // a taken branch without page crossing does not poll interrupts in its last cycle
          if ((t ^ c.PC) & 0xff00) { R(c.PC); R((c.PC & 0xff00) | (t & 0xff)); }
          else { noPoll = true; R(c.PC); noPoll = false; }
          c.PC = t;
        }
        break; }
      case 'CLC': c.C = 0; break; case 'SEC': c.C = 1; break;
      case 'CLI': c.I = 0; break; case 'SEI': c.I = 1; break;
      case 'CLD': c.D = 0; break; case 'SED': c.D = 1; break;
      case 'CLV': c.V = 0; break;
      case 'INX': c.X = nz((c.X + 1) & 255); break; case 'INY': c.Y = nz((c.Y + 1) & 255); break;
      case 'DEX': c.X = nz((c.X - 1) & 255); break; case 'DEY': c.Y = nz((c.Y - 1) & 255); break;
      case 'TAX': c.X = nz(c.A); break; case 'TAY': c.Y = nz(c.A); break;
      case 'TXA': c.A = nz(c.X); break; case 'TYA': c.A = nz(c.Y); break;
      case 'TSX': c.X = nz(c.S); break; case 'TXS': c.S = c.X; break;
      case 'JAM': c.jammed = true; break;
    }
  };
  return c;
}

/*
 * C64 emulator — GENERATED file: 6510 as a generator for the 1541 drive. Do not edit; made by tools/gen_cpugen.py from src/cpu.js
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- MOS 6510, bus-cycle exact: every rd()/wr() call is exactly one clock cycle ----
function makeCPUGen(rd, wr) {
  const IMP=0,ACC=1,IMM=2,ZP=3,ZPX=4,ZPY=5,ABS=6,ABX=7,ABY=8,IND=9,IZX=10,IZY=11,REL=12;
  const OPN = new Array(256).fill(null), OPM = new Uint8Array(256);
  const def = (n, l) => l.forEach(([o, m]) => { OPN[o] = n; OPM[o] = m; });
  const g1 = b => [[b+9,IMM],[b+5,ZP],[b+0x15,ZPX],[b+0xd,ABS],[b+0x1d,ABX],[b+0x19,ABY],[b+1,IZX],[b+0x11,IZY]];
  ['ORA','AND','EOR','ADC','STA','LDA','CMP','SBC'].forEach((n,i)=>def(n, g1(i*0x20).filter(([o])=>o!==0x89)));
  const sh = b => [[b+0xa,ACC],[b+6,ZP],[b+0x16,ZPX],[b+0xe,ABS],[b+0x1e,ABX]];
  def('ASL',sh(0)); def('ROL',sh(0x20)); def('LSR',sh(0x40)); def('ROR',sh(0x60));
  def('INC',[[0xe6,ZP],[0xf6,ZPX],[0xee,ABS],[0xfe,ABX]]);
  def('DEC',[[0xc6,ZP],[0xd6,ZPX],[0xce,ABS],[0xde,ABX]]);
  def('LDX',[[0xa2,IMM],[0xa6,ZP],[0xb6,ZPY],[0xae,ABS],[0xbe,ABY]]);
  def('LDY',[[0xa0,IMM],[0xa4,ZP],[0xb4,ZPX],[0xac,ABS],[0xbc,ABX]]);
  def('STX',[[0x86,ZP],[0x96,ZPY],[0x8e,ABS]]);
  def('STY',[[0x84,ZP],[0x94,ZPX],[0x8c,ABS]]);
  def('CPX',[[0xe0,IMM],[0xe4,ZP],[0xec,ABS]]);
  def('CPY',[[0xc0,IMM],[0xc4,ZP],[0xcc,ABS]]);
  def('BIT',[[0x24,ZP],[0x2c,ABS]]);
  def('JMP',[[0x4c,ABS],[0x6c,IND]]); def('JSR',[[0x20,ABS]]);
  [['BPL',0x10],['BMI',0x30],['BVC',0x50],['BVS',0x70],['BCC',0x90],['BCS',0xb0],['BNE',0xd0],['BEQ',0xf0]].forEach(([n,o])=>def(n,[[o,REL]]));
  [['BRK',0],['PHP',8],['CLC',0x18],['PLP',0x28],['SEC',0x38],['RTI',0x40],['PHA',0x48],['CLI',0x58],['RTS',0x60],
   ['PLA',0x68],['SEI',0x78],['DEY',0x88],['TXA',0x8a],['TYA',0x98],['TXS',0x9a],['TAY',0xa8],['TAX',0xaa],
   ['CLV',0xb8],['TSX',0xba],['INY',0xc8],['DEX',0xca],['CLD',0xd8],['INX',0xe8],['NOP',0xea],['SED',0xf8]]
   .forEach(([n,o])=>def(n,[[o,IMP]]));
  [0x1a,0x3a,0x5a,0x7a,0xda,0xfa].forEach(o=>def('NOP',[[o,IMP]]));
  [0x80,0x82,0x89,0xc2,0xe2].forEach(o=>def('NOP',[[o,IMM]]));
  [0x04,0x44,0x64].forEach(o=>def('NOP',[[o,ZP]]));
  [0x14,0x34,0x54,0x74,0xd4,0xf4].forEach(o=>def('NOP',[[o,ZPX]]));
  def('NOP',[[0x0c,ABS]]); [0x1c,0x3c,0x5c,0x7c,0xdc,0xfc].forEach(o=>def('NOP',[[o,ABX]]));
  const rmw = b => [[b+3,IZX],[b+7,ZP],[b+0xf,ABS],[b+0x13,IZY],[b+0x17,ZPX],[b+0x1b,ABY],[b+0x1f,ABX]];
  def('SLO',rmw(0)); def('RLA',rmw(0x20)); def('SRE',rmw(0x40)); def('RRA',rmw(0x60)); def('DCP',rmw(0xc0)); def('ISC',rmw(0xe0));
  def('SAX',[[0x83,IZX],[0x87,ZP],[0x8f,ABS],[0x97,ZPY]]);
  def('LAX',[[0xa3,IZX],[0xa7,ZP],[0xaf,ABS],[0xb3,IZY],[0xb7,ZPY],[0xbf,ABY]]);
  def('LXA',[[0xab,IMM]]); def('XAA',[[0x8b,IMM]]); def('ANC',[[0x0b,IMM],[0x2b,IMM]]);
  def('ALR',[[0x4b,IMM]]); def('ARR',[[0x6b,IMM]]); def('SBX',[[0xcb,IMM]]); def('SBC',[[0xeb,IMM]]);
  def('LAS',[[0xbb,ABY]]); def('SHA',[[0x93,IZY],[0x9f,ABY]]); def('SHX',[[0x9e,ABY]]); def('SHY',[[0x9c,ABX]]); def('TAS',[[0x9b,ABY]]);
  [0x02,0x12,0x22,0x32,0x42,0x52,0x62,0x72,0x92,0xb2,0xd2,0xf2].forEach(o=>def('JAM',[[o,IMP]]));

  // access kind per mnemonic: r = read, w = write, m = read-modify-write, x = special
  const KIND = {};
  'LDA LDX LDY ADC SBC AND ORA EOR CMP CPX CPY BIT LAX LXA XAA ANC ALR ARR SBX LAS NOP'.split(' ').forEach(n=>KIND[n]='r');
  'STA STX STY SAX SHA SHX SHY TAS'.split(' ').forEach(n=>KIND[n]='w');
  'ASL LSR ROL ROR INC DEC SLO RLA SRE RRA DCP ISC'.split(' ').forEach(n=>KIND[n]='m');

  const c = { A:0, X:0, Y:0, S:0xfd, PC:0, C:0, Z:0, I:1, D:0, V:0, N:0,
    irq:()=>false, nmiPending:false, ip1:false, ip2:false, np1:false, np2:false, jammed:false };
  let noPoll = false, hiBase = 0, crossed = false;
  const poll = () => {
    if (noPoll) return;
    c.ip2 = c.ip1; c.ip1 = !c.I && c.irq();
    c.np2 = c.np1; c.np1 = c.nmiPending;
  };
  function* R(a) { const v = rd(a); poll(); yield; return v; }
  function* W(a, v) { wr(a, v); poll(); yield; }
  function* fetch() { const v = (yield* R(c.PC)); c.PC = (c.PC + 1) & 0xffff; return v; }
  function* push(v) { (yield* W(0x100 | c.S, v)); c.S = (c.S - 1) & 255; }
  function* pop() { c.S = (c.S + 1) & 255; return (yield* R(0x100 | c.S)); }
  const getP = b => (c.N?0x80:0)|(c.V?0x40:0)|0x20|(b?0x10:0)|(c.D?8:0)|(c.I?4:0)|(c.Z?2:0)|(c.C?1:0);
  const setP = v => { c.N=v&0x80?1:0; c.V=v&0x40?1:0; c.D=v&8?1:0; c.I=v&4?1:0; c.Z=v&2?1:0; c.C=v&1; };
  const nz = v => { c.Z = v===0?1:0; c.N = v&0x80?1:0; return v; };
  function adc(m) {
    if (c.D) {
      let lo=(c.A&0xf)+(m&0xf)+c.C, hi=(c.A&0xf0)+(m&0xf0);
      c.Z = ((c.A+m+c.C)&255)===0?1:0;
      if (lo>9) lo+=6; if (lo>0xf) hi+=0x10;
      c.N = hi&0x80?1:0; c.V = (~(c.A^m)&(c.A^hi)&0x80)?1:0;
      if (hi>0x90) hi+=0x60;
      c.C = hi>0xff?1:0; c.A = ((lo&0xf)|(hi&0xf0))&255;
    } else { const t = c.A+m+c.C; c.V = (~(c.A^m)&(c.A^t)&0x80)?1:0; c.C = t>0xff?1:0; c.A = nz(t&255); }
  }
  function sbc(m) {
    if (c.D) {
      const b = 1-c.C, t = c.A-m-b;
      let lo=(c.A&0xf)-(m&0xf)-b, hi=(c.A>>4)-(m>>4);
      if (lo<0) { lo-=6; hi--; } if (hi<0) hi-=6;
      c.V = ((c.A^m)&(c.A^t)&0x80)?1:0; c.C = t>=0?1:0; nz(t&255);
      c.A = ((hi<<4)|(lo&0xf))&255;
    } else adc(m^0xff);
  }
  const cmp = (r, m) => { const t=r-m; c.C = t>=0?1:0; nz(t&255); };
  // indexed absolute: dummy read of the un-fixed address when the page is crossed (reads) or always (writes/RMW)
  function* absIdx(idx, always) {
    const lo = (yield* fetch()), hi = (yield* fetch()), l2 = lo + idx;
    hiBase = hi; crossed = l2 > 255;
    if (crossed || always) (yield* R((hi << 8) | (l2 & 255)));
    return ((hi << 8) + l2) & 0xffff;
  }
  function* izy(always) {
    const z = (yield* fetch()), lo = (yield* R(z)), hi = (yield* R((z + 1) & 255)), l2 = lo + c.Y;
    hiBase = hi; crossed = l2 > 255;
    if (crossed || always) (yield* R((hi << 8) | (l2 & 255)));
    return ((hi << 8) + l2) & 0xffff;
  }
  function* interrupt(nmi) {
    (yield* R(c.PC)); (yield* R(c.PC));
    (yield* push(c.PC >> 8)); (yield* push(c.PC & 255));
    // a pending NMI can hijack an IRQ sequence up to the vector fetch
    if (!nmi && c.nmiPending && c.np1) nmi = true;
    if (nmi) c.nmiPending = false;
    (yield* push(getP(0))); c.I = 1;
    const v = nmi ? 0xfffa : 0xfffe;
    const lo = (yield* R(v)); c.PC = lo | ((yield* R(v + 1)) << 8);
    c.ip1 = c.ip2 = false; c.np1 = c.np2 = false;
  }
  c.reset = () => { c.S=0xfd; c.I=1; c.D=0; c.PC=rd(0xfffc)|(rd(0xfffd)<<8); c.nmiPending=false; c.ip1=c.ip2=c.np1=c.np2=false; c.jammed=false; };
  c.rts = () => { c.S=(c.S+1)&255; const lo=rd(0x100|c.S); c.S=(c.S+1)&255; c.PC=((lo|(rd(0x100|c.S)<<8))+1)&0xffff; };

  c.step = function* () {
    if (c.np2 && c.nmiPending) { (yield* interrupt(true)); return; }
    if (c.ip2) { (yield* interrupt(false)); return; }
    if (c.jammed) { (yield* R(0xffff)); return; }
    const op = (yield* fetch()), n = OPN[op], mode = OPM[op];
    if (n === null) { (yield* R(c.PC)); return; }
    const kind = KIND[n];
    let ad = 0, m;
    switch (mode) {
      case IMP: case ACC: (yield* R(c.PC)); break;
      case IMM: ad = c.PC; c.PC = (c.PC + 1) & 0xffff; break;
      case ZP: ad = (yield* fetch()); break;
      case ZPX: { const z = (yield* fetch()); (yield* R(z)); ad = (z + c.X) & 255; break; }
      case ZPY: { const z = (yield* fetch()); (yield* R(z)); ad = (z + c.Y) & 255; break; }
      case ABS: if (n === 'JMP' || n === 'JSR') break; ad = (yield* fetch()); ad |= (yield* fetch()) << 8; break;
      case ABX: ad = (yield* absIdx(c.X, kind !== 'r')); break;
      case ABY: ad = (yield* absIdx(c.Y, kind !== 'r')); break;
      case IZX: { const z = (yield* fetch()); (yield* R(z)); const p = (z + c.X) & 255; const lo = (yield* R(p)); ad = lo | ((yield* R((p + 1) & 255)) << 8); break; }
      case IZY: ad = (yield* izy(kind !== 'r')); break;
    }
    if (kind === 'm') {
      if (mode === ACC) m = c.A; else { m = (yield* R(ad)); (yield* W(ad, m)); }
      let r;
      switch (n) {
        case 'ASL': case 'SLO': c.C = m >> 7; r = (m << 1) & 255; break;
        case 'LSR': case 'SRE': c.C = m & 1; r = m >> 1; break;
        case 'ROL': case 'RLA': r = ((m << 1) | c.C) & 255; c.C = m >> 7; break;
        case 'ROR': case 'RRA': r = (m >> 1) | (c.C << 7); c.C = m & 1; break;
        case 'INC': case 'ISC': r = (m + 1) & 255; break;
        case 'DEC': case 'DCP': r = (m - 1) & 255; break;
      }
      if (mode === ACC) c.A = nz(r); else (yield* W(ad, r));
      switch (n) {
        case 'ASL': case 'LSR': case 'ROL': case 'ROR': case 'INC': case 'DEC': if (mode !== ACC) nz(r); break;
        case 'SLO': c.A = nz(c.A | r); break; case 'RLA': c.A = nz(c.A & r); break;
        case 'SRE': c.A = nz(c.A ^ r); break; case 'RRA': adc(r); break;
        case 'DCP': cmp(c.A, r); break; case 'ISC': sbc(r); break;
      }
      return;
    }
    if (kind === 'r') {
      if (mode === IMP) return;
      m = (yield* R(ad));
      switch (n) {
        case 'LDA': c.A = nz(m); break; case 'LDX': c.X = nz(m); break; case 'LDY': c.Y = nz(m); break;
        case 'ADC': adc(m); break; case 'SBC': sbc(m); break;
        case 'AND': c.A = nz(c.A & m); break; case 'ORA': c.A = nz(c.A | m); break; case 'EOR': c.A = nz(c.A ^ m); break;
        case 'CMP': cmp(c.A, m); break; case 'CPX': cmp(c.X, m); break; case 'CPY': cmp(c.Y, m); break;
        case 'BIT': c.Z = (c.A & m) ? 0 : 1; c.N = m & 0x80 ? 1 : 0; c.V = m & 0x40 ? 1 : 0; break;
        case 'LAX': c.A = c.X = nz(m); break;
        case 'LXA': c.A = c.X = nz((c.A | 0xee) & m); break;
        case 'XAA': c.A = nz((c.A | 0xee) & c.X & m); break;
        case 'ANC': c.A = nz(c.A & m); c.C = c.N; break;
        case 'ALR': { const t = c.A & m; c.C = t & 1; c.A = nz(t >> 1); break; }
        case 'ARR': {
          const t = c.A & m, r = (t >> 1) | (c.C << 7);
          if (c.D) {
            c.N = c.C; c.Z = r === 0 ? 1 : 0; c.V = ((t ^ r) & 0x40) ? 1 : 0; let a = r;
            if ((t & 15) + (t & 1) > 5) a = (a & 0xf0) | ((a + 6) & 0xf);
            if ((t >> 4) + ((t >> 4) & 1) > 5) { c.C = 1; a = (a + 0x60) & 255; } else c.C = 0;
            c.A = a;
          } else { c.A = nz(r); c.C = (r >> 6) & 1; c.V = ((r >> 6) ^ (r >> 5)) & 1; }
          break; }
        case 'SBX': { const t = (c.A & c.X) - m; c.C = t >= 0 ? 1 : 0; c.X = nz(t & 255); break; }
        case 'LAS': { const t = m & c.S; c.A = c.X = c.S = nz(t); break; }
      }
      return;
    }
    if (kind === 'w') {
      let v;
      switch (n) {
        case 'STA': v = c.A; break; case 'STX': v = c.X; break; case 'STY': v = c.Y; break;
        case 'SAX': v = c.A & c.X; break;
        default: {
          if (n === 'TAS') c.S = c.A & c.X;
          const src = n === 'SHA' ? c.A & c.X : n === 'SHX' ? c.X : n === 'SHY' ? c.Y : c.S;
          v = src & ((hiBase + 1) & 255);
          if (crossed) ad = (v << 8) | (ad & 255);
        }
      }
      (yield* W(ad, v));
      return;
    }
    // specials
    switch (n) {
      case 'JMP':
        if (mode === ABS) { const lo = (yield* fetch()); c.PC = lo | ((yield* fetch()) << 8); }
        else { const pl = (yield* fetch()), ph = (yield* fetch()), p = (ph << 8) | pl;
          const lo = (yield* R(p)); c.PC = lo | ((yield* R((p & 0xff00) | ((p + 1) & 0xff))) << 8); }
        break;
      case 'JSR': { const lo = (yield* fetch()); (yield* R(0x100 | c.S)); (yield* push(c.PC >> 8)); (yield* push(c.PC & 255)); c.PC = lo | ((yield* fetch()) << 8); break; }
      case 'RTS': { (yield* R(0x100 | c.S)); const lo = (yield* pop()); const hi = (yield* pop()); c.PC = (lo | (hi << 8)); (yield* R(c.PC)); c.PC = (c.PC + 1) & 0xffff; break; }
      case 'RTI': { (yield* R(0x100 | c.S)); setP((yield* pop())); const lo = (yield* pop()); c.PC = lo | ((yield* pop()) << 8); break; }
      case 'BRK': {
        c.PC = (c.PC + 1) & 0xffff;
        (yield* push(c.PC >> 8)); (yield* push(c.PC & 255));
        const nmi = c.nmiPending && c.np1; if (nmi) c.nmiPending = false;
        (yield* push(getP(1))); c.I = 1;
        const v = nmi ? 0xfffa : 0xfffe; const lo = (yield* R(v)); c.PC = lo | ((yield* R(v + 1)) << 8);
        c.ip1 = c.ip2 = false; c.np1 = c.np2 = false; break; }
      case 'PHA': (yield* push(c.A)); break;
      case 'PHP': (yield* push(getP(1))); break;
      case 'PLA': (yield* R(0x100 | c.S)); c.A = nz((yield* pop())); break;
      case 'PLP': (yield* R(0x100 | c.S)); setP((yield* pop())); break;
      case 'BPL': case 'BMI': case 'BVC': case 'BVS': case 'BCC': case 'BCS': case 'BNE': case 'BEQ': {
        const off = (yield* fetch());
        const cond = n === 'BPL' ? !c.N : n === 'BMI' ? c.N : n === 'BVC' ? !c.V : n === 'BVS' ? c.V :
                     n === 'BCC' ? !c.C : n === 'BCS' ? c.C : n === 'BNE' ? !c.Z : c.Z;
        if (cond) {
          const t = (c.PC + (off < 128 ? off : off - 256)) & 0xffff;
          // a taken branch without page crossing does not poll interrupts in its last cycle
          if ((t ^ c.PC) & 0xff00) { (yield* R(c.PC)); (yield* R((c.PC & 0xff00) | (t & 0xff))); }
          else { noPoll = true; (yield* R(c.PC)); noPoll = false; }
          c.PC = t;
        }
        break; }
      case 'CLC': c.C = 0; break; case 'SEC': c.C = 1; break;
      case 'CLI': c.I = 0; break; case 'SEI': c.I = 1; break;
      case 'CLD': c.D = 0; break; case 'SED': c.D = 1; break;
      case 'CLV': c.V = 0; break;
      case 'INX': c.X = nz((c.X + 1) & 255); break; case 'INY': c.Y = nz((c.Y + 1) & 255); break;
      case 'DEX': c.X = nz((c.X - 1) & 255); break; case 'DEY': c.Y = nz((c.Y - 1) & 255); break;
      case 'TAX': c.X = nz(c.A); break; case 'TAY': c.Y = nz(c.A); break;
      case 'TXA': c.A = nz(c.X); break; case 'TYA': c.A = nz(c.Y); break;
      case 'TSX': c.X = nz(c.S); break; case 'TXS': c.S = c.X; break;
      case 'JAM': c.jammed = true; break;
    }
  };
  return c;
}

/*
 * C64 emulator — MOS 6581 SID sound chip
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- SID 6581 (sample-based: 3 voices, ADSR, ring/sync, multimode filter) ----
const SID_RATE = [9,32,63,95,149,220,267,313,392,977,1954,3126,3907,11720,19532,31251];
class SID {
  constructor(sr) { this.setRate(sr || 44100); this.reset(); }
  setRate(sr) { this.sr = sr; this.cps = 985248 / sr; this.fcKey = -1; }
  reset() {
    this.regs = new Uint8Array(32);
    this.v = [0,1,2].map(() => ({ acc: 0, noise: 0x7ffff8, env: 0, state: 3, rc: 0, gate: 0 }));
    this.lp = 0; this.bp = 0; this.cyc = 0; this.osc3 = 0;
    this.xPrev = 0; this.yPrev = 0;
    this.buf = new Float32Array(8192); this.n = 0; this.fcKey = -1; this.fCoef = 0; this.wrapped = [false, false, false];
  }
  write(r, v) {
    if (r > 0x18) return;
    this.regs[r] = v;
    if (r === 4 || r === 11 || r === 18) {
      const vo = this.v[(r - 4) / 7], g = v & 1;
      if (g && !vo.gate) vo.state = 0; else if (!g && vo.gate) vo.state = 3;
      vo.gate = g;
      if (v & 8) { vo.acc = 0; vo.noise = 0x7ffff8; }
    }
  }
  read(r) { return r === 0x1b ? this.osc3 : r === 0x1c ? this.v[2].env : 0; }
  clock(c) { this.cyc += c; while (this.cyc >= this.cps) { this.cyc -= this.cps; this.sample(); } }
  wave(i) {
    const R = this.regs, ctrl = R[i * 7 + 4], a = Math.floor(this.v[i].acc);
    if (!(ctrl & 0xf0)) return 0;
    let out = 0xfff;
    if (ctrl & 0x10) {
      let msb = a & 0x800000;
      if (ctrl & 4) msb ^= Math.floor(this.v[(i + 2) % 3].acc) & 0x800000;
      out &= ((msb ? ~a : a) >> 11) & 0xfff;
    }
    if (ctrl & 0x20) out &= a >> 12;
    if (ctrl & 0x40) { const pw = R[i * 7 + 2] | ((R[i * 7 + 3] & 15) << 8); out &= ((a >> 12) >= pw || (ctrl & 8)) ? 0xfff : 0; }
    if (ctrl & 0x80) { const n = this.v[i].noise;
      out &= (((n >> 20) & 1) << 11) | (((n >> 18) & 1) << 10) | (((n >> 14) & 1) << 9) | (((n >> 11) & 1) << 8) |
             (((n >> 9) & 1) << 7) | (((n >> 5) & 1) << 6) | (((n >> 2) & 1) << 5) | ((n & 1) << 4); }
    return out;
  }
  envelope(i) {
    const R = this.regs, vo = this.v[i], ad = R[i * 7 + 5], sr = R[i * 7 + 6];
    vo.rc += this.cps;
    for (let guard = 0; guard < 64; guard++) {
      let p;
      if (vo.state === 0) p = SID_RATE[ad >> 4];
      else {
        p = SID_RATE[vo.state === 1 ? ad & 15 : sr & 15];
        const e = vo.env; p *= e >= 93 ? 1 : e >= 54 ? 2 : e >= 26 ? 4 : e >= 14 ? 8 : e >= 6 ? 16 : 30;
      }
      if (vo.rc < p) break;
      vo.rc -= p;
      if (vo.state === 0) { if (++vo.env >= 255) { vo.env = 255; vo.state = 1; } }
      else if (vo.state === 1) { if (vo.env > (sr >> 4) * 17) vo.env--; }
      else if (vo.env > 0) vo.env--;
    }
  }
  sample() {
    const R = this.regs, d = this.cps, wrapped = this.wrapped; wrapped[0] = wrapped[1] = wrapped[2] = false;
    for (let i = 0; i < 3; i++) {
      const vo = this.v[i], ctrl = R[i * 7 + 4];
      if (ctrl & 8) continue;
      const freq = R[i * 7] | (R[i * 7 + 1] << 8), old = vo.acc, nw = old + freq * d;
      let e = Math.floor((nw - 0x80000) / 0x100000) - Math.floor((old - 0x80000) / 0x100000);
      while (e-- > 0) { const b = ((vo.noise >> 22) ^ (vo.noise >> 17)) & 1; vo.noise = ((vo.noise << 1) | b) & 0x7fffff; }
      wrapped[i] = nw >= 0x1000000; vo.acc = nw % 0x1000000;
    }
    for (let i = 0; i < 3; i++) if ((R[i * 7 + 4] & 2) && wrapped[(i + 2) % 3]) this.v[i].acc = 0;
    const route = R[0x17], mode = R[0x18], vol = mode & 15;
    let direct = 0, filt = 0;
    for (let i = 0; i < 3; i++) {
      const vo = this.v[i];
      if (vo.env === 0 && vo.state === 3 && i !== 2) continue; // silent voice
      this.envelope(i);
      const w = this.wave(i);
      if (i === 2) this.osc3 = w >> 4;
      const o = (w - 2048) * this.v[i].env / 255;
      if (route & (1 << i)) filt += o;
      else if (!(i === 2 && (mode & 0x80))) direct += o;
    }
    // Chamberlin state-variable filter, 2x oversampled
    const fcReg = (R[0x15] & 7) | (R[0x16] << 3);
    if (fcReg !== this.fcKey) { this.fcKey = fcReg; this.fCoef = 2 * Math.sin(Math.PI * (30 + fcReg * 5.8) / (this.sr * 2)); }
    const f = this.fCoef;
    const q = 1.4 - (route >> 4) * 0.075;
    let hp = 0;
    for (let k = 0; k < 2; k++) { hp = filt - this.lp - q * this.bp; this.bp += f * hp; this.lp += f * this.bp; }
    let fo = 0;
    if (mode & 0x10) fo += this.lp; if (mode & 0x20) fo += this.bp; if (mode & 0x40) fo += hp;
    // volume register DC offset (gives the classic $D418 digi trick) + DC blocker
    const x = ((direct + fo) / 6144 * 0.7 + 0.12) * vol / 15;
    const y = x - this.xPrev + 0.995 * this.yPrev; this.xPrev = x; this.yPrev = y;
    if (this.n < this.buf.length) this.buf[this.n++] = y;
  }
}

/*
 * C64 emulator — MOS 6526 CIA (timers, interrupts, ports)
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- CIA 6526, cycle exact ----
//
// The timer state machine below (class CIATimer: constants, setCR, clock, latchLo,
// latchHi, pb) is a JavaScript port of src/c64/CIA/timer.cpp and timer.h from
// libsidplayfp (https://github.com/libsidplayfp/libsidplayfp), which carries:
//
//   Copyright 2011-2013 Leandro Nini <drfiemost@users.sourceforge.net>
//   Copyright 2007-2010 Antti Lankila
//   Copyright 2000 Simon White
//   Licensed under the GNU General Public License, version 2 or (at your option) any later version.
//
// Changes made in this port (2026): translated from C++ to JavaScript, event scheduling replaced by
// a per-cycle clock() call, state bit values renumbered to fit 32-bit integers, interrupt handling
// left to the CIA class below (which is original code in this project).
const T_START=0x01, T_STEP=0x04, T_OSCR=0x08, T_FLOAD=0x10, T_PHI2=0x20, T_CNT2=0x100, T_CNT3=0x200,
      T_OS0=0x800, T_LOAD1=0x1000, T_OS=0x80000, T_LOAD=0x100000, T_OUT=0x40000000;
class CIATimer {
  constructor() { this.reset(); }
  reset() { this.timer = 0xffff; this.latch = 0xffff; this.state = 0; this.last = 0; this.pbToggle = false; }
  setCR(cr) { this.state = (this.state & ~0x39) | ((cr & 0x39) ^ T_PHI2); this.last = cr; }
  clock() {
    let s = this.state;
    if (s & T_CNT3) this.timer = (this.timer - 1) & 0xffff;
    let adj = s & (T_START | T_OSCR | T_PHI2);
    if ((s & (T_START | T_PHI2)) === (T_START | T_PHI2)) adj |= T_CNT2;
    if ((s & T_CNT2) || (s & (T_STEP | T_START)) === (T_STEP | T_START)) adj |= T_CNT3;
    adj |= (s & (T_FLOAD | T_OSCR | T_LOAD1 | T_OS0)) << 8;
    s = adj; let uf = false;
    if (this.timer === 0 && (s & T_CNT3)) {
      s |= T_LOAD | T_OUT;
      if (s & (T_OS | T_OS0)) s &= ~(T_START | T_CNT2);
      this.pbToggle = (this.last & 6) === 6 && !this.pbToggle;
      uf = true;
    }
    if (s & T_LOAD) { this.timer = this.latch; s &= ~T_CNT3; }
    this.state = s;
    return uf;
  }
  latchLo(v) { this.latch = (this.latch & 0xff00) | v; if (this.state & T_LOAD) this.timer = this.latch; }
  latchHi(v) { this.latch = (this.latch & 0xff) | (v << 8);
    if (this.state & T_LOAD) this.timer = this.latch; else if (!(this.state & T_START)) this.state |= T_LOAD1; }
  pb(cr) { return (cr & 4) ? this.pbToggle : (this.state & T_OUT) !== 0; }
}
// interrupt pipeline bits
const SI0=1<<0, SI1=1<<1, SR0=1<<2, SR1=1<<3, CL0=1<<4, CL1=1<<5, AK0=1<<6, AK1=1<<7;
const CIA_MASK = ~(SI0|SR0|CL0|AK0);
class CIA {
  constructor() { this.A = new CIATimer(); this.B = new CIATimer(); this.reset(); }
  reset() {
    this.pra=0; this.prb=0; this.ddra=0; this.ddrb=0; this.cra=0; this.crb=0;
    this.imr=0; this.icr=0; this.icrAck=0; this.delay=0; this.irq=false;
    this.A.reset(); this.B.reset();
  }
  get ta() { return this.A.timer; }
  cycle() {
    const ua = this.A.clock(), ub = this.B.clock();
    if (ua && (this.crb & 0x41) === 0x41 && (this.B.state & T_START)) this.B.state |= T_STEP;
    let d = this.delay;
    if (ua) this.icrAck &= ~1;
    if (ub) this.icrAck &= ~2;
    if (d & AK1) this.icr &= ~this.icrAck;
    if (d & CL1) { this.icr &= 0x7f; this.irq = false; }
    if (ua) this.icr |= 1;
    if (ub) this.icr |= 2;
    if ((ua && (this.imr & 1)) || (ub && (this.imr & 2))) d |= SI0 | SR0;
    if (d & SR1) this.icr |= 0x80;
    if (d & SI1) this.irq = true;
    this.delay = (d << 1) & CIA_MASK;
  }
  read(r) {
    switch (r) {
      case 0: return this.readPA(); case 1: return this.readPB();
      case 2: return this.ddra; case 3: return this.ddrb;
      case 4: return this.A.timer & 255; case 5: return this.A.timer >> 8;
      case 6: return this.B.timer & 255; case 7: return this.B.timer >> 8;
      case 0xb: return 1;
      case 0xd: {
        const v = this.icr & 0x9f;
        this.delay &= ~(SI0 | SI1 | SR0 | SR1);
        this.delay |= CL0 | AK0; this.icrAck = 0xff;
        return v; }
      case 0xe: return (this.cra & 0xee) | (this.A.state & 1);
      case 0xf: return (this.crb & 0xee) | (this.B.state & 1);
    }
    return 0;
  }
  write(r, v) {
    switch (r) {
      case 0: this.pra = v; break; case 1: this.prb = v; break;
      case 2: this.ddra = v; break; case 3: this.ddrb = v; break;
      case 4: this.A.latchLo(v); break; case 5: this.A.latchHi(v); break;
      case 6: this.B.latchLo(v); break; case 7: this.B.latchHi(v); break;
      case 0xd:
        if (v & 0x80) this.imr |= v & 0x1f; else this.imr &= ~v & 0x1f;
        if ((this.imr & this.icr & 0x1f) && !this.irq) this.delay |= SI0 | SR0;
        break;
      case 0xe: if ((v & 1) && !(this.cra & 1)) this.A.pbToggle = true; this.A.setCR(v); this.cra = v; break;
      case 0xf: if ((v & 1) && !(this.crb & 1)) this.B.pbToggle = true; this.B.setCR(v | ((v & 0x40) >> 1)); this.crb = v; break;
    }
  }
  pbTimer(v) {
    if (this.cra & 2) v = (v & 0xbf) | (this.A.pb(this.cra) ? 0x40 : 0);
    if (this.crb & 2) v = (v & 0x7f) | (this.B.pb(this.crb) ? 0x80 : 0);
    return v;
  }
  readPA() { return (this.pra | ~this.ddra) & 0xff; }
  readPB() { return this.pbTimer((this.prb | ~this.ddrb) & 0xff); }
}

/*
 * C64 emulator — Commodore 1541: VIA 6522, GCR, disk mechanics
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- MOS 6522 VIA ----
class VIA {
  constructor() { this.reset(); }
  reset() {
    this.ora = 0; this.orb = 0; this.ddra = 0; this.ddrb = 0;
    this.t1c = 0xffff; this.t1l = 0xffff; this.t2c = 0xffff; this.t2l = 0xff; this.t1armed = false; this.t2armed = false;
    this.acr = 0; this.pcr = 0; this.ifr = 0; this.ier = 0; this.sr = 0;
    this.ca1 = 0; this.cb1 = 0; this.t2load = false;
    this.inA = () => 0xff; this.inB = () => 0xff; this.onWriteB = null; this.onWriteA = null;
  }
  get irq() { return (this.ifr & this.ier & 0x7f) !== 0; }
  tick() {
    // T1: decrements every cycle; underflow sets IFR6, free-run reloads from latch
    if (--this.t1c < 0) {
      if (this.t1armed || (this.acr & 0x40)) { this.ifr |= 0x40; if (!(this.acr & 0x40)) this.t1armed = false; }
      this.t1c = (this.acr & 0x40) ? this.t1l : 0xffff;
    }
    if (!(this.acr & 0x20)) {
      if (--this.t2c < 0) { if (this.t2armed) { this.ifr |= 0x20; this.t2armed = false; } this.t2c = 0xffff; }
    }
  }
  setCA1(v) {
    if (v === this.ca1) return;
    const pos = (this.pcr & 1) !== 0;
    if ((pos && v) || (!pos && !v)) this.ifr |= 0x02;
    this.ca1 = v;
  }
  ca2High() { return (this.pcr & 0x0e) === 0x0e || (this.pcr & 0x0e) === 0x0a; } // manual high (or pulse idle)
  cb2Low() { return (this.pcr & 0xe0) === 0xc0; }
  read(r) {
    switch (r & 15) {
      case 0: this.ifr &= ~0x18; return (this.orb & this.ddrb) | (this.inB() & ~this.ddrb);
      case 1: this.ifr &= ~0x03; return (this.ora & this.ddra) | (this.inA() & ~this.ddra);
      case 2: return this.ddrb; case 3: return this.ddra;
      case 4: this.ifr &= ~0x40; return this.t1c & 255;
      case 5: return (this.t1c >> 8) & 255;
      case 6: return this.t1l & 255; case 7: return (this.t1l >> 8) & 255;
      case 8: this.ifr &= ~0x20; return this.t2c & 255;
      case 9: return (this.t2c >> 8) & 255;
      case 10: return this.sr; case 11: return this.acr; case 12: return this.pcr;
      case 13: return (this.ifr & 0x7f) | (this.irq ? 0x80 : 0);
      case 14: return this.ier | 0x80;
      case 15: return (this.ora & this.ddra) | (this.inA() & ~this.ddra);
    }
  }
  write(r, v) {
    switch (r & 15) {
      case 0: this.orb = v; this.ifr &= ~0x18; if (this.onWriteB) this.onWriteB(); break;
      case 1: this.ora = v; this.ifr &= ~0x03; if (this.onWriteA) this.onWriteA(); break;
      case 2: this.ddrb = v; if (this.onWriteB) this.onWriteB(); break;
      case 3: this.ddra = v; break;
      case 4: case 6: this.t1l = (this.t1l & 0xff00) | v; break;
      case 5: this.t1l = (this.t1l & 0xff) | (v << 8); this.t1c = this.t1l + 1; this.ifr &= ~0x40; this.t1armed = true; break;
      case 7: this.t1l = (this.t1l & 0xff) | (v << 8); this.ifr &= ~0x40; break;
      case 8: this.t2l = v; break;
      case 9: this.t2c = this.t2l | (v << 8); this.t2c++; this.ifr &= ~0x20; this.t2armed = true; break;
      case 10: this.sr = v; break;
      case 11: this.acr = v; break;
      case 12: this.pcr = v; break;
      case 13: this.ifr &= ~v; break;
      case 14: if (v & 0x80) this.ier |= v & 0x7f; else this.ier &= ~v; break;
      case 15: this.ora = v; if (this.onWriteA) this.onWriteA(); break;
    }
  }
}

// ---- GCR encoding of D64 images ----
const GCR = [0x0a,0x0b,0x12,0x13,0x0e,0x0f,0x16,0x17,0x09,0x19,0x1a,0x1b,0x0d,0x1d,0x1e,0x15];
const GCR_DEC = new Int8Array(32).fill(-1); GCR.forEach((g, i) => GCR_DEC[g] = i);
const SPT = t => t <= 17 ? 21 : t <= 24 ? 19 : t <= 30 ? 18 : 17;
const TRACK_LEN = t => t <= 17 ? 7692 : t <= 24 ? 7142 : t <= 30 ? 6666 : 6250;
const D64_OFF = (t, s) => { let o = 0; for (let i = 1; i < t; i++) o += SPT(i); return (o + s) * 256; };
function gcrEncode(bytes) { // length multiple of 4
  const out = [];
  for (let i = 0; i < bytes.length; i += 4) {
    let bits = 0n;
    for (let k = 0; k < 4; k++) bits = (bits << 10n) | BigInt((GCR[bytes[i + k] >> 4] << 5) | GCR[bytes[i + k] & 15]);
    for (let k = 4; k >= 0; k--) out.push(Number((bits >> BigInt(k * 8)) & 0xffn));
  }
  return out;
}
function gcrDecode5(g, o) { // 5 GCR bytes at g[o..] -> 4 bytes, or null on bad code
  let bits = 0n; for (let k = 0; k < 5; k++) bits = (bits << 8n) | BigInt(g[(o + k) % g.length]);
  const out = [];
  for (let k = 3; k >= 0; k--) {
    const v = Number((bits >> BigInt(k * 10)) & 0x3ffn), hi = GCR_DEC[v >> 5], lo = GCR_DEC[v & 31];
    if (hi < 0 || lo < 0) return null;
    out.push((hi << 4) | lo);
  }
  return out;
}
function d64ToGcr(img) {
  const tracks = [];
  const bam = D64_OFF(18, 0), id1 = img[bam + 0xa2], id2 = img[bam + 0xa3];
  const maxT = img.length >= 196608 ? 40 : 35;
  for (let t = 1; t <= 42; t++) {
    const len = TRACK_LEN(Math.min(t, 35)), tr = new Uint8Array(len).fill(0x55);
    if (t <= maxT) {
      const n = SPT(t), per = Math.floor(len / n); let p = 0;
      for (let s = 0; s < n; s++) {
        p = s * per;
        const put = a => { for (const b of a) tr[p++ % len] = b; };
        put([0xff, 0xff, 0xff, 0xff, 0xff]);
        put(gcrEncode([0x08, s ^ t ^ id2 ^ id1, s, t, id2, id1, 0x0f, 0x0f]));
        put(new Array(9).fill(0x55));
        put([0xff, 0xff, 0xff, 0xff, 0xff]);
        const data = img.subarray(D64_OFF(t, s), D64_OFF(t, s) + 256);
        let ck = 0; for (const b of data) ck ^= b;
        put(gcrEncode([0x07, ...data, ck, 0, 0]));
      }
    }
    tracks.push(tr);
  }
  return tracks;
}
// Rebuild a D64 from (possibly written) GCR tracks; sectors that can't be read keep the original data
function gcrToD64(tracks, orig) {
  const img = Uint8Array.from(orig.subarray(0, 174848));
  for (let t = 1; t <= 35; t++) {
    const g = tracks[t - 1], len = g.length;
    for (let i = 0; i < len; i++) {
      if (g[i] !== 0xff || g[(i + 1) % len] === 0xff) continue; // end of a sync mark
      const h = gcrDecode5(g, i + 1); if (!h || h[0] !== 0x08) continue;
      const s = h[2]; if (h[3] !== t || s >= SPT(t)) continue;
      // find the data block sync after the header
      let j = i + 11; while (j < i + 60 && g[j % len] !== 0xff) j++;
      while (j < i + 80 && g[j % len] === 0xff) j++;
      const raw = []; let ok = true;
      for (let k = 0; k < 65 && ok; k++) { const d = gcrDecode5(g, j + k * 5); if (!d) ok = false; else raw.push(...d); }
      if (!ok || raw[0] !== 0x07) continue;
      img.set(raw.slice(1, 257), D64_OFF(t, s));
    }
  }
  return img;
}

// ---- The 1541 itself ----
function make1541(rom) {
  const ram = new Uint8Array(2048);
  const via1 = new VIA(), via2 = new VIA();
  const d = { time: 0, via1, via2, ram, tracks: null, img: null, dirty: false, halftrack: 36, pos: 0, byteTimer: 0,
    sync: false, lastByte: 0, led: false, motor: false, bus: null };
  function cycle() {
    d.time++;
    // apply C64-side bus changes that are due at this drive cycle (time-stamped history, see advanceTo)
    while (qHead < qT.length && qT[qHead] <= d.time) applyC64(qV[qHead++]);
    if (qHead > 64 && qHead === qT.length) { qT.length = qV.length = 0; qHead = 0; }
    via1.tick(); via2.tick();
    if (!d.motor || !d.tracks) return;
    const zone = (via2.orb >> 5) & 3, cpb = 32 - zone * 2;
    if (++d.byteTimer < cpb) return;
    d.byteTimer = 0;
    const tr = (d.halftrack & 1) ? null : d.tracks[(d.halftrack >> 1) - 1];
    if (!tr) { d.sync = false; return; }
    if (d.pos >= tr.length) d.pos = 0;
    if (via2.cb2Low()) { // write mode: the byte in PA goes to the disk
      tr[d.pos] = (via2.ora & via2.ddra) | (~via2.ddra & 0xff); d.dirty = true; d.sync = false;
    } else {
      const b = tr[d.pos];
      d.sync = b === 0xff && d.lastByte === 0xff;
      d.lastByte = b; d.readByte = b;
    }
    d.pos++;
    if (!d.sync) { // BYTE READY: CA1 flag and the CPU's SO pin
      via2.ifr |= 0x02;
      if (via2.ca2High()) active.V = 1;
    }
  }
  const rd = a => {
    cycle();
    if (a < 0x1800) return ram[a & 0x7ff];
    if (a < 0x1c00) return via1.read(a);
    if (a < 0x2000) return via2.read(a);
    if (a >= 0xc000) return rom[a - 0xc000];
    return a >> 8;
  };
  const wr = (a, v) => {
    cycle();
    if (a < 0x1800) ram[a & 0x7ff] = v;
    else if (a < 0x1c00) via1.write(a, v);
    else if (a < 0x2000) via2.write(a, v);
  };
  // ---- Scheduling against the C64 ----
  // The drive sees the C64 side of the IEC bus through a time-stamped queue (qT/qV), so its reads of
  // VIA1 and the ATN edge on CA1 are exact for its own clock even when it runs a little behind the C64.
  // Two cores share the drive state:
  //  - gcpu (generator) runs one bus cycle per tick, in lockstep with the C64. Used while the bus is active.
  //  - fcpu runs whole instructions. Used when the bus has been quiet for QUIET cycles; the drive then
  //    trails the C64 by 0-7 cycles. All reads stay exact; the only approximation is that the first
  //    drive-initiated bus write after a quiet period can reach the C64 up to 7 cycles late.
  const gcpu = makeCPUGen(rd, wr), fcpu = makeCPU(rd, wr);
  gcpu.irq = fcpu.irq = () => via1.irq || via2.irq;
  const REGS = ['A','X','Y','S','PC','C','Z','I','D','V','N','nmiPending','ip1','ip2','np1','np2','jammed'];
  const copy = (a, b) => { for (let i = 0; i < REGS.length; i++) b[REGS[i]] = a[REGS[i]]; };
  let active = gcpu, gen = null, c64v = 0;
  const qT = [], qV = []; let qHead = 0;
  const QUIET = 400, MAXLEN = 8;
  d.lastBus = 0; d.fastCycles = 0; d.fast = false;
  Object.defineProperty(d, 'cpu', { get: () => active });
  function applyC64(v) {           // v: C64 CIA2 port A bits 3 (ATN), 4 (CLK), 5 (DATA); 1 = pulled low
    const atnChanged = ((v ^ c64v) & 8) !== 0; c64v = v;
    if (atnChanged) via1.setCA1(v & 8 ? 1 : 0);
  }
  d.c64Bus = (v, t) => { qT.push(t); qV.push(v); if (t > d.lastBus) d.lastBus = t; };
  const quiet = () => d.time - d.lastBus > QUIET && qHead === qT.length;
  // Run the drive until its clock reaches T (drive cycles since power-on)
  d.advanceTo = T => {
    for (;;) {
      if (active === fcpu) {
        if (!quiet()) { copy(fcpu, gcpu); active = gcpu; d.fast = false; continue; }
        if (T - d.time < MAXLEN) return;
        const t0 = d.time; fcpu.step(); d.fastCycles += d.time - t0;
        continue;
      }
      if (d.time >= T) return;
      if (!gen) {
        if (quiet()) { copy(gcpu, fcpu); active = fcpu; d.fast = true; continue; }
        gen = gcpu.step();
      }
      if (gen.next().done) gen = null;
    }
  };
  d.resetGen = () => { gen = null; active = gcpu; d.fast = false; d.lastBus = 0; qT.length = qV.length = 0; qHead = 0; c64v = 0; };
  // VIA2 port B: stepper (bits 0-1), motor (2), LED (3), write protect (4, input), density (5-6), SYNC (7, input, low = sync)
  via2.inB = () => 0x10 | (d.sync ? 0 : 0x80);
  via2.inA = () => d.readByte | 0;
  let lastPhase = 0;
  via2.onWriteB = () => {
    const out = (via2.orb & via2.ddrb) | (~via2.ddrb & 0xff);
    const ph = out & 3, step = (ph - lastPhase) & 3;
    if (step === 1 && d.halftrack < 84) d.halftrack++;
    else if (step === 3 && d.halftrack > 2) d.halftrack--;
    if (step === 1 || step === 3) d.byteTimer = 0;
    lastPhase = ph; d.motor = (out & 4) !== 0; d.led = (out & 8) !== 0;
  };
  // VIA1 port B: serial bus. Inputs are inverted (1 = line pulled low); bits 5-6 = device number 8
  via1.inB = () => {
    const o = d.outB(), atn = (c64v & 8) !== 0;
    const clk = (c64v & 0x10) !== 0 || (o & 0x08) !== 0;
    const data = (c64v & 0x20) !== 0 || (o & 0x02) !== 0 || (((o >> 4) & 1) ^ (atn ? 1 : 0)) === 1;
    return (data ? 1 : 0) | (clk ? 4 : 0) | (atn ? 0x80 : 0);
  };
  via1.onWriteB = () => { d.lastBus = d.time; };
  d.outB = () => (via1.orb | ~via1.ddrb) & 0xff;
  d.reset = () => { via1.reset(); via2.reset(); via2.inB = () => 0x10 | (d.sync ? 0 : 0x80); via2.inA = () => d.readByte | 0;
    via2.onWriteB = d._wb; via1.inB = d._ib; via1.onWriteB = d._w1; ram.fill(0); d.resetGen(); gcpu.reset(); copy(gcpu, fcpu); d.motor = false; };
  d._wb = via2.onWriteB; d._ib = via1.inB; d._w1 = via1.onWriteB;
  d.insert = img => { d.img = img; d.tracks = img ? d64ToGcr(img) : null; d.dirty = false; };
  d.exportD64 = () => d.tracks ? gcrToD64(d.tracks, d.img) : null;
  return d;
}

/*
 * C64 emulator — the machine: memory map, VIC-II, IEC bus, LOAD trap
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- The machine (cycle exact bus) ----
const W = 384, H = 272, FIRST = 15, LINES = 312, CPL = 63;
const PAL = [0x000000,0xFFFFFF,0x68372B,0x70A4B2,0x6F3D86,0x588D43,0x352879,0xB8C76F,
             0x6F4F25,0x433900,0x9A6759,0x444444,0x6C6C6C,0x9AD284,0x6C5EB5,0x959595]
  .map(c => 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | (c >> 16));

function makeC64(roms) {
  const ram = new Uint8Array(65536), colorRam = new Uint8Array(1024);
  const { basic, kernal, chargen } = roms || C64_ROMS;
  const vregs = new Uint8Array(64), sid = new SID(44100);
  const cia1 = new CIA(), cia2 = new CIA();
  const keys = new Uint8Array(8);
  let latch67 = 0xc8, joy1 = 0, joy2 = 0, ssColl = 0, sbColl = 0, badEn = false, disk = null;
  let port = 0x37, ddr = 0x2f, raster = 0, cyc = 0, rcmp = 0, vicIrq = false, nmiPrev = false, frameDone = false, ba = false;
  const frame = new Uint32Array(W * H);
  // ---- 1541 on the IEC bus ----
  let drive = null, dTarget = 0, trapLoad = true;
  const D_RATIO = 1000000 / 985248;
  const DCYC = [7,6,2,8,3,3,5,5,3,2,2,2,4,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7, 6,6,2,8,3,3,5,5,4,2,2,2,4,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7,
    6,6,2,8,3,3,5,5,3,2,2,2,3,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7, 6,6,2,8,3,3,5,5,4,2,2,2,5,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7,
    2,6,2,6,3,3,3,3,2,2,2,2,4,4,4,4, 2,6,2,6,4,4,4,4,2,5,2,5,5,5,5,5, 2,6,2,6,3,3,3,3,2,2,2,2,4,4,4,4, 2,5,2,5,4,4,4,4,2,4,2,4,4,4,4,4,
    2,6,2,8,3,3,5,5,2,2,2,2,4,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7, 2,6,2,8,3,3,5,5,2,2,2,2,4,4,6,6, 2,5,2,8,4,4,6,6,2,4,2,7,4,4,7,7];
  const c64PA = () => (cia2.pra | ~cia2.ddra) & 0xff;
  // Bus snapshot: both sides see each other's outputs from the previous cycle
  const snap = { atn: false, clk: false, data: false };
  function busUpdate() {
    const pa = c64PA(), o = drive ? drive.outB() : 0;
    const atn = (pa & 0x08) !== 0;
    snap.clk = (pa & 0x10) !== 0 || (o & 0x08) !== 0;
    snap.data = (pa & 0x20) !== 0 || (o & 0x02) !== 0 || (drive !== null && (((o >> 4) & 1) ^ (atn ? 1 : 0)) === 1);
    snap.atn = atn;
    const v = pa & 0x38;
    if (v !== lastPA) { lastPA = v; if (drive) { drive.c64Bus(v, dNow + 1); drive.advanceTo(dNow); } }
  }
  const bus = { atnLow: () => snap.atn, clkLow: () => snap.clk, dataLow: () => snap.data, changed: () => {} };
  let dAcc = 0, dNow = 0, lastPA = -1;
  // per-line layers (canvas coordinates)
  const gfx = new Uint8Array(W), fgL = new Uint8Array(W), spr = new Uint8Array(W), sprBack = new Uint8Array(W), smask = new Uint8Array(W);
  const sprBA = new Uint8Array(65);
  let vborder = true, lx = 32, rx = 352, rowBase = -1;

  // graphics sequencer (VC/RC model)
  let vcbase = 0, vc = 0, rc = 0, display = false, fetched = false, vbFF = true;
  const mtxC = new Uint8Array(40), mtxCol = new Uint8Array(40);
  const vread = off => { const bankN = 3 - ((cia2.pra | ~cia2.ddra) & 3);
    off &= 0x3fff; return ((bankN & 1) === 0 && (off & 0x3000) === 0x1000) ? chargen[off & 0xfff] : ram[bankN * 0x4000 + off]; };
  cia1.readPA = function () { return ((this.pra | ~this.ddra) & 0xff) & ~joy2; };
  cia1.readPB = function () {
    const sel = (this.pra | ~this.ddra) & 0xff; let rows = 0xff;
    for (let c = 0; c < 8; c++) if (!((sel >> c) & 1)) rows &= ~keys[c];
    return this.pbTimer(rows & ((this.prb | ~this.ddrb) & 0xff) & ~joy1);
  };
  cia2.readPA = function () {
    let v = ((this.pra | ~this.ddra) & 0x3f);
    if (!bus.clkLow()) v |= 0x40;
    if (!bus.dataLow()) v |= 0x80;
    return v;
  };

  const bankBits = () => (port | ~ddr) & 7;
  const updVicIrq = () => { vicIrq = (vregs[0x19] & vregs[0x1a] & 0xf) !== 0; };
  function rasterHit() { vregs[0x19] |= 1; updVicIrq(); }
  function vicRead(r) {
    switch (r) {
      case 0x11: return (vregs[0x11] & 0x7f) | ((raster & 0x100) >> 1);
      case 0x12: return raster & 0xff;
      case 0x16: return vregs[0x16] | 0xc0;
      case 0x18: return vregs[0x18] | 1;
      case 0x19: return vregs[0x19] | 0x70 | (vicIrq ? 0x80 : 0);
      case 0x1a: return vregs[0x1a] | 0xf0;
      case 0x1e: { const v = ssColl; ssColl = 0; return v; }
      case 0x1f: { const v = sbColl; sbColl = 0; return v; }
    }
    if (r >= 0x20 && r <= 0x2e) return vregs[r] | 0xf0;
    return r > 0x2e ? 0xff : vregs[r];
  }
  function vicWrite(r, v) {
    const old = rcmp;
    if (r === 0x11) { vregs[r] = v; rcmp = (rcmp & 0xff) | ((v & 0x80) << 1); if (raster === 0x30 && (v & 0x10)) badEn = true; }
    else if (r === 0x12) rcmp = (rcmp & 0x100) | v;
    else if (r === 0x19) vregs[0x19] &= ~v & 0xf;
    else vregs[r] = v;
    if (rcmp !== old && rcmp === raster) rasterHit();
    updVicIrq();
  }
  function ioRead(a) {
    if (a < 0xd400) return vicRead(a & 0x3f);
    if (a < 0xd800) { const r = a & 0x1f; return r === 0x19 || r === 0x1a ? 0xff : sid.read(r); }
    if (a < 0xdc00) return colorRam[a & 0x3ff] | 0xf0;
    if (a < 0xdd00) return cia1.read(a & 15);
    if (a < 0xde00) return cia2.read(a & 15);
    return 0xff;
  }
  function ioWrite(a, v) {
    if (a < 0xd400) vicWrite(a & 0x3f, v);
    else if (a < 0xd800) sid.write(a & 0x1f, v);
    else if (a < 0xdc00) colorRam[a & 0x3ff] = v & 15;
    else if (a < 0xdd00) cia1.write(a & 15, v);
    else if (a < 0xde00) { cia2.write(a & 15, v); if ((a & 15) === 0 || (a & 15) === 2) bus.changed(); }
  }
  function peek(a) {
    if (a < 0xa000) { if (a > 1) return ram[a]; return a === 0 ? ddr : (((latch67 & 0xc8) | ((~ddr | port) & 0x37)) & ((ddr & 0x20) ? 0xff : 0xdf)); }
    const b = bankBits();
    if (a < 0xc000) return (b & 3) === 3 ? basic[a - 0xa000] : ram[a];
    if (a < 0xd000) return ram[a];
    if (a < 0xe000) { if ((b & 3) === 0) return ram[a]; return (b & 4) ? ioRead(a) : chargen[a - 0xd000]; }
    return (b & 2) ? kernal[a - 0xe000] : ram[a];
  }
  function poke(a, v) {
    if (a < 2) { if (a === 0) ddr = v; else port = v; ram[a] = v; latch67 = ((latch67 & ~ddr) | (port & ddr)) & 0xc8; return; }
    if (a >= 0xd000 && a < 0xe000) { const b = bankBits(); if ((b & 3) !== 0 && (b & 4)) { ioWrite(a, v); return; } }
    ram[a] = v;
  }

  // ---- clocking: VIC before the CPU access, CIA/SID after it ----
  function sprShown(i, line) { const dl = line - vregs[1 + 2 * i] - 1; return dl >= 0 && dl < (21 << ((vregs[0x17] >> i) & 1)); }
  function newLine() {
    sprBA.fill(0);
    const en = vregs[0x15];
    if (en) for (let i = 0; i < 8; i++) {
      if (!((en >> i) & 1)) continue;
      if (i <= 2) { if (sprShown(i, raster + 1)) { const s = 58 + 2 * i; for (let k = s - 3; k <= s + 1; k++) sprBA[k] = 1; } }
      else {
        const s = 2 * i - 5;
        if (sprShown(i, raster)) for (let k = Math.max(1, s - 3); k <= s + 1; k++) sprBA[k] = 1;
        if (sprShown(i, raster + 1) && s - 3 < 1) for (let k = 63 + (s - 3); k <= 63; k++) sprBA[k] = 1;
      }
    }
    prepLine(raster);
  }
  const isBad = () => badEn && raster >= 0x30 && raster <= 0xf7 && (raster & 7) === (vregs[0x11] & 7);
  function borderCheck() {
    const d = vregs[0x11], top = (d & 8) ? 51 : 55, bot = (d & 8) ? 251 : 247;
    if (raster === bot) vbFF = true; else if (raster === top && (d & 0x10)) vbFF = false;
  }
  function vicTick() {
    if (++cyc > CPL) {
      cyc = 1;
      if (++raster >= LINES) { raster = 0; badEn = false; frameDone = true; }
      if (raster === 0) vcbase = 0;
      fetched = false;
      borderCheck();
      newLine();
    }
    if (cyc === (raster === 0 ? 2 : 1) && raster === rcmp) rasterHit();
    if (raster === 0x30 && (vregs[0x11] & 0x10)) badEn = true;
    const bad = isBad();
    if (bad) display = true;
    if (cyc === 14) { vc = vcbase; if (bad) rc = 0; }
    if (bad && !fetched && cyc >= 15 && cyc <= 54) fetchMatrix();
    if (cyc === 16) renderGfx();
    if (cyc === 58) { if (rc === 7) { vcbase = vc; display = false; } if (bad) display = true; if (display) rc = (rc + 1) & 7; }
    if (cyc === 63) borderCheck();
    if (cyc >= 13 && cyc <= 60 && rowBase >= 0) drawChunk((cyc - 13) * 8);
    ba = (bad && cyc >= 12 && cyc <= 54) || sprBA[cyc] === 1;
  }
  function fetchMatrix() {
    const scr = ((vregs[0x18] >> 4) & 15) * 0x400;
    for (let i = 0; i < 40; i++) { const a = (vc + i) & 0x3ff; mtxC[i] = vread(scr + a); mtxCol[i] = colorRam[a] & 15; }
    fetched = true;
  }
  // g-accesses for the whole line (cycles 16-55), driven by VC/RC and display/idle state
  function renderGfx() {
    const R = vregs, d011 = R[0x11], d016 = R[0x16], d018 = R[0x18];
    const ecm = d011 & 0x40, bmm = d011 & 0x20, mcm = d016 & 0x10, xs = d016 & 7, bg0 = 16;
    const chr = ((d018 >> 1) & 7) << 11, bmp = (d018 & 8) << 10;
    const draw = rowBase >= 0;
    const put = (x, k, f) => { if (x < 320) { gfx[32 + x] = k; fgL[32 + x] = f; } };
    if (draw) for (let c = 0; c < 40; c++) {
      let code = 0, col = 0, bits;
      if (display) {
        code = mtxC[c]; col = mtxCol[c];
        let a = bmm ? bmp | (((vc + c) & 0x3ff) << 3) | rc : chr | (code << 3) | rc;
        if (ecm) a &= 0x39ff;
        bits = vread(a);
      } else bits = vread(ecm ? 0x39ff : 0x3fff);
      const x = c * 8 + xs;
      if (bmm) {
        if (ecm) { for (let p = 0; p < 8; p++) put(x + p, 0, (bits >> (7 - p)) & 1); }
        else if (mcm) { for (let p = 0; p < 4; p++) { const v = (bits >> (6 - 2 * p)) & 3;
            const k = v === 0 ? bg0 : v === 1 ? code >> 4 : v === 2 ? code & 15 : col;
            put(x + 2 * p, k, v >> 1); put(x + 2 * p + 1, k, v >> 1); } }
        else { for (let p = 0; p < 8; p++) { const b = (bits >> (7 - p)) & 1; put(x + p, b ? code >> 4 : code & 15, b); } }
      } else if (ecm && mcm) { for (let p = 0; p < 8; p++) put(x + p, 0, (bits >> (7 - p)) & 1); }
      else if (mcm && (col & 8)) {
        for (let p = 0; p < 4; p++) { const v = (bits >> (6 - 2 * p)) & 3;
          const k = v === 0 ? bg0 : v === 1 ? R[0x22] & 15 : v === 2 ? R[0x23] & 15 : col & 7;
          put(x + 2 * p, k, v >> 1); put(x + 2 * p + 1, k, v >> 1); }
      } else {
        const fg = mcm ? col & 7 : col, bg = (ecm && (code >> 6)) ? R[0x21 + (code >> 6)] & 15 : bg0;
        for (let p = 0; p < 8; p++) { const b = (bits >> (7 - p)) & 1; put(x + p, b ? fg : bg, b); }
      }
    }
    if (display) vc = (vc + 40) & 0x3ff;
    // sprite-background collisions need this line's foreground
    let sb = 0;
    if (draw && sprAny) for (let x = 32; x < 352; x++) if (fgL[x] && smask[x]) sb |= smask[x];
    if (sb) { if (!sbColl) vregs[0x19] |= 2; sbColl |= sb; updVicIrq(); }
  }
  function ciaTick() {
    cia1.cycle(); cia2.cycle();
    if (++sid.cyc >= sid.cps) { sid.cyc -= sid.cps; sid.sample(); }
    if (drive) {
      dAcc += D_RATIO;
      while (dAcc >= 1) { dAcc -= 1; dNow++; }
      if (!drive.fast || dNow - drive.time >= 8) drive.advanceTo(dNow);
    }
    busUpdate();
  }
  // The CPU sees the interrupt lines as they were before the CIAs clock in this cycle
  let irqS = false;
  function sampleLines() {
    irqS = vicIrq || cia1.irq;
    const l = cia2.irq; if (l && !nmiPrev) cpu.nmiPending = true; nmiPrev = l;
  }
  function rd(a) { vicTick(); while (ba) { sampleLines(); ciaTick(); vicTick(); } const v = peek(a); sampleLines(); ciaTick(); return v; }
  function wr(a, v) { vicTick(); poke(a, v); sampleLines(); ciaTick(); }
  const cpu = makeCPU(rd, wr);
  cpu.irq = () => irqS;

  // ---- VIC-II: prepare a raster line, then draw it 8 pixels per cycle ----
  let sprAny = false;
  function prepLine(line) {
    const y = line - FIRST; rowBase = (y >= 0 && y < H) ? y * W : -1;
    gfx.fill(16); fgL.fill(0); spr.fill(255); sprAny = false;
    if (rowBase < 0) return;
    const R = vregs, d016 = R[0x16];
    lx = (d016 & 8) ? 32 : 39; rx = (d016 & 8) ? 352 : 343;
    const en = R[0x15]; if (!en) return;
    const scr = ((R[0x18] >> 4) & 15) * 0x400;
    smask.fill(0); let ss = 0;
    for (let i = 7; i >= 0; i--) {
      if (!((en >> i) & 1) || !sprShown(i, line)) continue;
      sprAny = true;
      const yexp = (R[0x17] >> i) & 1, sl = (line - R[1 + 2 * i] - 1) >> yexp;
      const base = vread(scr + 0x3f8 + i) * 64 + sl * 3;
      const bits = (vread(base) << 16) | (vread(base + 1) << 8) | vread(base + 2);
      const cx = (R[2 * i] | (((R[0x10] >> i) & 1) << 8)) + 8;
      const xexp = (R[0x1d] >> i) & 1, mc = (R[0x1c] >> i) & 1, prio = (R[0x1b] >> i) & 1, col = R[0x27 + i] & 15, bit = 1 << i;
      const put = (x, k) => {
        if (x < 0 || x >= W) return;
        const prev = smask[x]; if (prev) ss |= prev | bit; smask[x] = prev | bit;
        spr[x] = k & 15; sprBack[x] = prio;
      };
      if (mc) { const w = 2 << xexp;
        for (let p = 0; p < 12; p++) { const v = (bits >> (22 - 2 * p)) & 3; if (!v) continue;
          const k = v === 1 ? R[0x25] : v === 2 ? col : R[0x26];
          for (let q = 0; q < w; q++) put(cx + p * w + q, k); } }
      else { const w = 1 << xexp;
        for (let p = 0; p < 24; p++) { if (!((bits >> (23 - p)) & 1)) continue;
          for (let q = 0; q < w; q++) put(cx + p * w + q, col); } }
    }
    if (ss) { if (!ssColl) vregs[0x19] |= 4; ssColl |= ss; updVicIrq(); }
  }
  function drawChunk(x0) {
    const R = vregs, border = PAL[R[0x20] & 15], bg0 = R[0x21] & 15;
    for (let x = x0; x < x0 + 8; x++) {
      let col;
      if (vbFF || x < lx || x >= rx) { frame[rowBase + x] = border; continue; }
      const s = spr[x];
      if (s !== 255 && !(sprBack[x] && fgL[x])) col = s;
      else { const g = gfx[x]; col = g === 16 ? bg0 : g; }
      frame[rowBase + x] = PAL[col];
    }
  }

  function runFrame() {
    frameDone = false;
    while (!frameDone) {
      if (cpu.PC === 0xf4a5 && disk && (trapLoad || !drive) && (bankBits() & 2) && kernal[0x14a5] === 0x85 && kernal[0x14a6] === 0x93) loadTrap();
      cpu.step();
    }
  }

  // ---- Virtual 1541: KERNAL LOAD trap on device 8 ----
  function matchName(pat, name) {
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === 0x2a) return true;
      if (i >= name.length) return false;
      if (pat[i] !== 0x3f && pat[i] !== name[i]) return false;
    }
    return pat.length === name.length;
  }
  function dirListing() {
    const out = [], line = (num, bytes) => { out.push(1, 1, num & 255, num >> 8, ...bytes, 0); };
    const pad = (b, n) => { const r = [...b]; while (r.length < n) r.push(0x20); return r; };
    line(0, [0x12, 0x22, ...pad(disk.name, 16), 0x22, 0x20, ...disk.id]);
    for (const f of disk.files) {
      const sp = f.blocks < 10 ? 3 : f.blocks < 100 ? 2 : 1;
      line(f.blocks, [...Array(sp).fill(0x20), ...pad([0x22, ...f.name, 0x22], 18), ...[...(['DEL','SEQ','PRG','USR','REL'][f.type] || 'PRG')].map(c => c.charCodeAt(0))]);
    }
    line(disk.free, [...'BLOCKS FREE.'].map(c => c.charCodeAt(0)));
    out.push(0, 0);
    return Uint8Array.from([0x01, 0x04, ...out]);
  }
  function loadTrap() {
    if (ram[0xba] !== 8) return;
    const len = ram[0xb7], ptr = ram[0xbb] | (ram[0xbc] << 8);
    let name = []; for (let i = 0; i < len; i++) name.push(peek((ptr + i) & 0xffff));
    const colon = name.indexOf(0x3a); if (colon >= 0) name = name.slice(colon + 1);
    const comma = name.indexOf(0x2c); if (comma >= 0) name = name.slice(0, comma);
    if (api.onLoad) api.onLoad(name);
    let data = null;
    if (name.length === 1 && name[0] === 0x24) data = dirListing();
    else { const pat = name.length ? name : [0x2a]; const f = disk.files.find(f => f.type === 2 && matchName(pat, f.name)); if (f) data = f.data; }
    if (cpu.A !== 0) { cpu.C = 0; ram[0x90] = 0; cpu.rts(); return; }
    if (!data || data.length < 2) { cpu.A = 4; cpu.C = 1; cpu.rts(); return; }
    const addr = ram[0xb9] === 0 ? ram[0xc3] | (ram[0xc4] << 8) : data[0] | (data[1] << 8);
    const body = data.subarray(2), end = Math.min(addr + body.length, 0x10000);
    ram.set(body.subarray(0, end - addr), addr);
    ram[0xae] = end & 255; ram[0xaf] = (end >> 8) & 255; ram[0x90] = 0x40;
    cpu.X = end & 255; cpu.Y = (end >> 8) & 255; cpu.C = 0; cpu.rts();
  }

  function powerOn() {
    ram.fill(0); for (let i = 0; i < 65536; i += 128) ram.fill(0xff, i + 64, i + 128);
    colorRam.fill(0); vregs.fill(0); cia1.reset(); cia2.reset(); sid.reset();
    port = 0x37; ddr = 0x2f; latch67 = 0xc8; rcmp = 0; vicIrq = false; ssColl = 0; sbColl = 0;
    raster = 0; cyc = 0; badEn = false; nmiPrev = false; vcbase = vc = rc = 0; display = false; vbFF = true;
    cpu.reset();
    if (drive) { drive.reset(); drive.time = 0; dAcc = 0; dNow = 0; lastPA = -1; drive.bus = bus; } busUpdate();
  }
  const api = { onLoad: null, ram, frame, keys, cpu, sid, cia1, cia2, attachDisk: d => { disk = d; },
    setDriveRom: rom => { if (rom) { drive = make1541(rom); drive.rom = rom; drive.bus = bus; drive.reset(); dNow = drive.time; dAcc = 0; lastPA = -1; } else drive = null; busUpdate(); },
    insertDisk: img => { if (drive) drive.insert(img); },
    setTrap: on => { trapLoad = on; },
    get drive() { return drive; },
    runFrame, powerOn, setJoy: (v2, v1 = 0) => { joy2 = v2; joy1 = v1; }, restore: () => { cpu.nmiPending = true; } };
  return api;
}

/*
 * C64 emulator — D64 disk image (directory and files)
 * SPDX-License-Identifier: GPL-2.0-or-later
 *
 * Copyright (C) 2026 John Werner Enoksen <john@enoksen.no>
 * Developed with the help of Claude (Anthropic).
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
// ---- D64 disk image parser ----
function parseD64(img) {
  if (img.length < 174848) throw new Error('not a D64 file');
  const spt = t => t <= 17 ? 21 : t <= 24 ? 19 : t <= 30 ? 18 : 17;
  const off = (t, s) => { let o = 0; for (let i = 1; i < t; i++) o += spt(i); return (o + s) * 256; };
  const ok = (t, s) => t >= 1 && t <= 40 && s < spt(Math.min(t, 35)) && off(t, s) + 256 <= img.length;
  const strip = b => { const r = [...b]; while (r.length && r[r.length - 1] === 0xa0) r.pop(); return r; };
  const bam = off(18, 0);
  const name = strip(img.subarray(bam + 0x90, bam + 0xa0));
  const id = [...img.subarray(bam + 0xa2, bam + 0xa7)].map(b => b === 0xa0 ? 0x20 : b);
  let free = 0; for (let t = 1; t <= 35; t++) if (t !== 18) free += img[bam + 4 * t];
  const files = [], seen = new Set();
  let t = 18, s = 1;
  while (t && ok(t, s) && !seen.has(t * 64 + s)) {
    seen.add(t * 64 + s); const o = off(t, s);
    for (let e = 0; e < 8; e++) {
      const eo = o + e * 32, typ = img[eo + 2];
      if (!(typ & 0x80)) continue;
      const data = []; let ft = img[eo + 3], fs = img[eo + 4], guard = 0;
      while (ft && ok(ft, fs) && guard++ < 800) {
        const so = off(ft, fs), nt = img[so], ns = img[so + 1];
        if (nt === 0) { for (let i = 2; i <= ns && i < 256; i++) data.push(img[so + i]); }
        else for (let i = 2; i < 256; i++) data.push(img[so + i]);
        ft = nt; fs = ns;
      }
      files.push({ name: strip(img.subarray(eo + 5, eo + 21)), type: typ & 7, blocks: img[eo + 30] | (img[eo + 31] << 8), data: Uint8Array.from(data) });
    }
    t = img[o]; s = img[o + 1];
  }
  return { name, id, free, files };
}

const _b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const C64_ROMS = {
  basic: _b64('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'),
  kernal: _b64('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'),
  chargen: _b64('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ZjwOAHxmZnx4bGYAPGZgPAZmPAB+GBgYGBgYAGZmZmZmZjwAZmZmZmY8GABjY2Nrf3djAGZmPBg8ZmYAZmZmPBgYGAB+BgwYMGB+ABgYGP//GBgYwMAwMMDAMDAYGBgYGBgYGDMzzMwzM8zMM5nMZjOZzGYAAAAAAAAAAPDw8PDw8PDwAAAAAP//////AAAAAAAAAAAAAAAAAAD/wMDAwMDAwMDMzDMzzMwzMwMDAwMDAwMDAAAAAMzMMzPMmTNmzJkzZgMDAwMDAwMDGBgYHx8YGBgAAAAADw8PDxgYGB8fAAAAAAAA+PgYGBgAAAAAAAD//wAAAB8fGBgYGBgY//8AAAAAAAD//xgYGBgYGPj4GBgYwMDAwMDAwMDg4ODg4ODg4AcHBwcHBwcH//8AAAAAAAD///8AAAAAAAAAAAAA////AQMGbHhwYAAAAAAA8PDw8A8PDw8AAAAAGBgY+PgAAADw8PDwAAAAAPDw8PAPDw8Pw5mRkZ+Zw////8P5wZnB//+fn4OZmYP////Dn5+fw///+fnBmZnB////w5mBn8P///Hnwefn5////8GZmcH5g/+fn4OZmZn//+f/x+fnw///+f/5+fn5w/+fn5OHk5n//8fn5+fnw////5mAgJSc////g5mZmZn////DmZmZw////4OZmYOfn///wZmZwfn5//+DmZ+fn////8Gfw/mD///ngefn5/H///+ZmZmZwf///5mZmcPn////nJSAwcn///+Zw+fDmf///5mZmcHzh///gfPnz4H/w8/Pz8/Pw//z7c+Dz50D/8Pz8/Pz88P//+fDgefn5+f/78+AgM/v////////////5+fn5///5/+ZmZn//////5mZAJkAmZn/58Gfw/mD5/+dmfPnz5m5/8OZw8eYmcD/+fPn///////z58/Pz+fz/8/n8/Pz58///5nDAMOZ////5+eB5+f/////////5+fP////gf///////////+fn///8+fPnz5//w5mRiZmZw//n58fn5+eB/8OZ+fPPn4H/w5n54/mZw//58eGZgPn5/4Gfg/n5mcP/w5mfg5mZw/+BmfPn5+fn/8OZmcOZmcP/w5mZwfmZw////+f//+f/////5///5+fP8efPn8/n8f///4H/gf///4/n8/nz54//w5n58+f/5/////8AAP///+fDmYGZmZn/g5mZg5mZg//DmZ+fn5nD/4eTmZmZk4f/gZ+fh5+fgf+Bn5+Hn5+f/8OZn5GZmcP/mZmZgZmZmf/D5+fn5+fD/+Hz8/Pzk8f/mZOHj4eTmf+fn5+fn5+B/5yIgJScnJz/mYmBgZGZmf/DmZmZmZnD/4OZmYOfn5//w5mZmZnD8f+DmZmDh5OZ/8OZn8P5mcP/gefn5+fn5/+ZmZmZmZnD/5mZmZmZw+f/nJyclICInP+ZmcPnw5mZ/5mZmcPn5+f/gfnz58+fgf/n5+cAAOfn5z8/z88/P8/P5+fn5+fn5+fMzDMzzMwzM8xmM5nMZjOZ//////////8PDw8PDw8PD/////8AAAAAAP//////////////////AD8/Pz8/Pz8/MzPMzDMzzMz8/Pz8/Pz8/P////8zM8zMM2bMmTNmzJn8/Pz8/Pz8/Ofn5+Dg5+fn//////Dw8PDn5+fg4P///////wcH5+fn////////AAD////g4Ofn5+fn5wAA////////AADn5+fn5+cHB+fn5z8/Pz8/Pz8/Hx8fHx8fHx/4+Pj4+Pj4+AAA////////AAAA/////////////wAAAP78+ZOHj5///////w8PDw/w8PDw/////+fn5wcH////Dw8PD/////8PDw8P8PDw8A=='),
};

(() => {
    const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; canvas.tabIndex = 0;
  canvas.style.cssText = 'display:block;width:768px;max-width:100%;height:auto;image-rendering:pixelated;border-radius:0;outline:none;';
  const sq = 'wu_modal_' + TOOL_NAME.replace(/[^a-z0-9]/gi, '_');
  ui_container.css({ border: 'none', 'border-radius': '0' })
    .append(`<style>.${sq} .wu_popup_window, .${sq} .wu_popup_window * { border-radius: 0 !important; }</style>`, canvas);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H), img32 = new Uint32Array(img.data.buffer);
  const c64 = makeC64(C64_ROMS);
  c64.powerOn();

  const K = { DEL:[0,0],RET:[0,1],CRT:[0,2],F7:[0,3],F1:[0,4],F3:[0,5],F5:[0,6],CDN:[0,7],
    '3':[1,0],W:[1,1],A:[1,2],'4':[1,3],Z:[1,4],S:[1,5],E:[1,6],LSH:[1,7],
    '5':[2,0],R:[2,1],D:[2,2],'6':[2,3],C:[2,4],F:[2,5],T:[2,6],X:[2,7],
    '7':[3,0],Y:[3,1],G:[3,2],'8':[3,3],B:[3,4],H:[3,5],U:[3,6],V:[3,7],
    '9':[4,0],I:[4,1],J:[4,2],'0':[4,3],M:[4,4],K:[4,5],O:[4,6],N:[4,7],
    '+':[5,0],P:[5,1],L:[5,2],'-':[5,3],'.':[5,4],':':[5,5],'@':[5,6],',':[5,7],
    '£':[6,0],'*':[6,1],';':[6,2],HOME:[6,3],RSH:[6,4],'=':[6,5],'↑':[6,6],'/':[6,7],
    '1':[7,0],'←':[7,1],CTRL:[7,2],'2':[7,3],SPC:[7,4],CBM:[7,5],Q:[7,6],STOP:[7,7] };
  const SHIFTED = { '!':'1','"':'2','#':'3','$':'4','%':'5','&':'6',"'":'7','(':'8',')':'9','<':',','>':'.','?':'/','[':':',']':';' };
  const SPECIAL = { Enter:['RET'], Backspace:['DEL'], Delete:['DEL'], Insert:['LSH','DEL'], ArrowRight:['CRT'], ArrowLeft:['LSH','CRT'],
    ArrowDown:['CDN'], ArrowUp:['LSH','CDN'], Home:['HOME'], End:['LSH','HOME'], Escape:['STOP'], Tab:['CTRL'], ' ':['SPC'],
    F1:['F1'], F2:['LSH','F1'], F3:['F3'], F4:['LSH','F3'], F5:['F5'], F6:['LSH','F5'], F7:['F7'], F8:['LSH','F7'],
    '^':['↑'], '`':['←'], '§':['←'], '|':['←'] };

  const pressed = new Map(), typeQ = [];
  let frameNo = 0;
  const JOY = { Numpad8:1, Numpad5:2, Numpad4:4, Numpad6:8, ShiftRight:16 };
  let joy = 0, lastDisk = null;

  function syncDiskVar() {
    const raw = (typeof SillyTavern !== 'undefined' ? SillyTavern.getContext() : context)?.chatMetadata?.variables?.bin_c64_disk || null;
    if (raw === lastDisk) return;
    lastDisk = raw;
    if (!raw) { c64.attachDisk(null); return; }
    try {
      const bytes = _b64(String(raw).replace(/\s+/g, ''));
      if (bytes.length >= 174848) {
        c64.attachDisk(parseD64(bytes));
      } else if (bytes.length >= 2) {
        const asc = s => [...s].map(c => c.charCodeAt(0));
        c64.attachDisk({
          name: asc('DISK'), id: asc('00 2A'), free: 0,
          files: [{ name: asc('GAME'), type: 2, blocks: Math.max(1, Math.ceil(bytes.length / 254)), data: bytes }]
        });
      }
    } catch (e) { console.error('C64 bin_c64_disk decode error:', e); }
  }

  function mapKey(e) {
    if (e.code === 'AltLeft') return ['CBM'];
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return [];
    if (SPECIAL[e.key]) return SPECIAL[e.key];
    const k = e.key;
    if (k.length === 1) {
      if (/[a-z]/i.test(k)) return e.shiftKey ? ['LSH', k.toUpperCase()] : [k.toUpperCase()];
      if (SHIFTED[k]) return ['LSH', SHIFTED[k]];
      if (K[k]) return [k];
    }
    return null;
  }
  function applyMatrix() {
    c64.keys.fill(0);
    for (const p of pressed.values()) for (const n of p.keys) { const [c, r] = K[n]; c64.keys[c] |= 1 << r; }
  }
  function typeText(t) {
    for (const ch of t) {
      const c = ch.charCodeAt(0);
      if (ch === '\n' || ch === '\r') { if (typeQ[typeQ.length - 1] !== 13 || ch === '\n') typeQ.push(13); }
      else if (c >= 97 && c <= 122) typeQ.push(c - 32);
      else if (ch === '£') typeQ.push(0x5c);
      else if (ch === '\b') typeQ.push(20);
      else if (c >= 0x20 && c <= 0x5d) typeQ.push(c);
    }
  }
  canvas.addEventListener('keydown', e => {
    if (e.metaKey || (e.ctrlKey && !e.altKey)) return;
    e.stopPropagation();
    if (e.code in JOY) { joy |= JOY[e.code]; c64.setJoy(joy); e.preventDefault(); return; }
    if (e.key === 'PageUp') { c64.restore(); e.preventDefault(); return; }
    const keys = mapKey(e); if (!keys) return;
    e.preventDefault();
    if (e.repeat && pressed.has(e.code)) return;
    pressed.set(e.code, { keys, frame: frameNo, up: false }); applyMatrix();
  });
  canvas.addEventListener('keyup', e => {
    if (e.code in JOY) { joy &= ~JOY[e.code]; c64.setJoy(joy); e.preventDefault(); return; }
    const p = pressed.get(e.code); if (p) p.up = true;
  });
  canvas.addEventListener('blur', () => { pressed.clear(); joy = 0; c64.setJoy(0); applyMatrix(); });
  canvas.addEventListener('paste', e => {
    const t = e.clipboardData.getData('text');
    if (t) { typeText(t.replace(/\r\n/g, '\n')); e.preventDefault(); }
  });

  let actx = null, gainNode = null, nextT = 0;
  function ensureAudio() {
    try {
      if (!actx) {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        gainNode = actx.createGain(); gainNode.gain.value = 0.9; gainNode.connect(actx.destination);
        c64.sid.setRate(actx.sampleRate);
      }
      if (actx.state !== 'running') { const r = actx.resume(); if (r && r.catch) r.catch(() => {}); }
    } catch (e) {}
  }
  canvas.addEventListener('pointerdown', ensureAudio);
  canvas.addEventListener('click', ensureAudio);
  canvas.addEventListener('keydown', ensureAudio);
  const audioLive = () => actx && actx.state === 'running';
  function flushAudio() {
    const sid = c64.sid, n = sid.n; sid.n = 0;
    if (!n || !audioLive()) return;
    const b = actx.createBuffer(1, n, actx.sampleRate);
    b.copyToChannel(sid.buf.subarray(0, n), 0);
    const src = actx.createBufferSource(); src.buffer = b; src.connect(gainNode);
    if (nextT < actx.currentTime + 0.01) nextT = actx.currentTime + 0.04;
    src.start(nextT); nextT += n / actx.sampleRate;
  }

  const FRAME_MS = (LINES * CPL) / 985.248;
  let acc = 0, last = performance.now();
  function runOne() {
  	syncDiskVar();
    frameNo++;
    let changed = false;
    for (const [code, p] of pressed) if (p.up && frameNo - p.frame >= 3) { pressed.delete(code); changed = true; }
    if (changed) applyMatrix();
    if (typeQ.length && c64.ram[0xc6] === 0) {
      let n = 0;
      while (n < 10 && typeQ.length) c64.ram[0x277 + n++] = typeQ.shift();
      c64.ram[0xc6] = n;
    }
    c64.runFrame();
    flushAudio();
  }
  function loop(now) {
    const dt = Math.min(now - last, 100); last = now;
    let ran = 0;
    if (audioLive()) {
      acc = 0;
      if (nextT < actx.currentTime) nextT = actx.currentTime + 0.04;
      while (nextT - actx.currentTime < 0.1 && ran < 5) { runOne(); ran++; }
    } else {
      acc += dt;
      while (acc >= FRAME_MS) { acc -= FRAME_MS; runOne(); ran++; }
    }
    if (ran) { img32.set(c64.frame); ctx.putImageData(img, 0, 0); }
    raf = requestAnimationFrame(loop);
  }
  let raf = requestAnimationFrame(loop);
  tool.registerCleanup(() => {
    cancelAnimationFrame(raf);
    if (actx) actx.close().catch(() => {});
  });
})();
return { id: TOOL_ID, name: TOOL_NAME };