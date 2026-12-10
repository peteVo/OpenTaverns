import { useEffect, useRef, useState } from 'react';
import { lobbyText } from './lobby-text';
import type { RulesLocale } from './Rules';

type CopyInviteButtonProps = { url: string; label?: string; className?: string; locale?: RulesLocale };

export function CopyInviteButton({ url, label, className, locale = 'en' }: CopyInviteButtonProps) {
  const text = lobbyText[locale];
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready');
  const fallback = useRef<HTMLInputElement>(null);

  useEffect(() => { setState('ready'); }, [url]);
  useEffect(() => {
    if (state !== 'manual') return;
    fallback.current?.focus();
    fallback.current?.select();
  }, [state]);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch {
      setState('manual');
    }
  }

  return <span className="copy-invite">
    <button type="button" className={className} onClick={() => void copy()}>{state === 'copied' ? text.copied : label ?? text.copy}</button>
    {state === 'copied' && <span className="copy-invite-status" role="status">{text.copySuccess}</span>}
    {state === 'manual' && <>
      <span className="copy-invite-status" role="status">{text.copyFailure}</span>
      <input ref={fallback} className="copy-invite-fallback" aria-label={text.selectedLink} readOnly value={url} onFocus={event => event.currentTarget.select()} />
    </>}
  </span>;
}
