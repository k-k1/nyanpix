import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { COATS, EYE_COLORS, FURS, MOTIONS, decodeCat, encodeCat, randomCat, type Body, type CatSettings, type CatView, type CoatId, type FurId, type MotionId } from '../src/index.ts';
import { NyanPix } from '../src/react/NyanPix.tsx';
import { Share, type Caption } from './Share.tsx';

type State = { coat: CoatId; fur: FurId; motion: MotionId; seed: number; speed: number; flip: boolean; width: number; eyes?: string; rightEye?: string; ear?: 'left' | 'right'; auto: boolean } & Body
interface Hot { data?: Partial<State>; ready?(fn: (d: Partial<State>) => void): void; snapshot?(fn: () => State): void }
const hot = (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
declare const NYANPIX_VERSION: string; // from package.json, see vite.config.ts
type Lang = 'en' | 'ja';
type Text = { en: string; ja: string };
const REPO = 'https://github.com/k-k1/nyanpix', SITE = 'https://k-k1.github.io/nyanpix/', LANG_KEY = 'nyanpix-lang';
const firstLang = (): Lang => {
  const asked = new URLSearchParams(location.search).get('lang');
  let kept: string | null = null;
  try { kept = localStorage.getItem(LANG_KEY); } catch { /* storage may be blocked */ }
  return (asked ?? kept) === 'ja' ? 'ja' : 'en'; // English unless asked, whatever the browser speaks
};
const FUR_LABEL: Record<FurId, Text> = { short: { ja: '短毛', en: 'Short' }, medium: { ja: '中毛', en: 'Medium' }, long: { ja: '長毛', en: 'Long' } };

const EYE_LABEL: Record<keyof typeof EYE_COLORS, Text> = { blue: { ja: 'ブルー', en: 'Blue' }, aqua: { ja: 'アクア', en: 'Aqua' }, green: { ja: 'グリーン', en: 'Green' }, yellow: { ja: 'イエロー', en: 'Yellow' }, amber: { ja: 'アンバー', en: 'Amber' }, copper: { ja: 'カッパー', en: 'Copper' } };
function Swatches({ id, lang, value, onPick }: { id: string; lang: Lang; value?: string; onPick(color: string): void }) {
  return <>
    {(Object.keys(EYE_COLORS) as (keyof typeof EYE_COLORS)[]).map((k) => (
      <button key={k} aria-pressed={value === EYE_COLORS[k]} onClick={() => onPick(EYE_COLORS[k])}><i style={{ background: EYE_COLORS[k] }} />{EYE_LABEL[k][lang]}</button>))}
    <label className="pick" htmlFor={id}>{lang === 'ja' ? '自由な色' : 'Any colour'}<input id={id} type="color" value={value ?? '#4aa3e0'} onChange={(e) => onPick(e.target.value)} /></label>
  </>;
}

const PARTS = {
  coat: { ja: '柄', en: 'Coat' }, seed: { ja: '模様', en: 'Markings' }, fur: { ja: '毛の長さ', en: 'Fur' }, motion: { ja: 'しぐさ', en: 'Motion' },
  body: { ja: '体つき', en: 'Body' }, eyes: { ja: '目の色', en: 'Eyes' }, sakuraEar: { ja: 'さくら耳', en: 'Sakura ear' },
};
/** A piece of code with what to do with it. The button itself says whether the copy worked. */
function Snippet({ lang, title, how, code }: { lang: Lang; title: string; how: ReactNode; code: string }) {
  const [copied, setCopied] = useState<{ code: string; ok: boolean }>();
  const done = copied?.code === code ? copied.ok : undefined;
  const label = done === undefined ? { en: 'Copy', ja: 'コピー' } : done ? { en: 'Copied', ja: 'コピーしました' } : { en: 'Select the code and copy it', ja: 'コードを選択してコピーしてください' };
  return <div className="snippet">
    <h3>{title}</h3><p>{how}</p>
    <pre><code>{code}</code></pre>
    <button aria-live="polite" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied({ code, ok: true }), () => setCopied({ code, ok: false }))}>{label[lang]}</button>
  </div>;
}

type Part = keyof typeof PARTS;
/** Change one query parameter in the address bar, without a history entry. */
const setParam = (name: string, value: string) => {
  const url = new URL(location.href);
  url.searchParams.set(name, value);
  try { history.replaceState(history.state, '', url); } catch { /* not allowed in some embeds */ }
};
/** Throws on a bad code. Random parts are settled here. */
const fromCode = (code: string): Partial<State> => {
  const { eyes, sakuraEar, outline: _, effects: __, ...rest } = decodeCat(code);
  return { ...rest, ear: sakuraEar, ...(typeof eyes === 'object' ? { eyes: eyes.left, rightEye: eyes.right } : { eyes, rightEye: undefined }) };
};
const wild = (parts: Part[]): Partial<CatSettings> => Object.fromEntries(parts.flatMap((p) => (p === 'body' ? ['tail', 'ears', 'age'] : [p])).map((k) => [k, 'random']));

const ROOMS = [320, 640, 'fill'] as const;
function Stroll({ lang, cat, id, t, onSeen }: { lang: Lang; cat: CatView; id: string; onSeen(seen: boolean): void; t(en: string, ja: string): string }) {
  const [room, setRoom] = useState<(typeof ROOMS)[number]>('fill'), [dots, setDots] = useState(2), [out, setOut] = useState<MotionId[]>([]);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => onSeen(e!.isIntersecting));
    seen.observe(strip.current!);
    return () => seen.disconnect();
  }, [onSeen]);
  const all = [...MOTIONS.values()] as { id: MotionId; label: Text }[];
  const no = out.length ? ` exclude="${out.join(' ')}"` : '', size = dots === 4 ? '' : dots;
  return <section className="wrap use"><h2>{t('Let it walk around', '歩きまわらせる')}</h2>
    <p>{t('Give the cat a width and it walks, runs and naps in there as it likes. It turns around at the ends.', '横幅を決めると、その中を猫が好きに歩いたり、走ったり、眠ったりします。端まで来たら振り返ります。')}</p>
    <div className="strip" ref={strip}><NyanPix {...cat} auto={undefined} motion={undefined} flip={undefined} width={undefined} roam={room} scale={dots} exclude={out} label={t('A cat walking around', '歩きまわる猫')} /></div>
    <div className="row"><span>{t('Width', '横幅')}</span><div className="chips">{ROOMS.map((r) => <button key={r} aria-pressed={r === room} onClick={() => setRoom(r)}>{r === 'fill' ? t('All there is', 'いっぱい') : `${r}px`}</button>)}</div></div>
    <div className="row"><span>{t('Cat size', '猫の大きさ')}</span><div className="chips">{[1, 2, 3, 4].map((d) => <button key={d} aria-pressed={d === dots} onClick={() => setDots(d)}>{t(`${d}×`, `${d}倍`)}</button>)}</div></div>
    <div className="row"><span>{t('Leave out', 'やらない')}</span><div className="chips">{all.map((m) => <button key={m.id} aria-pressed={out.includes(m.id)} disabled={!out.includes(m.id) && out.length === all.length - 1}
      onClick={() => setOut(out.includes(m.id) ? out.filter((x) => x !== m.id) : [...out, m.id])}>{m.label[lang]}</button>)}</div></div>
    <Snippet lang={lang} title={t('Any web page', 'ふつうの Web ページ')} code={`<script src="https://cdn.jsdelivr.net/npm/nyanpix@${NYANPIX_VERSION}"></script>\n<nyan-pix code="${id}" roam="${room}"${size && ` scale="${size}"`}${no}></nyan-pix>`}
      how={t('Paste these two lines where the cat should walk.', '猫を歩かせたい場所に、この 2 行を貼りつけます。')} />
    <Snippet lang={lang} title="React" code={`import { NyanPix } from 'nyanpix/react';\n\n<NyanPix code="${id}" roam=${room === 'fill' ? '"fill"' : `{${room}}`}${size && ` scale={${size}}`}${out.length ? ` exclude={[${out.map((m) => `'${m}'`).join(', ')}]}` : ''} />`}
      how={<code>npm install nyanpix</code>} />
  </section>;
}

function App({ saved, badLink }: { saved: Partial<State>; badLink: boolean }) {
  const [s, set] = useState<State>({ coat: 'calico', fur: 'short', motion: 'sit', auto: true, seed: 1, speed: 1, flip: false, width: 72, tail: 'long', ears: 'upright', age: 'adult', ...saved });
  const patch = (p: Partial<State>) => set((old) => ({ ...old, ...p }));
  useEffect(() => hot?.snapshot?.(() => s), [s]);
  const [lang, setLang] = useState(firstLang);
  const t = (en: string, ja: string) => (lang === 'ja' ? ja : en), title = t('Pixel Cat Field Guide', 'ドット絵ねこ図鑑');
  useEffect(() => { document.documentElement.lang = lang; document.title = title; }, [lang, title]);
  const speak = (next: Lang) => {
    setLang(next); setNote('');
    try { localStorage.setItem(LANG_KEY, next); } catch { /* storage may be blocked */ }
    // ?lang= wins on load, so it has to follow the choice
    setParam('lang', next);
  };
  const [zoom, setZoom] = useState(0); // CSS px per dot; 0 fills the stage
  const finest = 1 / (globalThis.devicePixelRatio || 1);
  const [doing, setDoing] = useState<string>(s.motion);
  const showing = s.auto ? doing : s.motion;
  const eyes = s.rightEye ? { left: s.eyes ?? COATS.get(s.coat)!.eyes, right: s.rightEye } : s.eyes;
  const { rightEye: _, ear: sakuraEar, ...rest } = s, cat = { ...rest, eyes, sakuraEar };
  const [open, setOpen] = useState<Part[]>([]);
  const every = open.length === Object.keys(PARTS).length;
  const id = every ? 'f'.repeat(20) : encodeCat({ ...cat, ...wild(open) });
  const [caption, setCaption] = useState<Caption>({ on: true, text: '' }); // kept here: Share starts over with each cat
  const own = encodeCat(cat); // this very cat, with nothing left to chance
  const badCode = () => t('That code does not work. Check it for typing mistakes', 'コードが正しくありません。打ち間違いがないか確かめてください');
  const [typed, setTyped] = useState(''), [note, setNote] = useState(() => (badLink ? badCode() : ''));
  // the address bar follows the cat, once it is not the one the page opened with
  const inUrl = useRef(id);
  useEffect(() => {
    if (id === inUrl.current) return;
    const timer = setTimeout(() => { inUrl.current = id; setParam('cat', id); }, 300); // browsers limit how often this may be called
    return () => clearTimeout(timer);
  }, [id]);
  const restore = (from: string) => {
    try {
      const found = fromCode(from);
      patch(found); setDoing(found.motion!); setNote(t('Here is your cat', 'この子を呼び出しました'));
    } catch { setNote(badCode()); }
  };
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => setNote(t('Copied', 'コピーしました')), () => setNote(t(`Could not copy. Here it is: ${text}`, `コピーできませんでした。こちらを選択してコピーしてください: ${text}`)));
  const lines = [t(`${COATS.get(s.coat)!.label.en}, ${FUR_LABEL[s.fur].en.toLowerCase()} fur`, `${COATS.get(s.coat)!.label.ja}・${FUR_LABEL[s.fur].ja}`), t(MOTIONS.get(showing)!.label.en, `「${MOTIONS.get(showing)!.label.ja}」`)];
  const name = lines.join(t(': ', ''));
  // once the top of the window reaches the cat, the same canvas moves to a small window at the top right
  const slot = useRef<HTMLDivElement>(null), [pinned, setPinned] = useState(false), [strolling, setStrolling] = useState(false); // two of the same cat would get in each other's way
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setPinned(e!.intersectionRatio < 0.8 && e!.boundingClientRect.top < 0), { threshold: 0.8 });
    seen.observe(slot.current!);
    return () => seen.disconnect();
  }, []);
  const motions = [...MOTIONS.values()], coats = [...COATS.values()];
  return (
    <main>
      <div className="stage"><div className="wrap">
        <header><h1>{title}</h1>
          <nav>{(['en', 'ja'] as const).map((l) => <button key={l} lang={l} aria-pressed={l === lang} onClick={() => speak(l)}>{l === 'ja' ? '日本語' : 'English'}</button>)}<a href={REPO}>GitHub</a></nav>
          <p className="name">{name}</p></header>
        <div className="slot" ref={slot}>
          <div className={`room${zoom ? '' : ' full'}${pinned && !strolling ? ' pinned' : ''}`}><NyanPix {...cat} onMotionChange={setDoing} scale={zoom || 648 / s.width} /></div>
        </div>
      </div></div>
      <div className="panel"><div className="wrap">
        <div className="row"><span>{t('Cat', 'ねこ')}</span><div className="chips">
          <button onClick={() => patch(randomCat())}>{t('Surprise me', 'おまかせ')}</button>
          <button onClick={() => patch({ seed: Math.floor(Math.random() * 65535) })}>{t('New markings', '模様を変える')}</button></div></div>
        <div className="row"><span>{t('Motion', 'しぐさ')}</span><div className="chips">
          <button aria-pressed={s.auto} onClick={() => { setDoing(s.motion); patch({ auto: !s.auto }); }}>{t('Auto', '気まま')}</button>
          {motions.map((m) => <button key={m.id} aria-pressed={!s.auto && m.id === s.motion} onClick={() => patch({ motion: m.id as MotionId, auto: false })}>{m.label[lang]}</button>)}</div></div>
        <div className="row"><span>{t('Coat', '柄')}</span><div className="chips">{coats.map((c) => <button key={c.id} aria-pressed={c.id === s.coat} onClick={() => patch({ coat: c.id as CoatId })}>{c.label[lang]}</button>)}</div></div>
        <div className="row"><span>{t('Fur', '毛の長さ')}</span><div className="chips">{(Object.keys(FURS) as FurId[]).map((f) => <button key={f} aria-pressed={f === s.fur} onClick={() => patch({ fur: f })}>{FUR_LABEL[f][lang]}</button>)}</div></div>
        <div className="row"><span>{t('Body', '体つき')}</span><div className="chips">
          <button aria-pressed={s.age === 'kitten'} onClick={() => patch({ age: s.age === 'kitten' ? 'adult' : 'kitten' })}>{t('Kitten', '子猫')}</button>
          <button aria-pressed={s.ears === 'folded'} onClick={() => patch({ ears: s.ears === 'folded' ? 'upright' : 'folded' })}>{t('Folded ears', '折れ耳')}</button></div></div>
        <div className="row"><span>{t('Tail', 'しっぽ')}</span><div className="chips">{([['long', 'Long', '長い'], ['short', 'Short', '短い'], ['bob', 'Bob', 'まるい'], ['kinked', 'Kinked', 'かぎしっぽ']] as const).map(([v, en, ja]) => <button key={v} aria-pressed={s.tail === v} onClick={() => patch({ tail: v })}>{t(en, ja)}</button>)}</div></div>
        <div className="row"><span>{s.rightEye ? t('Left eye', '左目') : t('Eyes', '目の色')}</span><div className="chips">
          <button aria-pressed={!s.eyes} onClick={() => patch({ eyes: undefined })}>{t('Match coat', '柄にあわせる')}</button>
          <Swatches id="eye-left" lang={lang} value={s.eyes} onPick={(eyes) => patch({ eyes })} />
          <button aria-pressed={!!s.rightEye} onClick={() => patch(s.rightEye ? { rightEye: undefined } : { eyes: EYE_COLORS.blue, rightEye: EYE_COLORS.yellow })}>{t('Odd eyes', 'オッドアイ')}</button></div></div>
        {s.rightEye && <div className="row"><span>{t('Right eye', '右目')}</span><div className="chips"><Swatches id="eye-right" lang={lang} value={s.rightEye} onPick={(rightEye) => patch({ rightEye })} /></div></div>}
        <div className="row"><span>{t('Sakura ear', 'さくら耳')}</span><div className="chips">{([[undefined, 'None', 'なし'], ['right', 'Right ear', '右耳'], ['left', 'Left ear', '左耳']] as const).map(([v, en, ja]) => <button key={en} disabled={s.ears === 'folded'} aria-pressed={s.ear === v} onClick={() => patch({ ear: v })}>{t(en, ja)}</button>)}</div></div>
        <div className="row"><span>{t('Facing', '向き')}</span><div className="chips">{([[false, 'Right', '右'], [true, 'Left', '左']] as const).map(([v, en, ja]) => <button key={en} aria-pressed={s.flip === v} onClick={() => patch({ flip: v })}>{t(en, ja)}</button>)}</div></div>
        <div className="row"><span>{t('Dots across', 'ドット数')}</span><div className="chips">{[72, 48, 36, 32, 24].map((w) => <button key={w} aria-pressed={w === s.width} onClick={() => patch({ width: w })}>{t(`${w}`, `横${w}`)}</button>)}</div></div>
        <div className="row"><span>{t('Zoom', '表示サイズ')}</span><div className="chips">
          {finest < 1 && <button aria-pressed={zoom === finest} onClick={() => setZoom(finest)}>{t('Smallest', '最小')}</button>}
          {[1, 2, 3, 4].map((z) => <button key={z} aria-pressed={zoom === z} onClick={() => setZoom(z)}>{t(`${z}×`, `${z}倍`)}</button>)}
          <button aria-pressed={!zoom} onClick={() => setZoom(0)}>{t('Fill', 'いっぱい')}</button></div></div>
        <div className="row"><span>{t('Code', 'コード')}</span><div>
          <div className="chips"><output className="code">{id}</output><button onClick={() => copy(id)}>{t('Copy', 'コピー')}</button><button onClick={() => copy(`${SITE}?cat=${id}`)}>{t('Copy a link to this cat', 'この子のリンクをコピー')}</button></div>
          <p className="hint">{t('Pick the parts to leave to chance. Their digits in the code become f', 'ランダムにするところを選ぶと、コードのその桁が f になります')}</p>
          <div className="chips">{(Object.keys(PARTS) as Part[]).map((p) => <button key={p} aria-pressed={open.includes(p)} onClick={() => setOpen(open.includes(p) ? open.filter((x) => x !== p) : [...open, p])}>{PARTS[p][lang]}</button>)}
            <button aria-pressed={every} onClick={() => setOpen(every ? [] : Object.keys(PARTS) as Part[])}>{t('Everything', 'ぜんぶ')}</button>
            {open.length > 0 && <button onClick={() => restore(id)}>{t('Call a cat with this code', 'このコードで呼び出す')}</button>}</div>
          <form className="chips" onSubmit={(e: FormEvent) => { e.preventDefault(); restore(typed); }}><input id="code" aria-label={t('Call a cat from a code', 'コードから呼び出す')} placeholder={t('Paste a code', 'コードを貼りつけ')} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} /><button>{t('Call', '呼び出す')}</button></form>
          <p role="status">{note}</p></div></div>
        <div className="row"><span>{t('Post it', '見せる')}</span><Share key={own} code={own} cat={{ ...cat, motion: showing as MotionId }} name={name} lines={lines} caption={caption} onCaption={setCaption} link={`${SITE}?cat=${own}`} t={t} /></div>
        <div className="row"><span><label htmlFor="speed">{t('Speed', 'はやさ')}</label></span><input id="speed" type="range" min="0.25" max="2" step="0.25" value={s.speed} onChange={(e) => patch({ speed: Number(e.target.value) })} /></div>
      </div></div>
      <section className="wrap"><h2>{t('Compare coats', '柄を見くらべる')}</h2><div className="grid">{coats.map((c) => (
        <button key={c.id} aria-pressed={c.id === s.coat} onClick={() => patch({ coat: c.id as CoatId })}>
          <NyanPix coat={c} fur={s.fur} seed={s.seed} motion="sit" scale={2} fps={4} label="" />{c.label[lang]}
        </button>))}</div></section>
      <Stroll lang={lang} cat={cat} id={id} t={t} onSeen={setStrolling} />
      <section className="wrap use"><h2>{t('Put this cat on your page', 'サイトに猫を置く')}</h2>
        <p>{t('The long number is this cat. Change the cat above and the code below changes with it.', '長い数字がこの猫を表しています。上で猫を変えると、下のコードも変わります。')}</p>
        <Snippet lang={lang} title={t('Any web page', 'ふつうの Web ページ')} code={`<script src="https://cdn.jsdelivr.net/npm/nyanpix@${NYANPIX_VERSION}"></script>\n<nyan-pix code="${id}"></nyan-pix>`}
          how={t('Paste these two lines into your HTML where the cat should sit. Nothing to install.', 'HTML の猫を置きたい場所に、この 2 行を貼りつけます。インストールは要りません。')} />
        <Snippet lang={lang} title="React" code={`import { NyanPix } from 'nyanpix/react';\n\n<NyanPix code="${id}" />`}
          how={<>{t('Run ', '先に ')}<code>npm install nyanpix</code>{t(' first, then use it like any other component.', ' を実行してから、ふつうの部品と同じように使います。')}</>} />
        <p><a href={`${REPO}${t('#readme', '/blob/main/README.ja.md')}`}>{t('Size, speed and everything else: README', '大きさや速さなど、くわしい使い方は README へ')}</a></p>
      </section>
    </main>
  );
}

const start = (saved: Partial<State>) => {
  const code = new URLSearchParams(location.search).get('cat');
  let linked: Partial<State> = {}, badLink = false;
  if (code) try { linked = fromCode(code); } catch { badLink = true; }
  createRoot(document.getElementById('root')!).render(<App saved={{ ...saved, ...linked }} badLink={badLink} />);
};
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
