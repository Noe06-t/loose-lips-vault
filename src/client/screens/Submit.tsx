import { useState } from 'react';
import { showToast } from '@devvit/web/client';
import { useCategories, useSubmitVault } from '../hooks/useSubmission.ts';
import { CategoryIcon } from '../components/CategoryIcon.tsx';
import { validateCategoryName, validateSubmissionText } from '../../shared/rules.ts';
import { PLAYER_CATEGORY_ICONS } from '../../shared/categories.ts';
import type { CategoryOption, CreateSubmissionRequest } from '../../shared/api.ts';

export type SubmitProps = {
  onDone: () => void;
};

type Step = 1 | 2 | 3 | 4 | 5;

const RULES = [
  "It's about me, not someone else",
  'No names, usernames, links or personal details',
  'Nothing hateful, illegal or explicit',
];

export const Submit = ({ onDone }: SubmitProps) => {
  const categories = useCategories();
  const { submitting, submit } = useSubmitVault();

  const [step, setStep] = useState<Step>(1);
  const [selectedCategory, setSelectedCategory] = useState<CategoryOption | null>(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const [outcome, setOutcome] = useState<'queued' | 'error' | null>(null);

  const categoryDayTitle = creatingCategory
    ? `TODAY'S ${newCategoryName.trim().toUpperCase() || '...'}`
    : selectedCategory?.dayTitle ?? '';

  const canGoToText = creatingCategory
    ? validateCategoryName(newCategoryName).valid && newCategoryIcon !== null
    : selectedCategory !== null;

  const textValid = validateSubmissionText(text).valid;
  const allRulesChecked = checked.every(Boolean);

  const handleSend = async () => {
    const request: CreateSubmissionRequest = {
      categoryId: creatingCategory ? null : (selectedCategory?.id ?? null),
      newCategoryName: creatingCategory ? newCategoryName.trim() : null,
      newCategoryIcon: creatingCategory ? newCategoryIcon : null,
      text: text.trim(),
    };
    const result = await submit(request);
    if (result.status === 'queued') {
      setOutcome('queued');
    } else {
      setOutcome('error');
      showToast('The vault is stuck. Try again.');
    }
  };

  if (outcome === 'queued') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-bg px-6 text-center">
        <h1 className="font-display text-xl uppercase text-accent">Vault Sent</h1>
        <p className="font-body text-sm text-text/70">
          Your vault joined the rotation. It may show up as a future daily vault.
        </p>
        <button
          type="button"
          onClick={onDone}
          className="min-h-11 rounded-control bg-accent px-6 font-display text-sm uppercase text-bg"
        >
          Back Home
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg px-6 py-6">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onDone} className="font-body text-sm text-text/60">
          Cancel
        </button>
        <span className="font-body text-xs text-text/50">Step {step} / 5</span>
      </div>

      <div className="flex flex-1 flex-col justify-center gap-6 py-6">
        {step === 1 ? (
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-lg uppercase text-text">Category</h2>
            {categories.loading ? (
              <p className="font-body text-sm text-text/60">Loading categories...</p>
            ) : categories.error ? (
              <p className="font-display text-sm uppercase text-danger">
                The vault is stuck. Try again.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {categories.categories.map((category) => {
                  const selected = !creatingCategory && selectedCategory?.id === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(category);
                        setCreatingCategory(false);
                      }}
                      className={[
                        'flex min-h-11 flex-col items-center gap-2 rounded-card border-2 p-3 font-display text-xs uppercase tracking-wide transition-colors',
                        selected
                          ? 'border-misplaced bg-misplaced text-bg'
                          : 'border-accent/20 bg-surface text-text',
                      ].join(' ')}
                    >
                      <CategoryIcon
                        icon={category.icon}
                        className={['h-5 w-5', selected ? 'text-bg' : 'text-accent'].join(' ')}
                      />
                      {category.name}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCreatingCategory(true)}
                  className={[
                    'flex min-h-11 flex-col items-center justify-center gap-2 rounded-card border-2 p-3 font-display text-xs uppercase tracking-wide transition-colors',
                    creatingCategory
                      ? 'border-misplaced bg-misplaced text-bg'
                      : 'border-dashed border-accent/40 bg-surface text-text',
                  ].join(' ')}
                >
                  + Create My Category
                </button>
              </div>
            )}

            {creatingCategory ? (
              <div className="flex flex-col gap-3">
                <input
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  placeholder="Hot Take"
                  maxLength={24}
                  className="min-h-11 rounded-control bg-surface px-4 font-body text-sm text-text outline-none focus:ring-2 focus:ring-accent"
                />
                <div className="grid grid-cols-6 gap-2">
                  {PLAYER_CATEGORY_ICONS.map((icon) => {
                    const selected = newCategoryIcon === icon;
                    return (
                      <button
                        key={icon}
                        type="button"
                        onClick={() => setNewCategoryIcon(icon)}
                        className={[
                          'flex h-11 w-11 items-center justify-center rounded-control border-2 transition-colors',
                          selected
                            ? 'border-misplaced bg-misplaced text-bg'
                            : 'border-accent/20 bg-surface text-accent',
                        ].join(' ')}
                      >
                        <CategoryIcon icon={icon} className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-lg uppercase text-text">Your Secret</h2>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 440))}
              placeholder="Type your confession, opinion or story..."
              rows={6}
              className="rounded-card bg-surface p-4 font-body text-sm text-text outline-none focus:ring-2 focus:ring-accent"
            />
            <p className="self-end font-body text-xs tabular-nums text-text/50">
              {text.trim().length}/400
            </p>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="flex flex-col items-center gap-4">
            <h2 className="font-display text-lg uppercase text-text">Preview</h2>
            <div className="flex w-full flex-col gap-4 rounded-card bg-surface p-6 text-center">
              <h3 className="font-display text-sm uppercase tracking-wide text-accent">
                {categoryDayTitle}
              </h3>
              <p className="font-body text-base leading-relaxed text-text">{text}</p>
              <span className="font-display text-xs uppercase tracking-wide text-text/50">
                Anonymous
              </span>
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-lg uppercase text-text">Please Confirm</h2>
            {RULES.map((rule, index) => (
              <label key={rule} className="flex items-start gap-3 font-body text-sm text-text">
                <input
                  type="checkbox"
                  checked={checked[index]}
                  onChange={(event) =>
                    setChecked((previous) =>
                      previous.map((value, i) => (i === index ? event.target.checked : value))
                    )
                  }
                  className="mt-0.5 h-5 w-5 shrink-0"
                />
                {rule}
              </label>
            ))}
          </div>
        ) : null}

        {step === 5 ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <h2 className="font-display text-lg uppercase text-text">Ready?</h2>
            <p className="font-body text-sm text-text/70">
              The vault will pick a random access code for this secret and add it to the rotation.
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((previous) => (previous - 1) as Step)}
            className="min-h-11 flex-1 rounded-control bg-surface font-display text-sm uppercase text-text"
          >
            Back
          </button>
        ) : null}
        {step < 5 ? (
          <button
            type="button"
            disabled={(step === 1 && !canGoToText) || (step === 2 && !textValid)}
            onClick={() => setStep((previous) => (previous + 1) as Step)}
            className="min-h-11 flex-1 rounded-control bg-accent font-display text-sm uppercase text-bg transition-opacity disabled:opacity-50"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            disabled={!allRulesChecked || submitting}
            onClick={() => void handleSend()}
            className="min-h-11 flex-1 rounded-control bg-accent font-display text-sm uppercase text-bg transition-opacity disabled:opacity-50"
          >
            Send
          </button>
        )}
      </div>
    </div>
  );
};
