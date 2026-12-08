import { ArrowUp } from 'lucide-react';
import { useState } from 'react';

const MAX_LENGTH = 280;
const COUNTER_THRESHOLD = 200;

export type CommentInputProps = {
  disabled?: boolean;
  onSubmit: (text: string) => void;
};

export const CommentInput = ({ disabled, onSubmit }: CommentInputProps) => {
  const [text, setText] = useState('');

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSubmit(trimmed);
    setText('');
  };

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1 rounded-card bg-surface px-4 py-3">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, MAX_LENGTH + 40))}
          placeholder="Say something..."
          rows={1}
          disabled={disabled}
          className="max-h-24 w-full resize-none bg-transparent font-body text-sm text-text outline-none placeholder:text-text/40 focus:ring-2 focus:ring-accent"
        />
        {text.length >= COUNTER_THRESHOLD ? (
          <p
            className={[
              'mt-1 text-right font-body text-xs tabular-nums',
              text.length > MAX_LENGTH ? 'text-danger' : 'text-text/50',
            ].join(' ')}
          >
            {text.length}/{MAX_LENGTH}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={disabled || !text.trim() || text.length > MAX_LENGTH}
        aria-label="Send comment"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent text-bg transition-opacity disabled:opacity-40"
      >
        <ArrowUp className="h-5 w-5" />
      </button>
    </div>
  );
};
