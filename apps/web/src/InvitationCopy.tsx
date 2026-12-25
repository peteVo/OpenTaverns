import { useEffect, useRef, useState } from 'react';
import { lobbyText } from './lobby-text';
import type { SupportedLocale } from './i18n/registry';

type CopyInviteButtonProps = {
  url: string; label?: string; className?: string; locale?: SupportedLocale;
  feedback?: { copySuccess: string; copyFailure: string; selectedLink: string };
};

export function CopyInviteButton({ url, label, className, locale = 'en', feedback }: CopyInviteButtonProps) {
  const text = lobbyText[locale];
  const messages = feedback ?? text;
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
    {state === 'copied' && <span className="copy-invite-status" role="status">{messages.copySuccess}</span>}
    {state === 'manual' && <>
      <span className="copy-invite-status" role="status">{messages.copyFailure}</span>
      <input ref={fallback} className="copy-invite-fallback" aria-label={messages.selectedLink} readOnly value={url} onFocus={event => event.currentTarget.select()} />
    </>}
  </span>;
}
