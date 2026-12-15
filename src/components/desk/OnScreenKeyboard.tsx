'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

type Field = HTMLInputElement | HTMLTextAreaElement;

const TEXT_INPUTS = 'textarea, input:not([type]), input[type=text], input[type=search], input[type=email], input[type=url], input[type=tel], input[type=number]';

const ROWS: string[][] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'back'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '-'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', '/', 'enter'],
  ['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '@'],
  ['space', '?', '%', '+'],
];

const LABEL: Record<string, string> = { back: '⌫', enter: '↵', shift: '⇧', space: 'Space' };
const ARIA: Record<string, string> = { back: 'Backspace', enter: 'Enter', shift: 'Shift', space: 'Space' };

const fieldName = (el: Field) => el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || 'text field';

const isField = (el: Element | null): el is Field => !!el && el.matches(TEXT_INPUTS) && !(el as Field).readOnly && !(el as Field).disabled;

/** Write into a React-controlled field the way a real keystroke would. */
function typeInto(el: Field, key: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
  let start = el.value.length;
  let end = start;
  try {
    start = el.selectionStart ?? start;
    end = el.selectionEnd ?? start;
  } catch {
    /* number inputs have no selection API */
  }

  if (key === 'enter' && !(el instanceof HTMLTextAreaElement)) {
    const handled = !el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    if (!handled && el.form) el.form.requestSubmit();
    return;
  }

  let value = el.value;
  let caret = start;
  if (key === 'back') {
    if (start === end && start > 0) {
      value = value.slice(0, start - 1) + value.slice(end);
      caret = start - 1;
    } else {
      value = value.slice(0, start) + value.slice(end);
    }
  } else {
    const text = key === 'enter' ? '\n' : key === 'space' ? ' ' : key;
    if (el.maxLength > 0 && value.length - (end - start) + text.length > el.maxLength) return;
    value = value.slice(0, start) + text + value.slice(end);
    caret = start + text.length;
  }
  setValue.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  try {
    el.setSelectionRange(caret, caret);
  } catch {
    /* not supported for this input type */
  }
}

/** Types into the last text field focused inside `scope` (the desk computer window). */
export function OnScreenKeyboard({ scope }: { scope: RefObject<HTMLElement | null> }) {
  const target = useRef<Field | null>(null);
  const [targetName, setTargetName] = useState<string | null>(null);
  const [shift, setShift] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as Element;
      if (isField(el)) {
        target.current = el;
        setTargetName(fieldName(el));
        setNote(null);
      }
    };
    root.addEventListener('focusin', onFocus);
    return () => root.removeEventListener('focusin', onFocus);
  }, [scope]);

  const press = (key: string) => {
    if (key === 'shift') return setShift((s) => !s);
    let el = target.current;
    if (!el || !el.isConnected || el.offsetParent === null) {
      el = [...(scope.current?.querySelectorAll<Field>(TEXT_INPUTS) ?? [])].find((f) => isField(f) && f.offsetParent !== null) ?? null;
      if (!el) {
        setNote('This app has no text field. Open Notes, Bidding or Contact to type.');
        return;
      }
      el.focus();
      target.current = el;
      setTargetName(fieldName(el));
      setNote(null);
    }
    typeInto(el, shift && key.length === 1 ? key.toUpperCase() : key);
    if (shift && key.length === 1) setShift(false);
  };

  return (
    <div className="flex-none border-t border-white/10 bg-black/40 px-3 py-2" role="group" aria-label="On-screen keyboard">
      <p className="mb-1.5 truncate font-mono text-[10px] uppercase tracking-wider text-ivory/45" aria-live="polite">
        {note ?? (targetName ? `Typing into: ${targetName}` : 'Click a text field, or just start typing')}
      </p>
      <div className="mx-auto max-w-3xl space-y-1">
        {ROWS.map((row, i) => (
          <div key={i} className="flex gap-1">
            {row.map((k) => {
              const wide = k === 'space' ? 'flex-[6]' : k === 'back' || k === 'enter' || k === 'shift' ? 'flex-[1.6]' : 'flex-1';
              const label = LABEL[k] ?? (shift ? k.toUpperCase() : k);
              return (
                <button
                  key={k}
                  type="button"
                  tabIndex={-1}
                  aria-label={ARIA[k] ?? label}
                  aria-pressed={k === 'shift' ? shift : undefined}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => press(k)}
                  className={`${wide} h-8 min-w-0 rounded-md border font-mono text-xs transition active:translate-y-px sm:h-9 ${
                    k === 'shift' && shift ? 'border-gold bg-gold text-walnut-deep' : 'border-white/10 bg-white/[0.06] text-ivory/85 hover:bg-white/15'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
