import { useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { COATS, EYE_COLORS, FURS, MOTIONS, decodeCat, encodeCat, randomCat, type Body, type CatSettings, type CoatId, type FurId, type MotionId } from '../src/index.ts';
import { NyanPix } from '../src/react/NyanPix.tsx';

type State = { coat: CoatId; fur: FurId; motion: MotionId; seed: number; speed: number; flip: boolean; width: number; eyes?: string; rightEye?: string; ear?: 'left' | 'right'; auto: boolean } & Body
interface Hot { data?: Partial<State>; ready?(fn: (d: Partial<State>) => void): void; snapshot?(fn: () => State): void }
const hot = (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
const FUR_LABEL: Record<FurId, string> = { short: '短毛', medium: '中毛', long: '長毛' };

const EYE_LABEL: Record<keyof typeof EYE_COLORS, string> = { blue: 'ブルー', aqua: 'アクア', green: 'グリーン', yellow: 'イエロー', amber: 'アンバー', copper: 'カッパー' };
function Swatches({ id, value, onPick }: { id: string; value?: string; onPick(color: string): void }) {
  return <>
    {(Object.keys(EYE_COLORS) as (keyof typeof EYE_COLORS)[]).map((k) => (
      <button key={k} aria-pressed={value === EYE_COLORS[k]} onClick={() => onPick(EYE_COLORS[k])}><i style={{ background: EYE_COLORS[k] }} />{EYE_LABEL[k]}</button>))}
    <label className="pick" htmlFor={id}>自由な色<input id={id} type="color" value={value ?? '#4aa3e0'} onChange={(e) => onPick(e.target.value)} /></label>
  </>;
}

const PARTS = { coat: '柄', seed: '模様', fur: '毛の長さ', motion: 'しぐさ', body: '体つき', eyes: '目の色', sakuraEar: 'さくら耳' };
type Part = keyof typeof PARTS;
const wild = (parts: Part[]): Partial<CatSettings> => Object.fromEntries(parts.flatMap((p) => (p === 'body' ? ['tail', 'ears', 'age'] : [p])).map((k) => [k, 'random']));

function App({ saved }: { saved: Partial<State> }) {
  const [s, set] = useState<State>({ coat: 'calico', fur: 'short', motion: 'sit', auto: true, seed: 1, speed: 1, flip: false, width: 72, tail: 'long', ears: 'upright', age: 'adult', ...saved });
  const patch = (p: Partial<State>) => set((old) => ({ ...old, ...p }));
  useEffect(() => hot?.snapshot?.(() => s), [s]);
  const [zoom, setZoom] = useState(0); // CSS px per dot; 0 fills the stage
  const finest = 1 / (globalThis.devicePixelRatio || 1);
  const [doing, setDoing] = useState<string>(s.motion);
  const showing = s.auto ? doing : s.motion;
  const eyes = s.rightEye ? { left: s.eyes ?? COATS.get(s.coat)!.eyes, right: s.rightEye } : s.eyes;
  const { rightEye: _, ear: sakuraEar, ...rest } = s, cat = { ...rest, eyes, sakuraEar };
  const [open, setOpen] = useState<Part[]>([]);
  const every = open.length === Object.keys(PARTS).length;
  const id = every ? 'f'.repeat(20) : encodeCat({ ...cat, ...wild(open) });
  const [typed, setTyped] = useState(''), [note, setNote] = useState('');
  const restore = (from: string) => {
    try {
      const { coat, fur, motion, seed, speed, flip, width, eyes, sakuraEar, auto, tail, ears, age } = decodeCat(from);
      const pair = typeof eyes === 'object' ? { eyes: eyes.left, rightEye: eyes.right } : { eyes, rightEye: undefined };
      patch({ coat, fur, motion, seed, speed, flip, width, auto, tail, ears, age, ear: sakuraEar, ...pair }); setDoing(motion); setNote('この子を呼び出しました');
    } catch { setNote('コードが正しくありません。打ち間違いがないか確かめてください'); }
  };
  const copy = () => navigator.clipboard.writeText(id).then(() => setNote('コピーしました'), () => setNote('コピーできませんでした。コードを選択してコピーしてください'));
  const motions = [...MOTIONS.values()], coats = [...COATS.values()];
  const code = `// React\n<NyanPix code="${id}" />\n\n<!-- HTML -->\n<nyan-pix code="${id}"></nyan-pix>`;
  return (
    <main>
      <div className="stage"><div className="wrap">
        <header><h1>ドット絵ねこ図鑑</h1><p className="name">{COATS.get(s.coat)!.label.ja}・{FUR_LABEL[s.fur]}「{MOTIONS.get(showing)!.label.ja}」</p></header>
        <div className={zoom ? 'room' : 'room full'}><NyanPix {...cat} onMotionChange={setDoing} scale={zoom || 648 / s.width} /></div>
      </div></div>
      <div className="panel"><div className="wrap">
        <div className="row"><span>しぐさ</span><div className="chips">
          <button aria-pressed={s.auto} onClick={() => { setDoing(s.motion); patch({ auto: !s.auto }); }}>気まま</button>
          {motions.map((m) => <button key={m.id} aria-pressed={!s.auto && m.id === s.motion} onClick={() => patch({ motion: m.id as MotionId, auto: false })}>{m.label.ja}</button>)}</div></div>
        <div className="row"><span>毛の長さ</span><div className="chips">{(Object.keys(FURS) as FurId[]).map((f) => <button key={f} aria-pressed={f === s.fur} onClick={() => patch({ fur: f })}>{FUR_LABEL[f]}</button>)}
          <button aria-pressed={s.flip} onClick={() => patch({ flip: !s.flip })}>左を向く</button>
          <button onClick={() => patch({ seed: Math.floor(Math.random() * 65535) })}>模様を変える</button>
          <button onClick={() => patch(randomCat())}>おまかせ</button></div></div>
        <div className="row"><span>体つき</span><div className="chips">
          <button aria-pressed={s.age === 'kitten'} onClick={() => patch({ age: s.age === 'kitten' ? 'adult' : 'kitten' })}>子猫</button>
          <button aria-pressed={s.ears === 'folded'} onClick={() => patch({ ears: s.ears === 'folded' ? 'upright' : 'folded' })}>折れ耳</button></div></div>
        <div className="row"><span>しっぽ</span><div className="chips">{([['long', '長い'], ['short', '短い'], ['bob', 'まるい'], ['kinked', 'かぎしっぽ']] as const).map(([v, name]) => <button key={v} aria-pressed={s.tail === v} onClick={() => patch({ tail: v })}>{name}</button>)}</div></div>
        <div className="row"><span>{s.rightEye ? '左目' : '目の色'}</span><div className="chips">
          <button aria-pressed={!s.eyes} onClick={() => patch({ eyes: undefined })}>柄にあわせる</button>
          <Swatches id="eye-left" value={s.eyes} onPick={(eyes) => patch({ eyes })} />
          <button aria-pressed={!!s.rightEye} onClick={() => patch(s.rightEye ? { rightEye: undefined } : { eyes: EYE_COLORS.blue, rightEye: EYE_COLORS.yellow })}>オッドアイ</button></div></div>
        {s.rightEye && <div className="row"><span>右目</span><div className="chips"><Swatches id="eye-right" value={s.rightEye} onPick={(rightEye) => patch({ rightEye })} /></div></div>}
        <div className="row"><span>さくら耳</span><div className="chips">{([[undefined, 'なし'], ['right', '右耳'], ['left', '左耳']] as const).map(([v, name]) => <button key={name} disabled={s.ears === 'folded'} aria-pressed={s.ear === v} onClick={() => patch({ ear: v })}>{name}</button>)}</div></div>
        <div className="row"><span>ドット数</span><div className="chips">{[72, 48, 36, 32, 24].map((w) => <button key={w} aria-pressed={w === s.width} onClick={() => patch({ width: w })}>横{w}</button>)}</div></div>
        <div className="row"><span>表示サイズ</span><div className="chips">
          {finest < 1 && <button aria-pressed={zoom === finest} onClick={() => setZoom(finest)}>最小</button>}
          {[1, 2, 3, 4].map((z) => <button key={z} aria-pressed={zoom === z} onClick={() => setZoom(z)}>{z}倍</button>)}
          <button aria-pressed={!zoom} onClick={() => setZoom(0)}>いっぱい</button></div></div>
        <div className="row"><span>コード</span><div>
          <div className="chips"><output className="code">{id}</output><button onClick={copy}>コピー</button></div>
          <p className="hint">ランダムにするところを選ぶと、コードのその桁が f になります</p>
          <div className="chips">{(Object.keys(PARTS) as Part[]).map((p) => <button key={p} aria-pressed={open.includes(p)} onClick={() => setOpen(open.includes(p) ? open.filter((x) => x !== p) : [...open, p])}>{PARTS[p]}</button>)}
            <button aria-pressed={every} onClick={() => setOpen(every ? [] : Object.keys(PARTS) as Part[])}>ぜんぶ</button>
            {open.length > 0 && <button onClick={() => restore(id)}>このコードで呼び出す</button>}</div>
          <form className="chips" onSubmit={(e: FormEvent) => { e.preventDefault(); restore(typed); }}><input id="code" aria-label="コードから呼び出す" placeholder="コードを貼りつけ" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} /><button>呼び出す</button></form>
          <p role="status">{note}</p></div></div>
        <div className="row"><span><label htmlFor="speed">はやさ</label></span><input id="speed" type="range" min="0.25" max="2" step="0.25" value={s.speed} onChange={(e) => patch({ speed: Number(e.target.value) })} /></div>
      </div></div>
      <section className="wrap"><h2>柄をえらぶ</h2><div className="grid">{coats.map((c) => (
        <button key={c.id} aria-pressed={c.id === s.coat} onClick={() => patch({ coat: c.id as CoatId })}>
          <NyanPix coat={c} fur={s.fur} seed={s.seed} motion="sit" scale={2} fps={4} label="" />{c.label.ja}
        </button>))}</div></section>
      <section className="wrap"><h2>このねこのコード</h2><pre><code>{code}</code></pre></section>
    </main>
  );
}

const start = (saved: Partial<State>) => createRoot(document.getElementById('root')!).render(<App saved={saved} />);
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
