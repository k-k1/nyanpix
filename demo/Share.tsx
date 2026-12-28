import { useEffect, useState, type FormEvent } from 'react';
import { drawWords, encodeGif, encodeMp4, fitWords, LONGEST_TITLE, makeScene, type ClipCat } from './clip.ts';

type Clip = { file: File; url: string; title: string; words: string };
/** `text` replaces the cat's name; empty keeps it */
export type Caption = { on: boolean; text: string };
/** Makes a file of the cat, shows it, then hands it over. No site lets a web page attach a file to a post, so that step is the user's. */
export function Share({ cat, code, name, lines, caption, onCaption, link, t }: { cat: ClipCat; code: string; name: string; /** the name again, split for the picture */ lines: readonly string[]; caption: Caption; onCaption(next: Caption): void; link: string; t(en: string, ja: string): string }) {
  const [clip, setClip] = useState<Clip>(), [state, setState] = useState<'idle' | 'busy' | 'no-video' | 'failed'>('idle');
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);
  const make = async (kind: 'gif' | 'mp4', { on, text }: Caption = caption) => {
    setState('busy');
    await new Promise((r) => setTimeout(r, 30)); // let "Making it" show first
    try {
      const own = text.trim(), words = on ? await fitWords(own || lines) : undefined, scene = makeScene(cat, words, kind === 'mp4');
      const over = words && drawWords(words, scene);
      const file = kind === 'gif' ? new File([encodeGif(scene, over?.getContext('2d')!.getImageData(0, 0, over.width, over.height))], `nyanpix-${code}.gif`, { type: 'image/gif' }) : new File([await encodeMp4(scene, over)], `nyanpix-${code}.mp4`, { type: 'video/mp4' });
      setClip({ file, url: URL.createObjectURL(file), title: (on && own) || name, words: own });
      setState('idle');
    } catch (e) { console.warn(e); setState(kind === 'mp4' ? 'no-video' : 'failed'); }
  };
  const video = clip?.file.type === 'video/mp4', canShare = !!clip && !!navigator.canShare?.({ files: [clip.file] });
  const text = `${clip?.title ?? name} #nyanpix`;
  // Instagram captions have no links, and some apps drop the file when text comes with it
  const share = () => navigator.share({ files: [clip!.file], ...(video ? {} : { text: `${text}\n${link}` }) })
    .catch((e: Error) => { if (e.name !== 'AbortError') setState('failed'); });
  return <div className="share">
    <div className="chips">
      <button disabled={state === 'busy'} onClick={() => make('gif')}>{t('Make a GIF (X)', 'GIF をつくる（X 向き）')}</button>
      <button disabled={state === 'busy'} onClick={() => make('mp4')}>{t('Make a video (Instagram)', '動画をつくる（Instagram 向き）')}</button>
      <button disabled={state === 'busy'} aria-pressed={caption.on} onClick={() => { const next = { ...caption, on: !caption.on }; onCaption(next); if (clip) void make(video ? 'mp4' : 'gif', next); }}>{t('Title on the picture', '文字を入れる')}</button></div>
    {caption.on && <form className="chips" onSubmit={(e: FormEvent) => { e.preventDefault(); if (state !== 'busy') void make(video ? 'mp4' : 'gif'); }}>
      <input id="title" aria-label={t('Words on the picture', '絵に入れる文字')} placeholder={name} maxLength={LONGEST_TITLE} value={caption.text} onChange={(e) => onCaption({ ...caption, text: e.target.value })} autoComplete="off" />
      {clip && clip.words !== caption.text.trim() && <button disabled={state === 'busy'}>{t('Use these words', 'この文字でつくり直す')}</button>}</form>}
    <p className="hint" aria-live="polite">{state === 'busy' ? t('Making it…', 'つくっています…')
      : state === 'no-video' ? t('This browser cannot make the video. Try the GIF, or another browser', 'このブラウザでは動画をつくれませんでした。GIF にするか、別のブラウザで試してください')
      : state === 'failed' ? t('That did not work. Please try again', 'うまくいきませんでした。もう一度試してください')
      : clip ? '' : t('One round of the motion on show becomes a picture', 'いま見えているしぐさを、1 枚の動く絵にします')}</p>
    {clip && <div className="clip">
      {video ? <video src={clip.url} autoPlay loop muted playsInline controls aria-label={clip.title} /> : <img src={clip.url} alt={clip.title} />}
      <div><p>{clip.title}</p><div className="chips">
        {canShare && <button onClick={share}>{t('Share', '共有する')}</button>}
        <a className="button" href={clip.url} download={clip.file.name}>{t('Save', '保存する')}</a>
        <a className="button" href={`https://x.com/intent/post?${new URLSearchParams({ text, url: link })}`} target="_blank" rel="noreferrer">{t('Write a post on X', 'X の投稿画面をひらく')}</a></div>
        <p className="hint">{t('X: save the file, open the post, and attach it there. The link to this cat is already in the text.', 'X：保存してから投稿画面をひらき、ファイルを添えてください。この子のリンクは本文に入っています。')}</p>
        <p className="hint">{t('Instagram: make a video, then share or save it on your phone and post it from the app.', 'Instagram：スマホで動画をつくり、共有か保存をして、アプリから投稿してください。')}</p></div>
    </div>}
  </div>;
}
