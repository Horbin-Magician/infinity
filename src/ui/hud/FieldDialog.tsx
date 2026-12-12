import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollText } from 'lucide-react';
import type { LoreNoteEntry } from '@/core/types';
import { useGameStore } from '../store';

type Props = {
  label: string;
  mode: 'pause' | 'watch' | 'note';
  children: ReactNode;
  onCancel?: () => void;
};

export function FieldDialog({ label, mode, children, onCancel }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const confirming = !!onCancel;
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[data-initial]')?.focus({ preventScroll: true });
  }, [confirming]);

  return (
    <div className={'field-ui field-scrim field-' + mode} role="dialog" aria-modal="true"
      aria-label={label} ref={ref} onKeyDown={event => {
        if (event.key === 'Escape' && onCancel) {
          event.preventDefault();
          onCancel();
          return;
        }
        // Tab remains an instant return shortcut on the watch.
        const arrow = mode === 'watch' && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(event.key);
        if (!arrow && !(mode !== 'watch' && event.key === 'Tab')) return;
        event.preventDefault();
        const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
        const index = buttons.findIndex(el => el === document.activeElement);
        const prev = event.shiftKey || event.key === 'ArrowLeft' || event.key === 'ArrowUp';
        buttons[(index + (prev ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }}
    >
      <section className="field-dialog">{children}</section>
    </div>
  );
}

export function NoteDialog({ note }: { note: LoreNoteEntry }) {
  const closeNoteModal = useGameStore(s => s.closeNoteModal);
  return (
    <FieldDialog mode="note" label={note.title}>
      <header><ScrollText /> {note.roomName}<span>时间冻结</span></header>
      <h2>{note.title}</h2>
      <p>{note.body}</p>
      <footer>已收录至腕表线索
        <button data-initial className="field-action" onClick={closeNoteModal}>收起 <kbd>Esc</kbd></button>
      </footer>
    </FieldDialog>
  );
}
