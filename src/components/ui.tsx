import { For, Show, createSignal, type JSX } from 'solid-js';
import { Icon } from './Icons';

export function Modal(props: {
  title: string;
  onClose: () => void;
  children: JSX.Element;
  footer?: JSX.Element;
  width?: number;
}) {
  return (
    <div
      class="scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <div class="modal" style={props.width ? { width: `${props.width}px` } : undefined}>
        <div class="modal-head">
          <span>{props.title}</span>
          <button class="close" onClick={props.onClose} aria-label="关闭">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div class="modal-body">{props.children}</div>
        <Show when={props.footer}>
          <div class="modal-foot">{props.footer}</div>
        </Show>
      </div>
    </div>
  );
}

type ToastItem = { id: number; text: string; kind: 'info' | 'err' };

const [toasts, setToasts] = createSignal<ToastItem[]>([]);
let seq = 1;

export function toast(text: string, kind: 'info' | 'err' = 'info') {
  const id = seq++;
  setToasts((list) => [...list, { id, text, kind }]);
  window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === 'err' ? 6000 : 3200);
}

export function ToastHost() {
  return (
    <div class="toast-host">
      <For each={toasts()}>{(t) => <div class={`toast ${t.kind === 'err' ? 'err' : ''}`}>{t.text}</div>}</For>
    </div>
  );
}
